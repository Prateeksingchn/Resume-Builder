'use client';

/*
 * PDF preview drawn with pdf.js onto <canvas> elements, with our own toolbar.
 *
 * Why not the browser's PDF viewer: every rebuild is a new blob URL, which the browser opens as
 * a new document (back to page 1, default zoom), and its page/zoom can't be read from outside.
 * Here zoom is our own state and the scroll position is ours to save and restore, so an update
 * re-renders in place: the new pages are drawn off-screen, swapped in all at once, and the view
 * is put back on the same page, at the same spot within it, at the same zoom.
 *
 * Browser-only (pdf.js needs DOM/canvas/Worker); loaded through ResumeViewer, which page.tsx
 * imports with next/dynamic and { ssr: false }.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import {
  HiChevronLeft,
  HiChevronRight,
  HiDownload,
  HiOutlineArrowsExpand,
  HiOutlineX,
  HiZoomIn,
  HiZoomOut,
} from 'react-icons/hi';

// ---- pdf.js loading -------------------------------------------------------------------

type Pdfjs = typeof import('pdfjs-dist');
let pdfjsPromise: Promise<Pdfjs> | null = null;

/**
 * Loads pdf.js once, and starts its worker. `new Worker(new URL(<file>, import.meta.url))` is
 * the pattern webpack (and so Next.js) recognises: it emits the worker file as its own chunk with
 * a correct URL, in dev and production builds alike, with no copy step and no CDN.
 */
function loadPdfjs(): Promise<Pdfjs> {
  if (!pdfjsPromise) {
    pdfjsPromise = import('pdfjs-dist').then((pdfjs) => {
      if (!pdfjs.GlobalWorkerOptions.workerPort) {
        pdfjs.GlobalWorkerOptions.workerPort = new Worker(
          new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url),
          { type: 'module' }
        );
      }
      return pdfjs;
    });
  }
  return pdfjsPromise;
}

// ---- Zoom ------------------------------------------------------------------------------

/** pdf.js scale 1 is 72 dpi; "100%" means actual size on screen (96 dpi), as in browser viewers. */
const CSS_UNITS = 96 / 72;
const ZOOM_STEPS = [25, 33, 50, 67, 75, 80, 90, 100, 110, 125, 150, 175, 200, 250, 300, 400];
const MIN_ZOOM = ZOOM_STEPS[0];
const MAX_ZOOM = ZOOM_STEPS[ZOOM_STEPS.length - 1];
/** Space around and between pages, in CSS px (matches the classes on the page wrappers). */
const PAGE_GAP = 16;

type ZoomMode = 'fit' | 'manual';

/** Where the view is: which page is at the top edge, and how far down that page (0..1). */
interface Anchor {
  page: number;
  fraction: number;
  /** When the top edge is in the gap above `page`: how far above it, in CSS px (<= 0). The gap
   *  doesn't scale with zoom, so it is kept in px rather than as part of `fraction`. */
  gapOffset: number;
  /** Horizontal scroll as a fraction of the scrollable width (matters when zoomed in). */
  xFraction: number;
}

// ---- Component -------------------------------------------------------------------------

interface PdfCanvasPreviewProps {
  /** The PDF to show. A new Blob means new content; view state is kept across it. */
  blob: Blob | null;
  /** True while a newer version of the PDF is being generated. */
  updating?: boolean;
  error?: string | null;
  onDownload: () => void;
  downloading?: boolean;
}

export default function PdfCanvasPreview({
  blob,
  updating = false,
  error = null,
  onDownload,
  downloading = false,
}: PdfCanvasPreviewProps) {
  const rootRef = useRef<HTMLDivElement>(null); // fullscreen target (toolbar + pages)
  const scrollRef = useRef<HTMLDivElement>(null); // scrolling viewport
  const hostRef = useRef<HTMLDivElement>(null); // holds the page canvases (managed imperatively)

  const docRef = useRef<PDFDocumentProxy | null>(null);
  /** Page sizes at scale 1 (pdf.js units), for fit-to-width before rendering. */
  const firstPageWidthRef = useRef<number | null>(null);
  /** Incremented per render; a render that is no longer the latest stops and discards itself. */
  const renderGenRef = useRef(0);
  /** Zoom of the latest render started (finished or in flight), so it isn't started twice. */
  const renderZoomRef = useRef<number | null>(null);

  const [zoomMode, setZoomMode] = useState<ZoomMode>('fit');
  const [zoom, setZoom] = useState(100); // percent of actual size
  const [pageCount, setPageCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [nativeFullscreen, setNativeFullscreen] = useState(false);
  // Fallback when the browser refuses the Fullscreen API (embedded without allowfullscreen,
  // a policy, a controlled browser): the preview covers the window instead.
  const [overlayFullscreen, setOverlayFullscreen] = useState(false);
  const isFullscreen = nativeFullscreen || overlayFullscreen;
  const [ready, setReady] = useState(false); // first render done
  const [renderError, setRenderError] = useState<string | null>(null);

  // -- View anchor (save / restore) -------------------------------------------------------

  const captureAnchor = useCallback((): Anchor | null => {
    const scroller = scrollRef.current;
    const host = hostRef.current;
    if (!scroller || !host || host.children.length === 0) return null;
    const top = scroller.scrollTop;
    const pages = Array.from(host.children) as HTMLElement[];
    let index = pages.findIndex((p) => p.offsetTop + p.offsetHeight > top);
    if (index === -1) index = pages.length - 1;
    const p = pages[index];
    const maxX = scroller.scrollWidth - scroller.clientWidth;
    const into = top - p.offsetTop;
    return {
      page: index,
      fraction: Math.min(1, Math.max(0, into / p.offsetHeight)),
      gapOffset: Math.min(0, into),
      xFraction: maxX > 0 ? scroller.scrollLeft / maxX : 0.5,
    };
  }, []);

  const restoreAnchor = useCallback((anchor: Anchor | null) => {
    const scroller = scrollRef.current;
    const host = hostRef.current;
    if (!scroller || !host) return;
    const pages = Array.from(host.children) as HTMLElement[];
    if (!anchor || pages.length === 0) {
      scroller.scrollTop = 0;
      return;
    }
    const p = pages[Math.min(anchor.page, pages.length - 1)];
    scroller.scrollTop = p.offsetTop + anchor.fraction * p.offsetHeight + anchor.gapOffset;
    const maxX = scroller.scrollWidth - scroller.clientWidth;
    scroller.scrollLeft = maxX > 0 ? anchor.xFraction * maxX : 0;
  }, []);

  const updateCurrentPage = useCallback(() => {
    const scroller = scrollRef.current;
    const host = hostRef.current;
    if (!scroller || !host) return;
    const pages = Array.from(host.children) as HTMLElement[];
    if (pages.length === 0) return;
    // The page under the middle of the viewport.
    const middle = scroller.scrollTop + scroller.clientHeight / 2;
    let index = pages.findIndex((p) => p.offsetTop + p.offsetHeight + PAGE_GAP / 2 > middle);
    if (index === -1) index = pages.length - 1;
    setCurrentPage(index + 1);
  }, []);

  // -- Rendering ---------------------------------------------------------------------------

  /**
   * Draws every page of `doc` at `zoomPercent` into fresh canvases off-screen, then swaps them in
   * and restores `anchor`. Nothing on screen changes until the new pages are complete.
   */
  const renderDocument = useCallback(
    async (doc: PDFDocumentProxy, zoomPercent: number, anchor: Anchor | null) => {
      const gen = ++renderGenRef.current;
      renderZoomRef.current = zoomPercent;
      const host = hostRef.current;
      if (!host) return;
      const scale = (zoomPercent / 100) * CSS_UNITS;
      const dpr = window.devicePixelRatio || 1;
      const wrappers: HTMLElement[] = [];
      try {
        for (let n = 1; n <= doc.numPages; n++) {
          const page = await doc.getPage(n);
          if (gen !== renderGenRef.current) return;
          const viewport = page.getViewport({ scale });
          const canvas = document.createElement('canvas');
          canvas.width = Math.floor(viewport.width * dpr);
          canvas.height = Math.floor(viewport.height * dpr);
          canvas.style.width = `${Math.floor(viewport.width)}px`;
          canvas.style.height = `${Math.floor(viewport.height)}px`;
          canvas.style.display = 'block';
          await page.render({
            canvas,
            viewport,
            transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
          }).promise;
          if (gen !== renderGenRef.current) return;
          const wrapper = document.createElement('div');
          wrapper.className = 'pdf-page bg-white shadow-md mx-auto';
          wrapper.style.width = canvas.style.width;
          wrapper.dataset.page = String(n);
          wrapper.appendChild(canvas);
          wrappers.push(wrapper);
        }
      } catch (err) {
        if (gen !== renderGenRef.current) return; // superseded; its errors don't matter
        console.error('PDF preview render failed:', err);
        setRenderError('The preview could not be drawn. The downloaded PDF is not affected.');
        return;
      }
      // Swap in one go, then put the view back where it was (same task, so no visible jump).
      host.replaceChildren(...wrappers);
      restoreAnchor(anchor);
      setPageCount(doc.numPages);
      setRenderError(null);
      setReady(true);
      updateCurrentPage();
    },
    [restoreAnchor, updateCurrentPage]
  );

  /** Fit-to-width zoom for the current panel width. */
  const fitZoom = useCallback((): number | null => {
    const scroller = scrollRef.current;
    const pageWidth = firstPageWidthRef.current;
    if (!scroller || !pageWidth) return null;
    const available = scroller.clientWidth - PAGE_GAP * 2;
    const z = (available / (pageWidth * CSS_UNITS)) * 100;
    return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.floor(z)));
  }, []);

  // Keep the latest zoom readable inside async callbacks without re-subscribing effects.
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const zoomModeRef = useRef(zoomMode);
  zoomModeRef.current = zoomMode;

  // New PDF bytes: load them, then re-render in place keeping page, position and zoom.
  useEffect(() => {
    if (!blob) return;
    let cancelled = false;
    (async () => {
      try {
        const pdfjs = await loadPdfjs();
        const data = new Uint8Array(await blob.arrayBuffer());
        const doc = await pdfjs.getDocument({ data }).promise;
        if (cancelled) {
          void doc.loadingTask.destroy();
          return;
        }
        const first = await doc.getPage(1);
        firstPageWidthRef.current = first.getViewport({ scale: 1 }).width;
        const anchor = captureAnchor();
        const previous = docRef.current;
        docRef.current = doc;
        let z = zoomRef.current;
        if (zoomModeRef.current === 'fit') {
          const fz = fitZoom();
          if (fz !== null && fz !== z) {
            z = fz;
            zoomRef.current = fz;
            setZoom(fz);
          }
        }
        await renderDocument(doc, z, anchor);
        if (previous && previous !== doc) void previous.loadingTask.destroy();
      } catch (err) {
        if (cancelled) return;
        console.error('PDF preview load failed:', err);
        setRenderError('The preview could not be loaded. The downloaded PDF is not affected.');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [blob, captureAnchor, fitZoom, renderDocument]);

  // Zoom changed by the user (or by fit-to-width): re-render the same document, same spot.
  // Skipped when a render at this zoom already started (e.g. one started for a new document).
  useEffect(() => {
    const doc = docRef.current;
    if (!doc || !ready || renderZoomRef.current === zoom) return;
    renderDocument(doc, zoom, captureAnchor());
  }, [zoom, ready, renderDocument, captureAnchor]);

  // Fit-to-width follows the panel's width (window resize, entering/leaving fullscreen).
  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    const observer = new ResizeObserver(() => {
      if (zoomModeRef.current !== 'fit') return;
      const fz = fitZoom();
      if (fz !== null) setZoom(fz);
    });
    observer.observe(scroller);
    return () => observer.disconnect();
  }, [fitZoom]);

  // Release the document when the preview goes away.
  useEffect(
    () => () => {
      renderGenRef.current++;
      void docRef.current?.loadingTask.destroy();
      docRef.current = null;
    },
    []
  );

  // -- Toolbar actions ---------------------------------------------------------------------

  const zoomIn = () => {
    const next = ZOOM_STEPS.find((s) => s > zoom) ?? MAX_ZOOM;
    setZoomMode('manual');
    setZoom(next);
  };
  const zoomOut = () => {
    const prev = [...ZOOM_STEPS].reverse().find((s) => s < zoom) ?? MIN_ZOOM;
    setZoomMode('manual');
    setZoom(prev);
  };
  const fitWidth = () => {
    setZoomMode('fit');
    const fz = fitZoom();
    if (fz !== null) setZoom(fz);
  };

  const goToPage = (page: number) => {
    const host = hostRef.current;
    const scroller = scrollRef.current;
    if (!host || !scroller) return;
    const target = host.children[Math.max(0, Math.min(page - 1, host.children.length - 1))] as
      | HTMLElement
      | undefined;
    if (target) scroller.scrollTop = target.offsetTop - PAGE_GAP;
  };

  const toggleFullscreen = () => {
    if (overlayFullscreen) {
      setOverlayFullscreen(false);
      return;
    }
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
      return;
    }
    const root = rootRef.current;
    if (root?.requestFullscreen && document.fullscreenEnabled) {
      root.requestFullscreen().catch(() => setOverlayFullscreen(true));
    } else {
      setOverlayFullscreen(true);
    }
  };
  useEffect(() => {
    const onChange = () => setNativeFullscreen(document.fullscreenElement === rootRef.current);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);
  // Esc leaves the overlay, like it leaves native fullscreen.
  useEffect(() => {
    if (!overlayFullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOverlayFullscreen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [overlayFullscreen]);

  // -- Markup ------------------------------------------------------------------------------

  const btn =
    'inline-flex items-center justify-center h-8 min-w-[2rem] px-1.5 rounded-md text-gray-200 hover:bg-white/10 disabled:opacity-40 disabled:hover:bg-transparent transition-colors';
  const message = renderError || (error ? 'The PDF could not be generated. See the console for details.' : null);

  return (
    <div
      ref={rootRef}
      className={
        overlayFullscreen
          ? 'preview-overlay fixed inset-0 z-[100] flex flex-col bg-gray-600'
          : 'flex flex-col h-full w-full bg-gray-600'
      }
    >
      {/* Toolbar */}
      <div
        className="flex items-center gap-1 px-2 h-11 shrink-0 bg-gray-800 text-gray-200 text-sm select-none"
        role="toolbar"
        aria-label="Preview controls"
      >
        <button type="button" className={btn} onClick={() => goToPage(currentPage - 1)} disabled={currentPage <= 1} aria-label="Previous page" title="Previous page">
          <HiChevronLeft className="w-5 h-5" />
        </button>
        <span className="tabular-nums px-1" aria-live="polite">
          {pageCount ? `${currentPage} / ${pageCount}` : '– / –'}
        </span>
        <button type="button" className={btn} onClick={() => goToPage(currentPage + 1)} disabled={currentPage >= pageCount} aria-label="Next page" title="Next page">
          <HiChevronRight className="w-5 h-5" />
        </button>

        <div className="w-px h-5 bg-white/20 mx-1" />

        <button type="button" className={btn} onClick={zoomOut} disabled={zoom <= MIN_ZOOM} aria-label="Zoom out" title="Zoom out">
          <HiZoomOut className="w-5 h-5" />
        </button>
        <span className="tabular-nums w-12 text-center" aria-label="Zoom level" data-testid="zoom-level">
          {zoom}%
        </span>
        <button type="button" className={btn} onClick={zoomIn} disabled={zoom >= MAX_ZOOM} aria-label="Zoom in" title="Zoom in">
          <HiZoomIn className="w-5 h-5" />
        </button>
        <button
          type="button"
          className={`${btn} text-xs px-2 ${zoomMode === 'fit' ? 'bg-white/15' : ''}`}
          onClick={fitWidth}
          aria-pressed={zoomMode === 'fit'}
          title="Fit page width"
        >
          Fit
        </button>

        <span className="ml-auto mr-1 text-xs text-gray-400" aria-live="polite">
          {updating || !ready ? 'Updating…' : ''}
        </span>

        <button type="button" className={btn} onClick={toggleFullscreen} aria-label={isFullscreen ? 'Exit full screen' : 'Full screen'} title={isFullscreen ? 'Exit full screen' : 'Full screen'}>
          {isFullscreen ? <HiOutlineX className="w-5 h-5" /> : <HiOutlineArrowsExpand className="w-5 h-5" />}
        </button>
        <button type="button" className={btn} onClick={onDownload} disabled={downloading} aria-label="Download PDF" title="Download PDF">
          <HiDownload className="w-5 h-5" />
        </button>
      </div>

      {/* Pages */}
      <div ref={scrollRef} onScroll={updateCurrentPage} className="relative flex-1 min-h-0 overflow-auto">
        {message && (
          <div className="sticky top-0 z-10 m-2 rounded-md bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
            {message}
          </div>
        )}
        {!ready && !message && (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-gray-200">
            Rendering preview…
          </div>
        )}
        <div ref={hostRef} className="flex flex-col items-center gap-4 py-4 px-4 w-max min-w-full" />
      </div>
    </div>
  );
}

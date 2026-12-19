'use client';

/*
 * Loads the signed-in user's active resume from the database and autosaves edits back to it.
 *
 * How edits are kept safe (no path loses them without the user choosing to):
 *
 *  - Nothing is editable until the database copy has loaded. If loading fails, the builder
 *    shows an error and a Retry button; it never shows an empty or stale resume that could
 *    then be autosaved over the real one.
 *  - Saves are conditional on the revision the edits were based on (PUT … { revision }).
 *    If another tab or device saved in between, the server refuses (409) and the user picks
 *    which version to keep. A refusal caused by our own earlier save (a timed-out request
 *    that did succeed, or the keepalive save sent while the page was closing) is recognised
 *    and adopted, not reported as a conflict.
 *  - One save is in flight at a time, so saves can't land out of order.
 *  - Network and server errors retry with backoff (and again when the browser is back
 *    online); session expiry, a deleted resume and rejected data stop autosave and say so.
 *  - While edits are unsaved they are also kept in localStorage under a per-tab key
 *    (`resumeBuilder.pending.<userId>.<tabId>`), removed once the server has them. If the tab
 *    crashes, is closed or loses its session before saving, the next open finds them and
 *    asks whether to restore them.
 *  - Closing or leaving the page with unsaved edits asks for confirmation, and a last
 *    best-effort save is sent with `keepalive`.
 *
 * The builder's original localStorage keys (personalInfo, experience, …) are left to
 * app/page.tsx's existing code, which still reads and writes them; they are only read here,
 * once, to import a pre-database resume into a user's first database resume.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  RESUME_DOCUMENT_KEYS,
  emptyResumeDocument,
  normalizeResumeDocument,
  stableStringify,
  type ResumeDocument,
  type ResumeRecord,
} from './resumeDocument';

// ---- Timing ---------------------------------------------------------------------------

/** Save once typing has paused this long… */
const DEBOUNCE_MS = 1000;
/** …but at least this often while typing goes on without a pause. */
const MAX_WAIT_MS = 5000;
const RETRY_BASE_MS = 2000;
const RETRY_MAX_MS = 30_000;
/** Browsers cap keepalive request bodies at 64 KiB. */
const KEEPALIVE_MAX_BYTES = 60_000;

// ---- localStorage keys owned by this hook ----------------------------------------------

const PENDING_PREFIX = 'resumeBuilder.pending.';
/** The user id the builder's original localStorage keys were last loaded for. */
const OWNER_KEY = 'resumeBuilder.owner';

interface PendingEdits {
  resumeId: string;
  resumeName: string;
  /** The server revision these edits were based on. */
  baseRevision: number;
  doc: unknown;
  /** ms since epoch of the last edit. */
  savedAt: number;
}

const lsGet = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const lsSet = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage full or blocked: the server save and the unload prompt still protect edits.
  }
};
const lsRemove = (key: string) => {
  try {
    localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
};

/** Every pending-edits entry for this user (from any tab), newest first. */
function readPending(userId: string): { key: string; value: PendingEdits }[] {
  const out: { key: string; value: PendingEdits }[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(`${PENDING_PREFIX}${userId}.`)) continue;
      try {
        const value = JSON.parse(localStorage.getItem(key) || 'null');
        if (value && typeof value.resumeId === 'string' && typeof value.baseRevision === 'number') {
          out.push({ key, value });
        }
      } catch {
        /* unreadable entry: leave it alone */
      }
    }
  } catch {
    /* localStorage unavailable */
  }
  return out.sort((a, b) => (b.value.savedAt || 0) - (a.value.savedAt || 0));
}

/** The resume held in the builder's original localStorage keys, or null if there is none. */
function readLegacyLocalResume(): Record<string, unknown> | null {
  const doc: Record<string, unknown> = {};
  let found = false;
  for (const key of RESUME_DOCUMENT_KEYS) {
    const raw = lsGet(key);
    if (raw === null) continue;
    try {
      doc[key] = JSON.parse(raw);
      found = true;
    } catch {
      /* skip a corrupt key, as page.tsx's loader does */
    }
  }
  return found ? doc : null;
}

/** True when a document holds anything beyond the empty defaults. */
const isMeaningful = (doc: unknown) =>
  stableStringify(normalizeResumeDocument(doc)) !== stableStringify(emptyResumeDocument());

const newTabId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

// ---- Network ----------------------------------------------------------------------------

class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly body: any
  ) {
    super(message);
  }
}

async function api(path: string, init?: RequestInit): Promise<any> {
  const res = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    cache: 'no-store',
    credentials: 'same-origin',
  });
  let body: any = null;
  try {
    body = await res.json();
  } catch {
    /* empty or non-JSON body */
  }
  if (!res.ok) throw new HttpError(res.status, body?.error || `Request failed (${res.status})`, body);
  return body;
}

// ---- Public types -------------------------------------------------------------------------

export type SaveStatus =
  | { kind: 'saved'; at: number | null }
  | { kind: 'unsaved' }
  | { kind: 'saving' }
  /** Network or server error: retrying automatically. */
  | { kind: 'retrying'; message: string }
  /** Another tab or device saved this resume first. Autosave is paused until the user chooses. */
  | { kind: 'conflict'; current: ResumeRecord }
  /** The resume was deleted elsewhere. Autosave is paused. */
  | { kind: 'deleted' }
  /** The session ended. Autosave is paused. */
  | { kind: 'unauthorized' }
  /** The server rejected the data (400/413). Autosave is paused. */
  | { kind: 'error'; message: string };

export type Recovery = {
  /** 'same-base': nothing was saved since the edits began; 'newer': the resume was saved
   *  since (restoring replaces that); 'deleted': the resume no longer exists. */
  kind: 'same-base' | 'newer' | 'deleted';
  resumeName: string;
  editedAt: number;
};

export type SyncPhase =
  | { phase: 'loading' }
  | { phase: 'load-error'; message: string }
  | { phase: 'recovery'; recovery: Recovery }
  | { phase: 'ready' };

interface Options {
  /** The builder's current document (memoized: a new object only when content changes). */
  doc: ResumeDocument;
  /** Replaces every section of the builder with `doc`. */
  apply: (doc: ResumeDocument) => void;
}

export function useResumeSync({ doc, apply }: Options) {
  const [phase, setPhase] = useState<SyncPhase>({ phase: 'loading' });
  const [status, setStatus] = useState<SaveStatus>({ kind: 'saved', at: null });
  const [resumeName, setResumeName] = useState<string>('');

  const applyRef = useRef(apply);
  applyRef.current = apply;

  const tabIdRef = useRef<string>('');
  if (!tabIdRef.current) tabIdRef.current = newTabId();

  // What the server holds, as far as this tab knows.
  const userIdRef = useRef<string | null>(null);
  const resumeIdRef = useRef<string | null>(null);
  const resumeNameRef = useRef<string>('');
  const revisionRef = useRef(0);
  const savedJsonRef = useRef<string | null>(null);

  // The editor's current content.
  const docRef = useRef(doc);
  docRef.current = doc;

  const readyRef = useRef(false);
  const inFlightRef = useRef(false);
  /** Set while autosave is paused (conflict / deleted / unauthorized / rejected). */
  const blockedRef = useRef(false);
  /** The version saved elsewhere, while a conflict is waiting for the user's choice. */
  const conflictRef = useRef<ResumeRecord | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const firstUnsavedAtRef = useRef<number | null>(null);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryCountRef = useRef(0);
  /** Recent saves sent (content + base revision), to recognise our own save in a 409. */
  const sentRef = useRef<{ json: string; base: number }[]>([]);
  /** The pending-edits entry being offered for recovery. */
  const recoveryRef = useRef<{ entries: { key: string; value: PendingEdits }[]; target: ResumeRecord | null; opened: ResumeRecord } | null>(null);

  const pendingKey = () => `${PENDING_PREFIX}${userIdRef.current}.${tabIdRef.current}`;

  const isDirty = () => readyRef.current && stableStringify(docRef.current) !== savedJsonRef.current;

  /** Records this tab's unsaved edits in localStorage, or clears them once saved. */
  const syncPendingStash = useCallback((json: string) => {
    if (!userIdRef.current || !resumeIdRef.current) return;
    if (json === savedJsonRef.current) {
      lsRemove(pendingKey());
      return;
    }
    const entry: PendingEdits = {
      resumeId: resumeIdRef.current,
      resumeName: resumeNameRef.current,
      baseRevision: revisionRef.current,
      doc: JSON.parse(json),
      savedAt: Date.now(),
    };
    lsSet(pendingKey(), JSON.stringify(entry));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const clearTimers = () => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = null;
    if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    retryTimerRef.current = null;
  };

  // ---- Saving ------------------------------------------------------------------------

  const flush = useCallback(async (): Promise<void> => {
    if (!readyRef.current || blockedRef.current || inFlightRef.current) return;
    clearTimers();
    const json = stableStringify(docRef.current);
    if (json === savedJsonRef.current) {
      firstUnsavedAtRef.current = null;
      return;
    }
    const resumeId = resumeIdRef.current!;
    const base = revisionRef.current;
    inFlightRef.current = true;
    setStatus({ kind: 'saving' });
    sentRef.current = [...sentRef.current.slice(-4), { json, base }];

    let next: 'again' | 'done' | 'retry' = 'done';
    try {
      const r = await api(`/api/resumes/${encodeURIComponent(resumeId)}`, {
        method: 'PUT',
        body: `{"revision":${base},"data":${json}}`,
      });
      if (resumeIdRef.current !== resumeId) return; // switched resume meanwhile
      revisionRef.current = r.revision;
      savedJsonRef.current = json;
      retryCountRef.current = 0;
      next = 'again';
    } catch (err) {
      if (resumeIdRef.current !== resumeId) return;
      if (err instanceof HttpError && err.status === 409 && err.body?.current) {
        const current: ResumeRecord = err.body.current;
        const serverJson = stableStringify(current.data);
        const ours = serverJson === savedJsonRef.current || sentRef.current.some((s) => s.json === serverJson);
        if (ours) {
          // The server already holds content we sent (or knew): not a real conflict.
          revisionRef.current = current.revision;
          savedJsonRef.current = serverJson;
          next = 'again';
        } else {
          blockedRef.current = true;
          conflictRef.current = current;
          setStatus({ kind: 'conflict', current });
        }
      } else if (err instanceof HttpError && err.status === 404) {
        blockedRef.current = true;
        setStatus({ kind: 'deleted' });
      } else if (err instanceof HttpError && err.status === 401) {
        blockedRef.current = true;
        setStatus({ kind: 'unauthorized' });
      } else if (err instanceof HttpError && (err.status === 400 || err.status === 413)) {
        blockedRef.current = true;
        setStatus({ kind: 'error', message: err.message });
      } else {
        next = 'retry';
        const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
        setStatus({
          kind: 'retrying',
          message: offline ? 'You are offline.' : err instanceof HttpError ? err.message : 'Could not reach the server.',
        });
      }
    } finally {
      inFlightRef.current = false;
    }

    if (next === 'retry') {
      const delay = Math.min(RETRY_MAX_MS, RETRY_BASE_MS * 2 ** retryCountRef.current++);
      retryTimerRef.current = setTimeout(() => void flush(), delay);
      return;
    }
    if (next === 'again') {
      const nowJson = stableStringify(docRef.current);
      syncPendingStash(nowJson);
      if (nowJson === savedJsonRef.current) {
        firstUnsavedAtRef.current = null;
        setStatus({ kind: 'saved', at: Date.now() });
      } else {
        // Edits arrived while saving: they get the normal debounce, counted from now (so
        // continuous typing saves about every MAX_WAIT_MS, not once per round trip).
        setStatus({ kind: 'unsaved' });
        firstUnsavedAtRef.current = Date.now();
        if (debounceRef.current) clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(() => void flush(), DEBOUNCE_MS);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncPendingStash]);

  const schedule = useCallback(() => {
    if (blockedRef.current) return;
    const now = Date.now();
    firstUnsavedAtRef.current ??= now;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const wait = Math.max(0, Math.min(DEBOUNCE_MS, firstUnsavedAtRef.current + MAX_WAIT_MS - now));
    debounceRef.current = setTimeout(() => void flush(), wait);
  }, [flush]);

  // Every content change: stash unsaved edits locally and schedule a save.
  useEffect(() => {
    if (phase.phase !== 'ready') return;
    const json = stableStringify(doc);
    syncPendingStash(json);
    if (json === savedJsonRef.current) {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = null;
      firstUnsavedAtRef.current = null;
      if (!blockedRef.current && !inFlightRef.current && !retryTimerRef.current) {
        setStatus((s) => (s.kind === 'saved' ? s : { kind: 'saved', at: Date.now() }));
      }
      return;
    }
    if (blockedRef.current) return; // status already explains why nothing is saving
    if (!inFlightRef.current && !retryTimerRef.current) setStatus({ kind: 'unsaved' });
    if (!retryTimerRef.current) schedule();
  }, [doc, phase.phase, schedule, syncPendingStash]);

  /** Last-chance save for a page that is going away: can't wait for the answer. */
  const sendKeepalive = useCallback(() => {
    if (!isDirty() || blockedRef.current || inFlightRef.current || !resumeIdRef.current) return;
    const json = stableStringify(docRef.current);
    const body = `{"revision":${revisionRef.current},"data":${json}}`;
    if (body.length > KEEPALIVE_MAX_BYTES) return;
    sentRef.current = [...sentRef.current.slice(-4), { json, base: revisionRef.current }];
    try {
      void fetch(`/api/resumes/${encodeURIComponent(resumeIdRef.current)}`, {
        method: 'PUT',
        body,
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        credentials: 'same-origin',
      }).catch(() => {});
    } catch {
      /* the pending stash still holds the edits */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Leaving the page: warn while edits are unsaved, save right away when hidden.
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!isDirty()) return;
      e.preventDefault();
      e.returnValue = '';
    };
    const onPageHide = () => sendKeepalive();
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') void flush();
    };
    const onOnline = () => {
      if (retryTimerRef.current) {
        clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
        retryCountRef.current = 0;
        void flush();
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisibility);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flush, sendKeepalive]);

  // Unmount (in-app navigation, logout): send what is unsaved. The stash covers a failure.
  useEffect(
    () => () => {
      clearTimers();
      sendKeepalive();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  // ---- Loading -----------------------------------------------------------------------

  /** Makes `record` the open resume, showing `content` (defaults to the saved data). */
  const open = useCallback((record: ResumeRecord, content?: unknown) => {
    resumeIdRef.current = record.id;
    resumeNameRef.current = record.name;
    setResumeName(record.name);
    revisionRef.current = record.revision;
    savedJsonRef.current = stableStringify(record.data);
    sentRef.current = [];
    blockedRef.current = false;
    conflictRef.current = null;
    retryCountRef.current = 0;
    firstUnsavedAtRef.current = null;
    clearTimers();
    // Normalized like localStorage data. If normalizing changes anything (an older save's
    // shape), the editor differs from savedJson and the normalized form is saved: lossless.
    const shown = normalizeResumeDocument(content === undefined ? record.data : content);
    // Stash right away (not only from the change effect after render) so restored or carried-
    // over edits are never, even briefly, held only in memory.
    syncPendingStash(stableStringify(shown));
    applyRef.current(shown);
    readyRef.current = true;
    setStatus({ kind: 'saved', at: null });
    setPhase({ phase: 'ready' });
  }, [syncPendingStash]);

  /**
   * Bumped by every load and by unmount. A load whose number is no longer current stops
   * without touching anything: otherwise a slower, superseded load (React's development
   * StrictMode mounts twice, so two run at once) could land after the editor opened and
   * replace what the user has typed since.
   */
  const loadGenRef = useRef(0);

  const load = useCallback(async () => {
    const gen = ++loadGenRef.current;
    const stale = () => gen !== loadGenRef.current;
    readyRef.current = false;
    setPhase({ phase: 'loading' });
    try {
      // The original localStorage keys hold a pre-database resume only until this browser
      // has opened a database resume once (OWNER_KEY set). After that they are just a copy of
      // the database: never import them again, or deleting every resume (Profile page)
      // would bring the last one back as a "first" resume.
      const localOwner = lsGet(OWNER_KEY);
      const legacy = localOwner ? null : readLegacyLocalResume();
      const { userId, resume, created } = (await api('/api/resumes/active', {
        method: 'POST',
        body: JSON.stringify({ initialData: legacy, localOwner }),
      })) as { userId: string; resume: ResumeRecord; created: boolean };
      if (stale()) return;
      userIdRef.current = userId;

      // Not imported because the account already has resumes (made on another browser, or
      // with "New resume" on the Profile page)? Keep the local one as its own resume before
      // anything can overwrite those keys. A failure here stops the load (nothing is
      // overwritten) and shows Retry.
      if (legacy && !created && isMeaningful(legacy) && stableStringify(legacy) !== stableStringify(resume.data)) {
        await api('/api/resumes', {
          method: 'POST',
          body: JSON.stringify({ name: 'Imported from this browser', data: legacy }),
        });
        if (stale()) return;
      }

      // Unsaved edits left by an earlier tab or visit?
      // Never this tab's own entry: it belongs to the live session. (React's development
      // StrictMode runs this load twice in one tab; the first open may already have stashed
      // normalized content, which must not come back as "recovered" edits.)
      const ownKey = `${PENDING_PREFIX}${userId}.${tabIdRef.current}`;
      const entries = readPending(userId).filter((e) => e.key !== ownKey);
      for (const entry of entries) {
        const p = entry.value;
        let target: ResumeRecord | null = resume;
        if (p.resumeId !== resume.id) {
          try {
            target = (await api(`/api/resumes/${encodeURIComponent(p.resumeId)}`)).resume;
          } catch (err) {
            if (!(err instanceof HttpError && err.status === 404)) throw err;
            target = null;
          }
          if (stale()) return;
        }
        if (target && stableStringify(target.data) === stableStringify(p.doc)) {
          lsRemove(entry.key); // the server already has exactly these edits
          continue;
        }
        const kind: Recovery['kind'] = !target ? 'deleted' : target.revision === p.baseRevision ? 'same-base' : 'newer';
        // Older entries for the same resume are superseded by this one.
        const sameResume = entries.filter((e) => e.value.resumeId === p.resumeId);
        recoveryRef.current = { entries: sameResume, target, opened: resume };
        setPhase({
          phase: 'recovery',
          recovery: { kind, resumeName: target?.name || p.resumeName || 'Untitled resume', editedAt: p.savedAt },
        });
        return;
      }

      lsSet(OWNER_KEY, userId);
      open(resume);
    } catch (err) {
      if (stale()) return;
      if (err instanceof HttpError && err.status === 401) {
        setPhase({ phase: 'load-error', message: 'Your session has ended. Sign in again to open your resume.' });
      } else {
        setPhase({
          phase: 'load-error',
          message:
            err instanceof HttpError
              ? err.message
              : 'Could not reach the server to load your resume. Check your connection and try again.',
        });
      }
    }
  }, [open]);

  useEffect(() => {
    void load();
    return () => {
      // Unmounted: whatever that load returns is ignored. (A counter, not a DOM ref: bumping
      // its latest value here is the point.)
      // eslint-disable-next-line react-hooks/exhaustive-deps
      loadGenRef.current++;
    };
  }, [load]);

  // ---- Recovery choices --------------------------------------------------------------

  const [recoveryBusy, setRecoveryBusy] = useState(false);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);

  const finishRecovery = (removeEntries: boolean) => {
    const r = recoveryRef.current;
    if (r && removeEntries) for (const e of r.entries) lsRemove(e.key);
    recoveryRef.current = null;
    if (userIdRef.current) lsSet(OWNER_KEY, userIdRef.current);
  };

  const restoreRecovered = useCallback(async () => {
    const r = recoveryRef.current;
    if (!r) return;
    const newest = r.entries[0].value;
    setRecoveryBusy(true);
    setRecoveryError(null);
    try {
      let target = r.target;
      if (!target) {
        // Its resume was deleted: keep the edits as a new resume.
        target = (
          await api('/api/resumes', {
            method: 'POST',
            body: JSON.stringify({ name: `${newest.resumeName || 'Untitled resume'} (recovered)`, data: newest.doc }),
          })
        ).resume as ResumeRecord;
      }
      if (target.id !== r.opened.id) {
        await api(`/api/resumes/${encodeURIComponent(target.id)}/activate`, { method: 'POST' });
      }
      // Open the stored version with the recovered edits on top: they show as unsaved and
      // autosave writes them (over a newer saved version only in the 'newer' case, which the
      // user was told about).
      open(target, newest.doc);
      // This tab's own stash entry now holds the edits (written as soon as they render), so
      // the old entries can go.
      finishRecovery(true);
    } catch (err) {
      setRecoveryError(err instanceof Error ? err.message : 'Could not restore the changes. Try again.');
    } finally {
      setRecoveryBusy(false);
    }
  }, [open]);

  const discardRecovered = useCallback(() => {
    const r = recoveryRef.current;
    if (!r) return;
    finishRecovery(true);
    // Pick up any other pending edits, then open normally.
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  // ---- Paused-autosave choices -------------------------------------------------------

  /** Conflict: save this tab's version over the one saved elsewhere. */
  const keepMine = useCallback(() => {
    const current = conflictRef.current;
    if (!current) return;
    conflictRef.current = null;
    revisionRef.current = current.revision;
    savedJsonRef.current = stableStringify(current.data);
    blockedRef.current = false;
    void flush();
  }, [flush]);

  /** Conflict: drop this tab's edits and load the version saved elsewhere. */
  const takeTheirs = useCallback(() => {
    const current = conflictRef.current;
    if (current) open(current);
  }, [open]);

  /** Deleted elsewhere: keep this tab's content as a new resume. */
  const saveAsNew = useCallback(async () => {
    const json = stableStringify(docRef.current);
    try {
      setStatus({ kind: 'saving' });
      const { resume } = (await api('/api/resumes', {
        method: 'POST',
        body: `{"name":${JSON.stringify(`${resumeNameRef.current || 'Untitled resume'} (recovered)`)},"data":${json}}`,
      })) as { resume: ResumeRecord };
      await api(`/api/resumes/${encodeURIComponent(resume.id)}/activate`, { method: 'POST' });
      // The previous resume's stash entry is replaced by one for the new resume (if needed).
      open(resume, docRef.current);
    } catch (err) {
      if (err instanceof HttpError && err.status === 401) setStatus({ kind: 'unauthorized' });
      else setStatus({ kind: 'deleted' });
    }
  }, [open]);

  /** Unauthorized / rejected / retrying: try saving again now. */
  const retrySave = useCallback(() => {
    if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    retryTimerRef.current = null;
    retryCountRef.current = 0;
    blockedRef.current = false;
    void flush();
  }, [flush]);

  return {
    phase,
    status,
    resumeName,
    reload: load,
    restoreRecovered,
    discardRecovered,
    recoveryBusy,
    recoveryError,
    keepMine,
    takeTheirs,
    saveAsNew,
    retrySave,
  };
}

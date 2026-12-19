'use client';

/*
 * The builder's view of database sync (state lives in app/lib/useResumeSync.ts): a small
 * save indicator for the top bar, a banner when autosave is retrying or paused, the dialog
 * that offers unsaved edits found from an earlier visit, and the panel shown while loading
 * or when loading failed.
 */
import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { HiCheckCircle, HiExclamation, HiRefresh } from 'react-icons/hi';
import ConfirmDialog from './ui/ConfirmDialog';
import type { Recovery, SaveStatus, SyncPhase } from '../lib/useResumeSync';

const timeAgo = (ms: number) => {
  const s = Math.round((Date.now() - ms) / 1000);
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} minute${m === 1 ? '' : 's'} ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`;
  return new Date(ms).toLocaleString();
};

/** "Saved" / "Saving…" / "Unsaved changes" / a problem, for the top bar. */
export function SaveIndicator({ phase, status, resumeName }: { phase: SyncPhase; status: SaveStatus; resumeName: string }) {
  if (phase.phase !== 'ready') return null;
  let text: string;
  let tone = 'text-gray-500';
  switch (status.kind) {
    case 'saved':
      text = 'All changes saved';
      break;
    case 'unsaved':
      text = 'Unsaved changes';
      break;
    case 'saving':
      text = 'Saving…';
      break;
    case 'retrying':
      text = 'Not saved — retrying';
      tone = 'text-amber-700';
      break;
    default:
      text = 'Not saved';
      tone = 'text-red-700';
  }
  return (
    <div className="hidden lg:flex flex-col items-end leading-tight" aria-live="polite">
      {resumeName && <span className="text-sm font-medium text-gray-800 max-w-[14rem] truncate">{resumeName}</span>}
      <span className={`text-xs ${tone} flex items-center gap-1`}>
        {status.kind === 'saved' && <HiCheckCircle className="w-3.5 h-3.5 text-green-600" aria-hidden="true" />}
        {text}
      </span>
    </div>
  );
}

interface BannerProps {
  status: SaveStatus;
  onKeepMine: () => void;
  onTakeTheirs: () => void;
  onSaveAsNew: () => void;
  onRetry: () => void;
}

/** Shown under the top bar while edits can't be saved; says why and what can be done. */
export function SaveProblemBanner({ status, onKeepMine, onTakeTheirs, onSaveAsNew, onRetry }: BannerProps) {
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const cancelDiscard = useCallback(() => setConfirmDiscard(false), []);
  useEffect(() => {
    if (status.kind !== 'conflict') setConfirmDiscard(false);
  }, [status.kind]);

  const kept = 'Your changes are kept in this browser in the meantime.';
  let tone = 'bg-red-50 border-red-200 text-red-900';
  let body: React.ReactNode;
  let actions: React.ReactNode = null;
  const btn = 'px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors';

  switch (status.kind) {
    case 'retrying':
      tone = 'bg-amber-50 border-amber-200 text-amber-900';
      body = (
        <>
          <strong>Your latest changes aren&apos;t saved yet.</strong> {status.message} Retrying automatically. {kept}
        </>
      );
      actions = (
        <button type="button" onClick={onRetry} className={`${btn} border-amber-300 bg-white hover:bg-amber-100`}>
          Retry now
        </button>
      );
      break;
    case 'conflict':
      body = (
        <>
          <strong>This resume was changed in another tab or device</strong> (saved{' '}
          {timeAgo(new Date(status.current.updatedAt).getTime())}). Your edits here are not saved. Choose which
          version to keep.
        </>
      );
      actions = (
        <>
          <button type="button" onClick={onKeepMine} className={`${btn} border-red-300 bg-white hover:bg-red-100`}>
            Keep my version
          </button>
          <button type="button" onClick={() => setConfirmDiscard(true)} className={`${btn} border-transparent hover:bg-red-100`}>
            Load the other version
          </button>
        </>
      );
      break;
    case 'deleted':
      body = (
        <>
          <strong>This resume was deleted</strong> (from another tab or device), so your edits can&apos;t be saved to it.{' '}
          {kept}
        </>
      );
      actions = (
        <button type="button" onClick={onSaveAsNew} className={`${btn} border-red-300 bg-white hover:bg-red-100`}>
          Save as a new resume
        </button>
      );
      break;
    case 'unauthorized':
      body = (
        <>
          <strong>Your session has ended, so changes aren&apos;t being saved.</strong> Sign in again (in a new tab, to keep
          this one open), then retry. {kept}
        </>
      );
      actions = (
        <>
          <Link href="/login" target="_blank" className={`${btn} border-red-300 bg-white hover:bg-red-100`}>
            Sign in
          </Link>
          <button type="button" onClick={onRetry} className={`${btn} border-transparent hover:bg-red-100`}>
            Retry
          </button>
        </>
      );
      break;
    case 'error':
      body = (
        <>
          <strong>The server refused to save this resume:</strong> {status.message} {kept}
        </>
      );
      actions = (
        <button type="button" onClick={onRetry} className={`${btn} border-red-300 bg-white hover:bg-red-100`}>
          Retry
        </button>
      );
      break;
    default:
      return null;
  }

  return (
    <>
      <div role="alert" className={`border-b ${tone}`}>
        <div className="max-w-8xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center gap-4">
          <HiExclamation className="w-5 h-5 shrink-0" aria-hidden="true" />
          <p className="text-sm flex-1">{body}</p>
          <div className="flex items-center gap-2 shrink-0">{actions}</div>
        </div>
      </div>
      <ConfirmDialog
        open={confirmDiscard}
        title="Discard your edits in this tab?"
        confirmLabel="Discard my edits"
        onConfirm={() => {
          setConfirmDiscard(false);
          onTakeTheirs();
        }}
        onCancel={cancelDiscard}
      >
        <p>The version saved from the other tab or device replaces what is shown here.</p>
        <p className="font-medium text-gray-800">Your unsaved edits in this tab will be lost.</p>
      </ConfirmDialog>
    </>
  );
}

/** Offers edits that an earlier tab or visit could not save. */
export function RecoveryDialog({
  recovery,
  busy,
  error,
  onRestore,
  onDiscard,
}: {
  recovery: Recovery;
  busy: boolean;
  error: string | null;
  onRestore: () => void;
  onDiscard: () => void;
}) {
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const cancelDiscard = useCallback(() => setConfirmDiscard(false), []);
  const name = <strong className="text-gray-900">{recovery.resumeName}</strong>;

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-gray-900/40" aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="recovery-title"
        className="relative w-full max-w-lg bg-white rounded-xl shadow-xl border border-gray-200 p-6 space-y-4"
      >
        <h2 id="recovery-title" className="text-lg font-semibold text-gray-900">
          Unsaved changes found
        </h2>
        <div className="text-sm text-gray-600 space-y-2">
          <p>
            Edits to {name} from {timeAgo(recovery.editedAt)} were never saved to your account (the page was closed,
            lost its connection or its session first). They are still in this browser.
          </p>
          {recovery.kind === 'newer' && (
            <p className="font-medium text-amber-800">
              This resume has been saved from somewhere else since then. Restoring your edits replaces that newer
              version.
            </p>
          )}
          {recovery.kind === 'deleted' && (
            <p className="font-medium text-amber-800">
              That resume has since been deleted. Restoring saves your edits as a new resume.
            </p>
          )}
          {error && <p className="text-red-700">{error}</p>}
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => setConfirmDiscard(true)}
            className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700 font-medium hover:bg-gray-50 transition-colors disabled:opacity-50"
          >
            Discard them
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onRestore}
            autoFocus
            className="px-4 py-2 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700 transition-colors disabled:opacity-50"
          >
            {busy ? 'Restoring…' : recovery.kind === 'deleted' ? 'Save as new resume' : 'Restore my changes'}
          </button>
        </div>
      </div>
      <ConfirmDialog
        open={confirmDiscard}
        title="Discard the unsaved changes?"
        confirmLabel="Discard"
        onConfirm={() => {
          setConfirmDiscard(false);
          onDiscard();
        }}
        onCancel={cancelDiscard}
      >
        <p>The edits found in this browser will be deleted and the saved version opened.</p>
        <p className="font-medium text-gray-800">This can&apos;t be undone.</p>
      </ConfirmDialog>
    </div>
  );
}

/** Fills the builder area while the resume loads, or explains why it couldn't. */
export function LoadPanel({ phase, onRetry }: { phase: SyncPhase; onRetry: () => void }) {
  if (phase.phase === 'load-error') {
    const signedOut = /session has ended/i.test(phase.message);
    return (
      <div className="max-w-lg mx-auto mt-24 bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center space-y-4">
        <HiExclamation className="w-10 h-10 mx-auto text-amber-500" aria-hidden="true" />
        <h2 className="text-lg font-semibold text-gray-900">Your resume couldn&apos;t be loaded</h2>
        <p className="text-sm text-gray-600">{phase.message}</p>
        <p className="text-xs text-gray-500">Nothing has been changed or lost. Editing is paused until it loads.</p>
        <div className="flex justify-center gap-3">
          {signedOut ? (
            <Link href="/login" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700">
              Sign in
            </Link>
          ) : (
            <button
              type="button"
              onClick={onRetry}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700"
            >
              <HiRefresh className="w-4 h-4" aria-hidden="true" />
              Try again
            </button>
          )}
        </div>
      </div>
    );
  }
  return (
    <div className="mt-24 text-center text-sm text-gray-500" role="status">
      Loading your resume…
    </div>
  );
}

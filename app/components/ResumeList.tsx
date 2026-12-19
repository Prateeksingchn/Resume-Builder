'use client';

/*
 * Profile page → Resume history: the signed-in user's saved resumes, with Open, Rename,
 * Duplicate and Delete for each, and "New resume". Talks to the /api/resumes routes.
 *
 * Opening (or creating) a resume makes it the active one and goes to the builder, which
 * always loads the active resume (app/lib/useResumeSync.ts).
 */
import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { MdAdd, MdCheckCircle, MdContentCopy, MdEdit, MdInfo, MdOpenInNew } from 'react-icons/md';
import { HiDocumentText } from 'react-icons/hi';
import ConfirmDeleteButton from './ui/ConfirmDeleteButton';
import { DEFAULT_RESUME_NAME, MAX_RESUME_NAME_LENGTH, type ResumeSummary } from '../lib/resumeDocument';

const inputClass =
  'w-full px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-lg focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all duration-200';
const rowButton =
  'flex items-center gap-1 px-2.5 py-1.5 text-sm text-gray-600 hover:bg-gray-100 rounded-lg disabled:opacity-50 disabled:hover:bg-transparent';
const primaryButton =
  'flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:hover:bg-blue-600';

class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
  }
}

async function api<T = any>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      ...init,
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      credentials: 'same-origin',
    });
  } catch {
    throw new ApiError(0, 'Could not reach the server. Check your connection and try again.');
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      res.status === 401
        ? 'Your session has ended. Sign in again to manage your resumes.'
        : res.status === 404
          ? 'That resume no longer exists. It may have been deleted in another tab.'
          : body?.error || `Something went wrong (${res.status}). Please try again.`;
    throw new ApiError(res.status, message);
  }
  return body as T;
}

/** "just now", "5 minutes ago", "3 days ago", then a date. */
function updatedLabel(iso: string) {
  const ms = Date.now() - new Date(iso).getTime();
  const min = Math.floor(ms / 60_000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} minute${min === 1 ? '' : 's'} ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d} day${d === 1 ? '' : 's'} ago`;
  return new Date(iso).toLocaleDateString('en-US', { dateStyle: 'medium' });
}

/** "Untitled resume", or "Untitled resume 2", 3… when that name is taken. */
function nextUntitledName(resumes: ResumeSummary[]) {
  const taken = new Set(resumes.map((r) => r.name));
  if (!taken.has(DEFAULT_RESUME_NAME)) return DEFAULT_RESUME_NAME;
  let n = 2;
  while (taken.has(`${DEFAULT_RESUME_NAME} ${n}`)) n++;
  return `${DEFAULT_RESUME_NAME} ${n}`;
}

/**
 * The one open/new/rename/duplicate action running, if any: those buttons are disabled
 * meanwhile. Deletes are independent of it (ConfirmDeleteButton can't be disabled, so a
 * confirmed delete must never be ignored): each deleting row tracks itself.
 */
type Busy = { id: string | 'new'; action: 'open' | 'rename' | 'duplicate' | 'new' } | null;

export default function ResumeList({ initialResumes }: { initialResumes: ResumeSummary[] }) {
  const router = useRouter();
  const [resumes, setResumes] = useState(initialResumes);
  const [busy, setBusyState] = useState<Busy>(null);
  // Also kept in a ref: a fast double click must not start a second action before re-render.
  const busyRef = useRef<Busy>(null);
  const setBusy = (b: Busy) => {
    busyRef.current = b;
    setBusyState(b);
  };
  const [deletingIds, setDeletingIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const renameInputRef = useRef<HTMLInputElement>(null);
  const renameTriggerRef = useRef<Record<string, HTMLButtonElement | null>>({});

  // Relative times ("5 minutes ago") are rendered after mount and refreshed each minute,
  // so the server-rendered HTML never disagrees with the browser's clock.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  // Actions stay disabled until this list is interactive (hydrated): before that a click
  // would silently do nothing.
  const mounted = now !== null;
  const locked = !!busy || !mounted;

  useEffect(() => {
    if (renamingId) renameInputRef.current?.select();
  }, [renamingId]);

  // After a rename closes, focus returns to that row's Rename button (as ConfirmDeleteButton
  // does for its trigger), once the button is enabled again: focus() is ignored while disabled.
  const focusAfterRenameRef = useRef<string | null>(null);
  useEffect(() => {
    const id = focusAfterRenameRef.current;
    if (!id || renamingId || busy) return;
    focusAfterRenameRef.current = null;
    renameTriggerRef.current[id]?.focus();
  }, [renamingId, busy]);

  // Re-reading the list runs in the background after an action. Every local change bumps
  // listVersion, and a refresh only applies if nothing changed while it was in flight, so a
  // slow refresh can never bring back a row that was just deleted.
  const listVersion = useRef(0);
  const updateList = (fn: (list: ResumeSummary[]) => ResumeSummary[]) => {
    listVersion.current++;
    setResumes(fn);
  };
  const refresh = () => {
    const version = ++listVersion.current;
    api<{ resumes: ResumeSummary[] }>('/api/resumes')
      .then(({ resumes: fresh }) => {
        if (version === listVersion.current) setResumes(fresh);
      })
      .catch(() => {
        /* the list on screen stays; the next action refreshes again */
      });
  };

  const showError = (err: unknown) => {
    setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    // After a 404 (or any server-side failure) the list may be stale; offline/401 it can't help.
    if (!(err instanceof ApiError && (err.status === 0 || err.status === 401))) refresh();
  };

  /** Runs one open/new/rename/duplicate action; on failure shows why and re-reads the list. */
  const run = async (next: Busy, fn: () => Promise<void>, keepBusy = false) => {
    if (busyRef.current) return;
    setBusy(next);
    setError(null);
    try {
      await fn();
      if (!keepBusy) setBusy(null);
    } catch (err) {
      setBusy(null);
      showError(err);
    }
  };

  // Open/New navigate away, so they stay "busy" until the builder replaces this page.
  const open = (r: ResumeSummary) =>
    run(
      { id: r.id, action: 'open' },
      async () => {
        await api(`/api/resumes/${encodeURIComponent(r.id)}/activate`, { method: 'POST' });
        router.push('/');
      },
      true
    );

  const createNew = () =>
    run(
      { id: 'new', action: 'new' },
      async () => {
        const { resume } = await api<{ resume: ResumeSummary }>('/api/resumes', {
          method: 'POST',
          body: JSON.stringify({ name: nextUntitledName(resumes) }),
        });
        await api(`/api/resumes/${encodeURIComponent(resume.id)}/activate`, { method: 'POST' });
        router.push('/');
      },
      true
    );

  const duplicate = (r: ResumeSummary) =>
    run({ id: r.id, action: 'duplicate' }, async () => {
      const { resume } = await api<{ resume: ResumeSummary }>(`/api/resumes/${encodeURIComponent(r.id)}/duplicate`, {
        method: 'POST',
        body: '{}',
      });
      // Newest first, like the list API.
      const copy: ResumeSummary = { id: resume.id, name: resume.name, createdAt: resume.createdAt, updatedAt: resume.updatedAt, isActive: false };
      updateList((list) => [copy, ...list.filter((x) => x.id !== copy.id)]);
      refresh();
    });

  const remove = async (r: ResumeSummary) => {
    if (deletingIds.includes(r.id)) return;
    setDeletingIds((ids) => [...ids, r.id]);
    setError(null);
    try {
      await api(`/api/resumes/${encodeURIComponent(r.id)}`, { method: 'DELETE' });
      updateList((list) => list.filter((x) => x.id !== r.id));
      refresh(); // e.g. the active badge, if this was the active resume
    } catch (err) {
      showError(err);
    } finally {
      setDeletingIds((ids) => ids.filter((id) => id !== r.id));
    }
  };

  const startRename = (r: ResumeSummary) => {
    setError(null);
    setRenamingId(r.id);
    setDraftName(r.name);
  };
  const cancelRename = () => {
    const id = renamingId;
    setRenamingId(null);
    // Back to the Rename button, like ConfirmDeleteButton returns focus to its trigger.
    focusAfterRenameRef.current = id;
  };
  const saveRename = (r: ResumeSummary) => {
    const name = draftName.replace(/\s+/g, ' ').trim();
    if (!name) return;
    if (name === r.name) return cancelRename();
    return run({ id: r.id, action: 'rename' }, async () => {
      const { resume } = await api<{ resume: ResumeSummary }>(`/api/resumes/${encodeURIComponent(r.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ name }),
      });
      updateList((list) => list.map((x) => (x.id === r.id ? { ...x, name: resume.name, updatedAt: resume.updatedAt } : x)));
      cancelRename();
    });
  };

  const newButton = (
    <button type="button" onClick={createNew} disabled={locked} className={primaryButton}>
      <MdAdd className="w-5 h-5" aria-hidden="true" />
      {busy?.action === 'new' ? 'Creating…' : 'New resume'}
    </button>
  );

  return (
    <div>
      {error && (
        <div role="alert" className="mb-4 border rounded-lg p-3 text-sm bg-red-50 border-red-200 text-red-800">
          {error}
        </div>
      )}

      {resumes.length === 0 ? (
        <div className="flex flex-col items-center text-center border border-dashed border-gray-300 rounded-lg px-6 py-10">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-gray-100 text-gray-500">
            <HiDocumentText className="h-5 w-5" aria-hidden="true" />
          </span>
          <p className="mt-3 font-medium text-gray-900">No saved resumes yet</p>
          <p className="mt-1 mb-4 max-w-sm text-sm text-gray-500">
            Start a blank resume, or open the builder: the resume you build there is saved to your account.
          </p>
          {newButton}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <p className="flex items-center gap-2 text-sm text-gray-500">
              <MdInfo className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
              The builder opens the active resume.
            </p>
            {newButton}
          </div>

          <ul className="space-y-3">
            {resumes.map((r) => {
              const isBusy = busy?.id === r.id;
              const deleting = deletingIds.includes(r.id);
              const renaming = renamingId === r.id;
              return (
                <li key={r.id} className="border border-gray-200 rounded-xl p-4">
                  {renaming ? (
                    <form
                      className="flex flex-wrap items-center gap-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        void saveRename(r);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') cancelRename();
                      }}
                    >
                      <label htmlFor={`rename-${r.id}`} className="sr-only">
                        New name for {r.name}
                      </label>
                      <input
                        ref={renameInputRef}
                        id={`rename-${r.id}`}
                        value={draftName}
                        onChange={(e) => setDraftName(e.target.value)}
                        maxLength={MAX_RESUME_NAME_LENGTH}
                        disabled={isBusy}
                        className={`${inputClass} flex-1 min-w-[12rem]`}
                      />
                      <button
                        type="submit"
                        disabled={isBusy || draftName.trim() === ''}
                        className="px-2.5 py-1 rounded-md bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:hover:bg-blue-600"
                      >
                        {isBusy ? 'Saving…' : 'Save'}
                      </button>
                      <button
                        type="button"
                        onClick={cancelRename}
                        disabled={isBusy}
                        className="px-2.5 py-1 rounded-md border border-gray-300 text-gray-700 text-sm font-medium hover:bg-gray-50 transition-colors disabled:opacity-50"
                      >
                        Cancel
                      </button>
                    </form>
                  ) : (
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="min-w-[12rem] flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-gray-900 break-words">{r.name}</span>
                          {r.isActive && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-xs font-medium bg-blue-50 text-blue-700 border-blue-200">
                              <MdCheckCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              Active
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-gray-400">
                          Updated{' '}
                          <time dateTime={r.updatedAt} title={new Date(r.updatedAt).toLocaleString()} suppressHydrationWarning>
                            {now === null ? new Date(r.updatedAt).toLocaleDateString('en-US', { dateStyle: 'medium', timeZone: 'UTC' }) : updatedLabel(r.updatedAt)}
                          </time>
                        </p>
                      </div>

                      <div className="ml-auto flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => open(r)}
                          disabled={locked || deleting}
                          title={`Open ${r.name} in the builder`}
                          className={rowButton}
                        >
                          <MdOpenInNew className="w-4 h-4" aria-hidden="true" />
                          {isBusy && busy?.action === 'open' ? 'Opening…' : 'Open'}
                        </button>
                        <button
                          type="button"
                          ref={(el) => {
                            renameTriggerRef.current[r.id] = el;
                          }}
                          onClick={() => startRename(r)}
                          disabled={locked || deleting}
                          title={`Rename ${r.name}`}
                          className={rowButton}
                        >
                          <MdEdit className="w-4 h-4" aria-hidden="true" />
                          Rename
                        </button>
                        <button
                          type="button"
                          onClick={() => duplicate(r)}
                          disabled={locked || deleting}
                          title={`Duplicate ${r.name}`}
                          className={rowButton}
                        >
                          <MdContentCopy className="w-4 h-4" aria-hidden="true" />
                          {isBusy && busy?.action === 'duplicate' ? 'Duplicating…' : 'Duplicate'}
                        </button>
                        {deleting ? (
                          <span className="px-2.5 py-1.5 text-sm text-gray-500" role="status">
                            Deleting…
                          </span>
                        ) : (
                          // Not while this very resume is being opened in the builder.
                          !(isBusy && busy?.action === 'open') && (
                            <ConfirmDeleteButton itemLabel={`“${r.name}”`} onConfirm={() => void remove(r)} />
                          )
                        )}
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}

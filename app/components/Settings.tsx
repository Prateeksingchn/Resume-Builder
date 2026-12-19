'use client';

import React, { useEffect, useRef, useState } from 'react';
import { MdCheckCircle, MdError, MdHelpOutline, MdInfo, MdLock, MdRefresh, MdEdit, MdVisibility, MdVisibilityOff, MdWarning } from 'react-icons/md';
import { AI_PROVIDERS, article, checkKeyFormat, getProvider, maskKey, type ValidationResult } from '../lib/aiProviders';
import {
  API_KEYS_STORAGE_KEY,
  loadKeys,
  saveKeys,
  statusFromOutcome,
  validateKey,
  type KeyStatus,
  type StoredKeys,
} from '../lib/apiKeys';
import ConfirmDeleteButton from './ui/ConfirmDeleteButton';

const inputClass =
  'w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all duration-200';

const STATUS_BADGE: Record<KeyStatus, { label: string; className: string; Icon: typeof MdCheckCircle }> = {
  valid: { label: 'Valid', className: 'bg-green-50 text-green-700 border-green-200', Icon: MdCheckCircle },
  invalid: { label: 'Invalid', className: 'bg-red-50 text-red-700 border-red-200', Icon: MdError },
  unconfirmed: { label: "Couldn't check", className: 'bg-amber-50 text-amber-800 border-amber-200', Icon: MdWarning },
  untested: { label: 'Not yet tested', className: 'bg-gray-50 text-gray-600 border-gray-200', Icon: MdHelpOutline },
};

function StatusBadge({ status }: { status: KeyStatus }) {
  const { label, className, Icon } = STATUS_BADGE[status];
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-xs font-medium ${className}`}>
      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
      {label}
    </span>
  );
}

/** Result box under the form: green for valid, red for a rejected/malformed key, amber otherwise. */
function ResultMessage({ result }: { result: ValidationResult }) {
  const status = statusFromOutcome(result.outcome);
  const style =
    status === 'valid'
      ? 'bg-green-50 border-green-200 text-green-800'
      : status === 'invalid'
      ? 'bg-red-50 border-red-200 text-red-800'
      : 'bg-amber-50 border-amber-200 text-amber-900';
  const title =
    result.outcome === 'valid'
      ? 'Key works'
      : result.outcome === 'invalid_format'
      ? 'Wrong key format'
      : result.outcome === 'rejected'
      ? 'Key rejected by the provider'
      : result.outcome === 'rate_limited'
      ? 'Rate-limited: try again shortly'
      : result.outcome === 'network_error'
      ? 'Network problem'
      : 'Provider problem';
  return (
    <div role="status" className={`border rounded-lg p-3 text-sm ${style}`}>
      <p className="font-medium">{title}</p>
      <p className="mt-0.5 break-words">{result.message}</p>
    </div>
  );
}

export default function Settings() {
  const [keys, setKeys] = useState<StoredKeys>({});
  const [hydrated, setHydrated] = useState(false);

  const [providerId, setProviderId] = useState(AI_PROVIDERS[0].id);
  const [keyInput, setKeyInput] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [result, setResult] = useState<ValidationResult | null>(null);
  const [busy, setBusy] = useState(false);
  // Provider ids whose saved key is being re-tested from the list.
  const [testing, setTesting] = useState<string[]>([]);
  const keyInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const saved = loadKeys();
    setKeys(saved);
    // Start the form on a provider that has no key yet (if any), so it reads "Add a key".
    const firstFree = AI_PROVIDERS.find((p) => !saved[p.id]);
    if (firstFree) setProviderId(firstFree.id);
    setHydrated(true);
    // Keep other open tabs of the app in step.
    const onStorage = (e: StorageEvent) => {
      if (e.key === API_KEYS_STORAGE_KEY || e.key === null) setKeys(loadKeys());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const update = (fn: (prev: StoredKeys) => StoredKeys) => {
    setKeys((prev) => {
      const next = fn(prev);
      saveKeys(next);
      return next;
    });
  };

  const provider = getProvider(providerId)!;
  const trimmed = keyInput.trim();
  const format = trimmed === '' ? null : checkKeyFormat(provider, trimmed);
  const formatOk = format?.ok === true;
  const existing = keys[providerId];

  const resetForm = () => {
    setKeyInput('');
    setShowKey(false);
  };

  const handleValidateAndSave = async () => {
    // The format check runs first; a malformed key never leaves the browser.
    const check = checkKeyFormat(provider, trimmed);
    if (!check.ok) {
      setResult({ valid: false, outcome: 'invalid_format', message: check.message });
      return;
    }
    setBusy(true);
    setResult(null);
    const res = await validateKey(provider.id, trimmed);
    setBusy(false);
    setResult(res);
    // Only a key the provider accepted is saved here. A rejected key stays in the box to fix;
    // after a network/provider/rate-limit failure the user can still choose "Save without testing".
    if (res.valid) {
      update((prev) => ({
        ...prev,
        [provider.id]: { key: trimmed, status: 'valid', message: res.message, checkedAt: new Date().toISOString() },
      }));
      resetForm();
    }
  };

  const handleSaveUntested = () => {
    if (!formatOk) return;
    update((prev) => ({ ...prev, [provider.id]: { key: trimmed, status: 'untested' } }));
    setResult(null);
    resetForm();
  };

  const retest = async (id: string) => {
    const saved = keys[id];
    if (!saved) return;
    setTesting((t) => [...t, id]);
    const res = await validateKey(id, saved.key);
    setTesting((t) => t.filter((x) => x !== id));
    update((prev) =>
      // Skip if the key was removed or replaced while the check was running.
      prev[id]?.key === saved.key
        ? { ...prev, [id]: { ...prev[id], status: statusFromOutcome(res.outcome), message: res.message, checkedAt: new Date().toISOString() } }
        : prev
    );
  };

  const startReplace = (id: string) => {
    setProviderId(id);
    setResult(null);
    resetForm();
    keyInputRef.current?.focus();
    keyInputRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  };

  const remove = (id: string) => {
    update((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const savedIds = AI_PROVIDERS.map((p) => p.id).filter((id) => keys[id]);

  return (
    <div>
      <div className="border-b pb-4 mb-6">
        <h2 className="text-lg font-semibold text-gray-900">Settings</h2>
        <p className="text-sm text-gray-500 mt-1">AI provider API keys, for AI features that use your own account</p>
      </div>

      {/* Where keys live */}
      <div className="bg-blue-50 border border-blue-100 rounded-lg p-4 flex gap-3 mb-6">
        <MdLock className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" aria-hidden="true" />
        <div className="text-sm text-blue-800 space-y-1">
          <p className="font-medium">Your keys stay in this browser</p>
          <p>
            Keys are saved only in this browser on this device. They are never stored on a server
            and won&apos;t sync to your other devices or browsers. When you click Validate, the key
            is passed through this app once to check it with the provider, and is not kept.
            Clearing your browser data removes them.
          </p>
        </div>
      </div>

      {/* Add / replace a key */}
      <div className="border border-gray-200 rounded-xl p-6 space-y-5">
        <h3 className="font-medium text-gray-900">{existing ? `Replace your ${provider.name} key` : 'Add a key'}</h3>

        <div className="space-y-1.5">
          <label htmlFor="ai-provider" className="block text-sm font-medium text-gray-700">
            Provider
          </label>
          <select
            id="ai-provider"
            value={providerId}
            onChange={(e) => {
              setProviderId(e.target.value);
              setResult(null);
            }}
            className={inputClass}
          >
            {AI_PROVIDERS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {keys[p.id] ? ' (saved)' : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between">
            <label htmlFor="ai-key" className="block text-sm font-medium text-gray-700">
              API key
            </label>
            <a href={provider.keysUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-600 hover:underline">
              Get {article(provider.name)} {provider.name} key
            </a>
          </div>
          <div className="relative">
            <input
              ref={keyInputRef}
              id="ai-key"
              type={showKey ? 'text' : 'password'}
              value={keyInput}
              onChange={(e) => {
                setKeyInput(e.target.value);
                setResult(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && formatOk && !busy) handleValidateAndSave();
              }}
              placeholder={provider.keyPlaceholder}
              autoComplete="off"
              spellCheck={false}
              aria-invalid={format !== null && !format.ok}
              aria-describedby="ai-key-format"
              className={`${inputClass} pr-11 font-mono text-sm`}
            />
            <button
              type="button"
              onClick={() => setShowKey((s) => !s)}
              aria-label={showKey ? 'Hide key' : 'Show key'}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-gray-400 hover:text-gray-600 rounded"
            >
              {showKey ? <MdVisibilityOff className="w-5 h-5" /> : <MdVisibility className="w-5 h-5" />}
            </button>
          </div>
          <p id="ai-key-format" className="text-xs min-h-[1rem]" aria-live="polite">
            {format === null ? (
              <span className="text-gray-500">{provider.keyFormatHint}</span>
            ) : format.ok ? (
              <span className="text-green-700">Format looks right. Click Validate to check it with {provider.name}.</span>
            ) : (
              <span className="text-red-600">{format.message}</span>
            )}
          </p>
          {existing && (
            <p className="text-xs text-gray-500">
              Saving replaces your saved {provider.name} key <span className="font-mono">{maskKey(existing.key)}</span>.
            </p>
          )}
        </div>

        {result && <ResultMessage result={result} />}

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleValidateAndSave}
            disabled={!formatOk || busy || !hydrated}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:hover:bg-blue-600"
          >
            {busy ? 'Validating…' : 'Validate & save'}
          </button>
          <button
            type="button"
            onClick={handleSaveUntested}
            disabled={!formatOk || busy || !hydrated}
            className="px-4 py-2 rounded-lg border border-gray-300 bg-white text-gray-700 font-medium hover:bg-gray-50 transition-colors disabled:opacity-50"
          >
            Save without testing
          </button>
        </div>
      </div>

      {/* Saved keys */}
      <div className="mt-8">
        <h3 className="font-medium text-gray-900 mb-3">Saved keys</h3>
        {!hydrated ? null : savedIds.length === 0 ? (
          <div className="flex gap-2 items-center text-sm text-gray-500 border border-dashed border-gray-300 rounded-lg p-4">
            <MdInfo className="w-4 h-4" aria-hidden="true" />
            No keys saved yet.
          </div>
        ) : (
          <ul className="space-y-3">
            {savedIds.map((id) => {
              const p = getProvider(id)!;
              const k = keys[id];
              const isTesting = testing.includes(id);
              return (
                <li key={id} className="border border-gray-200 rounded-xl p-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-medium text-gray-900">{p.name}</span>
                    <span className="font-mono text-sm text-gray-600" aria-label={`Key ending in ${k.key.slice(-4)}`}>
                      {maskKey(k.key)}
                    </span>
                    {isTesting ? (
                      <span className="text-xs text-gray-500">Testing…</span>
                    ) : (
                      <StatusBadge status={k.status} />
                    )}
                    <div className="ml-auto flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => retest(id)}
                        disabled={isTesting}
                        title={`Test ${p.name} key`}
                        className="flex items-center gap-1 px-2.5 py-1.5 text-sm text-gray-600 hover:bg-gray-100 rounded-lg disabled:opacity-50"
                      >
                        <MdRefresh className="w-4 h-4" aria-hidden="true" />
                        Test
                      </button>
                      <button
                        type="button"
                        onClick={() => startReplace(id)}
                        title={`Replace ${p.name} key`}
                        className="flex items-center gap-1 px-2.5 py-1.5 text-sm text-gray-600 hover:bg-gray-100 rounded-lg"
                      >
                        <MdEdit className="w-4 h-4" aria-hidden="true" />
                        Edit
                      </button>
                      <ConfirmDeleteButton itemLabel={`${p.name} key`} onConfirm={() => remove(id)} />
                    </div>
                  </div>
                  {k.message && !isTesting && k.status !== 'valid' && (
                    <p className={`mt-2 text-sm break-words ${k.status === 'invalid' ? 'text-red-700' : 'text-amber-800'}`}>{k.message}</p>
                  )}
                  {k.checkedAt && !isTesting && (
                    <p className="mt-1 text-xs text-gray-400">Last checked {new Date(k.checkedAt).toLocaleString()}</p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

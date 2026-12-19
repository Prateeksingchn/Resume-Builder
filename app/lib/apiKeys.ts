/**
 * The user's own AI provider keys, kept only in this browser's localStorage under one
 * dedicated entry (API_KEYS_STORAGE_KEY), separate from the resume's own keys in page.tsx.
 * Keys are sent nowhere except this app's own /api/validate-key route, and only when the
 * user asks for a check.
 */
import { getProvider, type ValidationOutcome, type ValidationResult } from './aiProviders';

export const API_KEYS_STORAGE_KEY = 'aiProviderKeys';

/** valid / invalid / not yet tested, plus "couldn't check" when the provider or network failed. */
export type KeyStatus = 'untested' | 'valid' | 'invalid' | 'unconfirmed';

export interface StoredKey {
  key: string;
  status: KeyStatus;
  /** Last check's message (no key material in it). */
  message?: string;
  /** ISO time of the last check. */
  checkedAt?: string;
}

/** One key per provider, keyed by provider id. */
export type StoredKeys = Record<string, StoredKey>;

const STATUSES: KeyStatus[] = ['untested', 'valid', 'invalid', 'unconfirmed'];

export function loadKeys(): StoredKeys {
  try {
    const raw = localStorage.getItem(API_KEYS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw)?.keys;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: StoredKeys = {};
    for (const [id, v] of Object.entries(parsed as Record<string, any>)) {
      if (!getProvider(id) || typeof v?.key !== 'string' || v.key === '') continue;
      out[id] = {
        key: v.key,
        status: STATUSES.includes(v.status) ? v.status : 'untested',
        message: typeof v.message === 'string' ? v.message : undefined,
        checkedAt: typeof v.checkedAt === 'string' ? v.checkedAt : undefined,
      };
    }
    return out;
  } catch {
    return {};
  }
}

export function saveKeys(keys: StoredKeys) {
  if (Object.keys(keys).length === 0) localStorage.removeItem(API_KEYS_STORAGE_KEY);
  else localStorage.setItem(API_KEYS_STORAGE_KEY, JSON.stringify({ version: 1, keys }));
}

export function statusFromOutcome(outcome: ValidationOutcome): KeyStatus {
  if (outcome === 'valid') return 'valid';
  if (outcome === 'rejected' || outcome === 'invalid_format') return 'invalid';
  return 'unconfirmed';
}

/** Ask this app's validation route to test the key against the real provider. */
export async function validateKey(provider: string, apiKey: string): Promise<ValidationResult> {
  try {
    const res = await fetch('/api/validate-key', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider, apiKey }),
      cache: 'no-store',
    });
    const data = (await res.json()) as ValidationResult;
    if (typeof data?.outcome !== 'string') throw new Error('bad response');
    return data;
  } catch {
    return {
      valid: false,
      outcome: 'network_error',
      message: "Couldn't reach the validation service. Check your connection and try again.",
    };
  }
}

/**
 * Registry of AI providers a user can add their own API key for.
 *
 * Plain data, shared by the browser (format check, API keys UI on the Profile page) and the stateless validation
 * route (app/api/validate-key/route.ts). Adding a provider means adding one entry to
 * AI_PROVIDERS: the format check, the API keys UI and the validation route all read from it
 * and contain no per-provider logic.
 *
 * Nothing here touches storage; keys are only ever passed in as arguments.
 */

export interface AiProvider {
  /** Stable id, used as the storage key and in requests to the validation route. */
  id: string;
  /** Shown in the UI. */
  name: string;
  /** Quick client-side shape check. Passing it does not mean the key works. */
  keyPattern: RegExp;
  /** Placeholder / hint for the key input, e.g. "sk-…". Never a real key. */
  keyPlaceholder: string;
  /** Plain-language description of the expected format, used in the format error. */
  keyFormatHint: string;
  /** Where the user can create a key. */
  keysUrl: string;
  /**
   * The cheapest real request that proves a key works: listing models. It costs no tokens and
   * fails with 401 for a bad, revoked or expired key.
   */
  validation: {
    url: string;
    headers: (apiKey: string) => Record<string, string>;
  };
}

export const AI_PROVIDERS: readonly AiProvider[] = [
  {
    id: 'openai',
    name: 'OpenAI',
    // sk-…, sk-proj-…, sk-svcacct-…; but not sk-ant-… (that is an Anthropic key).
    keyPattern: /^sk-(?!ant-)[A-Za-z0-9_-]{20,}$/,
    keyPlaceholder: 'sk-…',
    keyFormatHint: 'OpenAI keys start with "sk-" (for example "sk-proj-…").',
    keysUrl: 'https://platform.openai.com/api-keys',
    validation: {
      url: 'https://api.openai.com/v1/models',
      headers: (apiKey) => ({ Authorization: `Bearer ${apiKey}` }),
    },
  },
  {
    id: 'anthropic',
    name: 'Anthropic',
    keyPattern: /^sk-ant-[A-Za-z0-9_-]{20,}$/,
    keyPlaceholder: 'sk-ant-…',
    keyFormatHint: 'Anthropic keys start with "sk-ant-".',
    keysUrl: 'https://console.anthropic.com/settings/keys',
    validation: {
      url: 'https://api.anthropic.com/v1/models?limit=1',
      headers: (apiKey) => ({ 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' }),
    },
  },
  {
    id: 'groq',
    name: 'Groq',
    keyPattern: /^gsk_[A-Za-z0-9]{20,}$/,
    keyPlaceholder: 'gsk_…',
    keyFormatHint: 'Groq keys start with "gsk_".',
    keysUrl: 'https://console.groq.com/keys',
    validation: {
      url: 'https://api.groq.com/openai/v1/models',
      headers: (apiKey) => ({ Authorization: `Bearer ${apiKey}` }),
    },
  },
];

export function getProvider(id: string): AiProvider | undefined {
  return AI_PROVIDERS.find((p) => p.id === id);
}

/** "a" or "an" before a provider name ("an OpenAI key", "a Groq key"). */
export const article = (word: string) => (/^[AEIOU]/i.test(word) ? 'an' : 'a');

export type FormatCheck = { ok: true } | { ok: false; message: string };

/**
 * Client-side shape check, run before any network call (and again by the validation route).
 * Catches empty input, pasted whitespace/quotes, and a key for a different provider.
 */
export function checkKeyFormat(provider: AiProvider, rawKey: string): FormatCheck {
  const key = rawKey.trim();
  if (key === '') return { ok: false, message: 'Paste a key to check it.' };
  if (/\s/.test(key)) return { ok: false, message: 'The key contains spaces or line breaks. Paste it again without them.' };
  if (/^["'`]|["'`]$/.test(key)) return { ok: false, message: 'Remove the quotation marks around the key.' };
  if (provider.keyPattern.test(key)) return { ok: true };

  const other = AI_PROVIDERS.find((p) => p.id !== provider.id && p.keyPattern.test(key));
  if (other) {
    return {
      ok: false,
      message: `This looks like ${article(other.name)} ${other.name} key, not ${provider.name}. Pick ${other.name} as the provider instead.`,
    };
  }
  return { ok: false, message: `This doesn't look like ${article(provider.name)} ${provider.name} key. ${provider.keyFormatHint}` };
}

/** "••••abcd": only the last 4 characters are ever shown. */
export function maskKey(key: string): string {
  return `••••${key.slice(-4)}`;
}

/** What the validation route answers (and what the UI shows). */
export type ValidationOutcome =
  | 'valid'
  | 'invalid_format' // failed the shape check; the provider was not called
  | 'rejected' // the provider refused the key: wrong, revoked, expired, or lacks permission
  | 'rate_limited' // the provider throttled the check; the key may well be fine
  | 'provider_error' // the provider answered with a server error
  | 'network_error' // could not reach the provider (or the validation route)
  | 'bad_request'; // malformed request to the validation route / unknown provider

export interface ValidationResult {
  valid: boolean;
  outcome: ValidationOutcome;
  message: string;
}

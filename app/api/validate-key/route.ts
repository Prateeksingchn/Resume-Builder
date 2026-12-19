/**
 * POST /api/validate-key  { provider, apiKey }  →  ValidationResult
 *
 * A stateless validation proxy: it makes one cheap request (list models) to the chosen
 * provider with the user's key and reports whether the provider accepted it. Browsers can't
 * call most provider APIs directly (CORS), which is the only reason this route exists.
 *
 * The key is never stored, cached or logged: it lives only in this request's local variables.
 * There is deliberately no console.* call in this file, errors are not logged (a thrown fetch
 * error could carry request details), the provider's error text is scrubbed of the key before
 * it is returned, and every response is marked no-store.
 */
import { NextResponse } from 'next/server';
import {
  checkKeyFormat,
  getProvider,
  type ValidationOutcome,
  type ValidationResult,
} from '../../lib/aiProviders';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const TIMEOUT_MS = 10_000;
const MAX_BODY_BYTES = 4096;

function reply(outcome: ValidationOutcome, message: string, status = 200) {
  const body: ValidationResult = { valid: outcome === 'valid', outcome, message };
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

/** The provider's own error message, if it sent one, with the key removed and length capped. */
async function providerMessage(res: Response, apiKey: string): Promise<string> {
  try {
    const data = await res.json();
    const msg = data?.error?.message ?? data?.message;
    if (typeof msg !== 'string' || msg.trim() === '') return '';
    return msg.split(apiKey).join('[key]').slice(0, 240);
  } catch {
    return '';
  }
}

export async function POST(request: Request) {
  let provider: string | undefined;
  let apiKey: string | undefined;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) return reply('bad_request', 'Request too large.', 413);
    const body = JSON.parse(text);
    provider = typeof body?.provider === 'string' ? body.provider : undefined;
    apiKey = typeof body?.apiKey === 'string' ? body.apiKey.trim() : undefined;
  } catch {
    return reply('bad_request', 'Request body must be JSON: { provider, apiKey }.', 400);
  }

  const def = provider ? getProvider(provider) : undefined;
  if (!def) return reply('bad_request', 'Unknown provider.', 400);
  if (!apiKey) return reply('invalid_format', 'No key was sent.', 400);

  // Same shape check as the browser: a malformed key never reaches the provider.
  const format = checkKeyFormat(def, apiKey);
  if (!format.ok) return reply('invalid_format', format.message);

  let res: Response;
  try {
    res = await fetch(def.validation.url, {
      method: 'GET',
      headers: def.validation.headers(apiKey),
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    const timedOut = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
    return reply(
      'network_error',
      timedOut
        ? `${def.name} didn't answer within ${TIMEOUT_MS / 1000} seconds. Check your connection and try again.`
        : `Couldn't reach ${def.name}. Check your internet connection and try again.`
    );
  }

  if (res.ok) {
    // Drain the body (the model list) without keeping it.
    await res.body?.cancel().catch(() => {});
    return reply('valid', `${def.name} accepted this key.`);
  }

  const detail = await providerMessage(res, apiKey);
  const said = detail ? ` ${def.name} said: "${detail}"` : '';

  if (res.status === 401) {
    return reply(
      'rejected',
      `${def.name} rejected this key (401). It may be mistyped, revoked or expired.${said}`
    );
  }
  if (res.status === 403) {
    return reply(
      'rejected',
      `${def.name} refused this key (403): it doesn't have permission to use the API, or the account is restricted.${said}`
    );
  }
  if (res.status === 429) {
    return reply(
      'rate_limited',
      `${def.name} is rate-limiting requests right now (429), so the key couldn't be confirmed. Wait a minute and try again.${said}`
    );
  }
  if (res.status >= 500) {
    return reply(
      'provider_error',
      `${def.name} had a problem on its side (${res.status}). This doesn't mean your key is wrong; try again later.${said}`
    );
  }
  return reply('provider_error', `${def.name} answered with an unexpected status (${res.status}).${said}`);
}

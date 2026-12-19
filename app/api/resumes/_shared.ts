/**
 * Helpers shared by the /api/resumes routes: who is signed in, JSON replies that are never
 * cached, and size-capped body parsing.
 */
import 'server-only';
import { NextResponse } from 'next/server';
import { auth } from '../../../auth';
import { MAX_RESUME_DOCUMENT_BYTES, checkResumeDocument, type ResumeDocument } from '../../lib/resumeDocument';
import { UserGoneError } from '../../lib/resumeStore';
import { Prisma } from '../../generated/prisma/client';

const NO_STORE = { 'Cache-Control': 'no-store' };

export function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

export const errorReply = (status: number, error: string, extra?: Record<string, unknown>) =>
  json({ error, ...extra }, status);

/** The signed-in user's id, or null. Middleware already turns anonymous API calls into 401s. */
export async function currentUserId(): Promise<string | null> {
  const session = await auth();
  return session?.user?.id ?? null;
}

export class BadRequest extends Error {
  constructor(
    message: string,
    readonly status = 400
  ) {
    super(message);
  }
}

/** Reads a JSON object body, refusing anything larger than a resume can reasonably be. */
export async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  const text = await request.text();
  // Some headroom over the document cap for the other fields (name, revision…).
  if (text.length > MAX_RESUME_DOCUMENT_BYTES + 10_000) throw new BadRequest('Request too large.', 413);
  if (text.trim() === '') return {};
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    throw new BadRequest('Request body must be JSON.');
  }
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new BadRequest('Request body must be a JSON object.');
  }
  return body as Record<string, unknown>;
}

/** Validates a resume document from a request body (when `required`, it must be present). */
export function readDocument(value: unknown, required: boolean): ResumeDocument | null {
  if (value === undefined || value === null) {
    if (required) throw new BadRequest('"data" is required.');
    return null;
  }
  const problem = checkResumeDocument(value);
  if (problem) throw new BadRequest(problem);
  if (JSON.stringify(value).length > MAX_RESUME_DOCUMENT_BYTES) throw new BadRequest('Resume is too large.', 413);
  return value as ResumeDocument;
}

/**
 * Runs a route body for the signed-in user and turns expected failures into JSON errors.
 * Unexpected errors are logged without the request body (it holds personal data).
 */
export async function withUser(handler: (userId: string) => Promise<Response>): Promise<Response> {
  const userId = await currentUserId();
  if (!userId) return errorReply(401, 'Not signed in');
  try {
    return await handler(userId);
  } catch (err) {
    if (err instanceof BadRequest) return errorReply(err.status, err.message);
    // The session names a user row that no longer exists (P2003: a foreign key failed on create).
    if (err instanceof UserGoneError) return errorReply(401, 'Not signed in');
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2003') {
      return errorReply(401, 'Not signed in');
    }
    console.error('[api/resumes]', err instanceof Error ? `${err.name}: ${err.message}` : 'Unknown error');
    return errorReply(500, 'Something went wrong on the server. Please try again.');
  }
}

/** Next.js 15 route params are a promise. */
export type IdParams = { params: Promise<{ id: string }> };

/**
 * Database access for resumes. Every function takes the signed-in user's id and only ever
 * reads or writes that user's rows: a resume id belonging to someone else behaves exactly
 * like one that does not exist.
 *
 * Deleting is a soft delete (deletedAt is set); deleted resumes are invisible to every
 * function here.
 */
import 'server-only';
import { prisma } from './db';
import { Prisma } from '../generated/prisma/client';
import {
  DEFAULT_RESUME_NAME,
  MAX_RESUME_NAME_LENGTH,
  emptyResumeDocument,
  type ResumeDocument,
  type ResumeRecord,
  type ResumeSummary,
} from './resumeDocument';

const summarySelect = { id: true, name: true, createdAt: true, updatedAt: true } as const;
const recordSelect = { ...summarySelect, data: true, revision: true, schemaVersion: true } as const;

type SummaryRow = { id: string; name: string; createdAt: Date; updatedAt: Date };
type RecordRow = SummaryRow & { data: Prisma.JsonValue; revision: number; schemaVersion: number };

const toSummary = (r: SummaryRow, activeId: string | null): ResumeSummary => ({
  id: r.id,
  name: r.name,
  createdAt: r.createdAt.toISOString(),
  updatedAt: r.updatedAt.toISOString(),
  isActive: r.id === activeId,
});

const toRecord = (r: RecordRow, activeId: string | null): ResumeRecord => ({
  ...toSummary(r, activeId),
  // Stored as sent; the builder normalizes it on read, like localStorage data.
  data: r.data as unknown as ResumeDocument,
  revision: r.revision,
  schemaVersion: r.schemaVersion,
});

const asJson = (doc: unknown) => doc as Prisma.InputJsonValue;

const live = (userId: string, id?: string) => ({ userId, deletedAt: null, ...(id ? { id } : {}) });

async function activeIdOf(userId: string, db: Prisma.TransactionClient = prisma) {
  const user = await db.user.findUnique({ where: { id: userId }, select: { activeResumeId: true } });
  return user?.activeResumeId ?? null;
}

export async function listResumes(userId: string): Promise<ResumeSummary[]> {
  const [rows, activeId] = await Promise.all([
    prisma.resume.findMany({ where: live(userId), orderBy: { updatedAt: 'desc' }, select: summarySelect }),
    activeIdOf(userId),
  ]);
  return rows.map((r) => toSummary(r, activeId));
}

export async function getResume(userId: string, id: string): Promise<ResumeRecord | null> {
  const [row, activeId] = await Promise.all([
    prisma.resume.findFirst({ where: live(userId, id), select: recordSelect }),
    activeIdOf(userId),
  ]);
  return row ? toRecord(row, activeId) : null;
}

export async function createResume(
  userId: string,
  input: { name?: string | null; data?: ResumeDocument | null }
): Promise<ResumeRecord> {
  const row = await prisma.resume.create({
    data: { userId, name: input.name || DEFAULT_RESUME_NAME, data: asJson(input.data ?? emptyResumeDocument()) },
    select: recordSelect,
  });
  return toRecord(row, await activeIdOf(userId));
}

/**
 * The resume the builder should open, creating the user's first one if they have none.
 *
 * The active resume if it is still there, else the most recently updated one; whatever is
 * chosen becomes the active resume. With no resumes at all, one is created from `initialData` (the
 * browser's pre-database localStorage resume) or empty.
 *
 * Runs in a transaction holding a per-user advisory lock, so two tabs opening at the same
 * moment can't both create a "first" resume.
 */
export async function openActiveResume(
  userId: string,
  opts: { initialData?: ResumeDocument | null }
): Promise<{ resume: ResumeRecord; created: boolean }> {
  // Fast path, the usual case: the active resume exists. Plain reads, no lock, so tabs
  // opening at once don't queue behind each other.
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { activeResumeId: true } });
  if (!user) throw new UserGoneError();
  if (user.activeResumeId) {
    const row = await prisma.resume.findFirst({ where: live(userId, user.activeResumeId), select: recordSelect });
    if (row) return { resume: toRecord(row, row.id), created: false };
  }

  // Otherwise choose (or create) under the per-user lock.
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'resume-open:' + userId}))`;

    const user = await tx.user.findUnique({ where: { id: userId }, select: { activeResumeId: true } });
    if (!user) throw new UserGoneError();

    let row: RecordRow | null = user.activeResumeId
      ? await tx.resume.findFirst({ where: live(userId, user.activeResumeId), select: recordSelect })
      : null;
    row ??= await tx.resume.findFirst({ where: live(userId), orderBy: { updatedAt: 'desc' }, select: recordSelect });

    let created = false;
    if (!row) {
      row = await tx.resume.create({
        data: {
          userId,
          name: DEFAULT_RESUME_NAME,
          data: asJson(opts.initialData ?? emptyResumeDocument()),
        },
        select: recordSelect,
      });
      created = true;
    }

    if (user.activeResumeId !== row.id) {
      await tx.user.update({ where: { id: userId }, data: { activeResumeId: row.id } });
    }
    return { resume: toRecord(row, row.id), created };
  }, TX_OPTIONS);
}

/**
 * Prisma's defaults (2 s to get a connection, 5 s in all) are tight for a few round trips to
 * a remote database that may be waking from scale-to-zero, or for a request queued behind
 * another on the per-user lock. Exceeding them fails the request with a 500.
 */
const TX_OPTIONS = { maxWait: 10_000, timeout: 20_000 } as const;

/** The user's JWT names a user row that no longer exists. */
export class UserGoneError extends Error {
  constructor() {
    super('User not found');
  }
}

export async function setActiveResume(userId: string, id: string): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const exists = await tx.resume.findFirst({ where: live(userId, id), select: { id: true } });
    if (!exists) return false;
    await tx.user.update({ where: { id: userId }, data: { activeResumeId: id } });
    return true;
  }, TX_OPTIONS);
}

export async function renameResume(userId: string, id: string, name: string): Promise<ResumeSummary | null> {
  const { count } = await prisma.resume.updateMany({ where: live(userId, id), data: { name } });
  if (count === 0) return null;
  const row = await prisma.resume.findFirst({ where: live(userId, id), select: summarySelect });
  return row ? toSummary(row, await activeIdOf(userId)) : null;
}

export type SaveResult =
  | { status: 'saved'; revision: number; updatedAt: string }
  | { status: 'not_found' }
  /** `baseRevision` is no longer current: someone else saved first. Carries what is stored now. */
  | { status: 'conflict'; current: ResumeRecord };

/**
 * Replaces a resume's content, only if it is still at `baseRevision` (optimistic
 * concurrency): the compare and the write are one UPDATE, so of two saves based on the same
 * revision exactly one succeeds and the other gets 'conflict'.
 */
export async function saveResumeData(
  userId: string,
  id: string,
  baseRevision: number,
  data: ResumeDocument
): Promise<SaveResult> {
  const rows = await prisma.$queryRaw<{ revision: number; updated_at: Date }[]>`
    UPDATE "resumes"
       SET "data" = ${JSON.stringify(data)}::jsonb,
           "revision" = "revision" + 1,
           "updated_at" = (now() AT TIME ZONE 'UTC')
     WHERE "id" = ${id} AND "user_id" = ${userId} AND "deleted_at" IS NULL AND "revision" = ${baseRevision}
     RETURNING "revision", "updated_at"`;
  if (rows.length === 1) {
    return { status: 'saved', revision: rows[0].revision, updatedAt: rows[0].updated_at.toISOString() };
  }
  const current = await getResume(userId, id);
  return current ? { status: 'conflict', current } : { status: 'not_found' };
}

export async function duplicateResume(userId: string, id: string, name?: string | null): Promise<ResumeRecord | null> {
  const source = await prisma.resume.findFirst({
    where: live(userId, id),
    select: { name: true, data: true, schemaVersion: true },
  });
  if (!source) return null;
  const copyName = name || `${source.name} (copy)`.slice(0, MAX_RESUME_NAME_LENGTH);
  const row = await prisma.resume.create({
    data: {
      userId,
      name: copyName,
      data: asJson(source.data),
      schemaVersion: source.schemaVersion,
    },
    select: recordSelect,
  });
  return toRecord(row, await activeIdOf(userId));
}

/** Soft delete. If it was the active resume, the user no longer has one set. */
export async function deleteResume(userId: string, id: string): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.resume.updateMany({ where: live(userId, id), data: { deletedAt: new Date() } });
    if (count === 0) return false;
    await tx.user.updateMany({ where: { id: userId, activeResumeId: id }, data: { activeResumeId: null } });
    return true;
  }, TX_OPTIONS);
}

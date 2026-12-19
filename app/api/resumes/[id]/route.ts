/**
 * GET    /api/resumes/:id                      → { resume: ResumeRecord }
 * PATCH  /api/resumes/:id  { name }            → { resume: ResumeSummary }   (rename only)
 * PUT    /api/resumes/:id  { data, revision }  → { revision, updatedAt }     (save content)
 * DELETE /api/resumes/:id                      → { ok: true }                (soft delete)
 *
 * PUT is a conditional save: `revision` is the revision the edits were based on. If the
 * resume has been saved since (another tab or device), nothing is written and the reply is
 * 409 { error, current: ResumeRecord }, so the client can let the user choose; a save is
 * never silently lost or silently overwritten. Missing, deleted or someone else's resume: 404.
 */
import { cleanResumeName } from '../../../lib/resumeDocument';
import { deleteResume, getResume, renameResume, saveResumeData } from '../../../lib/resumeStore';
import { BadRequest, errorReply, json, readDocument, readJsonBody, withUser, type IdParams } from '../_shared';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NOT_FOUND = 'Resume not found';

export async function GET(_request: Request, { params }: IdParams) {
  const { id } = await params;
  return withUser(async (userId) => {
    const resume = await getResume(userId, id);
    return resume ? json({ resume }) : errorReply(404, NOT_FOUND);
  });
}

export async function PATCH(request: Request, { params }: IdParams) {
  const { id } = await params;
  return withUser(async (userId) => {
    const body = await readJsonBody(request);
    const name = cleanResumeName(body.name);
    if (!name) throw new BadRequest('"name" must be a non-empty string.');
    const resume = await renameResume(userId, id, name);
    return resume ? json({ resume }) : errorReply(404, NOT_FOUND);
  });
}

export async function PUT(request: Request, { params }: IdParams) {
  const { id } = await params;
  return withUser(async (userId) => {
    const body = await readJsonBody(request);
    const revision = body.revision;
    if (typeof revision !== 'number' || !Number.isInteger(revision) || revision < 0) {
      throw new BadRequest('"revision" must be the revision the edits are based on.');
    }
    const data = readDocument(body.data, true)!;
    const result = await saveResumeData(userId, id, revision, data);
    if (result.status === 'not_found') return errorReply(404, NOT_FOUND);
    if (result.status === 'conflict') {
      return errorReply(409, 'This resume was changed somewhere else since these edits began.', {
        current: result.current,
      });
    }
    return json({ revision: result.revision, updatedAt: result.updatedAt });
  });
}

export async function DELETE(_request: Request, { params }: IdParams) {
  const { id } = await params;
  return withUser(async (userId) => ((await deleteResume(userId, id)) ? json({ ok: true }) : errorReply(404, NOT_FOUND)));
}

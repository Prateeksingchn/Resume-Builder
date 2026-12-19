/**
 * POST /api/resumes/:id/duplicate  { name? }  →  { resume: ResumeRecord }  (201)
 *
 * Copies the resume's current saved content into a new resume, named "<name> (copy)" unless
 * a name is given. The copy is not made active.
 */
import { cleanResumeName } from '../../../../lib/resumeDocument';
import { duplicateResume } from '../../../../lib/resumeStore';
import { errorReply, json, readJsonBody, withUser, type IdParams } from '../../_shared';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request, { params }: IdParams) {
  const { id } = await params;
  return withUser(async (userId) => {
    const body = await readJsonBody(request);
    const resume = await duplicateResume(userId, id, cleanResumeName(body.name));
    return resume ? json({ resume }, 201) : errorReply(404, 'Resume not found');
  });
}

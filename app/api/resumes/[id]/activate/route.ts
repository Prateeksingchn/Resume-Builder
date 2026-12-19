/**
 * POST /api/resumes/:id/activate  →  { ok: true }
 *
 * Makes this the user's active resume: the one the builder opens next time.
 */
import { setActiveResume } from '../../../../lib/resumeStore';
import { errorReply, json, withUser, type IdParams } from '../../_shared';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(_request: Request, { params }: IdParams) {
  const { id } = await params;
  return withUser(async (userId) =>
    (await setActiveResume(userId, id)) ? json({ ok: true }) : errorReply(404, 'Resume not found')
  );
}

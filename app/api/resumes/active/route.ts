/**
 * The builder's entry point: the resume it should open.
 *
 * POST /api/resumes/active  { initialData?, localOwner? }  →  { userId, resume: ResumeRecord, created }
 *
 * Returns the active resume, else the most recently updated one, and makes it the active
 * resume. A user with no resumes gets one created from `initialData` (the resume this
 * browser kept in localStorage before database storage), so nothing built before is lost.
 * `localOwner` is the user id this browser's localStorage resume was last synced for: the
 * import is skipped when it names someone else, so on a shared browser one account's
 * resume is never copied into another's.
 *
 * POST rather than GET because it may create a resume and changes which one is active.
 */
import { openActiveResume } from '../../../lib/resumeStore';
import { json, readDocument, readJsonBody, withUser } from '../_shared';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function POST(request: Request) {
  return withUser(async (userId) => {
    const body = await readJsonBody(request);
    const localOwner = typeof body.localOwner === 'string' ? body.localOwner : null;
    const initialData = !localOwner || localOwner === userId ? readDocument(body.initialData, false) : null;
    const { resume, created } = await openActiveResume(userId, { initialData });
    return json({ userId, resume, created });
  });
}

/**
 * GET  /api/resumes                    → { resumes: ResumeSummary[] }  (newest first, no data)
 * POST /api/resumes  { name?, data? }  → { resume: ResumeRecord }      (201; empty if no data)
 *
 * Creating a resume does not make it the active one: POST /api/resumes/:id/activate does.
 */
import { cleanResumeName } from '../../lib/resumeDocument';
import { createResume, listResumes } from '../../lib/resumeStore';
import { json, readDocument, readJsonBody, withUser } from './_shared';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function GET() {
  return withUser(async (userId) => json({ resumes: await listResumes(userId) }));
}

export function POST(request: Request) {
  return withUser(async (userId) => {
    const body = await readJsonBody(request);
    const data = readDocument(body.data, false);
    const resume = await createResume(userId, { name: cleanResumeName(body.name), data });
    return json({ resume }, 201);
  });
}

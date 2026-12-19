/*
 * One resume as a single JSON document: the shape stored in Resume.data in the database.
 *
 * It is exactly the set of values the builder keeps in localStorage (one key each) and passes
 * to the PDF (ResumePDFProps), so a document moves between localStorage, the database and the
 * builder without any conversion. Shared by the browser and the API routes.
 */
import type { ResumePDFProps } from '../components/ResumePDF';
import { normalizeAchievements, normalizeExperience, normalizePersonalInfo } from './resume';

export type ResumeDocument = ResumePDFProps;

/** Every top-level key of a ResumeDocument, in the order the builder's localStorage uses. */
export const RESUME_DOCUMENT_KEYS = [
  'personalInfo',
  'profileSummary',
  'education',
  'experience',
  'skills',
  'certifications',
  'projects',
  'achievements',
] as const;

/** Largest serialized document the API accepts (a full resume is a few tens of KB). */
export const MAX_RESUME_DOCUMENT_BYTES = 1_000_000;

export const MAX_RESUME_NAME_LENGTH = 120;
export const DEFAULT_RESUME_NAME = 'Untitled resume';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const arr = (v: unknown): any[] => (Array.isArray(v) ? v : []);

export function emptyResumeDocument(): ResumeDocument {
  return normalizeResumeDocument({});
}

/**
 * Reads a stored document the same way the builder reads localStorage: the same lossless
 * normalizers for personal info, experience and achievements, and other values as they are
 * (with an empty default when missing). Unknown extra top-level keys are kept.
 */
export function normalizeResumeDocument(raw: unknown): ResumeDocument {
  const d = isObj(raw) ? raw : {};
  return {
    ...d,
    personalInfo: normalizePersonalInfo(d.personalInfo),
    profileSummary: typeof d.profileSummary === 'string' ? d.profileSummary : '',
    education: arr(d.education),
    experience: normalizeExperience(d.experience),
    skills: arr(d.skills),
    certifications: arr(d.certifications),
    projects: arr(d.projects),
    achievements: normalizeAchievements(d.achievements),
  };
}

/**
 * Server-side shape check for a document sent by a client. Deliberately loose (the builder's
 * normalizers fill in missing fields when it is read), but it refuses anything that is not
 * an object of the expected top-level types, so garbage can never replace a resume.
 * Returns an error message, or null when the document is acceptable.
 */
export function checkResumeDocument(value: unknown): string | null {
  if (!isObj(value)) return 'Resume data must be a JSON object.';
  if (value.personalInfo !== undefined && !isObj(value.personalInfo)) return 'personalInfo must be an object.';
  if (value.profileSummary !== undefined && typeof value.profileSummary !== 'string') {
    return 'profileSummary must be a string.';
  }
  for (const key of ['education', 'experience', 'skills', 'certifications', 'projects', 'achievements'] as const) {
    if (value[key] !== undefined && !Array.isArray(value[key])) return `${key} must be an array.`;
  }
  return null;
}

/**
 * JSON with object keys sorted, so two equal documents always give the same string.
 * Postgres jsonb does not keep key order, so plain JSON.stringify can't compare a document
 * the server returns with one built in the browser. Like JSON.stringify, undefined values
 * are dropped.
 */
export function stableStringify(value: unknown): string {
  return JSON.stringify(value, (_key, v) => {
    if (!isObj(v)) return v;
    const sorted: Obj = {};
    for (const k of Object.keys(v).sort()) sorted[k] = v[k];
    return sorted;
  });
}

/** Cleans a resume name from a request: trimmed, collapsed whitespace, capped length. */
export function cleanResumeName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const name = value.replace(/\s+/g, ' ').trim();
  if (!name) return null;
  return name.slice(0, MAX_RESUME_NAME_LENGTH);
}

// ---- API shapes ----------------------------------------------------------------------

export interface ResumeSummary {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  /** True for the user's active (last-opened) resume. */
  isActive: boolean;
}

export interface ResumeRecord extends ResumeSummary {
  data: ResumeDocument;
  revision: number;
  schemaVersion: number;
}

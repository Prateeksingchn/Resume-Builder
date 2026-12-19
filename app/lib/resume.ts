/*
 * Shared resume data types, plus the normalizers that read data saved in localStorage.
 *
 * Normalizers are deliberately lossless: every field already on a saved object is kept
 * (spread first), and only missing or wrongly-typed fields get a default.
 */

/** A named project inside one job, with its own bullet list (spec's `.subproject`). */
export interface SubProject {
  id: string;
  name: string;
  /** Bullets, one per line. */
  description: string;
}

export interface ExperienceEntry {
  id: string;
  company: string;
  position: string;
  location: string;
  /** "full-time" | "part-time" | "contract" | "internship", or "" if not chosen. Kept with the
   *  entry; the resume layout (spec 5.1) has no place for it, so the PDF does not print it. */
  employmentType: string;
  startDate: string;
  /** "YYYY-MM"; ignored (and kept empty) while `current` is true. */
  endDate: string;
  /** "I currently work here": the PDF prints "Present" as the end date. */
  current: boolean;
  /** The entry's own bullets, one per line. Used alone by simple entries. */
  description: string;
  /** Optional sub-projects, rendered after the entry's own bullets. Empty for most entries. */
  subProjects: SubProject[];
}

export interface Achievement {
  id: string;
  /** e.g. "1st place, National Hackathon" or "AIR 512, GATE CS". */
  title: string;
  /** Awarding body, organizer or exam board. */
  issuer: string;
  /** "YYYY-MM", as from <input type="month">. */
  date: string;
  /** Optional short detail, e.g. "Top 1% of 40,000 participants". */
  details: string;
  url: string;
}

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v));

let idCounter = 0;
/** Unique id for new items (Date.now() alone collides when two are made in one millisecond). */
export const newId = () => `${Date.now().toString(36)}-${(idCounter++).toString(36)}`;

/**
 * Reads saved experience. Old entries have only a flat `description`: it is kept as the
 * entry's own bullets and the entry gets `subProjects: []`, so nothing is lost or moved.
 */
export function normalizeExperience(raw: unknown): ExperienceEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isObj).map((e) => ({
    ...e,
    id: str(e.id) || newId(),
    company: str(e.company),
    position: str(e.position),
    location: str(e.location),
    employmentType: str(e.employmentType),
    startDate: str(e.startDate),
    endDate: str(e.endDate),
    // Saves from before the checkbox existed: a start date with no end date was how
    // "current job" was entered (and the PDF printed "Present"), so keep that meaning.
    current: typeof e.current === 'boolean' ? e.current : !!str(e.startDate) && !str(e.endDate),
    description: str(e.description),
    subProjects: Array.isArray(e.subProjects)
      ? e.subProjects.filter(isObj).map((s) => ({
          ...s,
          id: str(s.id) || newId(),
          name: str(s.name),
          description: str(s.description),
        }))
      : [],
  }));
}

export function normalizeAchievements(raw: unknown): Achievement[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isObj).map((a) => ({
    ...a,
    id: str(a.id) || newId(),
    title: str(a.title),
    issuer: str(a.issuer),
    date: str(a.date),
    details: str(a.details),
    url: str(a.url),
  }));
}

// ---- "Is there anything to print?" --------------------------------------------------
// A just-added entry is all blanks; it must not print a section heading or move the progress
// bar until something is typed into it.

const filled = (...values: unknown[]) => values.some((v) => typeof v === 'string' && v.trim() !== '');

/** Choices with a default (employment type, "currently working here") do not count. */
export const experienceHasContent = (e: ExperienceEntry) =>
  filled(e.company, e.position, e.location, e.startDate, e.endDate, e.description) ||
  (e.subProjects || []).some((s) => filled(s.name, s.description));

/** For the other list sections, whose entries are flat objects of strings (plus an id). */
export const entryHasContent = (entry: Record<string, unknown>) =>
  Object.entries(entry).some(([key, value]) => key !== 'id' && filled(value));

// ---- Personal info and the header tagline --------------------------------------------

export interface PersonalInfoData {
  name: string;
  /** The header tagline as short tags, in print order (e.g. "Backend Engineer", "Go"). */
  taglineTags: string[];
  /**
   * Legacy free-text tagline. No longer edited directly: kept equal to
   * taglineText(taglineTags) so older saves and builds still read a correct value.
   */
  designation: string;
  email: string;
  phone: string;
  location: string;
  portfolio: string;
  github: string;
  twitter: string;
  linkedin: string;
}

/** Separator between tagline tags, in the PDF header and in the legacy `designation` field. */
export const TAGLINE_SEPARATOR = ' • ';

export const taglineText = (tags: string[]) =>
  tags.map((t) => t.trim()).filter(Boolean).join(TAGLINE_SEPARATOR);

export const emptyPersonalInfo = (): PersonalInfoData => ({
  name: '',
  taglineTags: [],
  designation: '',
  email: '',
  phone: '',
  location: '',
  portfolio: '',
  github: '',
  twitter: '',
  linkedin: '',
});

/**
 * Reads saved personal info. Saves from before tag lists have only the free-text
 * `designation`: the whole string becomes a single tag, never split (splitting on commas or
 * bullets would guess wrong for values like "Engineer, Payments"). A save that already has
 * `taglineTags` keeps them as they are.
 */
export function normalizePersonalInfo(raw: unknown): PersonalInfoData {
  const p = isObj(raw) ? raw : {};
  const legacy = str(p.designation);
  const taglineTags = Array.isArray(p.taglineTags)
    ? p.taglineTags.map(str).map((t) => t.trim()).filter(Boolean)
    : legacy.trim()
      ? [legacy.trim()]
      : [];
  return {
    ...p,
    name: str(p.name),
    taglineTags,
    designation: Array.isArray(p.taglineTags) ? taglineText(taglineTags) : legacy,
    email: str(p.email),
    phone: str(p.phone),
    location: str(p.location),
    portfolio: str(p.portfolio),
    github: str(p.github),
    twitter: str(p.twitter),
    linkedin: str(p.linkedin),
  };
}

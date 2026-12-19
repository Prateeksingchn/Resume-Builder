import React from 'react';
import { Document, Page, View, Text, Link, StyleSheet, Font } from '@react-pdf/renderer';
import {
  entryHasContent,
  experienceHasContent,
  taglineText,
  type Achievement,
  type ExperienceEntry,
  type PersonalInfoData,
} from '../lib/resume';

/*
 * PDF version of the resume. Values come from section 5.1 ("Reference CSS") of
 * Resume_Tailoring_Prompt.md, in pt (react-pdf's default unit) and mm.
 *
 * CSS collapses adjacent vertical margins; react-pdf (flexbox) does not. So instead of
 * copying margin-top AND margin-bottom onto each element (which would double gaps),
 * each block below gets a single gap equal to the space the reference CSS actually
 * produces after collapsing: max(previous margin-bottom, own margin-top). The resulting
 * gaps are listed in GAP.
 *
 * Page breaks (a resume can run to 2+ pages; react-pdf paginates automatically):
 * - The body is a flat list of unsplittable blocks (a bullet, a job's title rows, a section
 *   heading, ...). A block marked keepWithNext is glued to the next one in a single
 *   wrap={false} group, so a section heading, a job's title rows and a sub-project heading
 *   always land on the same page as the first line of content under them. (minPresenceAhead
 *   was tried first and did not reliably prevent stranded headings.)
 * - The gap above a group is applied as the previous group's marginBottom, never as its own
 *   marginTop: react-pdf keeps a marginTop when the element moves to a new page, which pushed
 *   page 2's first line 1-2mm below the 11mm top margin. A marginBottom left at the foot of a
 *   page is just blank space there.
 */

// ---- Fonts --------------------------------------------------------------------------

let fontsRegisteredFrom: string | null = null;

/**
 * Registers Inter from `/public/fonts`. Used by both the live preview and the download.
 * `baseUrl` is e.g. `${window.location.origin}/fonts`, or a filesystem dir in scripts.
 */
export function registerResumeFonts(baseUrl: string) {
  if (fontsRegisteredFrom === baseUrl) return;
  Font.register({
    family: 'Inter',
    fonts: [
      { src: `${baseUrl}/inter-latin-400-normal.woff`, fontWeight: 400 },
      { src: `${baseUrl}/inter-latin-400-italic.woff`, fontWeight: 400, fontStyle: 'italic' },
      { src: `${baseUrl}/inter-latin-500-normal.woff`, fontWeight: 500 },
      { src: `${baseUrl}/inter-latin-700-normal.woff`, fontWeight: 700 },
    ],
  });
  // Keep words intact instead of hyphenating them across lines.
  Font.registerHyphenationCallback((word) => [word]);
  fontsRegisteredFrom = baseUrl;
}

// ---- Data ---------------------------------------------------------------------------

export interface ResumePDFProps {
  personalInfo: PersonalInfoData;
  profileSummary: string;
  education: any[];
  experience: ExperienceEntry[];
  skills: any[];
  certifications: any[];
  projects: any[];
  achievements: Achievement[];
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// "YYYY-MM" -> "Mon YYYY".
const formatDate = (date?: string) => {
  if (!date) return '';
  const [year, month] = date.split('-');
  const name = MONTHS[parseInt(month, 10) - 1];
  return name ? `${name} ${year}` : year;
};

const EN_DASH = '–';
const joinDash = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(` ${EN_DASH} `);
const range = (start?: string, end?: string) => joinDash(formatDate(start), end);

const lines = (text?: string) =>
  (text || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

// ---- Styles (section 5.1) ------------------------------------------------------------

const LH = 1.295; // body line-height; set on every text style because react-pdf does not
// inherit a unitless line-height as a ratio the way CSS does.

// Collapsed vertical gaps from the reference CSS (pt).
const GAP = {
  tagline: 2.8, // .tagline margin-top
  contact: 3.3, // .contact margin-top
  section: 9.1, // h2.section margin-top (beats .header margin-bottom 7.8 and every bottom margin)
  afterHeading: 4.2, // h2.section margin-bottom, before summary / skills / bullets
  skillsRow: 2.5, // .skills-row margin-bottom
  jobTitle: 5.9, // .job-title-row margin-top (beats 4.2 / 2.5 / 2.1)
  projTitle: 6.8, // .proj-title-row margin-top
  eduRow: 6.8, // .edu-row margin-top
  eduSub: 1.9, // .edu-sub margin-top
  afterRoleOrStack: 2.1, // .job-role-row / .stack-line margin-bottom, before bullets
  bullet: 2.5, // ul.bullets li margin-bottom (also wins over .achievements li 2.1pt by specificity)
  subproject: 5.4, // .subproject margin-top (beats the 2.1 / 2.5 bottom margins before it)
  afterSubproject: 1.9, // .subproject margin-bottom, before its bullets
};

const styles = StyleSheet.create({
  page: {
    fontFamily: 'Inter',
    fontSize: 8,
    lineHeight: LH,
    color: '#111111',
    paddingTop: '11mm',
    paddingBottom: '11mm',
    paddingLeft: '12mm',
    paddingRight: '12mm',
  },
  text: { fontSize: 8, lineHeight: LH },

  header: { alignItems: 'center' },
  name: { fontWeight: 700, fontSize: 16.5, letterSpacing: 0.2, lineHeight: LH, textAlign: 'center' },
  tagline: { fontWeight: 500, fontSize: 8, color: '#333333', marginTop: GAP.tagline, lineHeight: LH, textAlign: 'center' },
  contact: { fontSize: 7.6, color: '#333333', marginTop: GAP.contact, lineHeight: LH, textAlign: 'center' },
  contactLink: { color: '#333333', textDecoration: 'none' },

  sectionHead: {
    paddingBottom: 1.7,
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: '#111111',
  },
  sectionHeadText: {
    fontWeight: 700,
    fontSize: 8.8,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    lineHeight: LH,
  },

  summary: { fontSize: 8, lineHeight: LH, textAlign: 'justify' },

  skillsRow: { fontSize: 8, lineHeight: LH },
  bold: { fontWeight: 700 },

  // Flex rows with left/right spans (job-title-row, job-role-row, proj-title-row, edu-row, edu-sub).
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  rowLeft: { flexShrink: 1 },

  jobTitleRow: { fontWeight: 700, fontSize: 8.3, lineHeight: LH },
  jobRoleRow: { fontStyle: 'italic', fontSize: 7.9, lineHeight: LH },
  // .subproject. Inter 600 is not bundled; react-pdf (like a browser) falls back to 700.
  subproject: { fontWeight: 600, fontSize: 8, lineHeight: LH },
  projTitleRow: { fontWeight: 700, fontSize: 8.2, lineHeight: LH },
  stackLine: { fontStyle: 'italic', fontSize: 7.5, color: '#333333', lineHeight: LH },
  eduRow: { fontWeight: 700, fontSize: 8.2, lineHeight: LH },
  eduSub: { fontSize: 7.9, lineHeight: LH },

  // ul.bullets li: padding-left 9pt; marker "•" absolutely positioned at left 1pt, 6pt, line-height 1.7.
  li: { position: 'relative', paddingLeft: 9 },
  liText: { fontSize: 8, lineHeight: LH, textAlign: 'justify' },
  liMarker: { position: 'absolute', left: 1, top: 0, fontSize: 6, lineHeight: 1.7, color: '#111111' },

  link: { color: '#111111', textDecoration: 'none' },
});


// ---- Blocks -------------------------------------------------------------------------

/** One unsplittable piece of the page body. */
interface Block {
  key: string;
  /** Space above this block (pt), from GAP. Ignored for the first block on the page. */
  gap: number;
  /** Keep on the same page as the next block (headings and title rows). */
  keepWithNext?: boolean;
  node: React.ReactNode;
}

function SectionHeading({ children }: { children: string }) {
  return (
    <View style={styles.sectionHead}>
      <Text style={styles.sectionHeadText}>{children}</Text>
    </View>
  );
}

/** One ul.bullets li. */
function Bullet({ children }: { children: React.ReactNode }) {
  return (
    <View style={styles.li}>
      <Text style={styles.liMarker}>{'•'}</Text>
      <Text style={styles.liText}>{children}</Text>
    </View>
  );
}

/** Blocks for a bullet list: `firstGap` above the first item, GAP.bullet between items. */
const bulletBlocks = (key: string, items: React.ReactNode[], firstGap: number): Block[] =>
  items.map((item, i) => ({
    key: `${key}-li${i}`,
    gap: i === 0 ? firstGap : GAP.bullet,
    node: <Bullet>{item}</Bullet>,
  }));

/** A section: its heading (kept with the first block under it), then its blocks. */
const section = (key: string, title: string, body: Block[]): Block[] =>
  body.length === 0
    ? []
    : [{ key, gap: GAP.section, keepWithNext: true, node: <SectionHeading>{title}</SectionHeading> }, ...body];

/** Joins each keepWithNext block to the block after it. */
function groupBlocks(blocks: Block[]): Block[][] {
  const groups: Block[][] = [];
  let current: Block[] = [];
  blocks.forEach((block, i) => {
    current.push(block);
    if (!block.keepWithNext || i === blocks.length - 1) {
      groups.push(current);
      current = [];
    }
  });
  return groups;
}

// ---- Document -----------------------------------------------------------------------

export default function ResumePDF({
  personalInfo,
  profileSummary,
  education,
  experience,
  skills,
  certifications,
  projects,
  achievements,
}: ResumePDFProps) {
  // Contact line: "email | phone | location | LinkedIn | GitHub | Portfolio | Twitter" (5.2
  // template order, with this app's location after phone and Twitter appended at the end).
  const contactParts: React.ReactNode[] = [];
  if (personalInfo.email) contactParts.push(personalInfo.email);
  if (personalInfo.phone) contactParts.push(personalInfo.phone);
  if (personalInfo.location) contactParts.push(personalInfo.location);
  [
    { label: 'LinkedIn', url: personalInfo.linkedin },
    { label: 'GitHub', url: personalInfo.github },
    { label: 'Portfolio', url: personalInfo.portfolio },
    { label: 'Twitter', url: personalInfo.twitter },
  ]
    .filter((s) => s.url)
    .forEach((s) =>
      contactParts.push(
        <Link key={s.label} src={s.url} style={styles.contactLink}>
          {s.label}
        </Link>
      )
    );

  // Entries that are still entirely blank (e.g. just added) print nothing, and a section with
  // nothing to print has no heading either.
  const shownExperience = experience.filter(experienceHasContent);
  const shownEducation = education.filter(entryHasContent);
  const shownProjects = projects.filter(entryHasContent);
  const shownCertifications = certifications.filter(entryHasContent);
  // An achievement without a title has nothing to show.
  const shownAchievements = achievements.filter((a) => a.title.trim());

  // Group skills by category, preserving first-seen order.
  const skillGroups: Record<string, any[]> = {};
  skills.forEach((s) => {
    (skillGroups[s.category] = skillGroups[s.category] || []).push(s);
  });

  // Header tagline: the tags joined with " • ". Falls back to the legacy free-text value if
  // the tag list is missing (normalizePersonalInfo always sets it for saved data).
  const tagline = Array.isArray(personalInfo.taglineTags)
    ? taglineText(personalInfo.taglineTags)
    : (personalInfo.designation || '').trim();

  const blocks: Block[] = [];

  // Header
  blocks.push({
    key: 'header',
    gap: 0,
    node: (
      <View style={styles.header}>
        {!!personalInfo.name && <Text style={styles.name}>{personalInfo.name}</Text>}
        {!!tagline && <Text style={styles.tagline}>{tagline}</Text>}
        {contactParts.length > 0 && (
          <Text style={styles.contact}>
            {contactParts.map((part, i) => (
              <React.Fragment key={i}>
                {i > 0 ? ' | ' : ''}
                {part}
              </React.Fragment>
            ))}
          </Text>
        )}
      </View>
    ),
  });

  // Profile Summary
  if (profileSummary.trim()) {
    blocks.push(
      ...section('summary', 'Profile Summary', [
        { key: 'summary-text', gap: GAP.afterHeading, node: <Text style={styles.summary}>{profileSummary}</Text> },
      ])
    );
  }

  // Experience: .job-title-row (Company – Location | Start – End), .job-role-row (title),
  // the entry's own bullets, then each sub-project: .subproject heading + its bullets.
  blocks.push(
    ...section(
      'experience',
      'Experience',
      shownExperience.flatMap((exp) => {
        const ownBullets = lines(exp.description);
        // Skip sub-projects with neither a name nor a bullet (e.g. just added, still empty).
        const subProjects = (exp.subProjects || []).filter(
          (s) => s.name.trim() || lines(s.description).length > 0
        );
        const end = exp.current ? 'Present' : formatDate(exp.endDate);
        const afterHeader = exp.position ? GAP.afterRoleOrStack : 0;

        const body: Block[] = bulletBlocks(exp.id, ownBullets, afterHeader);
        subProjects.forEach((sub) => {
          const name = sub.name.trim();
          const subBullets = lines(sub.description);
          const somethingAbove = body.length > 0;
          if (name) {
            body.push({
              key: sub.id,
              gap: GAP.subproject,
              keepWithNext: subBullets.length > 0,
              node: <Text style={styles.subproject}>{name}</Text>,
            });
          }
          body.push(
            ...bulletBlocks(sub.id, subBullets, name ? GAP.afterSubproject : somethingAbove ? GAP.bullet : afterHeader)
          );
        });

        return [
          {
            key: exp.id,
            gap: GAP.jobTitle,
            keepWithNext: body.length > 0,
            node: (
              <View>
                <View style={styles.rowBetween}>
                  <Text style={[styles.jobTitleRow, styles.rowLeft]}>{joinDash(exp.company, exp.location)}</Text>
                  <Text style={styles.jobTitleRow}>{range(exp.startDate, end)}</Text>
                </View>
                {!!exp.position && <Text style={styles.jobRoleRow}>{exp.position}</Text>}
              </View>
            ),
          },
          ...body,
        ];
      })
    )
  );

  // Education: .edu-row (Degree – Field | Start – End), .edu-sub (Institution, Location | GPA)
  blocks.push(
    ...section(
      'education',
      'Education',
      shownEducation.map((edu) => ({
        key: edu.id,
        gap: GAP.eduRow,
        node: (
          <View>
            <View style={styles.rowBetween}>
              <Text style={[styles.eduRow, styles.rowLeft]}>{joinDash(edu.degree, edu.field)}</Text>
              <Text style={styles.eduRow}>{range(edu.startDate, formatDate(edu.endDate))}</Text>
            </View>
            {(edu.school || edu.location || edu.gpa) && (
              <View style={[styles.rowBetween, { marginTop: GAP.eduSub }]}>
                <Text style={[styles.eduSub, styles.rowLeft]}>
                  {[edu.school, edu.location].filter(Boolean).join(', ')}
                </Text>
                {!!edu.gpa && <Text style={styles.eduSub}>GPA: {edu.gpa}</Text>}
              </View>
            )}
            {!!edu.coursework && (
              <Text style={[styles.eduSub, { marginTop: GAP.eduSub }]}>
                <Text style={styles.bold}>Relevant Coursework: </Text>
                {edu.coursework}
              </Text>
            )}
          </View>
        ),
      }))
    )
  );

  // Projects: .proj-title-row (Name | links), .stack-line, bullets
  blocks.push(
    ...section(
      'projects',
      'Projects',
      shownProjects.flatMap((proj) => {
        const links: React.ReactNode[] = [];
        if (proj.url)
          links.push(
            <Link key="url" src={proj.url} style={styles.link}>
              Link
            </Link>
          );
        if (proj.sourceCode)
          links.push(
            <Link key="src" src={proj.sourceCode} style={styles.link}>
              Source
            </Link>
          );
        const bullets = bulletBlocks(proj.id, lines(proj.description), proj.techStack ? GAP.afterRoleOrStack : 0);
        return [
          {
            key: proj.id,
            gap: GAP.projTitle,
            keepWithNext: bullets.length > 0,
            node: (
              <View>
                <View style={styles.rowBetween}>
                  <Text style={[styles.projTitleRow, styles.rowLeft]}>{proj.name}</Text>
                  {links.length > 0 && (
                    <Text style={styles.projTitleRow}>
                      {links.map((l, i) => (
                        <React.Fragment key={i}>
                          {i > 0 ? ' | ' : ''}
                          {l}
                        </React.Fragment>
                      ))}
                    </Text>
                  )}
                </View>
                {!!proj.techStack && <Text style={styles.stackLine}>{proj.techStack}</Text>}
              </View>
            ),
          },
          ...bullets,
        ];
      })
    )
  );

  // Skills: one .skills-row per category
  blocks.push(
    ...section(
      'skills',
      'Skills',
      Object.entries(skillGroups).map(([category, items], i) => ({
        key: `skills-${category}`,
        gap: i === 0 ? GAP.afterHeading : GAP.skillsRow,
        node: (
          <Text style={styles.skillsRow}>
            <Text style={styles.bold}>{category}:</Text> {items.map((s) => s.name).join(', ')}
          </Text>
        ),
      }))
    )
  );

  // Certifications: plain ul.bullets, one line per certification
  blocks.push(
    ...section(
      'certifications',
      'Certifications',
      bulletBlocks(
        'cert',
        shownCertifications.map((cert) => {
          const title = cert.url ? (
            <Link src={cert.url} style={styles.link}>
              {cert.name}
            </Link>
          ) : (
            cert.name
          );
          const date = formatDate(cert.date);
          return (
            <>
              {title}
              {cert.issuer ? ` ${EN_DASH} ${cert.issuer}` : ''}
              {date ? ` (${date})` : ''}
            </>
          );
        }),
        GAP.afterHeading
      )
    )
  );

  // Achievements: the spec's ul.bullets.achievements ("Title – Issuer (Mon YYYY): details")
  blocks.push(
    ...section(
      'achievements',
      'Achievements',
      bulletBlocks(
        'ach',
        shownAchievements.map((ach) => {
          const title = ach.url ? (
            <Link src={ach.url} style={styles.link}>
              {ach.title}
            </Link>
          ) : (
            ach.title
          );
          const date = formatDate(ach.date);
          return (
            <>
              {title}
              {ach.issuer ? ` ${EN_DASH} ${ach.issuer}` : ''}
              {date ? ` (${date})` : ''}
              {ach.details ? `: ${ach.details}` : ''}
            </>
          );
        }),
        GAP.afterHeading
      )
    )
  );

  const groups = groupBlocks(blocks);

  return (
    <Document title={personalInfo.name || 'Resume'} author={personalInfo.name || undefined}>
      <Page size="A4" style={styles.page}>
        {groups.map((group, g) => (
          // The gap above the next group is this group's marginBottom (see the note at the top).
          <View
            key={group[0].key}
            wrap={false}
            style={g < groups.length - 1 ? { marginBottom: groups[g + 1][0].gap } : undefined}
          >
            {group.map((block, b) => (
              <View key={block.key} style={b > 0 ? { marginTop: block.gap } : undefined}>
                {block.node}
              </View>
            ))}
          </View>
        ))}
      </Page>
    </Document>
  );
}

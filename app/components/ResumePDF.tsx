import React from 'react';
import { Document, Page, View, Text, Link, StyleSheet, Font } from '@react-pdf/renderer';
import type { Achievement, ExperienceEntry } from '../lib/resume';

/*
 * PDF version of the resume. Values come from section 5.1 ("Reference CSS") of
 * Resume_Tailoring_Prompt.md, in pt (react-pdf's default unit) and mm.
 *
 * CSS collapses adjacent vertical margins; react-pdf (flexbox) does not. So instead of
 * copying margin-top AND margin-bottom onto each element (which would double gaps),
 * each element below gets a single marginTop equal to the gap the reference CSS
 * actually produces after collapsing: max(previous margin-bottom, own margin-top).
 * The resulting gaps are listed in GAP.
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
  personalInfo: {
    name: string;
    designation: string;
    email: string;
    phone: string;
    location: string;
    portfolio: string;
    github: string;
    twitter: string;
    linkedin: string;
  };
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

/**
 * The section heading already supplies GAP.afterHeading below it, so the first entry of a
 * section only adds the remainder to reach its own (larger, collapsed) margin-top.
 */
const firstGap = (gap: number, index: number) => (index === 0 ? gap - GAP_AFTER_HEADING : gap);
const GAP_AFTER_HEADING = 4.2;

// ---- Styles (section 5.1) ------------------------------------------------------------

const LH = 1.295; // body line-height; set on every text style because react-pdf does not
// inherit a unitless line-height as a ratio the way CSS does.

// Collapsed vertical gaps from the reference CSS (pt).
const GAP = {
  tagline: 2.8, // .tagline margin-top
  contact: 3.3, // .contact margin-top
  section: 9.1, // h2.section margin-top (beats .header margin-bottom 7.8 and every bottom margin)
  afterHeading: GAP_AFTER_HEADING, // h2.section margin-bottom, before summary / skills / bullets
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
    marginTop: GAP.section,
    marginBottom: GAP.afterHeading,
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

// ---- Pieces -------------------------------------------------------------------------

function SectionHeading({ children }: { children: string }) {
  return (
    <View style={styles.sectionHead} minPresenceAhead={30}>
      <Text style={styles.sectionHeadText}>{children}</Text>
    </View>
  );
}

/** ul.bullets. `firstGap` = space above the first item (depends on what precedes the list). */
function Bullets({ items, firstGap }: { items: React.ReactNode[]; firstGap: number }) {
  return (
    <View>
      {items.map((item, i) => (
        <View key={i} style={[styles.li, { marginTop: i === 0 ? firstGap : GAP.bullet }]} wrap={false}>
          <Text style={styles.liMarker}>{'•'}</Text>
          <Text style={styles.liText}>{item}</Text>
        </View>
      ))}
    </View>
  );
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

  // An achievement without a title (e.g. just added, not filled in yet) has nothing to show.
  const shownAchievements = achievements.filter((a) => a.title.trim());

  // Group skills by category, preserving first-seen order.
  const skillGroups: Record<string, any[]> = {};
  skills.forEach((s) => {
    (skillGroups[s.category] = skillGroups[s.category] || []).push(s);
  });

  return (
    <Document title={personalInfo.name || 'Resume'} author={personalInfo.name || undefined}>
      <Page size="A4" style={styles.page}>
        {/* Header */}
        <View style={styles.header}>
          {!!personalInfo.name && <Text style={styles.name}>{personalInfo.name}</Text>}
          {!!personalInfo.designation && <Text style={styles.tagline}>{personalInfo.designation}</Text>}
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

        {/* Profile Summary */}
        {!!profileSummary && (
          <View>
            <SectionHeading>Profile Summary</SectionHeading>
            <Text style={styles.summary}>{profileSummary}</Text>
          </View>
        )}

        {/* Experience: .job-title-row (Company – Location | Start – End), .job-role-row (title),
            the entry's own bullets, then each sub-project: .subproject heading + its bullets. */}
        {experience.length > 0 && (
          <View>
            <SectionHeading>Experience</SectionHeading>
            {experience.map((exp, i) => {
              const ownBullets = lines(exp.description);
              // Skip sub-projects with neither a name nor a bullet (e.g. just added, still empty).
              const subProjects = (exp.subProjects || []).filter(
                (s) => s.name.trim() || lines(s.description).length > 0
              );
              // Gap above the next bullet-only block: after the header, or after a previous bullet.
              let somethingAbove = ownBullets.length > 0;
              const afterHeader = exp.position ? GAP.afterRoleOrStack : 0;
              return (
                <View key={exp.id}>
                  <View wrap={false} style={{ marginTop: firstGap(GAP.jobTitle, i) }}>
                    <View style={styles.rowBetween}>
                      <Text style={[styles.jobTitleRow, styles.rowLeft]}>{joinDash(exp.company, exp.location)}</Text>
                      <Text style={styles.jobTitleRow}>{range(exp.startDate, exp.endDate ? formatDate(exp.endDate) : 'Present')}</Text>
                    </View>
                    {!!exp.position && <Text style={styles.jobRoleRow}>{exp.position}</Text>}
                  </View>
                  <Bullets items={ownBullets} firstGap={afterHeader} />
                  {subProjects.map((sub) => {
                    const name = sub.name.trim();
                    const gapAbove = somethingAbove ? GAP.bullet : afterHeader;
                    somethingAbove = true;
                    return (
                      <View key={sub.id}>
                        {!!name && (
                          // Keep the heading on the same page as (at least) its first bullet.
                          <View style={{ marginTop: GAP.subproject }} minPresenceAhead={20}>
                            <Text style={styles.subproject}>{name}</Text>
                          </View>
                        )}
                        <Bullets
                          items={lines(sub.description)}
                          firstGap={name ? GAP.afterSubproject : gapAbove}
                        />
                      </View>
                    );
                  })}
                </View>
              );
            })}
          </View>
        )}

        {/* Education: .edu-row (Degree – Field | Start – End), .edu-sub (Institution, Location | GPA) */}
        {education.length > 0 && (
          <View>
            <SectionHeading>Education</SectionHeading>
            {education.map((edu, i) => (
              <View key={edu.id} wrap={false} style={{ marginTop: firstGap(GAP.eduRow, i) }}>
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
            ))}
          </View>
        )}

        {/* Projects: .proj-title-row (Name | links), .stack-line, bullets */}
        {projects.length > 0 && (
          <View>
            <SectionHeading>Projects</SectionHeading>
            {projects.map((proj, i) => {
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
              return (
                <View key={proj.id}>
                  <View wrap={false} style={{ marginTop: firstGap(GAP.projTitle, i) }}>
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
                  <Bullets
                    items={lines(proj.description)}
                    firstGap={proj.techStack ? GAP.afterRoleOrStack : 0}
                  />
                </View>
              );
            })}
          </View>
        )}

        {/* Skills: one .skills-row per category */}
        {skills.length > 0 && (
          <View>
            <SectionHeading>Skills</SectionHeading>
            {Object.entries(skillGroups).map(([category, items], i) => (
              <Text key={category} style={[styles.skillsRow, { marginTop: i === 0 ? 0 : GAP.skillsRow }]}>
                <Text style={styles.bold}>{category}:</Text> {items.map((s) => s.name).join(', ')}
              </Text>
            ))}
          </View>
        )}

        {/* Certifications: plain ul.bullets, one line per certification */}
        {certifications.length > 0 && (
          <View>
            <SectionHeading>Certifications</SectionHeading>
            <Bullets
              firstGap={0}
              items={certifications.map((cert) => {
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
              })}
            />
          </View>
        )}

        {/* Achievements: the spec's ul.bullets.achievements ("Title – Issuer (Mon YYYY): details") */}
        {shownAchievements.length > 0 && (
          <View>
            <SectionHeading>Achievements</SectionHeading>
            <Bullets
              firstGap={0}
              items={shownAchievements.map((ach) => {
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
              })}
            />
          </View>
        )}
      </Page>
    </Document>
  );
}

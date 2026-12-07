# Resume Tailoring — Reusable Spec & Prompt

Paste this whole file (or just link/attach it) into a new Claude conversation along with your base resume content and the job description, and say "tailor my resume using this spec." Everything needed to reproduce the exact visual design and process is below.

---

## 1. How to use this doc

1. Give Claude your current resume content (PDF, or paste the text).
2. Give Claude the job description you're targeting (or say you have none yet).
3. Claude should follow the **Process** section below, then build the PDF using the **Technical Build Recipe** (HTML + CSS + Playwright) so the output matches this exact visual standard.

---

## 2. Content Rules

- **Never fabricate** experience, tools, or metrics not actually done. If the JD wants something missing, say so honestly and suggest how to phrase the closest real experience instead.
- **Pull keywords from the JD** and work them into real bullets naturally — never keyword-stuff.
- **Experience duration**: default is to state it explicitly (e.g. "1.5 years of experience") in the Professional Summary — don't hide or round it. (One-off exception: I may sometimes ask you to omit the explicit duration phrase — that's a per-request override, not a standing change, unless I say otherwise.)
- **Never use em dashes (—)** anywhere in any text you write, including the Professional Summary. Use commas or periods instead — it reads as AI-generated otherwise.
- **Framing priority**: default to backend-heavy framing (Node.js/NestJS/TypeScript first) unless the JD is clearly full-stack or frontend-leaning, in which case foreground the React/Next.js work instead.
- **No internal company codenames** (e.g. project names only I would recognize) — describe projects generically enough to be public-facing.
- **Title and summary must agree**: the header tagline and the first line of the Professional Summary must frame the role the same way (both "Backend" or both "Full-Stack") — never one saying one thing and the other saying something else.
- When producing two variants (Backend-focused vs Full-Stack), keep them as **two separate files** — never merge into one.

## 3. Process

1. Ask for the job description (or confirm there isn't one yet) before changing anything.
2. Say which resume variant (Backend-focused vs Full-Stack) fits the JD better, or whether it needs a genuinely new variant.
3. Show a bullet-by-bullet diff of what's changing and why, tied to specific JD language (or to the requested framing, if there's no JD).
4. After approval, regenerate the PDF and give an honest ATS-fit rating (1–10) with real reasons — only possible with a JD; without one, give general resume-quality/ATS-friendliness feedback instead.
5. Flag anything in the JD I'm underqualified for — don't let me walk in blind.
6. Ask clarifying questions **one at a time**, never batched.

## 4. Visual / Formatting Spec

- **Font**: Inter (Regular/Medium/SemiBold/Bold/Italic as needed) throughout.
- **Page**: A4, one page only, no exceptions. Trim content before shrinking fonts below 8pt or margins below ~0.43in (11mm).
- **Margins**: 11mm top and bottom, 12mm left and right — symmetric top/bottom is important; content should fill down to roughly match the top margin, not leave a big dead zone at the bottom.
- **Header**: Name, tagline, and contact line are all **center-aligned**.
- **Section headers**: uppercase, bold, small letter-spacing, underlined (1pt solid rule), same left edge as body content — no stray indentation between headers and content/bullets.
- **Bullets**: small dot markers (not oversized glyphs), consistent left edge across all bullet rows.
- **En dash (–)** for date ranges and "Company – Location" style separators (not hyphen, not em dash).
- **Vertical rhythm**: this is the easiest thing to get wrong. See the Technical Build Recipe below for exact values — the key lesson learned: don't eyeball spacing or trust a naive "content height" measurement; measure precisely where the last line of content actually lands on the page (see note in section 6) and tune line-height / section margins until that lands just shy of the bottom margin, matching the top.

## 5. Technical Build Recipe

Built with: plain HTML + CSS, rendered to PDF via **Playwright (Chromium)** print-to-PDF. Inter font was already available system-wide as `fonts-inter` (apt package) / in `/usr/share/fonts/opentype/inter/`; if unavailable, install it before rendering.

### 5.1 Reference CSS (`style.css`)

This is the exact, final, tuned stylesheet that fills an A4 page correctly for ~2 pages worth of resume content (summary + skills + 1 job with 3 sub-projects + 2 personal projects + education + achievements). If content length is meaningfully longer or shorter, the spacing values (especially `line-height` and the margin-top/bottom values) will need re-tuning using the measurement method in section 6 — don't assume these numbers transfer as-is to a very different content length.

```css
@page {
  size: A4;
  margin: 0;
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  font-family: "Inter", sans-serif;
  font-size: 8pt;
  line-height: 1.295;
  color: #111111;
  width: 210mm;
  height: 297mm;
  padding: 11mm 12mm;
}

.name {
  font-family: "Inter", sans-serif;
  font-weight: 700;
  font-size: 16.5pt;
  letter-spacing: 0.2pt;
}

.tagline {
  font-weight: 500;
  font-size: 8pt;
  color: #333333;
  margin-top: 2.8pt;
}

.contact {
  font-size: 7.6pt;
  color: #333333;
  margin-top: 3.3pt;
}

.contact a {
  color: #333333;
  text-decoration: none;
}

.header {
  text-align: center;
  margin-bottom: 7.8pt;
}

h2.section {
  font-weight: 700;
  font-size: 8.8pt;
  letter-spacing: 0.4pt;
  text-transform: uppercase;
  border-bottom: 1pt solid #111111;
  padding-bottom: 1.7pt;
  margin-top: 9.1pt;
  margin-bottom: 4.2pt;
}

.summary {
  text-align: justify;
  margin-bottom: 0;
}

.skills-row {
  margin-bottom: 2.5pt;
}

.skills-row .label {
  font-weight: 700;
}

.job-title-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  font-weight: 700;
  font-size: 8.3pt;
  margin-top: 5.9pt;
}

.job-role-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  font-style: italic;
  font-size: 7.9pt;
  margin-bottom: 2.1pt;
}

.subproject {
  font-weight: 600;
  font-size: 8pt;
  margin-top: 5.4pt;
  margin-bottom: 1.9pt;
}

.stack-line {
  font-style: italic;
  font-size: 7.5pt;
  color: #333333;
  margin-bottom: 2.1pt;
}

ul.bullets {
  list-style: none;
  padding: 0;
  margin: 0;
}

ul.bullets li {
  position: relative;
  padding-left: 9pt;
  margin-bottom: 2.5pt;
  text-align: justify;
}

ul.bullets li::before {
  content: "•";
  position: absolute;
  left: 1pt;
  top: 0;
  font-size: 6pt;
  line-height: 1.7;
  color: #111111;
}

.proj-title-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  font-weight: 700;
  font-size: 8.2pt;
  margin-top: 6.8pt;
}

.edu-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  font-weight: 700;
  font-size: 8.2pt;
  margin-top: 6.8pt;
}

.edu-sub {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  font-size: 7.9pt;
  margin-top: 1.9pt;
}

.achievements li {
  margin-bottom: 2.1pt;
}
```

### 5.2 HTML structure template

```html
<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<link rel="stylesheet" href="style.css">
</head>
<body>

<div class="header">
  <div class="name">Full Name</div>
  <div class="tagline">Title &bull; Tech &bull; Tech &bull; Tech &bull; Tech &bull; Tech</div>
  <div class="contact">email | phone | LinkedIn | GitHub | Portfolio</div>
</div>

<h2 class="section">Professional Summary</h2>
<p class="summary">...</p>

<h2 class="section">Technical Skills</h2>
<div class="skills-row"><span class="label">Backend:</span> ...</div>
<!-- one .skills-row per category, order depends on backend vs full-stack framing -->

<h2 class="section">Work Experience</h2>
<div class="job-title-row"><span>Company &ndash; Location</span><span>Start &ndash; End</span></div>
<div class="job-role-row"><span>Job Title</span></div>

<div class="subproject">Sub-project Name (framing tag)</div>
<ul class="bullets">
  <li>...</li>
</ul>
<!-- repeat subproject blocks -->

<h2 class="section">Personal Projects</h2>
<div class="proj-title-row"><span>Project &ndash; Description</span><span>link / npm package</span></div>
<div class="stack-line">Tech, Tech, Tech</div>
<ul class="bullets"><li>...</li></ul>

<h2 class="section">Education</h2>
<div class="edu-row"><span>Degree &ndash; Field</span><span>Start &ndash; End</span></div>
<div class="edu-sub"><span>Institution, Location</span><span>CGPA/GPA</span></div>

<h2 class="section">Achievements</h2>
<ul class="bullets achievements">
  <li>...</li>
</ul>

</body>
</html>
```

### 5.3 Render script (Playwright → PDF)

```js
const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('file://' + path.resolve(__dirname, 'resume.html'));
  await page.pdf({
    path: path.resolve(__dirname, 'Resume.pdf'),
    width: '210mm',
    height: '297mm',
    printBackground: true,
    margin: { top: 0, bottom: 0, left: 0, right: 0 },
  });
  await browser.close();
})();
```

## 6. Critical lesson on fitting one page / filling it evenly

This caused the most back-and-forth, so future-me should get it right the first time:

- **Don't** rely on `document.body.scrollHeight` with a temporary `height: auto` override to check how much content fits — it can read as nearly "full page" even when the rendered page has a big dead zone at the bottom. It's unreliable with absolutely-positioned bullet markers and fixed-height flex rows in the mix.
- **Do** measure directly where the actual last line of content sits:

```js
const info = await page.evaluate(() => {
  const body = document.body;
  const bodyRect = body.getBoundingClientRect();
  const lastEl = document.querySelector('.achievements').lastElementChild; // last visible element
  const lastRect = lastEl.getBoundingClientRect();
  return { bodyBottom: bodyRect.bottom, lastElBottom: lastRect.bottom };
});
// convert px to mm: px * 25.4 / 96
```

- Target: `lastElBottom` (in mm) should land at roughly `(page height) - (bottom margin)`, e.g. for A4 (297mm) with an 11mm bottom margin, aim for the last line to end around 283–286mm from the top — not dramatically short of it.
- Iterate on `line-height` first (it compounds across every line in the document, so small changes move a lot), then on section/bullet margins, in small steps, re-measuring each time. Always re-render the actual PDF and check page count (`pypdf` or similar) after any change — the margin for error is small, and overshooting by even 1-2mm can spill to a second page.
- Font floor is 8pt per the formatting rules above — shrink down to that before trimming any content.

## 7. Variants

- **Backend-focused**: tagline "Backend Developer • ...", skills ordered Backend → Languages → Databases → ORM → Cloud & Tools → Frontend → Design & Animation, summary leads with backend ownership, WFM bullet framed backend-first with full-stack as secondary.
- **Full-Stack**: tagline "Full-Stack Developer • ...", Frontend moved up near the top of skills, summary balances both sides, WFM bullet framed as full-stack delivery.
- Keep these as two separate files whenever both are requested — never merge.

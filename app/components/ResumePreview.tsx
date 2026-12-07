"use client";

import React, { useEffect, useState } from "react";

interface Project {
  id: string;
  name: string;
  description: string;
  url?: string;
  sourceCode?: string;
  techStack?: string;
}

interface Education {
  id: string;
  school: string;
  degree: string;
  field?: string;
  location?: string;
  startDate: string;
  endDate: string;
  gpa?: string;
  coursework?: string;
}

interface Experience {
  id: string;
  position: string;
  company: string;
  location: string;
  startDate: string;
  endDate?: string;
  description: string;
}

interface PreviewProps {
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
  education: Education[];
  experience: Experience[];
  skills: any[];
  certifications: any[];
  projects: Project[];
}

export default function ResumePreview({
  personalInfo,
  profileSummary,
  education,
  experience,
  skills,
  certifications,
  projects,
}: PreviewProps) {
  // State to hold the resume data
  const [resumeData, setResumeData] = useState<PreviewProps>({
    personalInfo,
    profileSummary,
    education,
    experience,
    skills,
    certifications,
    projects,
  });

  // Load data from local storage on component mount
  useEffect(() => {
    const savedData = localStorage.getItem("resumeData");
    if (savedData) {
      const parsedData = JSON.parse(savedData);
      setResumeData(parsedData); // Set the state with loaded data
    }
  }, []);

  // Save data to local storage whenever props change
  useEffect(() => {
    localStorage.setItem("resumeData", JSON.stringify(resumeData));
  }, [resumeData]);

  // Update state when props change
  useEffect(() => {
    setResumeData({
      personalInfo,
      profileSummary,
      education,
      experience,
      skills,
      certifications,
      projects,
    });
  }, [
    personalInfo,
    profileSummary,
    education,
    experience,
    skills,
    certifications,
    projects,
  ]);

  // Same "YYYY-MM" -> "Mon YYYY" formatting as the PDF (ResumePDF.tsx).
  const formatDate = (date?: string) => {
    if (!date) return "";
    const [year, month] = date.split("-");
    const monthNames = [
      "Jan", "Feb", "Mar", "Apr", "May", "Jun",
      "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
    ];
    const name = monthNames[parseInt(month, 10) - 1];
    return name ? `${name} ${year}` : year;
  };

  // En dash for date ranges and "Company - Location" separators (spec section 4).
  const EN_DASH = "–";
  const joinDash = (...parts: (string | undefined)[]) =>
    parts.filter(Boolean).join(` ${EN_DASH} `);
  const range = (start?: string, end?: string) =>
    joinDash(formatDate(start), end);
  const lines = (text?: string) =>
    (text || "")
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

  // Contact line: "email | phone | location | LinkedIn | GitHub | Portfolio".
  const contactParts: React.ReactNode[] = [];
  if (personalInfo.email) contactParts.push(personalInfo.email);
  if (personalInfo.phone) contactParts.push(personalInfo.phone);
  if (personalInfo.location) contactParts.push(personalInfo.location);
  [
    { label: "LinkedIn", url: personalInfo.linkedin },
    { label: "GitHub", url: personalInfo.github },
    { label: "Portfolio", url: personalInfo.portfolio },
  ]
    .filter((s) => s.url)
    .forEach((s) =>
      contactParts.push(
        <a key={s.label} href={s.url} target="_blank" rel="noopener noreferrer">
          {s.label}
        </a>
      )
    );

  // Group skills by category, preserving first-seen order.
  const skillGroups: Record<string, any[]> = {};
  resumeData.skills.forEach((s) => {
    (skillGroups[s.category] = skillGroups[s.category] || []).push(s);
  });

  // Markup follows section 5.2 of Resume_Tailoring_Prompt.md; styles live in globals.css (.resume-doc).
  return (
    <div className="resume-doc">
      {/* Header */}
      <div className="header">
        {personalInfo.name && <div className="name">{personalInfo.name}</div>}
        {personalInfo.designation && (
          <div className="tagline">{personalInfo.designation}</div>
        )}
        {contactParts.length > 0 && (
          <div className="contact">
            {contactParts.map((part, i) => (
              <React.Fragment key={i}>
                {i > 0 ? " | " : ""}
                {part}
              </React.Fragment>
            ))}
          </div>
        )}
      </div>

      {/* Profile Summary */}
      {resumeData.profileSummary && (
        <section>
          <h2 className="section">Profile Summary</h2>
          <p className="summary">{resumeData.profileSummary}</p>
        </section>
      )}

      {/* Experience */}
      {resumeData.experience.length > 0 && (
        <section>
          <h2 className="section">Experience</h2>
          {resumeData.experience.map((exp) => (
            <div key={exp.id}>
              <div className="job-title-row">
                <span>{joinDash(exp.company, exp.location)}</span>
                <span>
                  {range(exp.startDate, exp.endDate ? formatDate(exp.endDate) : "Present")}
                </span>
              </div>
              {exp.position && (
                <div className="job-role-row">
                  <span>{exp.position}</span>
                </div>
              )}
              <ul className="bullets">
                {lines(exp.description).map((line, index) => (
                  <li key={index}>{line}</li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}

      {/* Education */}
      {resumeData.education.length > 0 && (
        <section>
          <h2 className="section">Education</h2>
          {resumeData.education.map((edu) => (
            <div key={edu.id}>
              <div className="edu-row">
                <span>{joinDash(edu.degree, edu.field)}</span>
                <span>{range(edu.startDate, formatDate(edu.endDate))}</span>
              </div>
              {(edu.school || edu.location || edu.gpa) && (
                <div className="edu-sub">
                  <span>{[edu.school, edu.location].filter(Boolean).join(", ")}</span>
                  {edu.gpa && <span>GPA: {edu.gpa}</span>}
                </div>
              )}
              {edu.coursework && (
                <div className="edu-sub">
                  <span>
                    <span className="label">Relevant Coursework: </span>
                    {edu.coursework}
                  </span>
                </div>
              )}
            </div>
          ))}
        </section>
      )}

      {/* Projects */}
      {resumeData.projects.length > 0 && (
        <section>
          <h2 className="section">Projects</h2>
          {resumeData.projects.map((proj) => {
            const links: React.ReactNode[] = [];
            if (proj.url)
              links.push(
                <a key="url" href={proj.url} target="_blank" rel="noopener noreferrer">
                  Link
                </a>
              );
            if (proj.sourceCode)
              links.push(
                <a key="src" href={proj.sourceCode} target="_blank" rel="noopener noreferrer">
                  Source
                </a>
              );
            return (
              <div key={proj.id}>
                <div className="proj-title-row">
                  <span>{proj.name}</span>
                  {links.length > 0 && (
                    <span>
                      {links.map((l, i) => (
                        <React.Fragment key={i}>
                          {i > 0 ? " | " : ""}
                          {l}
                        </React.Fragment>
                      ))}
                    </span>
                  )}
                </div>
                {proj.techStack && <div className="stack-line">{proj.techStack}</div>}
                <ul className="bullets">
                  {lines(proj.description).map((line, index) => (
                    <li key={index}>{line}</li>
                  ))}
                </ul>
              </div>
            );
          })}
        </section>
      )}

      {/* Skills */}
      {resumeData.skills.length > 0 && (
        <section>
          <h2 className="section">Skills</h2>
          {Object.entries(skillGroups).map(([category, items]) => (
            <div key={category} className="skills-row">
              <span className="label">{category}:</span>{" "}
              {items.map((s) => s.name).join(", ")}
            </div>
          ))}
        </section>
      )}

      {/* Certifications (rendered like the spec's achievements list) */}
      {resumeData.certifications.length > 0 && (
        <section>
          <h2 className="section">Certifications</h2>
          <ul className="bullets achievements">
            {resumeData.certifications.map((cert) => {
              const date = formatDate(cert.date);
              return (
                <li key={cert.id}>
                  {cert.url ? (
                    <a href={cert.url} target="_blank" rel="noopener noreferrer">
                      {cert.name}
                    </a>
                  ) : (
                    cert.name
                  )}
                  {cert.issuer ? ` ${EN_DASH} ${cert.issuer}` : ""}
                  {date ? ` (${date})` : ""}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
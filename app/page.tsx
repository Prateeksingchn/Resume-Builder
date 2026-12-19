'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import PersonalInfo from './components/PersonalInfo';
import ProfileSummary from './components/ProfileSummary';
import EducationSection from './components/Education';
import ExperienceSection from './components/Experience';
import SkillsSection from './components/Skills';
import CertificationsSection from './components/Certifications';
import AchievementsSection from './components/Achievements';
import ProjectsSection from './components/Projects';
import UserMenu from './components/UserMenu';
import type { ResumePDFProps } from './components/ResumePDF';
import {
  Achievement,
  ExperienceEntry,
  entryHasContent,
  experienceHasContent,
  emptyPersonalInfo,
  normalizeAchievements,
  normalizeExperience,
  normalizePersonalInfo,
  type PersonalInfoData,
} from './lib/resume';
import { HiChevronRight, HiDownload, HiOutlineDocumentDuplicate, HiUser, HiDocumentText, HiBriefcase, HiAcademicCap, HiCode, HiCollection, HiBadgeCheck, HiStar, HiUserCircle } from 'react-icons/hi';
import { saveAs } from 'file-saver';
import { makeSampleResume } from './lib/sampleResume';
import ConfirmDialog from './components/ui/ConfirmDialog';
import { LoadPanel, RecoveryDialog, SaveIndicator, SaveProblemBanner } from './components/ResumeSync';
import { useResumeSync } from './lib/useResumeSync';
import type { ResumeDocument } from './lib/resumeDocument';

// The live preview is the real PDF, drawn with pdf.js; both only work in the browser.
const ResumeViewer = dynamic(() => import('./components/ResumeViewer'), {
  ssr: false,
  loading: () => <PreviewPlaceholder />,
});

function PreviewPlaceholder() {
  return (
    <div className="h-full flex items-center justify-center text-sm text-gray-500">
      Loading preview…
    </div>
  );
}

// Navigation items with icons, in the order the sections print in the PDF (ResumePDF.tsx):
// header (personal info), summary, experience, education, projects, skills, certifications,
// achievements.
const navigationItems = [
  { id: 'personal', name: 'Personal Info', icon: HiUser },
  { id: 'summary', name: 'Profile Summary', icon: HiDocumentText },
  { id: 'experience', name: 'Experience', icon: HiBriefcase },
  { id: 'education', name: 'Education', icon: HiAcademicCap },
  { id: 'projects', name: 'Projects', icon: HiCollection },
  { id: 'skills', name: 'Skills', icon: HiCode },
  { id: 'certifications', name: 'Certifications', icon: HiBadgeCheck },
  { id: 'achievements', name: 'Achievements', icon: HiStar },
];

export default function Home() {
  const [personalInfo, setPersonalInfo] = useState<PersonalInfoData>(emptyPersonalInfo);
  const [profileSummary, setProfileSummary] = useState<string>('');
  const [education, setEducation] = useState<any[]>([]);
  const [experience, setExperience] = useState<ExperienceEntry[]>([]);
  const [skills, setSkills] = useState<any[]>([]);
  const [certifications, setCertifications] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [achievements, setAchievements] = useState<Achievement[]>([]);

  const [activeSection, setActiveSection] = useState('personal');
  const [isDownloading, setIsDownloading] = useState(false);
  const [confirmSampleOpen, setConfirmSampleOpen] = useState(false);
  // True once saved data has been read from localStorage (client-only, after mount).
  const [hydrated, setHydrated] = useState(false);

  // Load saved data after mount. localStorage does not exist during server pre-rendering.
  useEffect(() => {
    const load = (key: string) => {
      try {
        const saved = localStorage.getItem(key);
        return saved ? JSON.parse(saved) : undefined;
      } catch {
        return undefined;
      }
    };
    const pi = load('personalInfo');
    // Older saves have a free-text tagline ("designation") and no tag list: it becomes one
    // tag holding the whole string (see normalizePersonalInfo in app/lib/resume.ts).
    if (pi !== undefined) setPersonalInfo(normalizePersonalInfo(pi));
    const ps = load('profileSummary');
    if (ps !== undefined) setProfileSummary(ps);
    const ed = load('education');
    if (ed !== undefined) setEducation(ed);
    // Older saves have a flat description only; normalizeExperience keeps it as the entry's
    // own bullets and adds an empty subProjects list (see app/lib/resume.ts).
    const ex = load('experience');
    if (ex !== undefined) setExperience(normalizeExperience(ex));
    const sk = load('skills');
    if (sk !== undefined) setSkills(sk);
    const ce = load('certifications');
    if (ce !== undefined) setCertifications(ce);
    const pr = load('projects');
    if (pr !== undefined) setProjects(pr);
    const ac = load('achievements');
    if (ac !== undefined) setAchievements(normalizeAchievements(ac));
    // "resumeData" was a duplicate of the keys above, written by the old HTML preview
    // (ResumePreview.tsx, removed). The per-key values were always the source of truth.
    localStorage.removeItem('resumeData');
    setHydrated(true);
  }, []);

  // Save data to local storage whenever any state changes (only after the initial load,
  // so the empty defaults never overwrite what was saved).
  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem('personalInfo', JSON.stringify(personalInfo));
    localStorage.setItem('profileSummary', JSON.stringify(profileSummary));
    localStorage.setItem('education', JSON.stringify(education));
    localStorage.setItem('experience', JSON.stringify(experience));
    localStorage.setItem('skills', JSON.stringify(skills));
    localStorage.setItem('certifications', JSON.stringify(certifications));
    localStorage.setItem('projects', JSON.stringify(projects));
    localStorage.setItem('achievements', JSON.stringify(achievements));
  }, [hydrated, personalInfo, profileSummary, education, experience, skills, certifications, projects, achievements]);

  // Everything the PDF needs. Memoized so the preview only rebuilds when content changes
  // (not when, say, the active form section changes).
  const resumeData: ResumePDFProps = useMemo(
    () => ({ personalInfo, profileSummary, education, experience, skills, certifications, projects, achievements }),
    [personalInfo, profileSummary, education, experience, skills, certifications, projects, achievements]
  );

  // ---- Database storage (source of truth for the signed-in user) ----------------------
  // useResumeSync loads the active resume from the database into the sections below and
  // autosaves edits back. The localStorage code above still runs unchanged: it now mirrors
  // whatever the database copy shows. Editing waits for the database load (`ready`), so a
  // resume that hasn't loaded can never be shown, edited or saved over the stored one.
  const applyDocument = useCallback((d: ResumeDocument) => {
    setPersonalInfo(d.personalInfo);
    setProfileSummary(d.profileSummary);
    setEducation(d.education);
    setExperience(d.experience);
    setSkills(d.skills);
    setCertifications(d.certifications);
    setProjects(d.projects);
    setAchievements(d.achievements);
  }, []);
  const sync = useResumeSync({ doc: resumeData, apply: applyDocument });
  const ready = hydrated && sync.phase.phase === 'ready';

  // Calculate progress. A section counts once it has something that prints: a just-added,
  // still-blank entry does not count (the PDF skips it too).
  const calculateProgress = () => {
    const sections = {
      personal:
        personalInfo.taglineTags.length > 0 ||
        Object.values(personalInfo).some((val) => typeof val === 'string' && val.trim() !== ''),
      summary: profileSummary.trim() !== '',
      experience: experience.some(experienceHasContent),
      education: education.some(entryHasContent),
      projects: projects.some(entryHasContent),
      skills: skills.length > 0,
      certifications: certifications.some(entryHasContent),
      achievements: achievements.some((a) => a.title.trim() !== ''),
    };
    
    const completedSections = Object.values(sections).filter(Boolean).length;
    return Math.round((completedSections / Object.keys(sections).length) * 100);
  };

  const progress = calculateProgress();
  // Anything the user has entered (the same test as the progress bar: blank entries don't count).
  const hasExistingData = progress > 0;

  // "Load example resume": fills every section with makeSampleResume(). Replaces everything,
  // so it only runs straight away on an empty resume; otherwise the user confirms first.
  const loadSample = () => {
    const sample = makeSampleResume();
    setPersonalInfo(sample.personalInfo);
    setProfileSummary(sample.profileSummary);
    setExperience(sample.experience);
    setEducation(sample.education);
    setProjects(sample.projects);
    setSkills(sample.skills);
    setCertifications(sample.certifications);
    setAchievements(sample.achievements);
    setConfirmSampleOpen(false);
  };
  const requestSample = () => (hasExistingData ? setConfirmSampleOpen(true) : loadSample());
  const cancelSample = useCallback(() => setConfirmSampleOpen(false), []);

  const handleDownloadPDF = async () => {
    if (isDownloading) return;
    setIsDownloading(true);
    try {
      // Loaded on demand so the PDF renderer only runs in the browser, on click.
      const [{ pdf }, { default: ResumePDF, registerResumeFonts }] = await Promise.all([
        import('@react-pdf/renderer'),
        import('./components/ResumePDF'),
      ]);
      // Inter font files are served from /public/fonts (same registration as the live preview).
      registerResumeFonts(`${window.location.origin}/fonts`);
      const blob = await pdf(<ResumePDF {...resumeData} />).toBlob();
      saveAs(blob, `${personalInfo.name || 'Resume'}.pdf`);
    } catch (err) {
      console.error('PDF generation failed:', err);
      alert('Could not generate the PDF. See the console for details.');
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Modern Top Bar */}
      <div className="bg-white shadow-md sticky top-0 z-50">
        <div className="max-w-8xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
          <div className="flex items-baseline gap-3">
            <h1 className="text-2xl font-bold text-gray-900">Resume Builder</h1>
            <span className="text-sm text-gray-500">v1.0</span>
            <span className="text-sm font-medium text-gray-600 border-l border-gray-300 pl-3">ATS-Friendly Resumes</span>
          </div>
          <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={requestSample}
            disabled={!ready}
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-300 bg-white text-gray-700 font-medium hover:bg-gray-50 transition-colors duration-200 disabled:opacity-50"
          >
            <HiOutlineDocumentDuplicate className="w-4 h-4" aria-hidden="true" />
            Load example resume
          </button>
          <SaveIndicator phase={sync.phase} status={sync.status} resumeName={sync.resumeName} />
          <button 
            id="download-btn"
            onClick={handleDownloadPDF}
            disabled={isDownloading || !ready}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors duration-200 ${
              isDownloading ? 'bg-blue-400' : 'bg-blue-600 hover:bg-blue-700'
            } text-white font-semibold shadow-md`}
          >
            {isDownloading ? (
              <>
                <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Generating...
              </>
            ) : (
              <>
                <HiDownload className="w-4 h-4" />
                Download PDF
              </>
            )}
          </button>
          <UserMenu />
          </div>
        </div>
      </div>

      <SaveProblemBanner
        status={sync.status}
        onKeepMine={sync.keepMine}
        onTakeTheirs={sync.takeTheirs}
        onSaveAsNew={sync.saveAsNew}
        onRetry={sync.retrySave}
      />

      {sync.phase.phase === 'recovery' && (
        <RecoveryDialog
          recovery={sync.phase.recovery}
          busy={sync.recoveryBusy}
          error={sync.recoveryError}
          onRestore={sync.restoreRecovered}
          onDiscard={sync.discardRecovered}
        />
      )}

      <ConfirmDialog
        open={confirmSampleOpen}
        title="Replace your resume with the example?"
        confirmLabel="Replace with example"
        onConfirm={loadSample}
        onCancel={cancelSample}
      >
        <p>
          Loading the example resume replaces everything you have entered in every section
          (personal info, summary, experience, education, projects, skills, certifications and
          achievements).
        </p>
        <p className="font-medium text-gray-800">This can&apos;t be undone. Download your PDF first if you want to keep a copy.</p>
      </ConfirmDialog>

      {/* Main Content */}
      {!ready ? (
        <LoadPanel phase={sync.phase} onRetry={sync.reload} />
      ) : (
      <div className="max-w-8xl mx-auto px-4 sm:px-6 lg:px-4 py-8">
        <div className="grid grid-cols-12 gap-4">
          {/* Left Sidebar */}
          <div className="col-span-2">
            <nav className="sticky top-24 space-y-1">
              <div className="bg-white rounded-xl shadow-sm border border-gray-200">
                <div className="p-4 space-y-4">
                  {/* Progress indicator */}
                  <div className="space-y-2">
                    <div className="flex justify-between items-center text-sm">
                      <span className="font-medium text-gray-900">Progress</span>
                      <span className="text-blue-600 font-medium">{progress}%</span>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-2">
                      <div 
                        className="bg-blue-600 h-2 rounded-full transition-all duration-500 ease-out"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>
                  
                  {/* Navigation Items */}
                  <div className="space-y-1">
                    {navigationItems.map((item) => {
                      const Icon = item.icon;
                      return (
                        <a
                          key={item.id}
                          href={`#${item.id}`}
                          className={`flex items-center gap-3 p-3 rounded-lg text-sm font-medium transition-all duration-200 ${
                            activeSection === item.id 
                              ? 'bg-blue-50 text-blue-600' 
                              : 'text-gray-600 hover:bg-gray-50'
                          }`}
                          onClick={() => setActiveSection(item.id)}
                          aria-current={activeSection === item.id ? 'page' : undefined}
                        >
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors duration-200 ${
                            activeSection === item.id ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-500'
                          }`}>
                            <Icon className="w-4 h-4" />
                          </div>
                          {item.name}
                          <HiChevronRight
                            aria-hidden="true"
                            className={`ml-auto ${activeSection === item.id ? 'text-blue-600' : 'text-gray-300'}`}
                          />
                        </a>
                      );
                    })}

                    {/* The account page is its own route, not a builder section: no progress weight. */}
                    <div className="border-t border-gray-100 !my-3" aria-hidden="true" />
                    <Link
                      href="/profile"
                      className="flex items-center gap-3 p-3 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50 transition-all duration-200"
                    >
                      <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-gray-100 text-gray-500">
                        <HiUserCircle className="w-4 h-4" />
                      </div>
                      Profile
                      <HiChevronRight aria-hidden="true" className="ml-auto text-gray-300" />
                    </Link>
                  </div>
                </div>
              </div>
            </nav>
          </div>

          {/* Middle Section - Form */}
          <div className="col-span-5">
            <div className="space-y-6">
              {/* Breadcrumb */}
              <div className="flex items-center gap-2 text-sm text-gray-600 bg-white p-4 rounded-lg border border-gray-200">
                <span className="font-medium text-gray-900">
                  Resume Details
                </span>
                <HiChevronRight className="text-gray-400" />
                <span className="text-blue-600 font-medium">
                  {navigationItems.find((item) => item.id === activeSection)?.name ?? activeSection}
                </span>
              </div>

              {/* Form Sections */}
              <div className="space-y-6">
                {activeSection === 'personal' && (
                  <div className="bg-white rounded-xl shadow-sm border border-gray-200 transition-all duration-200 p-6">
                    <PersonalInfo data={personalInfo} onChange={setPersonalInfo} />
                  </div>
                )}
                
                {activeSection === 'summary' && (
                  <div className="bg-white rounded-xl shadow-sm border border-gray-200 transition-all duration-200 p-6">
                    <ProfileSummary summary={profileSummary} onChange={setProfileSummary} />
                  </div>
                )}
                
                {activeSection === 'experience' && (
                  <div className="bg-white rounded-xl shadow-sm border border-gray-200 transition-all duration-200 p-6">
                    <ExperienceSection experience={experience} onChange={setExperience} />
                  </div>
                )}
                
                {activeSection === 'education' && (
                  <div className="bg-white rounded-xl shadow-sm border border-gray-200 transition-all duration-200 p-6">
                    <EducationSection education={education} onChange={setEducation} />
                  </div>
                )}
                
                {activeSection === 'skills' && (
                  <div className="bg-white rounded-xl shadow-sm border border-gray-200 transition-all duration-200 p-6">
                    <SkillsSection skills={skills} onChange={setSkills} />
                  </div>
                )}
                
                {activeSection === 'projects' && (
                  <div className="bg-white rounded-xl shadow-sm border border-gray-200 transition-all duration-200 p-6">
                    <ProjectsSection projects={projects} onChange={setProjects} />
                  </div>
                )}
                
                {activeSection === 'certifications' && (
                  <div className="bg-white rounded-xl shadow-sm border border-gray-200 transition-all duration-200 p-6">
                    <CertificationsSection certifications={certifications} onChange={setCertifications} />
                  </div>
                )}

                {activeSection === 'achievements' && (
                  <div className="bg-white rounded-xl shadow-sm border border-gray-200 transition-all duration-200 p-6">
                    <AchievementsSection achievements={achievements} onChange={setAchievements} />
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Section - Preview */}
          <div className="col-span-5 min-w-0">
            {/* Fills the viewport below the sticky header (top-24 = 6rem, plus 1.5rem bottom
                gap); the preview fits the page to the panel width, so nothing overflows. Its
                toolbar's Download button calls the same handler as the header button. */}
            <div className="sticky top-24 [&:has(.preview-overlay)]:z-[100] h-[calc(100vh-7.5rem)] min-h-[28rem] bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
              {hydrated ? (
                <ResumeViewer data={resumeData} onDownload={handleDownloadPDF} downloading={isDownloading} />
              ) : (
                <PreviewPlaceholder />
              )}
            </div>
          </div>
        </div>
      </div>
      )}
    </div>
  );
}
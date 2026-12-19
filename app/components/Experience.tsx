'use client';

import React from 'react';
import { MdAdd, MdBusinessCenter, MdInfo, MdFolderOpen } from 'react-icons/md';
import { ExperienceEntry, SubProject, newId } from '../lib/resume';
import MonthInput from './ui/MonthInput';
import ConfirmDeleteButton from './ui/ConfirmDeleteButton';

interface ExperienceSectionProps {
  experience: ExperienceEntry[];
  onChange: (experience: ExperienceEntry[]) => void;
}

export default function ExperienceSection({ experience, onChange }: ExperienceSectionProps) {
  const addExperience = () => {
    onChange([
      ...experience,
      {
        id: newId(),
        company: '',
        position: '',
        location: '',
        employmentType: '',
        startDate: '',
        endDate: '',
        current: false,
        description: '',
        subProjects: [],
      },
    ]);
  };

  const removeExperience = (id: string) => {
    onChange(experience.filter((exp) => exp.id !== id));
  };

  const updateExperience = (
    id: string,
    field: 'company' | 'position' | 'location' | 'employmentType' | 'startDate' | 'endDate' | 'description',
    value: string
  ) => {
    onChange(
      experience.map((exp) =>
        exp.id === id ? { ...exp, [field]: value } : exp
      )
    );
  };

  // Checking "currently working here" clears the end date: the resume prints "Present" instead.
  const setCurrent = (id: string, current: boolean) => {
    onChange(
      experience.map((exp) =>
        exp.id === id ? { ...exp, current, endDate: current ? '' : exp.endDate } : exp
      )
    );
  };

  const setSubProjects = (expId: string, update: (subs: SubProject[]) => SubProject[]) => {
    onChange(
      experience.map((exp) =>
        exp.id === expId ? { ...exp, subProjects: update(exp.subProjects || []) } : exp
      )
    );
  };

  const addSubProject = (expId: string) =>
    setSubProjects(expId, (subs) => [...subs, { id: newId(), name: '', description: '' }]);

  const removeSubProject = (expId: string, subId: string) =>
    setSubProjects(expId, (subs) => subs.filter((s) => s.id !== subId));

  const updateSubProject = (expId: string, subId: string, field: 'name' | 'description', value: string) =>
    setSubProjects(expId, (subs) => subs.map((s) => (s.id === subId ? { ...s, [field]: value } : s)));

  return (
    <div>
      {/* Section Header */}
      <div className="border-b pb-4 mb-6">
        <h2 className="text-lg font-semibold text-gray-900">Work Experience</h2>
        <p className="text-sm text-gray-500 mt-1">Add your relevant work experience</p>
      </div>

      {/* Writing Tips */}
      <div className="bg-blue-50 border border-blue-100 rounded-lg p-4 flex gap-3 mb-6">
        <MdInfo className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
        <div className="text-sm text-blue-700">
          <p className="font-medium mb-1">Tips for writing effective job descriptions:</p>
          <ul className="list-disc ml-4 space-y-1">
            <li>Use action verbs to start each bullet point</li>
            <li>Include quantifiable achievements and metrics</li>
            <li>Focus on your impact and contributions</li>
            <li>Keep descriptions concise and relevant</li>
          </ul>
        </div>
      </div>

      <div className="space-y-6">
        {experience.map((exp, index) => (
          <div 
            key={exp.id} 
            className="bg-white border border-gray-200 rounded-xl p-6 space-y-6 relative hover:shadow-md transition-shadow duration-200"
          >
            {/* Experience Entry Header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="bg-blue-50 p-2 rounded-lg">
                  <MdBusinessCenter className="w-5 h-5 text-blue-600" />
                </div>
                <h3 className="font-medium text-gray-900">Experience #{index + 1}</h3>
              </div>
              <ConfirmDeleteButton
                itemLabel={exp.company.trim() || `Experience #${index + 1}`}
                onConfirm={() => removeExperience(exp.id)}
              />
            </div>

            {/* Form Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Company */}
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-gray-700">
                  Company Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={exp.company}
                  onChange={(e) => updateExperience(exp.id, 'company', e.target.value)}
                  placeholder="Google"
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all duration-200"
                />
              </div>

              {/* Position */}
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-gray-700">
                  Job Title <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={exp.position}
                  onChange={(e) => updateExperience(exp.id, 'position', e.target.value)}
                  placeholder="Senior Software Engineer"
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all duration-200"
                />
              </div>

              {/* Location */}
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-gray-700">
                  Location <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={exp.location}
                  onChange={(e) => updateExperience(exp.id, 'location', e.target.value)}
                  placeholder="Mountain View, CA"
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all duration-200"
                />
              </div>

              {/* Employment Type */}
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-gray-700">
                  Employment Type
                </label>
                <select
                  value={exp.employmentType}
                  onChange={(e) => updateExperience(exp.id, 'employmentType', e.target.value)}
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all duration-200"
                >
                  <option value="">Select Type</option>
                  <option value="full-time">Full-time</option>
                  <option value="part-time">Part-time</option>
                  <option value="contract">Contract</option>
                  <option value="internship">Internship</option>
                </select>
              </div>

              {/* Dates */}
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-gray-700">
                  Start Date <span className="text-red-500">*</span>
                </label>
                <MonthInput
                  value={exp.startDate}
                  onChange={(v) => updateExperience(exp.id, 'startDate', v)}
                  aria-label="Start date"
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all duration-200"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-gray-700">
                  End Date {!exp.current && <span className="text-red-500">*</span>}
                </label>
                {exp.current ? (
                  <div className="w-full px-4 py-2.5 bg-gray-100 border border-gray-200 rounded-lg text-gray-500">
                    Present
                  </div>
                ) : (
                  <MonthInput
                    value={exp.endDate}
                    onChange={(v) => updateExperience(exp.id, 'endDate', v)}
                    aria-label="End date"
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all duration-200"
                  />
                )}
                <label className="flex items-center gap-2 pt-1 text-sm text-gray-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={exp.current}
                    onChange={(e) => setCurrent(exp.id, e.target.checked)}
                    className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  I currently work here
                </label>
              </div>
            </div>

            {/* Description */}
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-gray-700">
                Description{' '}
                {exp.subProjects?.length ? (
                  <span className="text-gray-400 text-xs">(optional with sub-projects)</span>
                ) : (
                  <span className="text-red-500">*</span>
                )}
              </label>
              <textarea
                value={exp.description}
                onChange={(e) => updateExperience(exp.id, 'description', e.target.value)}
                placeholder={`Developed and maintained scalable web applications using React and Node.js
Improved application performance by 40% through code optimization
Led a team of 5 developers in delivering critical features`}
                rows={4}
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all duration-200 font-mono text-sm"
              />
              <p className="text-xs text-gray-500 mt-1">
                One achievement or responsibility per line. Don&apos;t type bullet characters (•, -, *): the resume adds the bullets.
              </p>
            </div>

            {/* Sub-projects (optional) */}
            <div className="space-y-3 border-t border-gray-100 pt-5">
              <div>
                <h4 className="text-sm font-medium text-gray-700">
                  Sub-projects <span className="text-gray-400 text-xs font-normal">(optional)</span>
                </h4>
                <p className="text-xs text-gray-500 mt-1">
                  Worked on several distinct projects in this role? Give each one a name and its own
                  bullets. They appear on the resume below the bullets above.
                </p>
              </div>

              {(exp.subProjects || []).map((sub, subIndex) => (
                <div key={sub.id} className="bg-gray-50 border border-gray-200 rounded-lg p-4 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-sm font-medium text-gray-700">
                      <MdFolderOpen className="w-4 h-4 text-blue-600" />
                      Sub-project #{subIndex + 1}
                    </div>
                    <ConfirmDeleteButton
                      compact
                      itemLabel={sub.name.trim() || `Sub-project #${subIndex + 1}`}
                      onConfirm={() => removeSubProject(exp.id, sub.id)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor={`sub-name-${sub.id}`} className="block text-sm font-medium text-gray-700">
                      Sub-project Name
                    </label>
                    <input
                      id={`sub-name-${sub.id}`}
                      type="text"
                      value={sub.name}
                      onChange={(e) => updateSubProject(exp.id, sub.id, 'name', e.target.value)}
                      placeholder="Payments Platform (Backend)"
                      className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all duration-200"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor={`sub-desc-${sub.id}`} className="block text-sm font-medium text-gray-700">
                      Bullets
                    </label>
                    <textarea
                      id={`sub-desc-${sub.id}`}
                      value={sub.description}
                      onChange={(e) => updateSubProject(exp.id, sub.id, 'description', e.target.value)}
                      placeholder={'Rebuilt the checkout service, cutting p95 latency by 45%\nAdded contract tests across 12 services'}
                      rows={3}
                      className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all duration-200 font-mono text-sm"
                    />
                    <p className="text-xs text-gray-500">One bullet per line, without bullet characters.</p>
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={() => addSubProject(exp.id)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-blue-600 border border-dashed border-blue-300 rounded-lg hover:bg-blue-50 transition-colors"
              >
                <MdAdd className="w-4 h-4" />
                Add Sub-project
              </button>
            </div>
          </div>
        ))}

        {/* Add Experience Button */}
        <button
          onClick={addExperience}
          className="w-full py-3 px-4 border-2 border-dashed border-gray-300 rounded-lg text-sm font-medium text-gray-600 hover:border-blue-500 hover:text-blue-500 transition-colors flex items-center justify-center gap-2 hover:bg-blue-50"
        >
          <MdAdd className="w-5 h-5" />
          Add Another Experience
        </button>
      </div>
    </div>
  );
}
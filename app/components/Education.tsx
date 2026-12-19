'use client';

import React from 'react';
import { MdAdd } from 'react-icons/md';
import { HiAcademicCap } from 'react-icons/hi';
import { FaRegCalendarAlt } from 'react-icons/fa';
import { newId } from '../lib/resume';
import MonthInput from './ui/MonthInput';
import ConfirmDeleteButton from './ui/ConfirmDeleteButton';

interface Education {
  id: string;
  school: string;
  /** City / country of the institution; printed after its name ("School, Location"). */
  location?: string;
  degree: string;
  field: string;
  startDate: string;
  endDate: string;
  gpa?: string;
  /** Comma-separated; printed as "Relevant Coursework: ..." under the entry. */
  coursework?: string;
}

type EducationField = Exclude<keyof Education, 'id'>;

interface EducationSectionProps {
  education: Education[];
  onChange: (education: Education[]) => void;
}

const inputClass =
  'w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all duration-200';

export default function EducationSection({ education, onChange }: EducationSectionProps) {
  const addEducation = () => {
    onChange([
      ...education,
      {
        id: newId(),
        school: '',
        location: '',
        degree: '',
        field: '',
        startDate: '',
        endDate: '',
        gpa: '',
        coursework: '',
      },
    ]);
  };

  const removeEducation = (id: string) => {
    onChange(education.filter((edu) => edu.id !== id));
  };

  const updateEducation = (id: string, field: EducationField, value: string) => {
    onChange(
      education.map((edu) =>
        edu.id === id ? { ...edu, [field]: value } : edu
      )
    );
  };

  /** A labelled text input bound to one field of an entry. */
  const textField = (
    edu: Education,
    field: EducationField,
    label: React.ReactNode,
    placeholder: string,
    extraClass = ''
  ) => (
    <div className={`space-y-1.5 ${extraClass}`}>
      <label htmlFor={`edu-${field}-${edu.id}`} className="block text-sm font-medium text-gray-700">
        {label}
      </label>
      <input
        id={`edu-${field}-${edu.id}`}
        type="text"
        value={edu[field] ?? ''}
        onChange={(e) => updateEducation(edu.id, field, e.target.value)}
        placeholder={placeholder}
        className={inputClass}
      />
    </div>
  );

  const required = <span className="text-red-500">*</span>;
  const optional = <span className="text-gray-400 text-xs">(optional)</span>;

  /** Month picker with a calendar icon. */
  const monthField = (edu: Education, field: 'startDate' | 'endDate', label: string) => (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium text-gray-700">
        {label} {required}
      </label>
      <div className="relative">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none z-10">
          <FaRegCalendarAlt className="h-4 w-4 text-gray-400" />
        </div>
        <MonthInput
          value={edu[field]}
          onChange={(v) => updateEducation(edu.id, field, v)}
          aria-label={label}
          placeholderOffsetClass="left-10"
          className={`${inputClass} pl-10 text-gray-600`}
        />
      </div>
    </div>
  );

  return (
    <div>
      {/* Section Header */}
      <div className="border-b pb-4 mb-6">
        <h2 className="text-lg font-semibold text-gray-900">Education</h2>
        <p className="text-sm text-gray-500 mt-1">Add your educational background and qualifications</p>
      </div>

      <div className="space-y-6">
        {education.map((edu, index) => (
          <div 
            key={edu.id} 
            className="bg-white border border-gray-200 rounded-xl p-6 space-y-6 relative hover:shadow-md transition-shadow duration-200"
          >
            {/* Education Entry Header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="bg-blue-50 p-2 rounded-lg">
                  <HiAcademicCap className="w-5 h-5 text-blue-600" />
                </div>
                <h3 className="font-medium text-gray-900">Education #{index + 1}</h3>
              </div>
              <ConfirmDeleteButton
                itemLabel={edu.school.trim() || `Education #${index + 1}`}
                onConfirm={() => removeEducation(edu.id)}
              />
            </div>

            {/* Form Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {textField(edu, 'school', <>School/University {required}</>, 'Harvard University')}
              {textField(edu, 'location', <>Location {optional}</>, 'Cambridge, MA')}
              {textField(edu, 'degree', <>Degree {required}</>, 'Bachelor of Science')}
              {textField(edu, 'field', <>Field of Study {required}</>, 'Computer Science')}
              {monthField(edu, 'startDate', 'Start Date')}
              {monthField(edu, 'endDate', 'End Date')}
              {textField(edu, 'gpa', <>GPA {optional}</>, '7.5/10.0')}
              <div className="hidden md:block" aria-hidden="true" />
              <div className="md:col-span-2 space-y-1.5">
                {textField(edu, 'coursework', <>Relevant Coursework {optional}</>, 'Data Structures, Operating Systems, Databases')}
                <p className="text-xs text-gray-500">Separate courses with commas</p>
              </div>
            </div>
          </div>
        ))}

        {/* Add Education Button */}
        <button
          onClick={addEducation}
          className="w-full py-3 px-4 border-2 border-dashed border-gray-300 rounded-lg text-sm font-medium text-gray-600 hover:border-blue-500 hover:text-blue-500 transition-colors flex items-center justify-center gap-2 hover:bg-blue-50"
        >
          <MdAdd className="w-5 h-5" />
          Add Another Education
        </button>
      </div>
    </div>
  );
}

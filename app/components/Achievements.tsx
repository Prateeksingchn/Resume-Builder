'use client';

import React from 'react';
import { MdAdd, MdDelete, MdInfo, MdEmojiEvents, MdLink } from 'react-icons/md';
import { Achievement, newId } from '../lib/resume';

interface AchievementsSectionProps {
  achievements: Achievement[];
  onChange: (achievements: Achievement[]) => void;
}

const inputClass =
  'w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all duration-200';

export default function AchievementsSection({ achievements, onChange }: AchievementsSectionProps) {
  const addAchievement = () => {
    onChange([
      ...achievements,
      { id: newId(), title: '', issuer: '', date: '', details: '', url: '' },
    ]);
  };

  const removeAchievement = (id: string) => {
    onChange(achievements.filter((a) => a.id !== id));
  };

  const updateAchievement = (id: string, field: keyof Achievement, value: string) => {
    onChange(achievements.map((a) => (a.id === id ? { ...a, [field]: value } : a)));
  };

  return (
    <div>
      {/* Section Header */}
      <div className="border-b pb-4 mb-6">
        <h2 className="text-lg font-semibold text-gray-900">Achievements</h2>
        <p className="text-sm text-gray-500 mt-1">
          Add awards, competition rankings, exam results and other recognition
        </p>
      </div>

      {/* Tips Section */}
      <div className="bg-blue-50 border border-blue-100 rounded-lg p-4 flex gap-3 mb-6">
        <MdInfo className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
        <div className="text-sm text-blue-700">
          <p className="font-medium mb-1">Tips for adding achievements:</p>
          <ul className="list-disc ml-4 space-y-1">
            <li>Lead with the result: rank, place or score</li>
            <li>Give scale where you can (e.g. &quot;out of 40,000 participants&quot;)</li>
            <li>Name the organizer or exam so it can be recognised</li>
            <li>Keep each one to a single line</li>
          </ul>
        </div>
      </div>

      <div className="space-y-6">
        {achievements.map((ach, index) => (
          <div
            key={ach.id}
            className="bg-white border border-gray-200 rounded-xl p-6 space-y-6 relative hover:shadow-md transition-shadow duration-200"
          >
            {/* Entry Header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="bg-blue-50 p-2 rounded-lg">
                  <MdEmojiEvents className="w-5 h-5 text-blue-600" />
                </div>
                <h3 className="font-medium text-gray-900">Achievement #{index + 1}</h3>
              </div>
              <button
                onClick={() => removeAchievement(ach.id)}
                aria-label={`Remove achievement ${index + 1}`}
                className="text-gray-400 hover:text-red-500 transition-colors p-2 hover:bg-red-50 rounded-lg group"
              >
                <MdDelete className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Title */}
              <div className="space-y-1.5 md:col-span-2">
                <label htmlFor={`ach-title-${ach.id}`} className="block text-sm font-medium text-gray-700">
                  Achievement <span className="text-red-500">*</span>
                </label>
                <input
                  id={`ach-title-${ach.id}`}
                  type="text"
                  value={ach.title}
                  onChange={(e) => updateAchievement(ach.id, 'title', e.target.value)}
                  placeholder="e.g., 1st Place, National Coding Championship"
                  className={inputClass}
                />
              </div>

              {/* Issuer */}
              <div className="space-y-1.5">
                <label htmlFor={`ach-issuer-${ach.id}`} className="block text-sm font-medium text-gray-700">
                  Awarded By / Organizer <span className="text-gray-400 text-xs">(optional)</span>
                </label>
                <input
                  id={`ach-issuer-${ach.id}`}
                  type="text"
                  value={ach.issuer}
                  onChange={(e) => updateAchievement(ach.id, 'issuer', e.target.value)}
                  placeholder="e.g., ACM, Google, GATE"
                  className={inputClass}
                />
              </div>

              {/* Date */}
              <div className="space-y-1.5">
                <label htmlFor={`ach-date-${ach.id}`} className="block text-sm font-medium text-gray-700">
                  Date <span className="text-gray-400 text-xs">(optional)</span>
                </label>
                <input
                  id={`ach-date-${ach.id}`}
                  type="month"
                  value={ach.date}
                  onChange={(e) => updateAchievement(ach.id, 'date', e.target.value)}
                  className={inputClass}
                />
              </div>

              {/* Details */}
              <div className="space-y-1.5 md:col-span-2">
                <label htmlFor={`ach-details-${ach.id}`} className="block text-sm font-medium text-gray-700">
                  Details <span className="text-gray-400 text-xs">(optional)</span>
                </label>
                <input
                  id={`ach-details-${ach.id}`}
                  type="text"
                  value={ach.details}
                  onChange={(e) => updateAchievement(ach.id, 'details', e.target.value)}
                  placeholder="e.g., Top 1% of 40,000 participants"
                  className={inputClass}
                />
              </div>

              {/* URL */}
              <div className="space-y-1.5 md:col-span-2">
                <label htmlFor={`ach-url-${ach.id}`} className="block text-sm font-medium text-gray-700">
                  Link <span className="text-gray-400 text-xs">(optional)</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <MdLink className="h-5 w-5 text-gray-400" />
                  </div>
                  <input
                    id={`ach-url-${ach.id}`}
                    type="url"
                    value={ach.url}
                    onChange={(e) => updateAchievement(ach.id, 'url', e.target.value)}
                    placeholder="https://example.com/results"
                    className={`${inputClass} pl-10`}
                  />
                </div>
              </div>
            </div>
          </div>
        ))}

        {/* Add Button */}
        <button
          onClick={addAchievement}
          className="w-full py-3 px-4 border-2 border-dashed border-gray-300 rounded-lg text-sm font-medium text-gray-600 hover:border-blue-500 hover:text-blue-500 transition-colors flex items-center justify-center gap-2 hover:bg-blue-50"
        >
          <MdAdd className="w-5 h-5" />
          Add Another Achievement
        </button>
      </div>
    </div>
  );
}

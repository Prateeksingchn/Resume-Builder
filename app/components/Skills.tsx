'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { MdAdd, MdClose, MdInfo, MdSearch } from 'react-icons/md';
import { FaTools } from 'react-icons/fa';
import { newId } from '../lib/resume';
import { SKILL_CATEGORIES, categoryStyle, suggestionsFor } from '../lib/skillsCatalog';

interface Skill {
  id: string;
  name: string;
  category: string;
}

interface SkillsSectionProps {
  skills: Skill[];
  onChange: (skills: Skill[]) => void;
}

const MAX_SUGGESTIONS = 30;
const lower = (s: string) => s.trim().toLowerCase();

export default function SkillsSection({ skills, onChange }: SkillsSectionProps) {
  const [selectedCategory, setSelectedCategory] = useState('');
  const [showCustomCategory, setShowCustomCategory] = useState(false);
  const [customCategory, setCustomCategory] = useState('');
  const [newSkill, setNewSkill] = useState('');
  const [message, setMessage] = useState('');
  const skillInputRef = useRef<HTMLInputElement>(null);

  // The category new skills go into: a listed one, or the custom name being typed.
  const category = (showCustomCategory ? customCategory : selectedCategory).trim();

  // Custom categories the user already has, so more skills can be added to them later.
  const customInUse = useMemo(() => {
    const listed = new Set(SKILL_CATEGORIES.map((c) => c.name));
    return Array.from(new Set(skills.map((s) => s.category))).filter((c) => c && !listed.has(c));
  }, [skills]);

  // Suggestions for the chosen category: not already added there, narrowed by what is typed.
  const suggestions = useMemo(() => {
    const have = new Set(skills.filter((s) => s.category === category).map((s) => lower(s.name)));
    const typed = lower(newSkill);
    return suggestionsFor(category).filter((name) => !have.has(lower(name)) && lower(name).includes(typed));
  }, [skills, category, newSkill]);

  const addSkill = (rawName: string) => {
    const typed = rawName.trim();
    if (!typed || !category) return;
    // Use the catalog's spelling when the typed name matches one ("react" -> "React").
    const name = suggestionsFor(category).find((s) => lower(s) === lower(typed)) ?? typed;
    if (skills.some((s) => s.category === category && lower(s.name) === lower(name))) {
      setMessage(`${name} is already listed under ${category}.`);
      return;
    }
    onChange([...skills, { id: newId(), name, category }]);
    setNewSkill('');
    setMessage('');
    skillInputRef.current?.focus();
  };

  const removeSkill = (id: string) => {
    onChange(skills.filter((skill) => skill.id !== id));
  };

  // Group by category, in first-seen order (the order the PDF prints them).
  const groupedSkills = skills.reduce((acc, skill) => {
    (acc[skill.category] = acc[skill.category] || []).push(skill);
    return acc;
  }, {} as Record<string, Skill[]>);

  return (
    <div>
      {/* Section Header */}
      <div className="border-b pb-4 mb-6">
        <h2 className="text-lg font-semibold text-gray-900">Skills</h2>
        <p className="text-sm text-gray-500 mt-1">Add your technical and professional skills</p>
      </div>

      {/* Tips Section */}
      <div className="bg-blue-50 border border-blue-100 rounded-lg p-4 flex gap-3 mb-6">
        <MdInfo className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
        <div className="text-sm text-blue-700">
          <p className="font-medium mb-1">Tips for adding skills:</p>
          <ul className="list-disc ml-4 space-y-1">
            <li>Pick a category, then click a suggestion or type your own</li>
            <li>Each category prints as one line on the resume, in the order you add them</li>
            <li>List the skills the job description asks for first</li>
            <li>Keep skills concise and specific</li>
          </ul>
        </div>
      </div>

      <div className="space-y-6">
        {/* Add Skills Form */}
        <div className="bg-white border border-gray-200 rounded-xl p-6 space-y-4">
          {/* Category Selection */}
          <div className="space-y-1.5">
            <span className="block text-sm font-medium text-gray-700">
              Skill Category <span className="text-red-500">*</span>
            </span>
            <CategorySelect
              selectedCategory={selectedCategory}
              showCustomCategory={showCustomCategory}
              customInUse={customInUse}
              onSelect={(value) => {
                setShowCustomCategory(false);
                setSelectedCategory(value);
                setMessage('');
              }}
              onSelectCustom={() => {
                setShowCustomCategory(true);
                setSelectedCategory('');
                setMessage('');
              }}
            />
            {showCustomCategory && (
              <input
                type="text"
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
                placeholder="Enter custom category, e.g. Soft Skills"
                aria-label="Custom category name"
                autoFocus
                className="mt-2 w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all duration-200"
              />
            )}
          </div>

          {/* Skill Input */}
          <div className="space-y-1.5">
            <label htmlFor="skill-name" className="block text-sm font-medium text-gray-700">
              Skill Name <span className="text-red-500">*</span>
            </label>
            <div className="flex gap-3">
              <input
                id="skill-name"
                ref={skillInputRef}
                type="text"
                value={newSkill}
                onChange={(e) => {
                  setNewSkill(e.target.value);
                  setMessage('');
                }}
                placeholder={category ? `Type to filter ${category} suggestions, or enter your own` : 'Choose a category first'}
                className="flex-1 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all duration-200"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addSkill(newSkill);
                  }
                }}
              />
              <button
                type="button"
                onClick={() => addSkill(newSkill)}
                disabled={!newSkill.trim() || !category}
                className="px-6 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                <MdAdd className="w-5 h-5" />
                Add
              </button>
            </div>
            {message && (
              <p role="status" className="text-xs text-amber-700">
                {message}
              </p>
            )}
          </div>

          {/* Suggestions for the chosen category */}
          {category && suggestionsFor(category).length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-gray-500">
                Suggestions for {category}
                {newSkill.trim() ? ` matching "${newSkill.trim()}"` : ''} (click to add)
              </p>
              {suggestions.length > 0 ? (
                <div className="flex flex-wrap gap-2" aria-label={`Suggested ${category} skills`}>
                  {suggestions.slice(0, MAX_SUGGESTIONS).map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => addSkill(name)}
                      className="flex items-center gap-1 px-2.5 py-1 text-sm rounded-full border border-gray-200 bg-white text-gray-700 hover:border-blue-500 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                    >
                      <MdAdd className="w-3.5 h-3.5" aria-hidden="true" />
                      {name}
                    </button>
                  ))}
                  {suggestions.length > MAX_SUGGESTIONS && (
                    <span className="self-center text-xs text-gray-400">
                      +{suggestions.length - MAX_SUGGESTIONS} more, type to narrow
                    </span>
                  )}
                </div>
              ) : (
                <p className="text-xs text-gray-400">
                  {newSkill.trim()
                    ? 'No suggestion matches. Press Enter or Add to use what you typed.'
                    : 'Every suggestion in this category is already added.'}
                </p>
              )}
            </div>
          )}
          {category && suggestionsFor(category).length === 0 && (
            <p className="text-xs text-gray-400">No suggestions for custom categories. Type a skill and press Enter.</p>
          )}
        </div>

        {/* Display Skills */}
        <div className="space-y-6">
          {Object.entries(groupedSkills).map(([groupName, categorySkills]) => (
            <div key={groupName} className="bg-white border border-gray-200 rounded-xl p-6">
              <div className="flex items-center gap-2 mb-4">
                <div className={`p-2 rounded-lg ${categoryStyle(groupName).chip}`}>
                  <FaTools className="w-4 h-4" />
                </div>
                <h3 className="font-medium text-gray-900">{groupName}</h3>
              </div>

              <div className="flex flex-wrap gap-2">
                {categorySkills.map((skill) => (
                  <div
                    key={skill.id}
                    className="flex items-center gap-1.5 bg-gray-50 pl-3 pr-1.5 py-1.5 rounded-lg group hover:bg-gray-100 transition-colors"
                  >
                    <span className="text-sm text-gray-700">{skill.name}</span>
                    <button
                      type="button"
                      onClick={() => removeSkill(skill.id)}
                      aria-label={`Remove ${skill.name}`}
                      title={`Remove ${skill.name}`}
                      className="p-0.5 rounded text-gray-400 hover:text-red-500 focus-visible:text-red-500 transition-colors"
                    >
                      <MdClose className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

interface CategorySelectProps {
  selectedCategory: string;
  showCustomCategory: boolean;
  /** Custom category names already used by saved skills. */
  customInUse: string[];
  onSelect: (value: string) => void;
  onSelectCustom: () => void;
}

function CategorySelect({ selectedCategory, showCustomCategory, customInUse, onSelect, onSelectCustom }: CategorySelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  // Close on a click outside, or on Escape.
  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setIsOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKey);
    searchRef.current?.focus();
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [isOpen]);

  const options = [
    ...SKILL_CATEGORIES.map((c) => ({ name: c.name, dot: c.dot })),
    ...customInUse.map((name) => ({ name, dot: categoryStyle(name).dot })),
  ];
  const q = lower(query);
  const filtered = q ? options.filter((o) => lower(o.name).includes(q)) : options;

  const choose = (name: string) => {
    onSelect(name);
    setIsOpen(false);
    setQuery('');
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listId}
        className="w-full flex items-center justify-between px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg hover:bg-white focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all duration-200"
      >
        <span className="flex items-center gap-2 text-gray-700">
          {selectedCategory && <span className={`w-2.5 h-2.5 rounded-full ${categoryStyle(selectedCategory).dot}`} />}
          {showCustomCategory ? 'Custom category' : selectedCategory || 'Select Category'}
        </span>
        <svg
          className={`w-5 h-5 text-gray-400 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute z-20 w-full mt-2 bg-white border border-gray-200 rounded-lg shadow-lg">
          <div className="px-2 py-2 border-b border-gray-100 relative">
            <MdSearch className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" aria-hidden="true" />
            <input
              ref={searchRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                // Enter picks the first match.
                if (e.key === 'Enter' && filtered.length > 0) {
                  e.preventDefault();
                  choose(filtered[0].name);
                }
              }}
              placeholder="Search categories..."
              aria-label="Search categories"
              className="w-full pl-8 pr-3 py-1.5 bg-gray-50 border border-gray-200 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>
          <div id={listId} role="listbox" aria-label="Skill categories" className="py-1 max-h-60 overflow-auto">
            {filtered.map(({ name, dot }) => (
              <button
                key={name}
                type="button"
                role="option"
                aria-selected={selectedCategory === name}
                onClick={() => choose(name)}
                className={`w-full text-left px-4 py-2 hover:bg-gray-50 flex items-center gap-2 ${
                  selectedCategory === name ? 'bg-blue-50' : ''
                }`}
              >
                <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${dot}`} aria-hidden="true" />
                <span className="text-gray-700">{name}</span>
              </button>
            ))}
            {filtered.length === 0 && <p className="px-4 py-2 text-sm text-gray-400">No category matches &quot;{query}&quot;</p>}
          </div>
          <div className="border-t border-gray-100 py-1">
            <button
              type="button"
              onClick={() => {
                onSelectCustom();
                setIsOpen(false);
                setQuery('');
              }}
              className="w-full text-left px-4 py-2 hover:bg-gray-50 flex items-center gap-2 text-blue-600"
            >
              <MdAdd className="w-4 h-4" />
              <span>Add Custom Category</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

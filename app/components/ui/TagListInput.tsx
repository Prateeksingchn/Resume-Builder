'use client';

import React, { useRef, useState } from 'react';
import { MdAdd, MdClose, MdChevronLeft, MdChevronRight } from 'react-icons/md';

interface TagListInputProps {
  id: string;
  /** Tags in order. */
  tags: string[];
  onChange: (tags: string[]) => void;
  placeholder?: string;
  /** Shown between tags in the live preview line (should match how they print). */
  separator: string;
}

/**
 * Ordered list of short text tags: type one and press Enter (or Add), move tags left/right to
 * reorder, and remove with ×. Blank and duplicate (case-insensitive) tags are refused.
 */
export default function TagListInput({ id, tags, onChange, placeholder, separator }: TagListInputProps) {
  const [draft, setDraft] = useState('');
  const [message, setMessage] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const add = () => {
    const tag = draft.trim();
    if (!tag) return;
    if (tags.some((t) => t.toLowerCase() === tag.toLowerCase())) {
      setMessage(`"${tag}" is already in the list.`);
      return;
    }
    onChange([...tags, tag]);
    setDraft('');
    setMessage('');
    inputRef.current?.focus();
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= tags.length) return;
    const next = [...tags];
    [next[from], next[to]] = [next[to], next[from]];
    onChange(next);
  };

  const remove = (index: number) => onChange(tags.filter((_, i) => i !== index));

  return (
    <div className="space-y-2">
      <div className="flex gap-3">
        <input
          id={id}
          ref={inputRef}
          type="text"
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            setMessage('');
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
          placeholder={placeholder}
          className="flex-1 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all duration-200"
        />
        <button
          type="button"
          onClick={add}
          disabled={!draft.trim()}
          className="px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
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

      {tags.length > 0 && (
        <ol className="flex flex-wrap gap-2" aria-label="Tagline tags, in print order">
          {tags.map((tag, i) => (
            <li
              // Tags are unique (duplicates are refused), so the tag itself is a stable key: a
              // moved chip keeps its DOM node, and keyboard focus stays on the button pressed.
              key={tag}
              className="flex items-center gap-0.5 bg-blue-50 border border-blue-100 text-blue-800 rounded-lg pl-1 pr-1 py-1 text-sm"
            >
              <button
                type="button"
                onClick={() => move(i, i - 1)}
                disabled={i === 0}
                aria-label={`Move "${tag}" earlier`}
                title="Move earlier"
                className="p-0.5 rounded text-blue-400 hover:text-blue-700 hover:bg-blue-100 disabled:opacity-30 disabled:hover:bg-transparent disabled:cursor-default"
              >
                <MdChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-1">{tag}</span>
              <button
                type="button"
                onClick={() => move(i, i + 1)}
                disabled={i === tags.length - 1}
                aria-label={`Move "${tag}" later`}
                title="Move later"
                className="p-0.5 rounded text-blue-400 hover:text-blue-700 hover:bg-blue-100 disabled:opacity-30 disabled:hover:bg-transparent disabled:cursor-default"
              >
                <MdChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => remove(i)}
                aria-label={`Remove "${tag}"`}
                title="Remove"
                className="p-0.5 rounded text-blue-400 hover:text-red-600 hover:bg-red-50"
              >
                <MdClose className="w-4 h-4" />
              </button>
            </li>
          ))}
        </ol>
      )}

      <p className="text-xs text-gray-500">
        {tags.length > 0 ? (
          <>
            Prints under your name as: <span className="font-medium text-gray-700">{tags.join(separator)}</span>
          </>
        ) : (
          'Add short tags one at a time (e.g. your role, then your focus areas). They print in this order, separated by •.'
        )}
      </p>
    </div>
  );
}

'use client';

import React, { useEffect, useRef, useState } from 'react';
import { MdDelete } from 'react-icons/md';

interface ConfirmDeleteButtonProps {
  /** What is being deleted, e.g. "Experience #2" or "Acme Corp". Used in labels and the prompt. */
  itemLabel: string;
  onConfirm: () => void;
  /** Smaller icon and padding, for nested items such as sub-projects. */
  compact?: boolean;
}

/**
 * Trash button that asks before deleting: the first click swaps it for an inline
 * "Delete …? [Delete] [Cancel]" prompt; only "Delete" removes the entry. Escape or Cancel backs out.
 * Inline rather than window.confirm so it matches the UI and never blocks the page.
 */
export default function ConfirmDeleteButton({ itemLabel, onConfirm, compact = false }: ConfirmDeleteButtonProps) {
  const [confirming, setConfirming] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const wasConfirming = useRef(false);

  // Move focus into the prompt when it opens (Cancel, the safe choice), and back to the trash
  // button when it closes without deleting.
  useEffect(() => {
    if (confirming) cancelRef.current?.focus();
    else if (wasConfirming.current) triggerRef.current?.focus();
    wasConfirming.current = confirming;
  }, [confirming]);

  if (!confirming) {
    return (
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setConfirming(true)}
        aria-label={`Delete ${itemLabel}`}
        title={`Delete ${itemLabel}`}
        className={`text-gray-400 hover:text-red-500 transition-colors hover:bg-red-50 rounded-lg ${compact ? 'p-1.5' : 'p-2'}`}
      >
        <MdDelete className={compact ? 'w-4 h-4' : 'w-5 h-5'} aria-hidden="true" />
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-label={`Confirm deleting ${itemLabel}`}
      className="flex items-center gap-2 text-sm"
      onKeyDown={(e) => {
        if (e.key === 'Escape') setConfirming(false);
      }}
    >
      <span className="text-gray-700">Delete {itemLabel}?</span>
      <button
        type="button"
        onClick={onConfirm}
        className="px-2.5 py-1 rounded-md bg-red-600 text-white font-medium hover:bg-red-700 transition-colors"
      >
        Delete
      </button>
      <button
        ref={cancelRef}
        type="button"
        onClick={() => setConfirming(false)}
        className="px-2.5 py-1 rounded-md border border-gray-300 text-gray-700 font-medium hover:bg-gray-50 transition-colors"
      >
        Cancel
      </button>
    </div>
  );
}

'use client';

import React, { useEffect, useState } from 'react';

interface MonthInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange'> {
  /** "YYYY-MM", or "" when not set. */
  value: string;
  onChange: (value: string) => void;
  /** Shown while the field is empty and not focused. */
  placeholder?: string;
  /** Tailwind `left-*` class lining the placeholder up with the input's left padding. */
  placeholderOffsetClass?: string;
}

/**
 * <input type="month"> with a real placeholder. Chrome and Edge ignore `placeholder` on month
 * inputs and show the empty mask instead ("---------, ----"); while the field is empty and
 * unfocused, the mask is made transparent and the placeholder is drawn over it. Focused, the
 * native mask comes back so the month and year can be typed. Browsers without month inputs
 * (they fall back to a text box) show the native `placeholder` instead.
 */
export default function MonthInput({
  value,
  onChange,
  placeholder = 'Select month',
  placeholderOffsetClass = 'left-4',
  className = '',
  onFocus,
  onBlur,
  ...rest
}: MonthInputProps) {
  const [focused, setFocused] = useState(false);
  // Assume support (true for Chrome/Edge/Safari) until checked after mount, so server and
  // client render the same markup.
  const [supported, setSupported] = useState(true);
  useEffect(() => {
    const probe = document.createElement('input');
    probe.setAttribute('type', 'month');
    setSupported(probe.type === 'month');
  }, []);

  const showOverlay = supported && !value && !focused;

  return (
    <div className="relative">
      <input
        {...rest}
        type="month"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        className={`${className} ${showOverlay ? '[&::-webkit-datetime-edit]:text-transparent' : ''}`}
      />
      {showOverlay && (
        <span
          aria-hidden="true"
          className={`absolute inset-y-0 ${placeholderOffsetClass} flex items-center text-gray-400 pointer-events-none select-none`}
        >
          {placeholder}
        </span>
      )}
    </div>
  );
}

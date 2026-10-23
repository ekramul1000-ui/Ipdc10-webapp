import React, { useEffect, useState } from 'react';
import { Calendar } from 'lucide-react';
import { formatDate } from '@/hooks/useLookups';

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

// Parses a manually typed date: 12-Mar-26, 12/03/2026, 12-3-26, 2026-03-12.
// Returns an ISO date string, '' when cleared, or null when not a date yet.
function parseDateInput(raw) {
  const s = String(raw).trim().toLowerCase();
  if (!s) return '';
  if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(s)) {
    const [y, m, d] = s.split('-').map(Number);
    return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }
  let m = s.match(/^(\d{1,2})[-\/. ](\d{1,2})[-\/. ](\d{2,4})$/);
  if (m) {
    let y = Number(m[3]); if (y < 100) y += 2000;
    return `${y}-${String(Number(m[2])).padStart(2, '0')}-${String(Number(m[1])).padStart(2, '0')}`;
  }
  m = s.match(/^(\d{1,2})[-\/. ]?([a-z]{3})[a-z]*[-\/. ]?(\d{2,4})$/);
  if (m) {
    const mo = MONTHS.indexOf(m[2]);
    if (mo >= 0) {
      let y = Number(m[3]); if (y < 100) y += 2000;
      return `${y}-${String(mo + 1).padStart(2, '0')}-${String(Number(m[1])).padStart(2, '0')}`;
    }
  }
  return null;
}

// Date input with two entry modes: a text field for typing (dd-Mmm-yy,
// dd/mm/yyyy, dd-mm-yy, yyyy-mm-dd) and the native calendar, opened by tapping
// the calendar icon. The native <input type="date"> is overlaid on the icon so
// a real tap reaches it directly — this opens the system picker on every
// browser (showPicker() isn't universal and silently fails on iOS Safari).
export default function DateField({ value, onChange, placeholder = 'dd-Mmm-yy', className = '', disabled }) {
  const [text, setText] = useState(value ? formatDate(value) : '');
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setText(value ? formatDate(value) : '');
  }, [value, focused]);

  const handleText = (raw) => {
    setText(raw);
    const parsed = parseDateInput(raw);
    if (parsed !== null && parsed !== value) onChange(parsed);
  };

  return (
    <div className={`relative ${className}`}>
      <input
        type="text"
        value={focused ? text : value ? formatDate(value) : ''}
        onChange={(e) => handleText(e.target.value)}
        onFocus={() => { setFocused(true); setText(value ? formatDate(value) : ''); }}
        onBlur={() => setFocused(false)}
        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
        disabled={disabled}
        placeholder={placeholder}
        aria-label="Date"
        className="h-9 w-full rounded-md border border-input bg-transparent py-1 pl-3 pr-9 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
      />
      <div className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7">
        <input
          type="date"
          value={value || ''}
          onChange={(e) => onChange(e.target.value || '')}
          disabled={disabled}
          aria-label="Open calendar"
          tabIndex={-1}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
        <Calendar size={15} className="pointer-events-none absolute inset-0 m-auto text-muted-foreground" />
      </div>
    </div>
  );
}
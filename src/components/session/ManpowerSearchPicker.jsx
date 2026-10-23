import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Input } from '@/components/ui/input';
import { LEVEL_LABELS } from '@/hooks/useLookups';
import { Search } from 'lucide-react';

// A searchable manpower picker: filters every manpower record by text across
// name, phone, email, level, unit, state and zone. Clicking a result calls onPick.
export default function ManpowerSearchPicker({ manpowers, excludeIds = [], onPick, units, states, zones, placeholder = 'Search by name, phone, unit…' }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const onDoc = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const unitName = useMemo(() => {
    const map = new Map();
    (units || []).forEach((u) => map.set(u.id, u.name));
    return map;
  }, [units]);
  const stateName = useMemo(() => {
    const map = new Map();
    (states || []).forEach((s) => map.set(s.id, s.name));
    return map;
  }, [states]);
  const zoneName = useMemo(() => {
    const map = new Map();
    (zones || []).forEach((z) => map.set(z.id, z.name));
    return map;
  }, [zones]);

  const searchableText = useMemo(() => {
    const map = new Map();
    (manpowers || []).forEach((m) => {
      map.set(m.id, [
        m.full_name || '',
        m.phone || '',
        (m.phone || '').replace(/\D/g, ''),
        m.email || '',
        LEVEL_LABELS[m.administrative_level] || '',
        unitName.get(m.unit_id) || '',
        stateName.get(m.state_id) || '',
        zoneName.get(m.zone_id) || '',
      ].join(' ').toLowerCase());
    });
    return map;
  }, [manpowers, unitName, stateName, zoneName]);

  const results = useMemo(() => {
    const text = q.trim().toLowerCase();
    const out = (manpowers || []).filter((m) => !excludeIds.includes(m.id));
    if (!text) return out.slice(0, 8);
    // Match against both the raw text and a digits-only form, so a typed phone
    // fragment matches phones that contain spaces/formatting.
    const digits = text.replace(/\D/g, '');
    return out
      .filter((m) => {
        const hay = searchableText.get(m.id) || '';
        return hay.includes(text) || (digits.length >= 3 && hay.includes(digits));
      })
      .slice(0, 12);
  }, [manpowers, excludeIds, q, searchableText]);

  return (
    <div className="relative" ref={ref}>
      <div className="relative">
        <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          placeholder={placeholder}
          className="pl-9"
        />
      </div>
      {open && results.length > 0 && (
        <div className="absolute z-30 mt-1 w-full overflow-auto rounded-lg border border-border bg-popover shadow-lg" style={{ maxHeight: 240 }}>
          {results.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => { onPick(m); setQ(''); setOpen(false); }}
              className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-accent"
            >
              <span className="min-w-0">
                <span className="block truncate font-medium text-foreground">{m.full_name}</span>
                <span className="block truncate text-[11px] text-muted-foreground">
                  {[m.phone, unitName.get(m.unit_id)].filter(Boolean).join(' · ')}
                </span>
              </span>
              <span className="shrink-0 text-[11px] text-muted-foreground">
                {LEVEL_LABELS[m.administrative_level] || ''}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
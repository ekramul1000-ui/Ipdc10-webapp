import { useState, useEffect, useRef } from 'react';

// Persists the multi-form drafts (created via "Add Form") to localStorage so
// they survive navigation away and back. Keyed per unit + section.
// Returns [forms, setForms, checked, setChecked].
export function usePersistentForms(unitId, sectionKey, createBlank) {
  const blankRef = useRef(createBlank);
  blankRef.current = createBlank;

  const formsKey = `unitForms_${sectionKey}_${unitId}`;
  const checkedKey = `unitFormsChecked_${sectionKey}_${unitId}`;

  const loadForms = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(formsKey));
      if (Array.isArray(saved) && saved.length) return saved;
    } catch { /* ignore */ }
    return [blankRef.current()];
  };
  const loadChecked = (list) => {
    try {
      const saved = JSON.parse(localStorage.getItem(checkedKey));
      if (Array.isArray(saved)) {
        const kept = saved.filter((id) => list.some((f) => f.id === id));
        return kept.length ? kept : list.map((f) => f.id);
      }
    } catch { /* ignore */ }
    return list.map((f) => f.id);
  };

  const [forms, setForms] = useState(loadForms);
  const [checked, setChecked] = useState(() => loadChecked(forms));
  const prevUnit = useRef(unitId);

  // Reload the saved drafts when the unit changes (in-page switch).
  useEffect(() => {
    if (prevUnit.current === unitId) return;
    prevUnit.current = unitId;
    const nf = loadForms();
    setForms(nf);
    setChecked(loadChecked(nf));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unitId]);

  // Persist forms (skip the stale render during a unit switch).
  useEffect(() => {
    if (prevUnit.current !== unitId) return;
    localStorage.setItem(formsKey, JSON.stringify(forms));
  }, [forms, formsKey, unitId]);

  // Persist selection (skip the stale render during a unit switch).
  useEffect(() => {
    if (prevUnit.current !== unitId) return;
    localStorage.setItem(checkedKey, JSON.stringify(checked));
  }, [checked, checkedKey, unitId]);

  return [forms, setForms, checked, setChecked];
}
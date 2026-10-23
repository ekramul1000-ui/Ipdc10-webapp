// Shared constants for the unit program forms.
export const PROGRAM_TYPES = [
  { key: 'worker_meeting', label: 'Worker Meeting' },
  { key: 'group_study', label: 'Group Study' },
  { key: 'quran_memorization', label: 'Quran Memorization' },
  { key: 'tajweed', label: 'Quran Tajweed' },
  { key: 'dawah_gathering', label: 'Dawah Gathering' },
  { key: 'others', label: 'Others' },
];
export const PROGRAM_LABEL = Object.fromEntries(PROGRAM_TYPES.map((p) => [p.key, p.label]));

export const FIELD_DEFS = [
  { key: 'quranRecitation', label: 'Quran Recitation' },
  { key: 'openingSpeech', label: 'Opening Speech' },
  { key: 'discussion', label: 'Discussion' },
  { key: 'decision', label: 'Decision' },
];

export const uid = () => Math.random().toString(36).slice(2, 9);

// dd-mmm-yy (e.g. 01-Oct-26) — the short date shown on program cards and prints.
export const formatDateShort = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mmm = d.toLocaleString('en', { month: 'short' });
  const yy = String(d.getFullYear()).slice(-2);
  return `${dd}-${mmm}-${yy}`;
};

export const blankForm = (programType = 'worker_meeting', date) => ({
  id: uid(), programType, date,
  quranRecitation: '', openingSpeech: '', discussion: '', decision: '',
  attendance: [], notes: '',
  savedActivityIds: [],
});
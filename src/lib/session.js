// Organization session: October of one year → September of the next.
// e.g. 15-Nov-2006 → "2006-2007", 05-Mar-2007 → "2006-2007".
export function getSessionForDate(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const start = d.getMonth() + 1 >= 10 ? y : y - 1;
  return `${start}-${start + 1}`;
}
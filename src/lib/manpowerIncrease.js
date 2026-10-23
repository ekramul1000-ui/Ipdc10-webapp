import { getSessionForDate } from '@/lib/session';

// Computes manpower increase sessions for a set of people. Every gain — an
// internal transfer into the unit, plus each achieved status row (previous
// rows and the current status) — is grouped by organization session
// (Oct → Sep), newest session first. Shared between the on-screen tab and the
// print job so both show the same numbers.
export function computeManpowerIncrease(people = [], manpowerTypes = [], units = []) {
  const typeName = (id) => manpowerTypes.find((t) => t.id === id)?.name || '—';
  const unitName = (id) => (units.find((u) => u.id === id) || {}).name || '';

  const events = [];
  people.forEach((p) => {
    // Internal transfer into the unit: increase of the member's status at that
    // time (earliest recorded status) in the transfer session.
    if (p.is_internal_transfer && p.transfer_date) {
      const gains = [
        ...(p.previous_statuses || []),
        p.status_achieved_date ? { manpower_type_id: p.manpower_type_id, date: p.status_achieved_date } : null,
      ].filter((g) => g && g.date && g.manpower_type_id);
      gains.sort((a, b) => a.date.localeCompare(b.date));
      events.push({
        person: p,
        typeName: typeName(gains[0]?.manpower_type_id || p.manpower_type_id),
        date: p.transfer_date,
        session: getSessionForDate(p.transfer_date),
        kind: 'Internal Transfer',
        fromUnit: unitName(p.transfer_from_unit_id),
      });
    }

    // Each achieved status (previous rows + current) is an increase of that
    // status in the session it was achieved.
    (p.previous_statuses || []).forEach((r) => {
      if (r.date && r.manpower_type_id) {
        events.push({
          person: p, typeName: typeName(r.manpower_type_id), date: r.date,
          session: r.session || getSessionForDate(r.date), kind: 'Status Gained',
        });
      }
    });
    if (p.status_achieved_date && p.manpower_type_id) {
      events.push({
        person: p, typeName: typeName(p.manpower_type_id), date: p.status_achieved_date,
        session: getSessionForDate(p.status_achieved_date), kind: 'Status Gained',
      });
    }
  });

  const map = {};
  events.forEach((ev) => { (map[ev.session] = map[ev.session] || []).push(ev); });
  return Object.entries(map)
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([session, evs]) => {
      evs.sort((a, b) => a.date.localeCompare(b.date));
      const counts = {};
      evs.forEach((ev) => { counts[ev.typeName] = (counts[ev.typeName] || 0) + 1; });
      return { session, events: evs, counts };
    });
}
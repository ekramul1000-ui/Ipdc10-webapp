import { base44 } from '@/api/base44Client';

// Computes the full scope of records that will be removed when deleting a
// state / zone / unit. Used both for the confirmation dialog preview and to
// drive the actual cascade delete.

export function computeCascadeReport(type, id, { states, zones, units, manpower, events }) {
  const stateIds = [];
  const zoneIds = [];
  const unitIds = [];

  if (type === 'state') {
    stateIds.push(id);
    (zones || []).filter((z) => z.state_id === id).forEach((z) => zoneIds.push(z.id));
    (units || []).filter((u) => u.state_id === id || zoneIds.includes(u.zone_id)).forEach((u) => unitIds.push(u.id));
  } else if (type === 'zone') {
    zoneIds.push(id);
    (units || []).filter((u) => u.zone_id === id).forEach((u) => unitIds.push(u.id));
  } else {
    unitIds.push(id);
  }

  const people = (manpower || []).filter((p) =>
    (type === 'state' && p.state_id === id) ||
    (type === 'zone' && p.zone_id === id) ||
    (type === 'unit' && p.unit_id === id)
  );

  const evs = (events || []).filter((e) =>
    stateIds.includes(e.state_id) || zoneIds.includes(e.zone_id) || unitIds.includes(e.unit_id)
  );

  return {
    stateIds,
    zoneIds,
    unitIds,
    eventIds: evs.map((e) => e.id),
    peopleCount: people.length,
  };
}

const inQ = (ids) => (ids.length ? { $in: ids } : null);

// Permanently deletes a state/zone/unit and every record that references it.
export async function cascadeDelete(type, id, lookups) {
  const report = computeCascadeReport(type, id, lookups);
  const { stateIds, zoneIds, unitIds, eventIds } = report;
  const E = base44.entities;

  const safeDelete = async (entity, query) => {
    if (query) await E[entity].deleteMany(query);
  };

  // Event-scoped dependents (children of events) first.
  const evQ = eventIds.length ? { event_id: inQ(eventIds) } : null;
  await safeDelete('RaffleWinner', evQ);
  await safeDelete('RaffleDraw', evQ);
  await safeDelete('EventFeedback', evQ);
  await safeDelete('EventAttendance', evQ);
  await safeDelete('EventRegistration', evQ);
  await safeDelete('EventNote', evQ);
  await safeDelete('EventMessage', evQ);
  await safeDelete('ExternalParticipant', evQ);

  // Unit-scoped dependents.
  const uQ = unitIds.length ? { unit_id: inQ(unitIds) } : null;
  await safeDelete('BookDistribution', uQ);
  await safeDelete('UnitRecord', uQ);
  await safeDelete('UnitActivity', uQ);
  await safeDelete('UnitFinance', uQ);
  await safeDelete('UnitContribution', uQ);
  await safeDelete('OtherContribution', uQ);
  await safeDelete('Announcement', uQ);
  await safeDelete('UnitPin', uQ);
  await safeDelete('Center', uQ);
  await safeDelete('Book', uQ);

  // Session role assignments for manpower in scope (keeps Session Setup clean).
  const scopedPeople = (lookups.manpower || []).filter((p) =>
    (type === 'state' && p.state_id === id) ||
    (type === 'zone' && p.zone_id === id) ||
    (type === 'unit' && p.unit_id === id)
  );
  if (scopedPeople.length) await safeDelete('SessionAssignment', { manpower_id: inQ(scopedPeople.map((p) => p.id)) });

  // Manpower belonging to the deleted scope.
  if (type === 'state') await safeDelete('Manpower', { state_id: id });
  else if (type === 'zone') await safeDelete('Manpower', { zone_id: id });
  else await safeDelete('Manpower', { unit_id: id });

  // Hierarchy children + events in scope (excluding the target itself, which
  // is deleted below — deleting it twice here throws "not found").
  const childUnitIds = unitIds.filter((uid) => uid !== id);
  const childZoneIds = zoneIds.filter((zid) => zid !== id);
  await safeDelete('Unit', childUnitIds.length ? { id: inQ(childUnitIds) } : null);
  await safeDelete('Zone', childZoneIds.length ? { id: inQ(childZoneIds) } : null);
  await safeDelete('Event', eventIds.length ? { id: inQ(eventIds) } : null);

  // The target record itself.
  if (type === 'state') await E.State.delete(id);
  else if (type === 'zone') await E.Zone.delete(id);
  else await E.Unit.delete(id);

  return report;
}
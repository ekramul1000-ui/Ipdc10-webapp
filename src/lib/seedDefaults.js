import { base44 } from '@/api/base44Client';

// Four default manpower statuses, seeded into the database so they persist
// across any hosting service. Only missing ones are created.
const DEFAULT_STATUSES = [
  { name: 'Member', hierarchy_order: 1, status: 'active', description: 'Default status' },
  { name: 'Associate Member', hierarchy_order: 2, status: 'active', description: 'Default status' },
  { name: 'Preliminary Member', hierarchy_order: 3, status: 'active', description: 'Default status' },
  { name: 'Well-wishers', hierarchy_order: 4, status: 'active', description: 'Default status' },
];

// Default meeting types shown in the + Meeting dropdown.
const DEFAULT_MEETINGS = [
  'General meeting',
  'Member meeting',
  'Sura meeting',
  'Special meeting',
  'CMS',
  'SMS',
  'Other meeting',
];

const DEFAULT_ROLES = [
  { name: 'Central President', administrative_level: 'central', sort_order: 1, status: 'active' },
  { name: 'Central Secretary', administrative_level: 'central', sort_order: 2, status: 'active' },
  { name: 'State President', administrative_level: 'state', sort_order: 3, status: 'active' },
  { name: 'State Secretary', administrative_level: 'state', sort_order: 4, status: 'active' },
  { name: 'Zone President', administrative_level: 'zone', sort_order: 5, status: 'active' },
  { name: 'Zone Secretary', administrative_level: 'zone', sort_order: 6, status: 'active' },
  { name: 'Unit President', administrative_level: 'unit', sort_order: 7, status: 'active' },
  { name: 'Unit Secretary', administrative_level: 'unit', sort_order: 8, status: 'active' },
];

export async function seedDefaultManpowerStatuses() {
  try {
    const existing = await base44.entities.ManpowerType.list();
    const names = new Set(existing.map((t) => (t.name || '').toLowerCase()));
    const missing = DEFAULT_STATUSES.filter((d) => !names.has(d.name.toLowerCase()));
    if (missing.length === 0) return 0;
    await base44.entities.ManpowerType.bulkCreate(missing);
    return missing.length;
  } catch {
    return 0;
  }
}

export async function seedDefaultMeetingTypes() {
  try {
    const existing = await base44.entities.MeetingType.list();
    const names = new Set(existing.map((t) => (t.name || '').toLowerCase()));
    const missing = DEFAULT_MEETINGS.filter((n) => !names.has(n.toLowerCase())).map((name) => ({
      name,
      level: '',
      manpower_type_ids: [],
    }));
    if (missing.length === 0) return 0;
    await base44.entities.MeetingType.bulkCreate(missing);
    return missing.length;
  } catch {
    return 0;
  }
}

export async function seedDefaultRoles() {
  try {
    const existing = await base44.entities.Role.list();
    const names = new Set(existing.map((t) => (t.name || '').toLowerCase()));
    const missing = DEFAULT_ROLES.filter((d) => !names.has(d.name.toLowerCase()));
    if (missing.length === 0) return 0;
    await base44.entities.Role.bulkCreate(missing);
    return missing.length;
  } catch {
    return 0;
  }
}

import { base44 } from '@/api/base44Client';

// All exportable entities. Order is irrelevant for export (import reorders by
// dependency). Excludes User (cannot be created via the SDK).
export const EXPORT_ENTITIES = [
  'State', 'Zone', 'Unit', 'Sector', 'Role', 'Responsibility', 'ManpowerType',
  'MeetingType', 'Manpower', 'Meeting', 'MeetingGroup', 'SessionAssignment',
  'SavedSetup', 'Center', 'Book', 'BookDistribution', 'UnitActivity', 'UnitRecord',
  'UnitFinance', 'UnitContribution', 'OtherContribution', 'Announcement',
  'UnitPin', 'AdminPin', 'EventCategory', 'Event', 'ExternalParticipant',
  'EventRegistration', 'EventAttendance', 'EventFeedback', 'EventMessage',
  'EventNote', 'RaffleDraw', 'RaffleWinner',
];

// Fetch every record from every entity and return a versioned backup object.
export async function buildBackup() {
  const entities = {};
  for (const name of EXPORT_ENTITIES) {
    try {
      const records = await base44.entities[name].list('-created_date', 10000);
      entities[name] = records;
    } catch {
      entities[name] = [];
    }
  }
  return {
    schema_version: 1,
    app: 'manpower-management',
    exported_at: new Date().toISOString(),
    entities,
  };
}

export function downloadBackup(backup) {
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  a.href = url;
  a.download = `mp-backup-${stamp}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

// Normalize any backup shape (old array, plain object, or wrapped) into a
// { entityName: [...] } map. Shared by the import preview and the backend.
export function normalizeBackupEntities(raw) {
  if (Array.isArray(raw)) return { Manpower: raw };
  if (raw && typeof raw === 'object') {
    if (raw.entities && typeof raw.entities === 'object') return raw.entities;
    return raw;
  }
  return {};
}
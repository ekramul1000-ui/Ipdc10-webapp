// Frontend copy of the restore configuration (the shared base44/ copy is
// server-side and cannot be imported into the client bundle). Kept in sync
// with base44/shared/backupConfig.ts.

export const RESTORE_ORDER = [
  'State', 'Zone', 'Unit', 'Sector', 'Role', 'Responsibility', 'ManpowerType',
  'MeetingType', 'Manpower', 'Meeting', 'MeetingGroup', 'SessionAssignment',
  'SavedSetup', 'Center', 'Book', 'BookDistribution', 'UnitActivity', 'UnitRecord',
  'UnitFinance', 'UnitContribution', 'OtherContribution', 'Announcement',
  'UnitPin', 'AdminPin', 'EventCategory', 'Event', 'ExternalParticipant',
  'EventRegistration', 'EventAttendance', 'EventFeedback', 'EventMessage',
  'EventNote', 'RaffleDraw', 'RaffleWinner',
];

// For each entity: { fieldName: "TargetEntity" } for scalar ID refs,
// or { fieldName: { entity: "TargetEntity", array: true } } for array-of-ID refs.
export const REFERENCE_FIELDS = {
  Zone: { state_id: 'State' },
  Unit: { zone_id: 'Zone', state_id: 'State' },
  Role: { sector_id: 'Sector' },
  Responsibility: { role_id: 'Role', sector_id: 'Sector' },
  Manpower: {
    state_id: 'State',
    zone_id: 'Zone',
    unit_id: 'Unit',
    role_id: 'Role',
    secondary_role_id: 'Role',
    sector_id: 'Sector',
    manpower_type_id: 'ManpowerType',
    transfer_from_unit_id: 'Unit',
    responsibility_ids: { entity: 'Responsibility', array: true },
  },
  MeetingType: { manpower_type_ids: { entity: 'ManpowerType', array: true } },
  Meeting: {
    meeting_type_id: 'MeetingType',
    present_ids: { entity: 'Manpower', array: true },
    apology_ids: { entity: 'Manpower', array: true },
    absent_ids: { entity: 'Manpower', array: true },
  },
  MeetingGroup: {
    state_id: 'State',
    zone_id: 'Zone',
    unit_id: 'Unit',
    manpower_type_ids: { entity: 'ManpowerType', array: true },
    role_ids: { entity: 'Role', array: true },
  },
  SessionAssignment: { role_id: 'Role', manpower_id: 'Manpower' },
  Center: { unit_id: 'Unit' },
  Book: { unit_id: 'Unit' },
  BookDistribution: { book_id: 'Book', unit_id: 'Unit' },
  UnitActivity: { unit_id: 'Unit' },
  UnitRecord: { unit_id: 'Unit', activity_id: 'UnitActivity' },
  UnitFinance: { unit_id: 'Unit' },
  UnitContribution: { unit_id: 'Unit', manpower_id: 'Manpower' },
  OtherContribution: { unit_id: 'Unit' },
  Announcement: { unit_id: 'Unit' },
  UnitPin: { unit_id: 'Unit' },
  Event: { state_id: 'State', zone_id: 'Zone', unit_id: 'Unit' },
  ExternalParticipant: { event_id: 'Event' },
  EventRegistration: { event_id: 'Event', manpower_id: 'Manpower', external_participant_id: 'ExternalParticipant' },
  EventAttendance: { event_id: 'Event', registration_id: 'EventRegistration', manpower_id: 'Manpower', external_participant_id: 'ExternalParticipant' },
  EventFeedback: { event_id: 'Event', registration_id: 'EventRegistration', manpower_id: 'Manpower', external_participant_id: 'ExternalParticipant' },
  EventMessage: { event_id: 'Event' },
  EventNote: { event_id: 'Event' },
  RaffleDraw: { event_id: 'Event' },
  RaffleWinner: { draw_id: 'RaffleDraw', event_id: 'Event', registration_id: 'EventRegistration', manpower_id: 'Manpower', external_participant_id: 'ExternalParticipant' },
};

export const BUILT_IN_FIELDS = ['id', 'created_date', 'updated_date', 'created_by_id'];
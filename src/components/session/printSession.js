import { printSections } from '@/utils/print';
import { LEVEL_LABELS } from '@/hooks/useLookups';

// Prints a session setup for one or more hierarchy levels. Each role becomes a
// section listing its assigned manpower. `levels` is an array of level keys
// (central/state/zone/unit); pass ['all'] to print every level.
export function printSessionSetup({ session, levels, roles, assignments, manpowers }) {
  const wantAll = levels.includes('all');
  const targetLevels = wantAll ? ['central', 'state', 'zone', 'unit'] : levels;
  const subtitle = wantAll ? 'All Levels' : targetLevels.map((l) => LEVEL_LABELS[l]).join(', ');

  const sections = targetLevels.flatMap((lvl) =>
    roles
      .filter((r) => r.administrative_level === lvl)
      .sort((a, b) => (a.sort_order ?? 9999) - (b.sort_order ?? 9999))
      .map((r) => {
        const members = assignments
          .filter((a) => a.role_id === r.id)
          .map((a) => manpowers.find((m) => m.id === a.manpower_id))
          .filter(Boolean);
        return {
          heading: `[${LEVEL_LABELS[lvl]}] ${r.name}`,
          columns: [
            { header: 'Name', key: 'name' },
            { header: 'Level', key: 'level' },
            { header: 'Phone', key: 'phone' },
          ],
          rows: members.map((m) => ({
            name: m.full_name || '',
            level: LEVEL_LABELS[m.administrative_level] || '',
            phone: m.phone || '',
          })),
        };
      })
  );

  printSections({
    title: `Session Setup — ${session}`,
    subtitle,
    sections,
  });
}
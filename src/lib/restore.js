import { base44 } from '@/api/base44Client';
import { RESTORE_ORDER, REFERENCE_FIELDS, BUILT_IN_FIELDS } from '@/lib/backupConfig';
import { normalizeBackupEntities } from '@/lib/backup';

const CHUNK = 400;

// Remap scalar and array entity references to their newly created IDs.
function remap(record, refs, idMaps) {
  const out = { ...record };
  for (const [field, spec] of Object.entries(refs || {})) {
    if (spec && typeof spec === 'object' && spec.array) {
      const target = spec.entity;
      const arr = Array.isArray(out[field]) ? out[field] : [];
      out[field] = arr
        .map((oldId) => (idMaps[target] && idMaps[target][oldId]) || null)
        .filter((v) => v !== null);
    } else {
      const target = spec;
      const oldId = out[field];
      if (oldId && idMaps[target] && idMaps[target][oldId]) {
        out[field] = idMaps[target][oldId];
      }
    }
  }
  return out;
}

// Full restore, running entirely in the browser. Clears every entity, then
// recreates records in dependency order while remapping old IDs to new ones.
// Depends only on the data-layer client, so it travels with the app after a
// Firestore migration (only the client import needs swapping).
export async function restoreBackup(backup) {
  const entities = normalizeBackupEntities(backup);
  const idMaps = {};
  const report = {};

  for (const entityName of RESTORE_ORDER) {
    const records = entities[entityName];
    if (!Array.isArray(records) || records.length === 0) continue;

    const refs = REFERENCE_FIELDS[entityName] || {};
    const client = base44.entities[entityName];
    if (!client) continue;

    // Clear existing records (full restore).
    await client.deleteMany({});
    idMaps[entityName] = {};

    let created = 0;
    for (let i = 0; i < records.length; i += CHUNK) {
      const srcChunk = records.slice(i, i + CHUNK);
      const payload = srcChunk.map((r) => {
        const remapped = remap(r, refs, idMaps);
        const cleaned = {};
        for (const [k, v] of Object.entries(remapped)) {
          if (!BUILT_IN_FIELDS.includes(k)) cleaned[k] = v;
        }
        return cleaned;
      });
      const createdRecs = await client.bulkCreate(payload);
      createdRecs.forEach((rec, idx) => {
        const oldId = srcChunk[idx]?.id;
        if (oldId && rec?.id) idMaps[entityName][oldId] = rec.id;
      });
      created += createdRecs.length;
    }
    report[entityName] = created;
  }

  return { success: true, report };
}
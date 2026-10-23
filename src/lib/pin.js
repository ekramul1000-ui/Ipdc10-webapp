import { base44 } from '@/api/base44Client';

// Platform-independent PIN logic. Hashing uses the exact same salted SHA-256
// algorithm as the previous server-side implementation, so existing PIN hashes
// stay valid after verification moves to the browser. No backend functions are
// required — only the data layer (UnitPin / AdminPin entities), which makes
// this portable across any hosting/backend after migration.

// Factory default for the app-wide admin PIN — accepted until a custom one is stored.
export const DEFAULT_ADMIN_PIN = '1224';

export function isValidPin(value) {
  return typeof value === 'string' && /^\d{4}$/.test(value);
}

export function randomPin() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

// Salted SHA-256 — identical to the server-side algorithm.
export async function hashPin(pin, salt) {
  const data = new TextEncoder().encode(`${salt}:${pin}`);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function newSalt() {
  return Math.random().toString(36).slice(2, 14);
}

/* ---------- Unit PIN ---------- */
export async function verifyUnitPin(unitId, pin) {
  if (!unitId || !isValidPin(pin)) return { valid: false, no_pin: true };
  const pins = await base44.entities.UnitPin.filter({ unit_id: unitId });
  const record = pins[0];
  if (!record) return { valid: false, no_pin: true };
  const hash = await hashPin(pin, record.salt || '');
  return { valid: hash === record.pin_hash, is_temporary: !!record.is_temporary };
}

// Admins may generate/reset a PIN (temporary) without the current PIN.
// Regular users must supply the valid current PIN; the new PIN becomes their
// custom (non-temporary) one.
export async function setUnitPin({ unitId, newPin, currentPin, isAdmin }) {
  if (!unitId || !isValidPin(newPin)) throw new Error('A unit and a 4-digit PIN are required');
  const pins = await base44.entities.UnitPin.filter({ unit_id: unitId });
  const record = pins[0];
  if (!isAdmin) {
    if (!record) throw new Error('No PIN has been set for this unit yet');
    if (!isValidPin(currentPin)) throw new Error('Enter your current 4-digit PIN');
    const currentHash = await hashPin(currentPin, record.salt || '');
    if (currentHash !== record.pin_hash) throw new Error('Current PIN is incorrect');
  }
  const salt = newSalt();
  const pinHash = await hashPin(newPin, salt);
  const isTemporary = !!isAdmin;
  if (record) {
    await base44.entities.UnitPin.update(record.id, { pin_hash: pinHash, salt, is_temporary: isTemporary });
  } else {
    await base44.entities.UnitPin.create({ unit_id: unitId, pin_hash: pinHash, salt, is_temporary: isTemporary });
  }
  return { ok: true, is_temporary: isTemporary };
}

/* ---------- Admin PIN ---------- */
export async function verifyAdminPin(pin) {
  if (!isValidPin(pin)) return { valid: false, no_pin: true };
  const pins = await base44.entities.AdminPin.list();
  const record = pins[0];
  // While no custom PIN is stored yet, the factory default still unlocks admin access.
  if (!record) return { valid: pin === DEFAULT_ADMIN_PIN, no_pin: true };
  const hash = await hashPin(pin, record.salt || '');
  return { valid: hash === record.pin_hash };
}

// Requires an admin account plus the current admin PIN (the factory default 1224
// is accepted as the current PIN while no PIN is stored yet).
export async function setAdminPin({ currentPin, newPin }) {
  if (!isValidPin(newPin)) throw new Error('New PIN must be exactly 4 digits');
  const pins = await base44.entities.AdminPin.list();
  const record = pins[0];
  if (record) {
    if (!isValidPin(currentPin)) throw new Error('Enter the current 4-digit admin PIN');
    const currentHash = await hashPin(currentPin, record.salt || '');
    if (currentHash !== record.pin_hash) throw new Error('Current admin PIN is incorrect');
  } else if (currentPin !== DEFAULT_ADMIN_PIN) {
    throw new Error('Current admin PIN is incorrect');
  }
  const salt = newSalt();
  const pinHash = await hashPin(newPin, salt);
  if (record) {
    await base44.entities.AdminPin.update(record.id, { pin_hash: pinHash, salt });
  } else {
    await base44.entities.AdminPin.create({ pin_hash: pinHash, salt });
  }
  return { ok: true };
}
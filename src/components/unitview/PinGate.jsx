import React, { useState } from 'react';
import { useAuth } from '@/lib/AuthContext';
import { getAccessMode, setAccessMode } from '@/lib/accessMode';
import { verifyUnitPin, verifyAdminPin, setUnitPin } from '@/lib/pin';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import { KeyRound, Lock, ShieldCheck } from 'lucide-react';

const errText = (e) => e?.response?.data?.error || e?.message || 'Something went wrong';
const pinValue = (v) => v.replace(/\D/g, '').slice(0, 4);

/* ---------- Locked gate: PIN entry (unit PIN or admin PIN) ---------- */
export default function PinGate({ unitId, unitName, onUnlocked }) {
  const { user } = useAuth();
  const [tab, setTab] = useState(unitId ? 'unit' : 'admin');
  const [pin, setPin] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');
  const [noPin, setNoPin] = useState(false);
  const isAdmin = user?.role === 'admin';

  const switchTab = (t) => { setTab(t); setPin(''); setError(''); setNoPin(false); };

  const unlockUnit = async () => {
    if (pinValue(pin).length !== 4) { setError('Enter the 4-digit PIN'); return; }
    setVerifying(true); setError('');
    try {
      const res = await verifyUnitPin(unitId, pinValue(pin));
      if (res.no_pin) { setNoPin(true); return; }
      if (!res.valid) { setError('Incorrect PIN. Try again.'); setPin(''); return; }
      if (getAccessMode() !== 'admin') setAccessMode('unit');
      toast.success(`${unitName} unlocked`);
      if (res.is_temporary) toast.info('You used a temporary PIN — set your own PIN using Change PIN.');
      onUnlocked(unitId);
    } catch (e) {
      setError(errText(e));
    } finally {
      setVerifying(false);
    }
  };

  // Admin PIN unlocks the hamburger menu and every unit.
  const unlockAdmin = async () => {
    if (pinValue(pin).length !== 4) { setError('Enter the 4-digit admin PIN'); return; }
    setVerifying(true); setError('');
    try {
      const res = await verifyAdminPin(pinValue(pin));
      if (res.no_pin) { setError('No admin PIN is configured yet. Ask the app owner.'); return; }
      if (!res.valid) { setError('Incorrect admin PIN. Try again.'); setPin(''); return; }
      setAccessMode('admin');
      toast.success('Admin access unlocked');
      if (unitId && onUnlocked) onUnlocked(unitId);
    } catch (e) {
      setError(errText(e));
    } finally {
      setVerifying(false);
    }
  };

  const unlock = tab === 'admin' ? unlockAdmin : unlockUnit;

  return (
    <div className="mx-auto max-w-sm rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center gap-2.5">
        <div className="grid h-9 w-9 place-items-center rounded-lg bg-amber-100 text-amber-700"><Lock size={16} /></div>
        <div>
          <h3 className="text-sm font-semibold text-slate-800">{unitId ? `${unitName} is locked` : 'App is locked'}</h3>
          <p className="text-xs text-slate-500">
            {tab === 'admin'
              ? 'The admin PIN unlocks the menu and every unit'
              : 'The unit PIN opens this unit only — the menu stays locked'}
          </p>
        </div>
      </div>

      <div className="mb-3 flex gap-1.5">
        <button
          onClick={() => switchTab('unit')}
          className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium ${
            tab === 'unit' ? 'bg-tab text-white' : 'bg-muted text-muted-foreground hover:bg-accent'
          }`}
        >
          Unit PIN
        </button>
        <button
          onClick={() => switchTab('admin')}
          className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium ${
            tab === 'admin' ? 'bg-tab text-white' : 'bg-muted text-muted-foreground hover:bg-accent'
          }`}
        >
          Admin PIN
        </button>
      </div>

      {tab === 'unit' && !unitId ? (
        <p className="py-3 text-center text-xs text-slate-500">Choose a unit above, then enter its PIN — or use the Admin PIN tab.</p>
      ) : (
        <>
          <Label className="mb-1.5 text-xs">{tab === 'admin' ? 'Admin PIN' : 'Unit PIN'}</Label>
          <Input
            type="password"
            inputMode="numeric"
            autoComplete="off"
            maxLength={4}
            value={pin}
            onChange={(e) => { setPin(pinValue(e.target.value)); setError(''); }}
            onKeyDown={(e) => e.key === 'Enter' && unlock()}
            placeholder="••••"
            className="h-11 text-center text-lg tracking-[0.5em]"
            autoFocus
          />
          {error && <p className="mt-2 text-xs text-rose-600">{error}</p>}
          {noPin && !isAdmin && <p className="mt-2 text-xs text-slate-500">No PIN has been set for this unit yet. Ask an admin to provide one.</p>}

          <Button className="mt-3 w-full gap-1.5" onClick={unlock} disabled={verifying}>
            <ShieldCheck size={15} /> {verifying ? 'Verifying…' : tab === 'admin' ? 'Unlock Admin Access' : 'Unlock Unit'}
          </Button>
        </>
      )}

    </div>
  );
}

/* ---------- Unlocked: change PIN dialog ---------- */
export function ChangePinButton({ unitId }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setOpen(true)}>
        <KeyRound size={14} /> Change PIN
      </Button>
      <ChangePinDialog unitId={unitId} open={open} onOpenChange={setOpen} />
    </>
  );
}

export function ChangePinDialog({ unitId, open, onOpenChange }) {
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const close = (o) => {
    onOpenChange(o);
    if (!o) { setCurrentPin(''); setNewPin(''); setConfirmPin(''); setError(''); }
  };

  const submit = async () => {
    if (pinValue(currentPin).length !== 4) { setError('Enter your current 4-digit PIN'); return; }
    if (pinValue(newPin).length !== 4) { setError('New PIN must be exactly 4 digits'); return; }
    if (newPin !== confirmPin) { setError('PINs do not match'); return; }
    setSaving(true); setError('');
    try {
      await setUnitPin({ unitId, currentPin: pinValue(currentPin), newPin: pinValue(newPin), isAdmin: false });
      toast.success('PIN updated');
      close(false);
    } catch (e) {
      setError(errText(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Change unit PIN</DialogTitle>
          <DialogDescription>Set your own 4-digit PIN for this unit.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label className="mb-1.5 text-xs">Current PIN</Label>
            <Input type="password" inputMode="numeric" maxLength={4} value={currentPin}
              onChange={(e) => { setCurrentPin(pinValue(e.target.value)); setError(''); }} placeholder="••••" />
          </div>
          <div>
            <Label className="mb-1.5 text-xs">New PIN</Label>
            <Input type="password" inputMode="numeric" maxLength={4} value={newPin}
              onChange={(e) => { setNewPin(pinValue(e.target.value)); setError(''); }} placeholder="••••" />
          </div>
          <div>
            <Label className="mb-1.5 text-xs">Confirm New PIN</Label>
            <Input type="password" inputMode="numeric" maxLength={4} value={confirmPin}
              onChange={(e) => { setConfirmPin(pinValue(e.target.value)); setError(''); }} placeholder="••••"
              onKeyDown={(e) => e.key === 'Enter' && submit()} />
          </div>
          {error && <p className="text-xs text-rose-600">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => close(false)}>Cancel</Button>
          <Button onClick={submit} disabled={saving}>{saving ? 'Saving…' : 'Update PIN'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
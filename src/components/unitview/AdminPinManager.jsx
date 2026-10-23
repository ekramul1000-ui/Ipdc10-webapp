import React, { useState } from 'react';
import { setAdminPin } from '@/lib/pin';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import { ShieldCheck } from 'lucide-react';

const errText = (e) => e?.response?.data?.error || e?.message || 'Something went wrong';
const pinValue = (v) => v.replace(/\D/g, '').slice(0, 4);

/* ---------- Admin panel item: change the app-wide admin PIN ---------- */
export default function AdminPinManager({ disabled = false }) {
  const [open, setOpen] = useState(false);
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const close = (o) => {
    setOpen(o);
    if (!o) { setCurrentPin(''); setNewPin(''); setConfirmPin(''); setError(''); }
  };

  const submit = async () => {
    if (pinValue(currentPin).length !== 4) { setError('Enter the current 4-digit admin PIN'); return; }
    if (pinValue(newPin).length !== 4) { setError('New PIN must be exactly 4 digits'); return; }
    if (newPin !== confirmPin) { setError('PINs do not match'); return; }
    setSaving(true); setError('');
    try {
      await setAdminPin({ currentPin: pinValue(currentPin), newPin: pinValue(newPin) });
      toast.success('Admin PIN updated');
      close(false);
    } catch (e) {
      setError(errText(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground ${
          disabled ? 'pointer-events-none opacity-50' : ''
        }`}
      >
        <ShieldCheck size={15} />
        Change Admin PIN
      </button>
      <Dialog open={open} onOpenChange={close}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Change admin PIN</DialogTitle>
            <DialogDescription>
              This PIN unlocks the menu and all units. The factory default is 1224.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="mb-1.5 text-xs">Current Admin PIN</Label>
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
    </>
  );
}
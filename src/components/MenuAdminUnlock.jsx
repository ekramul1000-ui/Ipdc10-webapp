import React, { useState } from 'react';
import { setAccessMode } from '@/lib/accessMode';
import { verifyAdminPin } from '@/lib/pin';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { Lock, ShieldCheck } from 'lucide-react';

const pinValue = (v) => v.replace(/\D/g, '').slice(0, 4);

/* Inline admin-PIN unlock shown at the top of the hamburger menu while it is
   locked, so the user can unlock admin access without leaving the menu. */
export default function MenuAdminUnlock() {
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const unlock = async () => {
    if (pin.length !== 4) { setError('Enter the 4-digit PIN'); return; }
    setBusy(true); setError('');
    try {
      const data = await verifyAdminPin(pin);
      if (!data.valid) { setError('Incorrect PIN'); setPin(''); return; }
      setAccessMode('admin');
      toast.success('Admin access unlocked');
    } catch (e) {
      setError(e?.response?.data?.error || e?.message || 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mb-2 rounded-lg border border-dashed border-foreground/20 bg-muted/60 px-3 py-2.5">
      <div className="flex items-center gap-2">
        <Lock size={13} className="shrink-0 text-muted-foreground" />
        <span className="shrink-0 text-[11px] font-medium text-muted-foreground">Admin PIN</span>
        <Input
          type="password"
          inputMode="numeric"
          autoComplete="off"
          maxLength={4}
          value={pin}
          onChange={(e) => { setPin(pinValue(e.target.value)); setError(''); }}
          onKeyDown={(e) => e.key === 'Enter' && unlock()}
          placeholder="••••"
          aria-label="Admin PIN"
          className="h-8 min-w-0 flex-1 text-center tracking-[0.3em]"
        />
        <Button size="icon" className="h-8 w-8 shrink-0" title="Unlock" aria-label="Unlock admin access" onClick={unlock} disabled={busy}>
          <ShieldCheck size={14} />
        </Button>
      </div>
      {error && <p className="mt-1 text-[11px] text-rose-600">{error}</p>}
    </div>
  );
}
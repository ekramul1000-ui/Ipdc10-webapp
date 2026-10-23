import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { setUnitPin, randomPin } from '@/lib/pin';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { KeyRound } from 'lucide-react';
import { toast } from 'sonner';

// Admin dialog: pick a unit and generate a fresh temporary PIN for it.
export default function GenerateUnitPinDialog({ open, onOpenChange }) {
  const [units, setUnits] = useState([]);
  const [unitId, setUnitId] = useState('');
  const [busy, setBusy] = useState(false);
  const [generatedPin, setGeneratedPin] = useState(null);

  useEffect(() => {
    if (!open) return;
    setGeneratedPin(null);
    setUnitId('');
    base44.entities.Unit.list()
      .then((list) => setUnits(list || []))
      .catch(() => toast.error('Could not load units'));
  }, [open]);

  const generate = async () => {
    if (!unitId) { toast.error('Select a unit first'); return; }
    setBusy(true);
    try {
      const newPin = randomPin();
      await setUnitPin({ unitId, newPin, isAdmin: true });
      setGeneratedPin(newPin);
    } catch (e) {
      toast.error(e?.response?.data?.error || e?.message || 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  const unitName = units.find((u) => u.id === unitId)?.name;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><KeyRound size={16} /> Generate Unit PIN</DialogTitle>
          <DialogDescription>
            Creates a temporary 4-digit PIN for the unit's members. Share it with them — they can replace it with their own after signing in.
          </DialogDescription>
        </DialogHeader>

        {generatedPin ? (
          <>
            <div className="py-2 text-center">
              <p className="mb-1 text-xs text-muted-foreground">Temporary PIN for {unitName}:</p>
              <div className="text-3xl font-bold tracking-[0.4em] text-foreground">{generatedPin}</div>
            </div>
            <DialogFooter>
              <Button onClick={() => onOpenChange(false)}>Done</Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <div>
              <Label className="mb-1.5 text-xs">Unit</Label>
              <Select value={unitId} onValueChange={setUnitId}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Choose a unit" />
                </SelectTrigger>
                <SelectContent>
                  {units.map((u) => (
                    <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button onClick={generate} disabled={busy}>{busy ? 'Generating…' : 'Generate PIN'}</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
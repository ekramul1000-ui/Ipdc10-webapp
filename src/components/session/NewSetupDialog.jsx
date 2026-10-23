import React, { useState, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/MobileSelect';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { LEVEL_LABELS } from '@/hooks/useLookups';
import { getSessionForDate } from '@/lib/session';
import { Plus } from 'lucide-react';

// Builds the list of yearly sessions (Oct→Sep) centered on the current one,
// e.g. today in 2025-2026 yields 2022-2023 … 2027-2028.
function buildSessionOptions() {
  const current = getSessionForDate(new Date());
  const startYear = current ? parseInt(current.split('-')[0], 10) : new Date().getFullYear();
  const opts = [];
  for (let y = startYear - 3; y <= startYear + 2; y += 1) opts.push(`${y}-${y + 1}`);
  return opts;
}

export default function NewSetupDialog({ open, onClose, onConfirm }) {
  const current = useMemo(() => getSessionForDate(new Date()), []);
  const sessions = useMemo(buildSessionOptions, []);
  const [session, setSession] = useState(current || sessions[0] || '');
  const [level, setLevel] = useState('all');

  const confirm = () => {
    onConfirm({ session, level: level === 'all' ? '' : level });
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New Session Setup</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div>
            <Label className="mb-1.5">Year (Session)</Label>
            <Select value={session} onValueChange={setSession}>
              <SelectTrigger><SelectValue placeholder="Select year" /></SelectTrigger>
              <SelectContent>
                {sessions.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="mb-1.5">Hierarchy</Label>
            <Select value={level} onValueChange={setLevel}>
              <SelectTrigger><SelectValue placeholder="Select hierarchy" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Levels</SelectItem>
                {Object.entries(LEVEL_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={confirm} className="gap-2"><Plus size={16} /> Start Setup</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
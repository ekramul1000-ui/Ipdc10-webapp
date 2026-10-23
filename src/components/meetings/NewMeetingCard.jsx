import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';

const LEVELS = [
  { value: 'central', label: 'Central' },
  { value: 'state', label: 'State' },
  { value: 'zone', label: 'Zone' },
  { value: 'unit', label: 'Unit' },
];

export default function NewMeetingCard({ manpowerTypes = [], onClose, onSave }) {
  const [name, setName] = useState('');
  const [level, setLevel] = useState('central');
  const [participant, setParticipant] = useState('all');
  const [saving, setSaving] = useState(false);

  const participantOptions = [
    { value: 'all', label: 'All manpower' },
    ...manpowerTypes.map((mt) => ({ value: mt.id, label: mt.name })),
  ];

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error('Please enter a meeting name');
      return;
    }
    setSaving(true);
    try {
      const manpower_type_ids = participant === 'all' ? [] : [participant];
      await onSave({ name: name.trim(), level, manpower_type_ids });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>New Meeting</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-foreground">Meeting name</label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Enter meeting name" />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-foreground">Administration Level</label>
            <Select value={level} onValueChange={setLevel}>
              <SelectTrigger><SelectValue placeholder="Select level" /></SelectTrigger>
              <SelectContent>
                {LEVELS.map((l) => (
                  <SelectItem key={l.value} value={l.value}>{l.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-foreground">Participants</label>
            <Select value={participant} onValueChange={setParticipant}>
              <SelectTrigger><SelectValue placeholder="Select participants" /></SelectTrigger>
              <SelectContent>
                {participantOptions.map((o) => (
                  <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
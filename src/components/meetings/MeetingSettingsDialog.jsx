import React, { useState, useEffect, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { Plus, Trash2 } from 'lucide-react';

const LEVELS = [
  { value: 'central', label: 'Central' },
  { value: 'state', label: 'State' },
  { value: 'zone', label: 'Zone' },
  { value: 'unit', label: 'Unit' },
];

export default function MeetingSettingsDialog({ types = [], manpowerTypes = [], onClose, onSaved }) {
  const [items, setItems] = useState(() =>
    types.map((t) => ({ ...t, manpower_type_ids: t.manpower_type_ids || [] }))
  );
  const [saving, setSaving] = useState(false);
  const hasInitialized = useRef(false);
  useEffect(() => {
    if (!hasInitialized.current && types.length > 0) {
      setItems(types.map((t) => ({ ...t, manpower_type_ids: t.manpower_type_ids || [] })));
      hasInitialized.current = true;
    }
  }, [types]);

  const keyOf = (it) => it.id || it._local;
  const update = (key, patch) =>
    setItems((prev) => prev.map((it) => (keyOf(it) === key ? { ...it, ...patch } : it)));
  const addNew = () =>
    setItems((prev) => [...prev, { _local: Date.now(), name: '', level: '', manpower_type_ids: [] }]);
  const remove = (key) => setItems((prev) => prev.filter((it) => keyOf(it) !== key));

  const toggleType = (it, mtId) => {
    const arr = it.manpower_type_ids || [];
    update(keyOf(it), {
      manpower_type_ids: arr.includes(mtId) ? arr.filter((x) => x !== mtId) : [...arr, mtId],
    });
  };

  const save = async () => {
    setSaving(true);
    try {
      const valid = items.filter((it) => (it.name || '').trim());
      for (const it of valid) {
        const payload = {
          name: it.name.trim(),
          level: it.level || '',
          manpower_type_ids: it.manpower_type_ids || [],
        };
        if (it.id) await base44.entities.MeetingType.update(it.id, payload);
        else await base44.entities.MeetingType.create(payload);
      }
      for (const t of types) {
        if (!valid.find((it) => it.id === t.id)) {
          try { await base44.entities.MeetingType.delete(t.id); } catch { /* already removed */ }
        }
      }
      toast.success('Meeting settings saved');
      onSaved();
    } catch {
      toast.error('Failed to save settings');
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Meeting Settings</DialogTitle>
        </DialogHeader>
        <p className="text-xs text-slate-500">
          Configure the meeting types shown in the + Meeting dropdown, their hierarchy level, and the manpower types involved.
        </p>
        <div className="space-y-3 py-2">
          {items.map((it) => {
            const k = keyOf(it);
            return (
              <div key={k} className="rounded-lg border border-slate-200 p-3">
                <div className="flex gap-2">
                  <Input
                    value={it.name}
                    onChange={(e) => update(k, { name: e.target.value })}
                    placeholder="Meeting name"
                  />
                  <div className="w-32 shrink-0">
                    <Select value={it.level || ''} onValueChange={(v) => update(k, { level: v })}>
                      <SelectTrigger><SelectValue placeholder="Level" /></SelectTrigger>
                      <SelectContent>
                        {LEVELS.map((l) => (
                          <SelectItem key={l.value} value={l.value}>{l.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => remove(k)} className="shrink-0 text-rose-600">
                    <Trash2 size={15} />
                  </Button>
                </div>
                <div className="mt-2">
                  <div className="mb-1 text-xs text-slate-500">Manpower types</div>
                  <div className="flex flex-wrap gap-1.5">
                    {manpowerTypes.length === 0 ? (
                      <span className="text-xs text-slate-400">No manpower statuses configured.</span>
                    ) : (
                      manpowerTypes.map((mt) => {
                        const on = (it.manpower_type_ids || []).includes(mt.id);
                        return (
                          <button
                            key={mt.id}
                            type="button"
                            onClick={() => toggleType(it, mt.id)}
                            className={cn(
                              'rounded-md px-2 py-0.5 text-xs transition-colors',
                              on ? 'bg-primary text-primary-foreground' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            )}
                          >
                            {mt.name}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          <Button variant="outline" size="sm" onClick={addNew} className="gap-1.5">
            <Plus size={14} /> Add meeting type
          </Button>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
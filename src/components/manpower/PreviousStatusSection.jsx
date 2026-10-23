import React from 'react';
import { Plus, X, History } from 'lucide-react';
import DateField from '@/components/DateField';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/MobileSelect';
import { getSessionForDate } from '@/lib/session';

// Repeatable "Previous Status" rows: status name + achieved date, with the
// session (e.g. 2006-2007) auto-shown right of the date. Options are limited
// to statuses below the current one in the hierarchy.
export default function PreviousStatusSection({ currentTypeId, types, rows, onChange, dateForType }) {
  const current = types.find((t) => t.id === currentTypeId);
  const currentOrder = current?.hierarchy_order;
  const hasCurrent = currentTypeId && current;
  const allowed = hasCurrent
    ? types.filter((t) => (t.hierarchy_order ?? 9999) > (currentOrder ?? -1))
    : types;

  const addRow = () => onChange([...(rows || []), { manpower_type_id: '', date: '' }]);

  const updateRow = (idx, patch) => {
    onChange((rows || []).map((r, i) => {
      if (i !== idx) return r;
      const next = { ...r, ...patch };
      if (patch.manpower_type_id && dateForType) {
        const autoDate = dateForType(patch.manpower_type_id);
        if (autoDate) next.date = autoDate;
      }
      next.session = getSessionForDate(next.date);
      return next;
    }));
  };

  const removeRow = (idx) => onChange((rows || []).filter((_, i) => i !== idx));

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <Label className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
          <History size={14} /> Previous Status
        </Label>
        <Button type="button" variant="outline" size="sm" onClick={addRow} className="h-7 gap-1 px-2 text-xs">
          <Plus size={13} /> Status
        </Button>
      </div>

      {(rows || []).length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-200 p-3 text-xs text-slate-400">
          No previous status added. Use “+ Status” to add one.
        </p>
      ) : (
        <div className="space-y-2">
          {(rows || []).map((row, idx) => {
            const options = allowed.some((t) => t.id === row.manpower_type_id)
              ? allowed
              : [...allowed, ...types.filter((t) => t.id === row.manpower_type_id)];
            return (
              <div key={idx} className="flex items-start gap-2 rounded-lg border border-slate-200 p-2.5">
                <div className="min-w-0 flex-1 space-y-2">
                  <Select value={row.manpower_type_id || undefined} onValueChange={(v) => updateRow(idx, { manpower_type_id: v })}>
                    <SelectTrigger className="h-8"><SelectValue placeholder="Select status" /></SelectTrigger>
                    <SelectContent>
                      {options.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <div className="flex items-center gap-2">
                    <DateField value={row.date} onChange={(v) => updateRow(idx, { date: v })} className="flex-1" />
                    {row.date && (
                      <Badge variant="secondary" className="shrink-0 whitespace-nowrap text-xs">
                        {row.session || getSessionForDate(row.date)}
                      </Badge>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => removeRow(idx)}
                  aria-label="Remove status"
                  className="rounded-md p-1.5 text-rose-500 hover:bg-rose-50"
                >
                  <X size={15} />
                </button>
              </div>
            );
          })}
        </div>
      )}
      {hasCurrent && allowed.length === 0 && (
        <p className="mt-1 text-xs text-slate-400">Current status is the lowest in the hierarchy — no previous status applies.</p>
      )}
    </div>
  );
}
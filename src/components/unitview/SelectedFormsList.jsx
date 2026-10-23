import React from 'react';
import { Printer, Trash2, CheckCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';

// Displays the forms selected in the multi-form dropdown at the bottom of the
// section, each with its own Print and Delete action.
export default function SelectedFormsList({ forms, checked, renderLabel, onPrint, onDelete }) {
  const sel = forms.filter((f) => checked.includes(f.id));
  if (!sel.length) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center text-sm text-slate-500">
        <CheckCheck size={18} className="mx-auto mb-1 text-slate-400" />
        No forms selected. Use the dropdown to select forms to print or delete.
      </div>
    );
  }
  return (
    <div className="rounded-xl border border-slate-200 bg-white">
      <div className="border-b border-slate-100 p-3">
        <h3 className="text-sm font-semibold text-slate-700">Selected Forms ({sel.length})</h3>
        <p className="text-xs text-slate-500">Print or delete the forms selected in the dropdown.</p>
      </div>
      <div className="divide-y divide-slate-50">
        {sel.map((f, i) => (
          <div key={f.id} className="flex items-center gap-3 p-3">
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium text-slate-900">{renderLabel(f, i)}</div>
            </div>
            <Button variant="outline" size="sm" onClick={() => onPrint(f)} className="gap-1.5">
              <Printer size={14} /> Print
            </Button>
            <Button variant="ghost" size="sm" onClick={() => onDelete(f.id)} className="text-rose-600">
              <Trash2 size={14} />
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}
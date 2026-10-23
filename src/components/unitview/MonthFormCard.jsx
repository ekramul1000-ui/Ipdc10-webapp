import React from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import MultiSelectFilter from '@/components/MultiSelectFilter';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/MobileSelect';
import DateField from '@/components/DateField';
import { HandCoins, Trash2, Printer, Wallet } from 'lucide-react';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// One monthly financial form: header (unit + month + date), the retained
// body sections, and a footer with Save + per-form Print at the bottom-right.
export default function MonthFormCard({ unitName, form, people = [], saving, onChange, onSave, onPrint, onDelete }) {
  const rows = form.rows || [];
  const other = form.other;
  const exp = form.exp;

  const personCommitted = (id) => {
    const p = people.find((m) => m.id === id);
    return p?.financial_commitment ? Number(p.financial_commitment) : 0;
  };
  const rowCommitted = (r) => personCommitted(r.manpower_id);

  // Contributors are chosen in one multi-select; each selected person becomes a row.
  const displayRows = rows.filter((r) => r.manpower_id);
  const selectedIds = displayRows.map((r) => r.manpower_id);
  const setContributors = (ids) => {
    const byId = Object.fromEntries(displayRows.map((r) => [r.manpower_id, r]));
    onChange({ rows: ids.map((id) => byId[id] || { manpower_id: id, amount: '', contribution_type: 'BM', receipt_number: '' }) });
  };
  const setRowBy = (i, patch) => {
    const id = displayRows[i]?.manpower_id;
    onChange({ rows: rows.map((r) => (r.manpower_id === id ? { ...r, ...patch } : r)) });
  };
  const deselect = (id) => onChange({ rows: rows.filter((r) => r.manpower_id !== id) });
  const setOther = (patch) => onChange({ other: { ...other, ...patch } });
  const setExp = (patch) => onChange({ exp: { ...exp, ...patch } });

  const formTotalContribution = rows.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const formTotalCommitted = rows.reduce((s, r) => s + rowCommitted(r), 0);
  const expTotal = (Number(exp.e1) || 0) + (Number(exp.e2) || 0) + (Number(exp.e3) || 0);

  const d = form.date ? new Date(form.date) : new Date();
  const monthLabel = `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      {/* Header: unit name + month (left), date (right) */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 p-4">
        <div className="flex items-center gap-2">
          <div className="grid h-9 w-9 place-items-center rounded-lg bg-amber-100 text-amber-700"><HandCoins size={17} /></div>
          <div>
            <h3 className="text-sm font-semibold text-slate-800">{unitName} — Unit Financial</h3>
            <p className="text-xs text-slate-500">{monthLabel}</p>
          </div>
        </div>
        <div className="flex items-end gap-2">
          <DateField value={form.date} onChange={(v) => onChange({ date: v })} className="w-36 text-sm" />
          <Button variant="ghost" size="sm" onClick={onDelete} className="text-rose-600" title="Remove form"><Trash2 size={14} /></Button>
        </div>
      </div>

      <div className="space-y-5 p-4">
        {/* 1. Regular Contribution */}
        <section>
          <SubHeader icon={<HandCoins size={15} />} title="Regular Contribution" />
          <div className="mb-3">
            <Label className="mb-1.5">Select Contributors</Label>
            <MultiSelectFilter
              options={people.map((p) => ({ value: p.id, label: p.full_name }))}
              selected={selectedIds}
              onChange={setContributors}
              placeholder="Select manpower"
              label={selectedIds.length > 0 ? `${selectedIds.length} contributor(s) selected` : 'Select manpower'}
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-slate-100 bg-slate-50 text-left">
                <th className="px-2 py-2 font-medium text-slate-600">SL No.</th>
                <th className="px-2 py-2 font-medium text-slate-600">Contributor</th>
                <th className="px-2 py-2 font-medium text-slate-600">$ Committed</th>
                <th className="px-2 py-2 font-medium text-slate-600">Amount Contributed</th>
                <th className="px-2 py-2 font-medium text-slate-600">Contributed In</th>
                <th className="px-2 py-2 font-medium text-slate-600">Receipt No.</th>
                <th className="px-2 py-2"></th>
              </tr></thead>
              <tbody>
                {displayRows.map((r, i) => (
                  <tr key={r.manpower_id} className="border-b border-slate-50">
                    <td className="px-2 py-2 text-slate-500">{i + 1}</td>
                    <td className="px-2 py-2 font-medium text-slate-800">{people.find((p) => p.id === r.manpower_id)?.full_name || '—'}</td>
                    <td className="px-2 py-2 text-slate-700">${rowCommitted(r).toLocaleString()}</td>
                    <td className="px-2 py-2"><Input type="number" min="0" value={r.amount} onChange={(e) => setRowBy(i, { amount: e.target.value })} className="h-8 w-24" /></td>
                    <td className="px-2 py-2">
                      <Select value={r.contribution_type} onValueChange={(v) => setRowBy(i, { contribution_type: v })}>
                        <SelectTrigger className="h-8 w-24"><SelectValue /></SelectTrigger>
                        <SelectContent><SelectItem value="BM">BM</SelectItem><SelectItem value="PM">PM</SelectItem><SelectItem value="Other">Other</SelectItem></SelectContent>
                      </Select>
                    </td>
                    <td className="px-2 py-2"><Input value={r.receipt_number} onChange={(e) => setRowBy(i, { receipt_number: e.target.value })} className="h-8 w-28" placeholder="—" /></td>
                    <td className="px-2 py-2"><Button variant="ghost" size="sm" aria-label={`Remove contributor ${i + 1}`} data-icon-btn onClick={() => deselect(r.manpower_id)} className="text-rose-600"><Trash2 size={14} /></Button></td>
                  </tr>
                ))}
                {displayRows.length === 0 && (
                  <tr><td colSpan={7} className="px-2 py-3 text-center text-sm text-slate-400">Select contributors above to add rows.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <p className="mt-1 text-center text-xs text-muted-foreground sm:hidden">Swipe horizontally to view more</p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm text-slate-600">
              Total Contribution: <span className="font-semibold text-emerald-700">${formTotalContribution.toLocaleString()}</span>
              <span className="mx-2 text-slate-300">·</span>
              Total Committed: <span className="font-semibold text-blue-700">${formTotalCommitted.toLocaleString()}</span>
            </div>
          </div>
        </section>

        <Divider />

        {/* 2. Other Contribution */}
        <section>
          <SubHeader icon={<HandCoins size={15} />} title="Other Contribution" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div><Label className="mb-1.5">Contributor Name</Label><Input value={other.contributor_name} onChange={(e) => setOther({ contributor_name: e.target.value })} /></div>
            <div><Label className="mb-1.5">Contributed For</Label><Input value={other.contributed_for} onChange={(e) => setOther({ contributed_for: e.target.value })} /></div>
            <div><Label className="mb-1.5">Contribution Amount</Label><Input type="number" min="0" value={other.amount} onChange={(e) => setOther({ amount: e.target.value })} placeholder="0" /></div>
            <div><Label className="mb-1.5">Contributed Date</Label><DateField value={other.date} onChange={(v) => setOther({ date: v })} /></div>
            <div><Label className="mb-1.5">Note</Label><Input value={other.notes} onChange={(e) => setOther({ notes: e.target.value })} /></div>
          </div>
        </section>

        <Divider />

        {/* 3. Expenditure */}
        <section>
          <SubHeader icon={<Wallet size={15} />} title="Expenditure" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div><Label className="mb-1.5">Expenditure 1</Label><Input type="number" min="0" value={exp.e1} onChange={(e) => setExp({ e1: e.target.value })} /></div>
            <div><Label className="mb-1.5">Expenditure 2</Label><Input type="number" min="0" value={exp.e2} onChange={(e) => setExp({ e2: e.target.value })} /></div>
            <div><Label className="mb-1.5">Expenditure 3</Label><Input type="number" min="0" value={exp.e3} onChange={(e) => setExp({ e3: e.target.value })} /></div>
          </div>
          <div className="mt-3 text-sm text-slate-600">Total Expenditure: <span className="font-semibold text-rose-700">${expTotal.toLocaleString()}</span></div>
        </section>
      </div>

      {/* Footer: Save on the left, per-form Print at the bottom-right */}
      <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 px-4 py-2.5">
        <Button size="sm" onClick={() => onSave(form)} disabled={saving} className="gap-1.5">{saving ? 'Saving…' : 'Save'}</Button>
        <Button variant="outline" size="sm" onClick={() => onPrint(form)} className="gap-1.5"><Printer size={14} /> Print</Button>
      </div>
    </div>
  );
}

function SubHeader({ icon, title }) {
  return (
    <div className="mb-3 flex items-center gap-2">
      <div className="grid h-7 w-7 place-items-center rounded-lg bg-amber-100 text-amber-700">{icon}</div>
      <h4 className="text-sm font-semibold text-slate-800">{title}</h4>
    </div>
  );
}

function Divider() {
  return <div className="border-t border-dashed border-slate-200" />;
}

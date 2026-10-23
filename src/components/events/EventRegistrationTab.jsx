import React, { useState, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { REG_STATUS, statusBadge, todayISO } from '@/hooks/useEvents';
import { useLookups, formatDate } from '@/hooks/useLookups';
import { participantName } from '@/components/events/EventParticipants';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/MobileSelect';
import EmptyState from '@/components/EmptyState';
import ConfirmDialog from '@/components/ConfirmDialog';
import { toast } from 'sonner';
import { Search, UserPlus, Download, Check, X, Clock, Ban, Trash2 } from 'lucide-react';

const csv = (rows, headers) => {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [headers.map((h) => h.header).join(','), ...rows.map((r) => headers.map((h) => h.get(r)).map(esc).join(','))];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = 'registrations.csv'; a.click(); URL.revokeObjectURL(url);
};

export default function EventRegistrationTab({ event, ev, manpower }) {
  const qc = useQueryClient();
  const { external } = ev;
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [addOpen, setAddOpen] = useState(false);
  const [del, setDel] = useState(null);

  const regs = useMemo(() => ev.registrations.filter((r) => r.event_id === event.id), [ev.registrations, event.id]);
  const filtered = useMemo(() => {
    let l = regs;
    if (q.trim()) { const s = q.toLowerCase(); l = l.filter((r) => participantName(r, manpower, external).toLowerCase().includes(s)); }
    if (status !== 'all') l = l.filter((r) => r.status === status);
    return [...l].sort((a, b) => (b.created_date || '').localeCompare(a.created_date || ''));
  }, [regs, q, status, manpower, external]);

  const updateStatus = async (r, status) => {
    try { await base44.entities.EventRegistration.update(r.id, { status }); qc.invalidateQueries({ queryKey: ['eventRegistrations'] }); toast.success(`Marked ${status}`); }
    catch { toast.error('Failed to update'); }
  };
  const remove = async () => {
    try { await base44.entities.EventRegistration.delete(del.id); qc.invalidateQueries({ queryKey: ['eventRegistrations'] }); toast.success('Registration deleted'); }
    catch { toast.error('Failed to delete'); }
    setDel(null);
  };

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[180px] flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search…" className="pl-9" />
        </div>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-36"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            {Object.entries(REG_STATUS).map(([k, v]) => <SelectItem key={k} value={k}>{v.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button variant="outline" size="sm" className="gap-2" onClick={() => csv(filtered, [{header:'Name',get:r=>participantName(r,manpower,external)},{header:'Type',get:r=>r.participant_type},{header:'Status',get:r=>r.status},{header:'Date',get:r=>formatDate(r.registration_date||r.created_date)}])}><Download size={14} /> CSV</Button>
        {event.type === 'internal' && <Button size="sm" className="gap-2" onClick={() => setAddOpen(true)}><UserPlus size={14} /> Add Member</Button>}
      </div>

      {event.type === 'external' && (
        <div className="mb-3 rounded-lg border border-blue-100 bg-blue-50 p-3 text-sm text-blue-800">
          External event — participants register via the public link. See the External Events list for the registration link &amp; QR code.
        </div>
      )}

      {filtered.length === 0 ? (
        <EmptyState icon={UserPlus} title="No registrations" message={event.type === 'internal' ? 'Add a member to register them.' : 'Share the public link to receive registrations.'} />
      ) : (
        <div className="space-y-2">
          {filtered.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white p-3">
              <div className="min-w-0">
                <div className="font-medium text-slate-900">{participantName(r, manpower, external)}</div>
                <div className="text-xs text-slate-500">{r.participant_type === 'internal' ? 'Internal manpower' : 'External'} · {formatDate(r.registration_date || r.created_date)}</div>
              </div>
              <div className="flex items-center gap-2">
                {statusBadge(r.status, REG_STATUS)}
                {r.status === 'pending' && <button title="Approve" aria-label="Approve registration" data-icon-btn onClick={() => updateStatus(r, 'approved')} className="rounded p-1.5 text-emerald-600 hover:bg-emerald-50"><Check size={14} /></button>}
                {(r.status === 'approved' || r.status === 'pending') && <button title="Confirm" aria-label="Confirm registration" data-icon-btn onClick={() => updateStatus(r, 'confirmed')} className="rounded p-1.5 text-blue-600 hover:bg-blue-50"><Check size={14} /></button>}
                {r.status !== 'rejected' && r.status !== 'cancelled' && <button title="Reject" aria-label="Reject registration" data-icon-btn onClick={() => updateStatus(r, 'rejected')} className="rounded p-1.5 text-rose-600 hover:bg-rose-50"><X size={14} /></button>}
                {r.status !== 'cancelled' && <button title="Cancel" aria-label="Cancel registration" data-icon-btn onClick={() => updateStatus(r, 'cancelled')} className="rounded p-1.5 text-slate-500 hover:bg-slate-100"><Ban size={14} /></button>}
                <button title="Delete" aria-label="Delete registration" data-icon-btn onClick={() => setDel(r)} className="rounded p-1.5 text-rose-600 hover:bg-rose-50"><Trash2 size={14} /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {addOpen && <AddMemberDialog event={event} ev={ev} manpower={manpower} onClose={() => setAddOpen(false)} />}
      <ConfirmDialog open={!!del} title="Delete registration?" description="This cannot be undone." confirmLabel="Delete" onConfirm={remove} onCancel={() => setDel(null)} />
    </div>
  );
}

function AddMemberDialog({ event, ev, manpower, onClose }) {
  const qc = useQueryClient();
  const { states, zones, units } = useLookups();
  const [scope, setScope] = useState({ state_id: '', zone_id: '', unit_id: '' });
  const [memberId, setMemberId] = useState('');
  const [saving, setSaving] = useState(false);

  const already = new Set(ev.registrations.filter((r) => r.event_id === event.id && r.participant_type === 'internal').map((r) => r.manpower_id));
  const filtered = manpower.filter((m) => {
    if (already.has(m.id)) return false;
    if (scope.state_id && m.state_id !== scope.state_id) return false;
    if (scope.zone_id && m.zone_id !== scope.zone_id) return false;
    if (scope.unit_id && m.unit_id !== scope.unit_id) return false;
    return true;
  });

  const save = async () => {
    if (!memberId) { toast.error('Select a member'); return; }
    setSaving(true);
    try {
      await base44.entities.EventRegistration.create({ event_id: event.id, participant_type: 'internal', manpower_id: memberId, status: 'confirmed', registration_date: todayISO() });
      qc.invalidateQueries({ queryKey: ['eventRegistrations'] });
      toast.success('Member registered');
      onClose();
    } catch { toast.error('Failed to register'); setSaving(false); }
  };

  return (
    <div className="safe-top safe-bottom fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-5 text-card-foreground" onClick={(e) => e.stopPropagation()}>
        <h3 className="mb-3 text-base font-semibold text-foreground">Register Existing Manpower</h3>
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <div><Label className="mb-1 text-xs">State</Label>
              <Select value={scope.state_id} onValueChange={(v) => setScope((s) => ({ ...s, state_id: v, zone_id: '', unit_id: '' }))}>
                <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Any" /></SelectTrigger>
                <SelectContent>{states.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label className="mb-1 text-xs">Zone</Label>
              <Select value={scope.zone_id} onValueChange={(v) => setScope((s) => ({ ...s, zone_id: v, unit_id: '' }))} disabled={!scope.state_id}>
                <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Any" /></SelectTrigger>
                <SelectContent>{zones.filter((z) => z.state_id === scope.state_id).map((z) => <SelectItem key={z.id} value={z.id}>{z.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label className="mb-1 text-xs">Unit</Label>
              <Select value={scope.unit_id} onValueChange={(v) => setScope((s) => ({ ...s, unit_id: v }))} disabled={!scope.zone_id}>
                <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Any" /></SelectTrigger>
                <SelectContent>{units.filter((u) => u.zone_id === scope.zone_id).map((u) => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <div><Label className="mb-1.5">Member</Label>
            <Select value={memberId} onValueChange={setMemberId}>
              <SelectTrigger><SelectValue placeholder={`${filtered.length} available`} /></SelectTrigger>
              <SelectContent>
                {filtered.length === 0 ? <div className="px-3 py-2 text-sm text-muted-foreground">No eligible members</div> : filtered.map((m) => <SelectItem key={m.id} value={m.id}>{m.full_name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <p className="text-xs text-slate-500">Already-registered members are excluded to prevent duplicates.</p>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Register'}</Button>
        </div>
      </div>
    </div>
  );
}
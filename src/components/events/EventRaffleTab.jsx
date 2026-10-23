import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useEvents, RAFFLE_ELIGIBILITY, pickWinners, todayISO } from '@/hooks/useEvents';
import { participantName } from '@/components/events/EventParticipants';
import { printTable } from '@/utils/print';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import EmptyState from '@/components/EmptyState';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/MobileSelect';
import { toast } from 'sonner';
import { Ticket, Plus, Trophy, Sparkles, Printer } from 'lucide-react';

export default function EventRaffleTab({ event, ev, manpower }) {
  const qc = useQueryClient();
  const draws = ev.draws.filter((d) => d.event_id === event.id);
  const [create, setCreate] = useState(false);

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-800">Raffle / Lucky Draw</h3>
        <Button size="sm" className="gap-2" onClick={() => setCreate(true)}><Plus size={14} /> New Draw</Button>
      </div>
      {draws.length === 0 ? (
        <EmptyState icon={Ticket} title="No raffle draws" message="Create a draw to pick random winners from eligible participants." />
      ) : (
        <div className="space-y-3">
          {draws.map((d) => <DrawCard key={d.id} draw={d} event={event} ev={ev} manpower={manpower} />)}
        </div>
      )}
      {create && <CreateDrawDialog event={event} onClose={() => setCreate(false)} />}
    </div>
  );
}

function DrawCard({ draw, event, ev, manpower }) {
  const qc = useQueryClient();
  const winners = ev.winners.filter((w) => w.draw_id === draw.id).sort((a, b) => (a.rank || 0) - (b.rank || 0));
  const [drawing, setDrawing] = useState(false);

  const eligible = () => {
    const regs = ev.registrations.filter((r) => r.event_id === event.id);
    const att = new Set(ev.attendance.filter((a) => a.event_id === event.id && a.status !== 'absent').map((a) => a.registration_id));
    let pool = regs;
    if (draw.eligibility === 'confirmed') pool = regs.filter((r) => r.status === 'confirmed');
    else if (draw.eligibility === 'attended') pool = regs.filter((r) => att.has(r.id));
    return pool;
  };

  const run = async () => {
    const pool = eligible();
    if (pool.length === 0) { toast.error('No eligible participants'); return; }
    const count = Math.min(draw.number_of_winners || 1, pool.length);
    const chosen = pickWinners(pool, count, draw.allow_multiple_wins);
    const prizeNames = draw.prize_names && draw.prize_names.length ? draw.prize_names : [];
    setDrawing(true);
    try {
      // clear previous winners for this draw
      if (winners.length) { for (const w of winners) { await base44.entities.RaffleWinner.delete(w.id); } }
      for (let i = 0; i < chosen.length; i++) {
        const r = chosen[i];
        await base44.entities.RaffleWinner.create({
          draw_id: draw.id, event_id: event.id, registration_id: r.id,
          manpower_id: r.manpower_id || null, external_participant_id: r.external_participant_id || null,
          participant_name: participantName(r, manpower, ev.external),
          prize_name: prizeNames[i] || `${i + 1 === 1 ? '1st' : i + 1 === 2 ? '2nd' : i + 1 === 3 ? '3rd' : `${i + 1}th`} Prize`,
          rank: i + 1, won_date: todayISO(),
        });
      }
      await base44.entities.RaffleDraw.update(draw.id, { status: 'completed', draw_date: todayISO() });
      qc.invalidateQueries({ queryKey: ['raffleWinners'] });
      qc.invalidateQueries({ queryKey: ['raffleDraws'] });
      toast.success('Winners drawn!');
    } catch { toast.error('Draw failed'); }
    setDrawing(false);
  };

  const print = () => printTable({
    title: `${event.name} — Raffle Winners`,
    subtitle: draw.name,
    columns: [{ key: 'rank', header: 'Rank' }, { key: 'prize', header: 'Prize' }, { key: 'name', header: 'Winner' }],
    rows: winners.map((w) => ({ rank: w.rank, prize: w.prize_name, name: w.participant_name })),
  });

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-semibold text-slate-900">{draw.name}</div>
          <div className="text-xs text-slate-500">Eligibility: {RAFFLE_ELIGIBILITY[draw.eligibility]} · Winners: {draw.number_of_winners}</div>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" className="gap-2" onClick={run} disabled={drawing}><Sparkles size={14} /> {drawing ? 'Drawing…' : 'Run Draw'}</Button>
          {winners.length > 0 && <Button size="sm" variant="outline" className="gap-2" onClick={print}><Printer size={14} /> Print</Button>}
        </div>
      </div>
      {winners.length > 0 && (
        <div className="mt-3 space-y-2">
          {winners.map((w) => (
            <div key={w.id} className="flex items-center gap-3 rounded-lg bg-amber-50 p-3">
              <Trophy size={18} className="text-amber-600" />
              <div className="flex-1">
                <div className="font-medium text-slate-900">{w.participant_name}</div>
                <div className="text-xs text-slate-500">{w.prize_name}</div>
              </div>
              <span className="text-xs font-semibold text-amber-700">#{w.rank}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function CreateDrawDialog({ event, onClose }) {
  const qc = useQueryClient();
  const [name, setName] = useState(`${event.name} Lucky Draw`);
  const [eligibility, setEligibility] = useState('attended');
  const [count, setCount] = useState(3);
  const [prizes, setPrizes] = useState(['1st Prize', '2nd Prize', '3rd Prize']);
  const [allow, setAllow] = useState(false);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!name.trim()) { toast.error('Name required'); return; }
    setSaving(true);
    try {
      await base44.entities.RaffleDraw.create({ event_id: event.id, name, eligibility, number_of_winners: Number(count) || 1, prize_names: prizes.filter(Boolean), allow_multiple_wins: allow, status: 'draft' });
      qc.invalidateQueries({ queryKey: ['raffleDraws'] });
      toast.success('Draw created');
      onClose();
    } catch { toast.error('Failed'); setSaving(false); }
  };

  return (
    <div className="safe-top safe-bottom fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-5 text-card-foreground" onClick={(e) => e.stopPropagation()}>
        <h3 className="mb-3 text-base font-semibold text-foreground">Create Raffle Draw</h3>
        <div className="space-y-3">
          <div><Label className="mb-1.5">Raffle Name</Label><Input value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div><Label className="mb-1.5">Eligibility</Label>
            <Select value={eligibility} onValueChange={setEligibility}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{Object.entries(RAFFLE_ELIGIBILITY).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div><Label className="mb-1.5">Number of Winners</Label><Input type="number" min="1" value={count} onChange={(e) => setCount(e.target.value)} /></div>
          <div><Label className="mb-1.5">Prize Names (one per line)</Label>
            <textarea value={prizes.join('\n')} onChange={(e) => setPrizes(e.target.value.split('\n'))} rows={4} className="w-full rounded-md border border-input px-3 py-2 text-sm" />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={allow} onChange={(e) => setAllow(e.target.checked)} className="h-4 w-4" /> Allow same participant to win multiple prizes</label>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Create'}</Button>
        </div>
      </div>
    </div>
  );
}
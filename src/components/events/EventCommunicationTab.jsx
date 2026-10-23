import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useEvents, MESSAGE_TEMPLATES, todayISO } from '@/hooks/useEvents';
import { participantName } from '@/components/events/EventParticipants';
import { formatDate } from '@/hooks/useLookups';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
import { Send, Mail, MessageSquare, Clock } from 'lucide-react';

const GROUPS = {
  all: 'All Registered Participants',
  confirmed: 'Confirmed Participants',
  pending: 'Pending Participants',
  attended: 'Attended Participants',
  absent: 'Absent Participants',
  internal: 'Internal Participants',
  external: 'External Participants',
};

export default function EventCommunicationTab({ event, ev, manpower }) {
  const qc = useQueryClient();
  const { messages } = useEvents();
  const [channel, setChannel] = useState('email');
  const [template, setTemplate] = useState('event_reminder');
  const [subject, setSubject] = useState(`Update: ${event.name}`);
  const [body, setBody] = useState('');
  const [group, setGroup] = useState('all');
  const [sending, setSending] = useState(false);

  const eventMsgs = messages.filter((m) => m.event_id === event.id).sort((a, b) => (b.sent_at || '').localeCompare(a.sent_at || ''));

  const recipients = () => {
    const regs = ev.registrations.filter((r) => r.event_id === event.id);
    const att = new Set(ev.attendance.filter((a) => a.event_id === event.id && a.status !== 'absent').map((a) => a.registration_id));
    let l = regs;
    if (group === 'confirmed') l = regs.filter((r) => r.status === 'confirmed');
    else if (group === 'pending') l = regs.filter((r) => r.status === 'pending');
    else if (group === 'attended') l = regs.filter((r) => att.has(r.id));
    else if (group === 'absent') l = regs.filter((r) => !att.has(r.id));
    else if (group === 'internal') l = regs.filter((r) => r.participant_type === 'internal');
    else if (group === 'external') l = regs.filter((r) => r.participant_type === 'external');
    // resolve emails
    return l.map((r) => {
      if (r.participant_type === 'internal') return manpower.find((m) => m.id === r.manpower_id)?.email;
      return ev.external.find((x) => x.id === r.external_participant_id)?.email;
    }).filter(Boolean);
  };

  const send = async () => {
    const emails = recipients();
    if (emails.length === 0) { toast.error('No recipients with email addresses'); return; }
    if (channel === 'sms') { toast.info('SMS sending will be available once an SMS provider is connected.'); return; }
    if (!body.trim()) { toast.error('Message body is required'); return; }
    setSending(true);
    let failed = 0;
    for (const to of emails) {
      try { await base44.integrations.Core.SendEmail({ to, subject: subject || event.name, body }); }
      catch { failed++; }
    }
    try {
      await base44.entities.EventMessage.create({ event_id: event.id, channel, template, subject, body, recipient_type: group, recipient_count: emails.length, failed_count: failed, sent_at: todayISO(), status: failed === emails.length ? 'failed' : 'sent' });
      qc.invalidateQueries({ queryKey: ['eventMessages'] });
    } catch {}
    toast.success(`Sent to ${emails.length - failed} recipient(s)`);
    setSending(false);
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <h3 className="mb-3 text-sm font-semibold text-slate-800">Compose Message</h3>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div><Label className="mb-1.5">Channel</Label>
              <Select value={channel} onValueChange={setChannel}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="email">Email</SelectItem><SelectItem value="sms">SMS</SelectItem></SelectContent>
              </Select>
            </div>
            <div><Label className="mb-1.5">Template</Label>
              <Select value={template} onValueChange={setTemplate}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{Object.entries(MESSAGE_TEMPLATES).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <div><Label className="mb-1.5">Recipients</Label>
            <Select value={group} onValueChange={setGroup}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{Object.entries(GROUPS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          {channel === 'email' && <div><Label className="mb-1.5">Subject</Label><Input value={subject} onChange={(e) => setSubject(e.target.value)} /></div>}
          <div><Label className="mb-1.5">Message</Label><Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={5} placeholder="Type your message…" /></div>
          <Button className="gap-2" onClick={send} disabled={sending}>{channel === 'email' ? <Send size={15} /> : <MessageSquare size={15} />} {sending ? 'Sending…' : 'Send Immediately'}</Button>
          <p className="text-xs text-slate-400">Scheduling and attachments are available in a later update.</p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <h3 className="mb-3 text-sm font-semibold text-slate-800">Message History</h3>
        {eventMsgs.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-400">No messages sent yet.</div>
        ) : (
          <div className="space-y-2">
            {eventMsgs.map((m) => (
              <div key={m.id} className="rounded-lg border border-slate-100 p-3">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-sm font-medium text-slate-800">{m.channel === 'email' ? <Mail size={13} /> : <MessageSquare size={13} />} {m.subject || m.template}</span>
                  <span className={`text-xs ${m.status === 'sent' ? 'text-emerald-600' : m.status === 'failed' ? 'text-rose-600' : 'text-amber-600'}`}>{m.status}</span>
                </div>
                <div className="mt-1 text-xs text-slate-500">{formatDate(m.sent_at)} · {m.recipient_count} sent{m.failed_count ? ` · ${m.failed_count} failed` : ''}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { Printer, Mail } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { toast } from 'sonner';

// participants: [{ name, subtitle, code, email }]
export default function NameTagPrint({ open, onClose, event, participants }) {
  const [sending, setSending] = useState(false);
  if (!event) return null;

  const printSheet = () => {
    const w = window.open('', '_blank', 'width=820,height=600');
    if (!w) { toast.error('Allow pop-ups to print the name tags'); return; }
    const tags = participants.map((p) => `
      <div class="tag">
        <div class="ev">${escapeHtml(event.name)}</div>
        <div class="name">${escapeHtml(p.name)}</div>
        <div class="sub">${escapeHtml(p.subtitle || '')}</div>
        <img class="qr" src="https://api.qrserver.com/v1/create-qr-code/?size=140x90&data=${encodeURIComponent(p.code)}" alt="code"/>
        <div class="code">${escapeHtml(p.code)}</div>
      </div>`).join('');
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Name Tags — ${escapeHtml(event.name)}</title>
      <style>
        @page { size: A4; margin: 8mm; }
        * { box-sizing: border-box; }
        body { margin: 0; font-family: Arial, Helvetica, sans-serif; }
        .sheet { display: flex; flex-wrap: wrap; gap: 3mm; }
        .tag { width: 60mm; height: 40mm; border: 1px solid #333; border-radius: 2mm; padding: 2mm; display: flex; flex-direction: column; align-items: center; justify-content: space-between; text-align: center; overflow: hidden; }
        .ev { font-size: 8pt; color: #555; font-weight: bold; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .name { font-size: 13pt; font-weight: bold; line-height: 1.1; }
        .sub { font-size: 8pt; color: #444; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .qr { height: 12mm; width: auto; }
        .code { font-size: 6pt; color: #777; letter-spacing: 1px; }
      </style></head><body><div class="sheet">${tags}</div>
      <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 400); };</script>
      </body></html>`);
    w.document.close();
  };

  const sendEmails = async () => {
    const withEmail = participants.filter((p) => p.email);
    if (withEmail.length === 0) { toast.error('No participants have an email address'); return; }
    setSending(true);
    try {
      const res = await base44.functions.invoke('sendNameTags', { event_id: event.id });
      toast.success(res?.message || `Name tags sent to ${withEmail.length} participant(s)`);
    } catch {
      toast.error('Failed to send name tags');
    }
    setSending(false);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl">
        <DialogHeader><DialogTitle>Name Tags — {event.name}</DialogTitle></DialogHeader>
        <p className="text-sm text-muted-foreground">{participants.length} participant(s) · 60mm × 40mm tags with QR code</p>
        <div className="max-h-[50vh] overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-3">
          <div className="flex flex-wrap gap-2">
            {participants.map((p) => (
              <div key={p.code} className="flex h-[40mm] w-[60mm] flex-col items-center justify-between rounded-md border border-slate-300 bg-white p-1.5 text-center">
                <div className="w-full truncate text-[8pt] font-bold text-slate-600">{event.name}</div>
                <div className="text-[13pt] font-bold leading-tight">{p.name}</div>
                <div className="w-full truncate text-[7pt] text-slate-500">{p.subtitle}</div>
                <img className="h-9 w-auto" src={`https://api.qrserver.com/v1/create-qr-code/?size=120x60&data=${encodeURIComponent(p.code)}`} alt="code" />
                <div className="text-[6pt] tracking-wide text-slate-400">{p.code}</div>
              </div>
            ))}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={sendEmails} disabled={sending} className="gap-2"><Mail size={15} /> {sending ? 'Sending…' : 'Email Tags'}</Button>
          <Button onClick={printSheet} className="gap-2"><Printer size={15} /> Print</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function escapeHtml(s) {
  return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
import React from 'react';
import { useEvents } from '@/hooks/useEvents';
import StatCard from '@/components/StatCard';
import EmptyState from '@/components/EmptyState';
import { Button } from '@/components/ui/button';
import { Star, Link as LinkIcon, QrCode } from 'lucide-react';
import { toast } from 'sonner';

const METRICS = [
  { key: 'overall_rating', label: 'Overall' },
  { key: 'speaker_rating', label: 'Speaker' },
  { key: 'organization_rating', label: 'Organization' },
  { key: 'venue_rating', label: 'Venue' },
  { key: 'program_quality', label: 'Program Quality' },
  { key: 'usefulness', label: 'Usefulness' },
];

export default function EventFeedbackTab({ event, ev }) {
  const feedback = ev.feedback.filter((f) => f.event_id === event.id);
  const avg = (key) => { const v = feedback.map((f) => f[key]).filter((n) => typeof n === 'number'); return v.length ? (v.reduce((s, n) => s + n, 0) / v.length).toFixed(1) : '—'; };
  const url = `${window.location.origin}/events/feedback/${event.id}`;
  const qr = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(url)}`;

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-800">Feedback Collection</h3>
            <p className="mt-1 text-xs text-slate-500">Share this link or QR with participants to collect feedback.</p>
          </div>
          <div className="flex items-center gap-2">
            <img src={qr} alt="QR" className="h-20 w-20 rounded-lg border border-slate-200" />
            <div className="flex flex-col gap-1">
              <Button size="sm" variant="outline" className="gap-2" onClick={() => { navigator.clipboard?.writeText(url); toast.success('Link copied'); }}><LinkIcon size={14} /> Copy Link</Button>
              <Button size="sm" variant="outline" className="gap-2" onClick={() => window.open(url, '_blank')}><QrCode size={14} /> Open Form</Button>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatCard label="Total Responses" value={feedback.length} accent="slate" />
        <StatCard label="Avg. Overall" value={avg('overall_rating')} accent="amber" />
        <StatCard label="Avg. Usefulness" value={avg('usefulness')} accent="emerald" />
      </div>

      {feedback.length === 0 ? (
        <EmptyState icon={Star} title="No feedback yet" message="Feedback responses will appear here once submitted." />
      ) : (
        <>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="mb-3 text-sm font-semibold text-slate-800">Rating Breakdown</h3>
            <div className="space-y-2">
              {METRICS.map((m) => (
                <div key={m.key} className="flex items-center gap-3">
                  <div className="w-28 text-sm text-slate-600">{m.label}</div>
                  <div className="flex-1">
                    <div className="h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-amber-400" style={{ width: `${(Number(avg(m.key)) / 5) * 100 || 0}%` }} /></div>
                  </div>
                  <div className="w-10 text-right text-sm font-medium text-slate-800">{avg(m.key)}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="mb-3 text-sm font-semibold text-slate-800">Comments &amp; Suggestions</h3>
            <div className="space-y-2">
              {feedback.map((f) => (
                <div key={f.id} className="rounded-lg border border-slate-100 p-3">
                  <div className="flex items-center justify-between">
                    <span className="flex">{[1, 2, 3, 4, 5].map((n) => <Star key={n} size={12} className={n <= (f.overall_rating || 0) ? 'fill-amber-400 text-amber-400' : 'text-slate-200'} />)}</span>
                  </div>
                  {(f.what_you_liked || f.improvements || f.suggestions || f.additional_comments) && (
                    <div className="mt-2 space-y-1 text-sm text-slate-700">
                      {f.what_you_liked && <div><span className="font-medium">Liked:</span> {f.what_you_liked}</div>}
                      {f.improvements && <div><span className="font-medium">Improve:</span> {f.improvements}</div>}
                      {f.suggestions && <div><span className="font-medium">Suggested:</span> {f.suggestions}</div>}
                      {f.additional_comments && <div className="text-slate-500">{f.additional_comments}</div>}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { Star, CheckCircle2, CalendarDays } from 'lucide-react';

const todayISO = () => new Date().toISOString().slice(0, 10);

const METRICS = [
  { key: 'overall_rating', label: 'Overall Event' },
  { key: 'speaker_rating', label: 'Speaker' },
  { key: 'organization_rating', label: 'Organization' },
  { key: 'venue_rating', label: 'Venue' },
  { key: 'program_quality', label: 'Program Quality' },
  { key: 'usefulness', label: 'Usefulness' },
];

export default function PublicFeedback() {
  const { id } = useParams();
  const [event, setEvent] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [ratings, setRatings] = useState({});
  const [text, setText] = useState({ what_you_liked: '', improvements: '', suggestions: '', additional_comments: '' });
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => { base44.entities.Event.get(id).then(setEvent).catch(() => setNotFound(true)); }, [id]);

  const setRating = (k, v) => setRatings((r) => ({ ...r, [k]: v }));
  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await base44.entities.EventFeedback.create({ event_id: id, ...ratings, ...text, submitted_at: todayISO() });
      setDone(true);
    } catch { toast.error('Failed to submit feedback'); setSaving(false); }
  };

  if (notFound) return <Shell><div className="text-center"><h1 className="text-xl font-bold text-slate-900">Event not found</h1></div></Shell>;
  if (!event) return <Shell><div className="flex h-64 items-center justify-center"><div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin" /></div></Shell>;

  if (done) return (
    <Shell><div className="text-center">
      <CheckCircle2 size={48} className="mx-auto text-emerald-500" />
      <h1 className="mt-3 text-xl font-bold text-slate-900">Thank You!</h1>
      <p className="mt-2 text-slate-500">Your feedback for <span className="font-medium">{event.name}</span> has been recorded.</p>
    </div></Shell>
  );

  return (
    <Shell>
      <h1 className="text-xl font-bold text-slate-900">Feedback: {event.name}</h1>
      <p className="text-sm text-slate-500">{event.event_date}{event.venue ? ` · ${event.venue}` : ''}</p>
      <form onSubmit={submit} className="mt-6 space-y-5">
        <div className="space-y-4">
          {METRICS.map((m) => (
            <div key={m.key}>
              <Label className="mb-1.5">{m.label}</Label>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button type="button" key={n} onClick={() => setRating(m.key, n)}>
                    <Star size={28} className={n <= (ratings[m.key] || 0) ? 'fill-amber-400 text-amber-400' : 'text-slate-200'} />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <Field label="What did you like?"><Textarea value={text.what_you_liked} onChange={(e) => setText({ ...text, what_you_liked: e.target.value })} rows={2} /></Field>
        <Field label="What could be improved?"><Textarea value={text.improvements} onChange={(e) => setText({ ...text, improvements: e.target.value })} rows={2} /></Field>
        <Field label="Suggestions"><Textarea value={text.suggestions} onChange={(e) => setText({ ...text, suggestions: e.target.value })} rows={2} /></Field>
        <Field label="Additional Comments"><Textarea value={text.additional_comments} onChange={(e) => setText({ ...text, additional_comments: e.target.value })} rows={2} /></Field>
        <Button type="submit" disabled={saving} className="w-full">{saving ? 'Submitting…' : 'Submit Feedback'}</Button>
      </form>
    </Shell>
  );
}

function Shell({ children }) {
  return <div className="min-h-screen bg-slate-50"><div className="mx-auto max-w-lg px-4 py-8">{children}</div></div>;
}
function Field({ label, children }) {
  return <div><Label className="mb-1.5">{label}</Label>{children}</div>;
}
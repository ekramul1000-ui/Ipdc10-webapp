import React, { useState, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { formatDate } from '@/hooks/useLookups';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import EmptyState from '@/components/EmptyState';
import ConfirmDialog from '@/components/ConfirmDialog';
import { toast } from 'sonner';
import { StickyNote, Plus, Pencil, Trash2, Search } from 'lucide-react';

export default function EventNotesTab({ event }) {
  const qc = useQueryClient();
  const [list, setList] = useState(null);
  const [q, setQ] = useState('');
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(null);

  const reload = () => { base44.entities.EventNote.list().then((d) => setList(d.filter((n) => n.event_id === event.id))); qc.invalidateQueries({ queryKey: ['eventNotes'] }); };
  useEffect(() => { reload(); }, [event.id]);

  const filtered = (list || []).filter((n) => !q.trim() || (n.title + ' ' + (n.content || '')).toLowerCase().includes(q.toLowerCase()));

  const remove = async () => {
    try { await base44.entities.EventNote.delete(del.id); reload(); toast.success('Note deleted'); }
    catch { toast.error('Failed'); }
    setDel(null);
  };

  if (list === null) return <div className="flex h-32 items-center justify-center"><div className="w-7 h-7 border-4 border-muted border-t-foreground rounded-full animate-spin" /></div>;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[180px] flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search notes…" className="pl-9" />
        </div>
        <Button size="sm" className="gap-2" onClick={() => setEdit({})}><Plus size={14} /> Add Note</Button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={StickyNote} title="No notes" message="Add a note to keep event-related information." />
      ) : (
        <div className="space-y-2">
          {filtered.map((n) => (
            <div key={n.id} className="rounded-lg border border-slate-200 bg-white p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-medium text-slate-900">{n.title}</div>
                  {n.content && <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{n.content}</p>}
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    <span>{formatDate(n.created_date)}</span>
                    {n.created_by_name && <span>· {n.created_by_name}</span>}
                    {(n.tags || []).map((t) => <Badge key={t} variant="secondary" className="text-xs">{t}</Badge>)}
                  </div>
                </div>
                <div className="flex gap-1">
                  <button onClick={() => setEdit(n)} aria-label="Edit note" data-icon-btn className="rounded p-1.5 text-slate-500 hover:bg-slate-100"><Pencil size={13} /></button>
                  <button onClick={() => setDel(n)} aria-label="Delete note" data-icon-btn className="rounded p-1.5 text-rose-600 hover:bg-rose-50"><Trash2 size={13} /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {edit && <NoteDialog event={event} note={edit} onClose={() => setEdit(null)} onSaved={() => { reload(); setEdit(null); }} />}
      <ConfirmDialog open={!!del} title="Delete note?" description="This cannot be undone." confirmLabel="Delete" onConfirm={remove} onCancel={() => setDel(null)} />
    </div>
  );
}

function NoteDialog({ event, note, onClose, onSaved }) {
  const { user } = useAuth();
  const [title, setTitle] = useState(note.title || '');
  const [content, setContent] = useState(note.content || '');
  const [tags, setTags] = useState((note.tags || []).join(', '));
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!title.trim()) { toast.error('Title required'); return; }
    setSaving(true);
    try {
      const payload = { event_id: event.id, title, content, tags: tags.split(',').map((t) => t.trim()).filter(Boolean), created_by_name: user?.full_name || note.created_by_name || '' };
      if (note.id) await base44.entities.EventNote.update(note.id, payload);
      else await base44.entities.EventNote.create(payload);
      toast.success('Note saved');
      onSaved();
    } catch { toast.error('Failed'); setSaving(false); }
  };

  return (
    <div className="safe-top safe-bottom fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-5 text-card-foreground" onClick={(e) => e.stopPropagation()}>
        <h3 className="mb-3 text-base font-semibold text-foreground">{note.id ? 'Edit Note' : 'Add Note'}</h3>
        <div className="space-y-3">
          <div><Label className="mb-1.5">Title</Label><Input value={title} onChange={(e) => setTitle(e.target.value)} autoFocus /></div>
          <div><Label className="mb-1.5">Content</Label><Textarea value={content} onChange={(e) => setContent(e.target.value)} rows={4} /></div>
          <div><Label className="mb-1.5">Tags (comma-separated)</Label><Input value={tags} onChange={(e) => setTags(e.target.value)} /></div>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
        </div>
      </div>
    </div>
  );
}
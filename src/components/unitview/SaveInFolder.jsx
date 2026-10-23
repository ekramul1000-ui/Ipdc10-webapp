import React, { useState, useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { FolderDown, Check } from 'lucide-react';

// Multi-select dropdown of forms + "Save in Folder" batch PDF export.
// Uses the File System Access API (showDirectoryPicker) where available
// (desktop Chromium). On mobile WebView it falls back to sequential downloads.
//
// Props:
//   forms       - list of form objects (each with .id)
//   renderLabel(form, index) -> string
//   buildPdf(form, index)    -> Promise<jsPDF> (caller builds, does NOT save)
//   fileName(form, index)    -> base filename without extension
export default function SaveInFolder({ forms = [], renderLabel, buildPdf, fileName, buttonLabel = 'Save in Folder' }) {
  const [open, setOpen] = useState(false);
  const [checked, setChecked] = useState(() => forms.map((f) => f.id));
  const [busy, setBusy] = useState(false);
  const ref = useRef(null);

  useEffect(() => { setChecked(forms.map((f) => f.id)); }, [forms.length]);

  useEffect(() => {
    if (!open) return;
    const onClick = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  const toggle = (id) => setChecked((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));

  const save = async () => {
    const selected = forms.filter((f) => checked.includes(f.id));
    if (selected.length === 0) { toast.error('Select at least one form'); return; }
    setBusy(true);
    let saved = 0;
    try {
      if (typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function') {
        const dirHandle = await window.showDirectoryPicker();
        for (let i = 0; i < selected.length; i++) {
          const f = selected[i];
          const doc = await buildPdf(f, forms.indexOf(f));
          const blob = doc.output('blob');
          const fh = await dirHandle.getFileHandle(`${fileName(f, forms.indexOf(f))}.pdf`, { create: true });
          const w = await fh.createWritable();
          await w.write(blob);
          await w.close();
          saved++;
        }
        toast.success(`Saved ${saved} PDF(s) to selected folder`);
      } else {
        for (let i = 0; i < selected.length; i++) {
          const f = selected[i];
          const doc = await buildPdf(f, forms.indexOf(f));
          doc.save(`${fileName(f, forms.indexOf(f))}.pdf`);
          saved++;
          await new Promise((r) => setTimeout(r, 250));
        }
        toast.success(`Downloaded ${saved} PDF(s)`);
      }
      setOpen(false);
    } catch (e) {
      if (e?.name !== 'AbortError') toast.error('Export failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative" ref={ref}>
      <Button variant="outline" size="sm" onClick={() => setOpen((o) => !o)} disabled={busy} className="gap-2">
        <FolderDown size={14} /> {busy ? 'Exporting…' : buttonLabel}
      </Button>
      {open && (
        <div className="absolute right-0 z-50 mt-1 w-64 rounded-md border border-slate-200 bg-white p-1 shadow-lg">
          <div className="mb-1 flex items-center justify-between px-2 py-1">
            <span className="text-xs font-medium text-slate-600">Forms to export</span>
            <button
              onClick={() => setChecked(checked.length === forms.length ? [] : forms.map((f) => f.id))}
              className="text-xs text-slate-500 hover:text-slate-900"
            >
              {checked.length === forms.length ? 'Clear' : 'All'}
            </button>
          </div>
          <div className="max-h-56 overflow-auto space-y-0.5">
            {forms.map((f, i) => {
              const on = checked.includes(f.id);
              return (
                <button
                  key={f.id}
                  onClick={() => toggle(f.id)}
                  className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-slate-50"
                >
                  <span className={`grid h-4 w-4 place-items-center rounded border ${on ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300'}`}>
                    {on && <Check size={11} />}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{renderLabel(f, i)}</span>
                </button>
              );
            })}
          </div>
          <div className="mt-1 border-t border-slate-100 p-1">
            <Button size="sm" className="w-full gap-2" onClick={save} disabled={busy}>
              <FolderDown size={14} /> Export {checked.length} form(s)
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
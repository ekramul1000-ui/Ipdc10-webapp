import React, { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useLookups } from '@/hooks/useLookups';
import PageHeader from '@/components/PageHeader';
import EmptyState from '@/components/EmptyState';
import ConfirmDialog from '@/components/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import { printTable } from '@/utils/print';
import BookModal from '@/components/BookModal';
import {
  Library as LibraryIcon, BookPlus, Search, Printer, BookOpen, ArrowLeft, X,
  BookMarked, User, CalendarClock, ChevronLeft, Layers, Globe, MapPin, Building2,
} from 'lucide-react';

const STATUS_COLORS = {
  available: 'bg-emerald-100 text-emerald-700',
  borrowed: 'bg-amber-100 text-amber-700',
  reserved: 'bg-blue-100 text-blue-700',
  lost: 'bg-rose-100 text-rose-700',
  unavailable: 'bg-slate-200 text-slate-700',
};

const LEVELS = [
  { key: 'central', label: 'Central-wise', icon: Globe },
  { key: 'state', label: 'State-wise', icon: Layers },
  { key: 'zone', label: 'Zone-wise', icon: MapPin },
  { key: 'unit', label: 'Unit-wise', icon: Building2 },
];

const TILE_TONES = {
  central: 'border-indigo-200 bg-indigo-50 text-indigo-700',
  state: 'border-violet-200 bg-violet-50 text-violet-700',
  zone: 'border-amber-200 bg-amber-50 text-amber-700',
  unit: 'border-emerald-200 bg-emerald-50 text-emerald-700',
};

export default function Library() {
  const qc = useQueryClient();
  const { isLoading: lookupsLoading, states, zones, units } = useLookups();
  const books = useQuery({ queryKey: ['books'], queryFn: () => base44.entities.Book.list() });
  const [level, setLevel] = useState('central');
  const [manageUnitId, setManageUnitId] = useState('');
  const [search, setSearch] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [borrowTarget, setBorrowTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const allBooks = books.data || [];
  const loading = lookupsLoading || books.isLoading;

  const unitOf = (b) => units.find((u) => u.id === b.unit_id);
  const zoneOf = (u) => zones.find((z) => z.id === u?.zone_id);
  const stateOf = (z) => states.find((s) => s.id === z?.state_id);
  const bookState = (b) => stateOf(zoneOf(unitOf(b)));
  const availableCount = (list) => list.filter((b) => b.status === 'available').length;

  const stateSummary = useMemo(() => states.map((s) => {
    const bs = allBooks.filter((b) => bookState(b)?.id === s.id);
    return { state: s, units: new Set(bs.map((b) => b.unit_id)).size, titles: bs.length, available: availableCount(bs) };
  }).filter((r) => r.titles > 0), [allBooks, states, units, zones]);

  const zoneSummary = useMemo(() => zones.map((z) => {
    const bs = allBooks.filter((b) => zoneOf(unitOf(b))?.id === z.id);
    return { zone: z, state: stateOf(z), titles: bs.length, available: availableCount(bs) };
  }).filter((r) => r.titles > 0), [allBooks, zones, units, states]);

  const unitSummary = useMemo(() => units.map((u) => {
    const bs = allBooks.filter((b) => b.unit_id === u.id);
    return { unit: u, state: stateOf(zoneOf(u)), zone: zoneOf(u), titles: bs.length, available: availableCount(bs) };
  }).filter((r) => r.titles > 0), [allBooks, units, zones, states]);

  const managedUnit = units.find((u) => u.id === manageUnitId);
  const managedBooks = useMemo(() => {
    const list = allBooks.filter((b) => b.unit_id === manageUnitId);
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter((b) => [b.title, b.author, b.isbn, b.category, b.borrower_name].join(' ').toLowerCase().includes(q));
  }, [allBooks, manageUnitId, search]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    await qc.cancelQueries({ queryKey: ['books'] });
    const prev = qc.getQueryData(['books']);
    qc.setQueryData(['books'], (old) => (old || []).filter((b) => b.id !== target.id));
    setDeleteTarget(null);
    try {
      await base44.entities.Book.delete(target.id);
      toast.success('Book removed');
    } catch {
      qc.setQueryData(['books'], prev);
      toast.error('Failed to delete');
      return;
    }
    qc.invalidateQueries({ queryKey: ['books'] });
  };

  async function handleReturn(b) {
    const newAvail = Math.min((b.total_copies || 0), (b.available_copies || 0) + 1);
    const stillBorrowed = newAvail < (b.total_copies || 0);
    const patch = {
      available_copies: newAvail, status: stillBorrowed ? 'borrowed' : 'available',
      borrower_name: stillBorrowed ? b.borrower_name : null, borrow_date: stillBorrowed ? b.borrow_date : null, return_date: null,
    };
    await qc.cancelQueries({ queryKey: ['books'] });
    const prev = qc.getQueryData(['books']);
    qc.setQueryData(['books'], (old) => (old || []).map((x) => (x.id === b.id ? { ...x, ...patch } : x)));
    try {
      await base44.entities.Book.update(b.id, patch);
      toast.success('Book returned');
    } catch {
      qc.setQueryData(['books'], prev);
      toast.error('Failed to return book');
      return;
    }
    qc.invalidateQueries({ queryKey: ['books'] });
  }

  const printCentral = () => printTable({
    title: 'Central Library — All Books', subtitle: `${allBooks.length} title(s)`,
    columns: [{ key: 'title', header: 'Title' }, { key: 'author', header: 'Author' }, { key: 'category', header: 'Category' }, { key: 'unit', header: 'Unit' }, { key: 'copies', header: 'Copies' }, { key: 'status', header: 'Status' }],
    rows: allBooks.map((b) => ({ title: b.title, author: b.author || '—', category: b.category || '—', unit: unitOf(b)?.name || '—', copies: `${b.available_copies ?? 0}/${b.total_copies ?? 0}`, status: b.status })),
  });
  const printState = () => printTable({
    title: 'Library — State-wise Summary',
    columns: [{ key: 'state', header: 'State' }, { key: 'units', header: 'Units' }, { key: 'titles', header: 'Titles' }, { key: 'available', header: 'Available' }],
    rows: stateSummary.map((r) => ({ state: r.state.name, units: r.units, titles: r.titles, available: r.available })),
  });
  const printZone = () => printTable({
    title: 'Library — Zone-wise Summary',
    columns: [{ key: 'state', header: 'State' }, { key: 'zone', header: 'Zone' }, { key: 'titles', header: 'Titles' }, { key: 'available', header: 'Available' }],
    rows: zoneSummary.map((r) => ({ state: r.state?.name || '—', zone: r.zone.name, titles: r.titles, available: r.available })),
  });
  const printUnitSummary = () => printTable({
    title: 'Library — Unit-wise Summary',
    columns: [{ key: 'unit', header: 'Unit' }, { key: 'state', header: 'State' }, { key: 'zone', header: 'Zone' }, { key: 'titles', header: 'Titles' }, { key: 'available', header: 'Available' }],
    rows: unitSummary.map((r) => ({ unit: r.unit.name, state: r.state?.name || '—', zone: r.zone?.name || '—', titles: r.titles, available: r.available })),
  });
  const printManaged = () => printTable({
    title: `${managedUnit?.name || 'Unit'} Library`, subtitle: `${managedBooks.length} title(s)`,
    columns: [{ key: 'title', header: 'Title' }, { key: 'author', header: 'Author' }, { key: 'category', header: 'Category' }, { key: 'copies', header: 'Copies' }, { key: 'status', header: 'Status' }, { key: 'borrower', header: 'Borrower' }],
    rows: managedBooks.map((b) => ({ title: b.title, author: b.author || '—', category: b.category || '—', copies: `${b.available_copies ?? 0}/${b.total_copies ?? 0}`, status: b.status, borrower: b.borrower_name || '—' })),
  });

  return (
    <div>
      <PageHeader
        title="Library"
        subtitle="Central management dashboard — book summaries across Central, State, Zone and Unit"
      />

      {/* Summary tiles across the four structural levels */}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile icon={Globe} label="Central-wise" value={allBooks.length} sub={`${availableCount(allBooks)} available`} tone="central" />
        <Tile icon={Layers} label="State-wise" value={stateSummary.length} sub="states with books" tone="state" />
        <Tile icon={MapPin} label="Zone-wise" value={zoneSummary.length} sub="zones with books" tone="zone" />
        <Tile icon={Building2} label="Unit-wise" value={unitSummary.length} sub="units with books" tone="unit" />
      </div>

      {/* Level tabs */}
      <div className="mb-4 flex flex-wrap gap-2">
        {LEVELS.map((l) => (
          <button key={l.key} onClick={() => { setLevel(l.key); setManageUnitId(''); }}
            className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${level === l.key ? 'bg-primary text-primary-foreground' : 'bg-background text-muted-foreground border border-border hover:bg-accent'}`}>
            <l.icon size={16} /> {l.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex h-64 items-center justify-center"><div className="w-8 h-8 border-4 border-muted border-t-foreground rounded-full animate-spin" /></div>
      ) : (
        <>
          {/* Central-wise: all books */}
          {level === 'central' && (
            allBooks.length === 0 ? <EmptyState icon={LibraryIcon} title="No books" message="Add books from a unit library to populate the central dashboard." /> : (
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="flex items-center justify-between border-b border-slate-100 p-3">
                  <div className="text-sm font-medium text-slate-700">{allBooks.length} title(s) across all units</div>
                  <Button variant="outline" size="sm" className="gap-2" onClick={printCentral}><Printer size={15} /> Print</Button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead><tr className="border-b border-slate-100 bg-slate-50 text-left">
                      <Th>Title</Th><Th className="hidden sm:table-cell">Author</Th><Th className="hidden sm:table-cell">Category</Th><Th className="hidden sm:table-cell">Unit</Th><Th>Copies</Th><Th>Status</Th>
                    </tr></thead>
                    <tbody>
                      {allBooks.map((b) => (
                        <tr key={b.id} className="border-b border-slate-50 last:border-0">
                          <td className="px-4 py-2.5 font-medium text-slate-900">{b.title}</td>
                          <td className="hidden px-4 py-2.5 text-slate-600 sm:table-cell">{b.author || '—'}</td>
                          <td className="hidden px-4 py-2.5 text-slate-600 sm:table-cell">{b.category || '—'}</td>
                          <td className="hidden px-4 py-2.5 text-slate-600 sm:table-cell">{unitOf(b)?.name || '—'}</td>
                          <td className="px-4 py-2.5 text-slate-600">{b.available_copies ?? 0}/{b.total_copies ?? 0}</td>
                          <td className="px-4 py-2.5"><span className={`rounded-md px-2 py-0.5 text-xs font-medium ${STATUS_COLORS[b.status] || 'bg-slate-100'}`}>{b.status}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="border-t border-slate-100 px-4 py-2 text-center text-xs text-muted-foreground sm:hidden">Swipe horizontally to view more</p>
              </div>
            )
          )}

          {/* State-wise summary */}
          {level === 'state' && (
            stateSummary.length === 0 ? <EmptyState icon={Layers} title="No books by state" message="Books assigned to units will roll up to their state here." /> : (
              <SummaryBoard title={`${stateSummary.length} state(s) with books`} onPrint={printState}>
                <table className="w-full text-sm">
                  <thead><tr className="border-b border-slate-100 bg-slate-50 text-left"><Th>State</Th><Th className="hidden sm:table-cell">Units</Th><Th>Titles</Th><Th>Available</Th></tr></thead>
                  <tbody>
                    {stateSummary.map((r) => (
                      <tr key={r.state.id} className="border-b border-slate-50 last:border-0">
                        <td className="px-4 py-2.5 font-medium text-slate-900">{r.state.name}</td>
                        <td className="hidden px-4 py-2.5 text-slate-600 sm:table-cell">{r.units}</td>
                        <td className="px-4 py-2.5 text-slate-600">{r.titles}</td>
                        <td className="px-4 py-2.5 text-emerald-700">{r.available}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </SummaryBoard>
            )
          )}

          {/* Zone-wise summary */}
          {level === 'zone' && (
            zoneSummary.length === 0 ? <EmptyState icon={MapPin} title="No books by zone" message="Books assigned to units will roll up to their zone here." /> : (
              <SummaryBoard title={`${zoneSummary.length} zone(s) with books`} onPrint={printZone}>
                <table className="w-full text-sm">
                  <thead><tr className="border-b border-slate-100 bg-slate-50 text-left"><Th className="hidden sm:table-cell">State</Th><Th>Zone</Th><Th>Titles</Th><Th>Available</Th></tr></thead>
                  <tbody>
                    {zoneSummary.map((r) => (
                      <tr key={r.zone.id} className="border-b border-slate-50 last:border-0">
                        <td className="hidden px-4 py-2.5 text-slate-600 sm:table-cell">{r.state?.name || '—'}</td>
                        <td className="px-4 py-2.5 font-medium text-slate-900">{r.zone.name}</td>
                        <td className="px-4 py-2.5 text-slate-600">{r.titles}</td>
                        <td className="px-4 py-2.5 text-emerald-700">{r.available}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </SummaryBoard>
            )
          )}

          {/* Unit-wise: summary table + per-unit management */}
          {level === 'unit' && (
            manageUnitId ? (
              <div>
                <button onClick={() => setManageUnitId('')} className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-slate-900">
                  <ChevronLeft size={16} /> Back to unit summary
                </button>
                <div className="mb-4 flex items-center gap-3 rounded-xl border border-indigo-200 bg-indigo-50 p-4">
                  <div className="grid h-10 w-10 place-items-center rounded-lg bg-indigo-600 text-white"><BookOpen size={18} /></div>
                  <div>
                    <div className="font-semibold text-slate-900">{managedUnit?.name} Library</div>
                    <div className="text-sm text-slate-500">{managedBooks.length} title(s) · {availableCount(managedBooks)} available</div>
                  </div>
                </div>
                <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
                    <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search books…" className="pl-10 sm:w-64" />
                  </div>
                  <Button variant="outline" onClick={printManaged} className="gap-2"><Printer size={16} /> Print</Button>
                </div>
                {managedBooks.length === 0 ? (
                  <EmptyState icon={BookMarked} title="No books found" message={search ? 'Try a different search.' : 'Add the first book to this unit library.'} />
                ) : (
                  <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead><tr className="border-b border-slate-100 bg-slate-50 text-left">
                          <Th>Title</Th><Th className="hidden sm:table-cell">Author</Th><Th className="hidden sm:table-cell">Category</Th><Th>Copies</Th><Th>Status</Th><Th className="hidden sm:table-cell">Borrower</Th><Th className="text-right">Actions</Th>
                        </tr></thead>
                        <tbody>
                          {managedBooks.map((b) => (
                            <tr key={b.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50">
                              <td className="px-4 py-2.5 font-medium text-slate-900">{b.title}</td>
                              <td className="hidden px-4 py-2.5 text-slate-600 sm:table-cell">{b.author || '—'}</td>
                              <td className="hidden px-4 py-2.5 text-slate-600 sm:table-cell">{b.category || '—'}</td>
                              <td className="px-4 py-2.5 text-slate-600">{b.available_copies ?? 0}/{b.total_copies ?? 0}</td>
                              <td className="px-4 py-2.5"><span className={`rounded-md px-2 py-0.5 text-xs font-medium ${STATUS_COLORS[b.status] || 'bg-slate-100'}`}>{b.status}</span></td>
                              <td className="hidden px-4 py-2.5 text-slate-600 sm:table-cell">{b.borrower_name || '—'}</td>
                              <td className="px-4 py-2.5">
                                <div className="flex justify-end gap-1">
                                  {b.status === 'borrowed' || (b.available_copies ?? 0) < (b.total_copies ?? 0) ? (
                                    <Button variant="ghost" size="sm" onClick={() => handleReturn(b)} className="gap-1.5"><ArrowLeft size={14} /> Return</Button>
                                  ) : (
                                    <Button variant="ghost" size="sm" onClick={() => setBorrowTarget(b)} className="gap-1.5"><User size={14} /> Borrow</Button>
                                  )}
                                  <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(b)} aria-label={`Remove ${b.title}`} data-icon-btn className="text-rose-600"><X size={14} /></Button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="border-t border-slate-100 px-4 py-2 text-center text-xs text-muted-foreground sm:hidden">Swipe horizontally to view more</p>
                  </div>
                )}
              </div>
            ) : (
              unitSummary.length === 0 ? <EmptyState icon={Building2} title="No books by unit" message="Add books to a unit library to see the unit-wise summary." /> : (
                <SummaryBoard title={`${unitSummary.length} unit(s) with books`} onPrint={printUnitSummary}>
                  <table className="w-full text-sm">
                    <thead><tr className="border-b border-slate-100 bg-slate-50 text-left"><Th>Unit</Th><Th className="hidden sm:table-cell">State</Th><Th className="hidden sm:table-cell">Zone</Th><Th>Titles</Th><Th>Available</Th><Th className="text-right">Actions</Th></tr></thead>
                    <tbody>
                      {unitSummary.map((r) => (
                        <tr key={r.unit.id} className="border-b border-slate-50 last:border-0">
                          <td className="px-4 py-2.5 font-medium text-slate-900">{r.unit.name}</td>
                          <td className="hidden px-4 py-2.5 text-slate-600 sm:table-cell">{r.state?.name || '—'}</td>
                          <td className="hidden px-4 py-2.5 text-slate-600 sm:table-cell">{r.zone?.name || '—'}</td>
                          <td className="px-4 py-2.5 text-slate-600">{r.titles}</td>
                          <td className="px-4 py-2.5 text-emerald-700">{r.available}</td>
                          <td className="px-4 py-2.5 text-right"><Button variant="outline" size="sm" onClick={() => setManageUnitId(r.unit.id)}>Manage</Button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </SummaryBoard>
              )
            )
          )}
        </>
      )}

      {addOpen && (
        <BookModal unitId={manageUnitId} units={units} onClose={() => setAddOpen(false)} onSaved={() => { qc.invalidateQueries({ queryKey: ['books'] }); setAddOpen(false); }} />
      )}
      {borrowTarget && (
        <BorrowModal book={borrowTarget} onClose={() => setBorrowTarget(null)} onSaved={() => { qc.invalidateQueries({ queryKey: ['books'] }); setBorrowTarget(null); }} />
      )}
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title={`Remove "${deleteTarget?.title}"?`}
        description="This will permanently remove the book from the library."
        confirmLabel="Delete"
        onConfirm={handleDelete}
      />
    </div>
  );
}

function Th({ children, className = '' }) {
  return <th className={`px-4 py-2.5 font-medium text-slate-600 ${className}`}>{children}</th>;
}

function Tile({ icon: Icon, label, value, sub, tone }) {
  return (
    <div className={`rounded-xl border p-4 ${TILE_TONES[tone] || 'border-slate-200 bg-slate-50 text-slate-700'}`}>
      <div className="flex items-center gap-2">
        <Icon size={16} className="opacity-80" />
        <div className="text-xs opacity-80">{label}</div>
      </div>
      <div className="mt-1.5 text-2xl font-bold">{value}</div>
      <div className="text-xs opacity-70">{sub}</div>
    </div>
  );
}

function SummaryBoard({ title, onPrint, children }) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-100 p-3">
        <div className="text-sm font-medium text-slate-700">{title}</div>
        <Button variant="outline" size="sm" className="gap-2" onClick={onPrint}><Printer size={15} /> Print</Button>
      </div>
      <div className="overflow-x-auto">{children}</div>
      <p className="border-t border-slate-100 px-4 py-2 text-center text-xs text-muted-foreground sm:hidden">Swipe horizontally to view more</p>
    </div>
  );
}

function BorrowModal({ book, onClose, onSaved }) {
  const [borrower, setBorrower] = useState('');
  const [returnDate, setReturnDate] = useState('');
  const [saving, setSaving] = useState(false);
  const today = new Date().toISOString().slice(0, 10);

  const save = async () => {
    if (!borrower.trim()) { toast.error('Borrower name is required'); return; }
    setSaving(true);
    try {
      const newAvail = Math.max(0, (book.available_copies || 0) - 1);
      await base44.entities.Book.update(book.id, {
        available_copies: newAvail,
        status: newAvail === 0 ? 'borrowed' : book.status,
        borrower_name: borrower.trim(),
        borrow_date: today,
        return_date: returnDate || null,
      });
      toast.success('Book borrowed');
      onSaved();
    } catch { toast.error('Failed to borrow'); setSaving(false); }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader><DialogTitle>Borrow "{book.title}"</DialogTitle></DialogHeader>
        <div className="space-y-3 py-2">
          <div><Label className="mb-1.5">Borrower Name</Label><Input value={borrower} onChange={(e) => setBorrower(e.target.value)} autoFocus /></div>
          <div><Label className="mb-1.5">Expected Return Date</Label><Input type="date" value={returnDate} onChange={(e) => setReturnDate(e.target.value)} /></div>
          <div className="flex items-center gap-2 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
            <CalendarClock size={16} /> {book.available_copies ?? 0} of {book.total_copies ?? 0} copies available
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Borrow'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
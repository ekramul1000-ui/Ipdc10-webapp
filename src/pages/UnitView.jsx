import React, { lazy, Suspense, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useLookups, nameById } from '@/hooks/useLookups';
import PageHeader from '@/components/PageHeader';
import EmptyState from '@/components/EmptyState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { printTable, printSections } from '@/utils/print';
import { formatDate } from '@/hooks/useLookups';
import { computeManpowerIncrease } from '@/lib/manpowerIncrease';
import {
  Users, BookOpen, NotebookText, ArrowLeft,
  Layers, Printer, UserPlus, Wallet, Star, Search, BookPlus, TrendingUp,
  Pencil, Trash2,
} from 'lucide-react';
import CardMenu from '@/components/CardMenu';
import ConfirmDialog from '@/components/ConfirmDialog';
import SearchableSelect from '@/components/SearchableSelect';
import ManpowerIncreaseTab from '@/components/unitview/ManpowerIncreaseTab';
import PinGate, { ChangePinButton } from '@/components/unitview/PinGate';
import UnitDashboardCards from '@/components/unitview/UnitDashboardCards';
import { useAccessMode } from '@/lib/accessMode';

// Heavy tab content loads only when its tab is opened, keeping first paint fast.
const RecordBookTab = lazy(() => import('@/components/unitview/RecordBookTab'));
const FinanceTab = lazy(() => import('@/components/unitview/FinanceTab'));
const BookDistributionTab = lazy(() => import('@/components/unitview/BookDistributionTab'));
const BookModal = lazy(() => import('@/components/BookModal'));

const TABS = [
  { key: 'manpower', label: 'Unit Manpower', icon: Users },
  { key: 'library', label: 'Unit Library', icon: BookOpen },
  { key: 'records', label: 'Record Book', icon: NotebookText },
  { key: 'finance', label: 'Unit Financial', icon: Wallet },
];

const ACTIVITY_TYPES = [
  { key: 'worker_meeting', label: 'Worker Meeting' },
  { key: 'group_study', label: 'Group Study' },
  { key: 'quran_memorization_tajweed', label: 'Quran Memorization & Tajweed' },
  { key: 'dawah_program', label: 'Dawah Program' },
  { key: 'dawah_group', label: 'Dawah Group' },
  { key: 'others', label: 'Others' },
];
const ACTIVITY_LABEL = Object.fromEntries(ACTIVITY_TYPES.map((t) => [t.key, t.label]));

const todayKey = () => {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}`;
};
const mkey = (d) => (d || '').slice(0, 7);

export default function UnitView() {
  const { isLoading: lookupsLoading, units, states, zones, roles, manpowerTypes } = useLookups();
  const manpower = useQuery({ queryKey: ['manpower'], queryFn: () => base44.entities.Manpower.list() });
  const [unitId, setUnitId] = useState(() => {
    try { return localStorage.getItem('defaultUnit') || ''; } catch { return ''; }
  });
  const [module, setModule] = useState(null);
  const [unlocked, setUnlocked] = useState([]);

  const accessMode = useAccessMode();
  const unit = units.find((u) => u.id === unitId);
  const isUnlocked = accessMode === 'admin' || unlocked.includes(unitId);
  const statsEnabled = !!unitId && isUnlocked;

  // Summary stats for the dashboard cards — fetched only once the unit is unlocked.
  const booksQ = useQuery({ queryKey: ['books', unitId], queryFn: () => base44.entities.Book.list(), enabled: statsEnabled });
  const activitiesQ = useQuery({ queryKey: ['unitActivities', unitId], queryFn: () => base44.entities.UnitActivity.list(), enabled: statsEnabled });
  const contribQ = useQuery({ queryKey: ['unitContributions', unitId], queryFn: () => base44.entities.UnitContribution.list(), enabled: statsEnabled });
  const otherQ = useQuery({ queryKey: ['otherContributions', unitId], queryFn: () => base44.entities.OtherContribution.list(), enabled: statsEnabled });
  const financeQ = useQuery({ queryKey: ['unitFinance', unitId], queryFn: () => base44.entities.UnitFinance.list(), enabled: statsEnabled });
  const unitRecordsQ = useQuery({ queryKey: ['unitRecords', unitId], queryFn: () => base44.entities.UnitRecord.list(), enabled: statsEnabled });

  const people = (manpower.data || []).filter((p) => p.unit_id === unitId);

  const setDefault = () => {
    try { localStorage.setItem('defaultUnit', unitId); toast.success('Default unit saved'); }
    catch { toast.error('Could not save default'); }
  };

  const selectUnit = (id) => { setUnitId(id); setModule(null); };

  const markUnlocked = (id) => {
    setUnlocked((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  if (lookupsLoading || manpower.isLoading) {
    return <div className="flex h-64 items-center justify-center"><div className="w-8 h-8 border-4 border-muted border-t-foreground rounded-full animate-spin" /></div>;
  }

  // Full-screen module view, opened from a dashboard card, with a back button at the top.
  if (module && unit) {
    const active = TABS.find((t) => t.key === module);
    return (
      <div>
        <div className="mb-4 flex items-center gap-3 border-b border-border pb-3">
          <Button variant="outline" size="sm" onClick={() => setModule(null)} className="gap-1.5">
            <ArrowLeft size={16} /> Back
          </Button>
          <div>
            <h2 className="text-lg font-bold leading-tight text-foreground">{active.label}</h2>
            <p className="text-xs text-muted-foreground">{unit.name}</p>
          </div>
        </div>
        {module === 'manpower' && <ManpowerTab people={people} roles={roles} unitId={unitId} unitName={unit.name} manpowerTypes={manpowerTypes} units={units} />}
        {module === 'library' && <LibraryTab unitId={unitId} units={units} unitName={unit.name} people={people} />}
        {module === 'records' && <Suspense fallback={<Spinner />}><RecordBookTab unitId={unitId} unitName={unit.name} people={people} /></Suspense>}
        {module === 'finance' && <Suspense fallback={<Spinner />}><FinanceTab unitId={unitId} unitName={unit.name} people={people} roles={roles} /></Suspense>}
      </div>
    );
  }

  const statsReady = statsEnabled && booksQ.data && activitiesQ.data && contribQ.data && otherQ.data && financeQ.data && unitRecordsQ.data;
  const stats = statsReady ? (() => {
    const key = todayKey();
    const books = (booksQ.data || []).filter((b) => b.unit_id === unitId);
    const activities = (activitiesQ.data || []).filter((a) => a.unit_id === unitId);
    const unitRecs = (unitRecordsQ.data || []).filter((r) => r.unit_id === unitId);
    const combinedRecs = [...activities, ...unitRecs];
    const contribs = (contribQ.data || []).filter((c) => c.unit_id === unitId && mkey(c.date) === key);
    const others = (otherQ.data || []).filter((o) => o.unit_id === unitId && mkey(o.date) === key);
    const expenses = (financeQ.data || []).filter((f) => f.unit_id === unitId && f.type === 'expense' && mkey(f.date) === key);
    const allContribs = (contribQ.data || []).filter((c) => c.unit_id === unitId);
    const allOthers = (otherQ.data || []).filter((o) => o.unit_id === unitId);
    const allExpenses = (financeQ.data || []).filter((f) => f.unit_id === unitId && f.type === 'expense');
    return {
      manpower: { count: people.length, active: people.filter((p) => p.status === 'active').length },
      library: {
        titles: books.length,
        copies: books.reduce((s, b) => s + (b.total_copies || 0), 0),
        available: books.reduce((s, b) => s + (b.available_copies || 0), 0),
      },
      records: { count: combinedRecs.length, thisMonth: combinedRecs.filter((r) => mkey(r.date) === key).length },
      finance: {
        contributed: contribs.reduce((s, c) => s + (c.amount || 0), 0) + others.reduce((s, o) => s + (o.amount || 0), 0),
        spent: expenses.reduce((s, f) => s + (f.amount || 0), 0),
        contributedAll: allContribs.reduce((s, c) => s + (c.amount || 0), 0) + allOthers.reduce((s, o) => s + (o.amount || 0), 0),
        spentAll: allExpenses.reduce((s, f) => s + (f.amount || 0), 0),
      },
    };
  })() : null;

  return (
    <div>
      <PageHeader
        title="Unit"
        showBack={false}
        subtitle={
          <span className="bg-clip-text text-lg font-semibold italic text-transparent bg-[linear-gradient(to_right,#10b981,#0ea5e9,#8b5cf6,#f59e0b)]">
            Unit is the life force of IPDC
          </span>
        }
      />

      <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:w-80">
        <div className="flex-1">
          <Label className="mb-1.5 text-xs">Select Unit</Label>
          <SearchableSelect
            options={units.map((u) => ({ value: u.id, label: u.name }))}
            value={unitId}
            onChange={selectUnit}
            placeholder="Choose a unit"
          />
        </div>
        {unitId && (
          <Button variant="outline" size="sm" onClick={setDefault} className="gap-1.5">
            <Star size={14} /> Set as Default
          </Button>
        )}
      </div>

      {!unit ? (
        accessMode === 'admin' ? (
          <EmptyState icon={Layers} title="Select a unit" message="Choose a unit above to see its manpower, library, records and finances." />
        ) : (
          <PinGate unitId={null} unitName="" onUnlocked={markUnlocked} />
        )
      ) : !isUnlocked ? (
        <PinGate unitId={unitId} unitName={unit.name} onUnlocked={markUnlocked} />
      ) : (
        <>
          <div className="mb-4 flex justify-end">
            <ChangePinButton unitId={unitId} />
          </div>
          <UnitDashboardCards stats={stats} onOpen={setModule} />
        </>
      )}
    </div>
  );
}

/* ---------- Manpower ---------- */
function ManpowerTab({ people, roles, unitId, unitName, manpowerTypes, units }) {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [showIncrease, setShowIncrease] = useState(false);

  const print = () => {
    // Manpower increase first (newest session at the top), then the full list.
    const sessions = computeManpowerIncrease(people, manpowerTypes, units);
    const increaseSections = sessions.map(({ session, events }) => ({
      heading: `Session ${session} — Increase (${events.length})`,
      columns: [
        { key: 'name', header: 'Member' },
        { key: 'type', header: 'Status' },
        { key: 'kind', header: 'Type' },
        { key: 'from', header: 'From Unit' },
        { key: 'date', header: 'Date' },
      ],
      rows: events.map((ev) => ({
        name: ev.person.full_name,
        type: ev.typeName,
        kind: ev.kind,
        from: ev.fromUnit || '',
        date: formatDate(ev.date),
      })),
    }));
    printSections({
      title: `${unitName} — Manpower`,
      subtitle: `${people.length} member(s)`,
      sections: [
        ...increaseSections,
        {
          heading: 'Manpower List',
          columns: [
            { key: 'name', header: 'Name' },
            { key: 'status', header: 'Current Status' },
            { key: 'phone', header: 'Phone' },
            { key: 'email', header: 'Email' },
            { key: 'address', header: 'Home Address' },
          ],
          rows: [...people]
            .sort((a, b) => {
              const oa = (manpowerTypes.find((t) => t.id === a.manpower_type_id) || {}).hierarchy_order ?? 9999;
              const ob = (manpowerTypes.find((t) => t.id === b.manpower_type_id) || {}).hierarchy_order ?? 9999;
              return oa - ob;
            })
            .map((p) => ({
              name: p.full_name,
              status: nameById(manpowerTypes, p.manpower_type_id) || '',
              phone: p.phone || '',
              email: p.email || '',
              address: p.address || '',
            })),
        },
      ],
    });
  };

  const q = search.trim().toLowerCase();
  const shown = q ? people.filter((p) => (p.full_name || '').toLowerCase().includes(q)) : people;

  // Icon-only action row at the top-left: Add, Search, Print — all equal size.
  const actions = (
    <div className="mb-3">
      <div className="flex gap-2">
        <Button size="icon" data-icon-btn title="Add manpower" aria-label="Add manpower" onClick={() => navigate(`/manpower/new?unit_id=${unitId}`)}><UserPlus size={16} /></Button>
        <Button size="icon" data-icon-btn variant={showSearch ? 'default' : 'outline'} title="Search" aria-label="Search" onClick={() => setShowSearch((s) => !s)}><Search size={16} /></Button>
        <Button size="icon" data-icon-btn variant="outline" title="Print" aria-label="Print" onClick={print}><Printer size={16} /></Button>
        <Button size="icon" data-icon-btn variant={showIncrease ? 'default' : 'outline'} title="Manpower Increase" aria-label="Manpower Increase" onClick={() => setShowIncrease((s) => !s)}><TrendingUp size={16} /></Button>
      </div>
      {showSearch && (
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name…" className="mt-2" autoFocus />
      )}
    </div>
  );

  if (people.length === 0) return (
    <div>
      {actions}
      <EmptyState icon={Users} title="No manpower in this unit" message="Add the first member to this unit." action={<Button className="gap-2" asChild><Link to={`/manpower/new?unit_id=${unitId}`}><UserPlus size={15} /> Add Manpower</Link></Button>} />
    </div>
  );
  return (
    <div>
      {actions}
      {showIncrease && <ManpowerIncreaseTab people={people} manpowerTypes={manpowerTypes} units={units} />}
      {!showIncrease && (
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((p) => (
          <Link key={p.id} to={`/manpower/${p.id}`} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 hover:shadow-md">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-slate-100 font-semibold text-slate-500">
              {(p.full_name || '?').charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium text-slate-900">{p.full_name}</div>
              <div className="truncate text-sm text-slate-500">{nameById(roles, p.role_id) || 'No role'}</div>
            </div>
          </Link>
        ))}
      </div>
      )}
    </div>
  );
}

/* ---------- Library ---------- */
const LIB_TABS = [
  { key: 'list', label: 'List' },
  { key: 'distribution', label: 'Distribution' },
  { key: 'search', label: 'Search' },
];

function LibraryTab({ unitId, units = [], unitName, people = [] }) {
  const qc = useQueryClient();
  const books = useQuery({ queryKey: ['books', unitId], queryFn: () => base44.entities.Book.list() });
  const list = (books.data || []).filter((b) => b.unit_id === unitId);
  const [libTab, setLibTab] = useState('list');
  const [addOpen, setAddOpen] = useState(false);
  const [renameBook, setRenameBook] = useState(null);
  const [deleteBook, setDeleteBook] = useState(null);
  const [query, setQuery] = useState('');

  const handleDeleteBook = async () => {
    if (!deleteBook) return;
    try {
      await base44.entities.Book.delete(deleteBook.id);
      toast.success('Book removed');
      qc.invalidateQueries({ queryKey: ['books'] });
    } catch { toast.error('Failed to delete'); }
    setDeleteBook(null);
  };

  const printBooks = () => printTable({
    title: `${unitName} — Unit Library`,
    subtitle: `${list.length} title(s)`,
    columns: [
      { key: 'title', header: 'Title' },
      { key: 'author', header: 'Author' },
      { key: 'isbn', header: 'ISBN' },
      { key: 'category', header: 'Category' },
      { key: 'available', header: 'Available' },
      { key: 'status', header: 'Status' },
    ],
    rows: list.map((b) => ({
      title: b.title,
      author: b.author || '—',
      isbn: b.isbn || '—',
      category: b.category || '—',
      available: `${b.available_copies ?? 0}/${b.total_copies ?? 0}`,
      status: b.status || '',
    })),
  });

  if (books.isLoading) return <Spinner />;

  const q = query.trim().toLowerCase();
  const filtered = q
    ? list.filter((b) => [b.title, b.author, b.isbn, b.category].some((v) => (v || '').toLowerCase().includes(q)))
    : list;

  return (
    <div>
      {/* Tab buttons live above the white card, spread evenly across the width. */}
      <div className="mb-3 grid grid-cols-3 gap-1.5">
        {LIB_TABS.map((t) => (
          <button key={t.key} onClick={() => setLibTab(t.key)}
            className={`w-full whitespace-nowrap rounded-md px-2 py-1.5 text-center text-sm font-medium ${libTab === t.key ? 'bg-tab text-white' : 'bg-muted text-muted-foreground hover:bg-accent'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {libTab === 'list' && (
        <div className="mb-3 flex gap-2">
          <Button size="icon" data-icon-btn variant="outline" title="Print" aria-label="Print" onClick={printBooks}><Printer size={16} /></Button>
          <Button size="icon" data-icon-btn title="Add book" aria-label="Add book" onClick={() => setAddOpen(true)}><BookPlus size={16} /></Button>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      {libTab === 'list' && <BookListTable list={list} onRename={setRenameBook} onDelete={setDeleteBook} />}

      {libTab === 'distribution' && (
        <div className="p-3">
          <Suspense fallback={<Spinner />}>
            <BookDistributionTab unitId={unitId} unitName={unitName} books={list} people={people} />
          </Suspense>
        </div>
      )}

      {libTab === 'search' && (
        <div className="p-3">
          <div className="relative mb-3">
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by title, author, ISBN or category…" className="pr-9" autoFocus />
          </div>
          {q && <p className="mb-2 text-xs text-slate-500">{filtered.length} match(es)</p>}
          <BookListTable list={filtered} emptyMessage={q ? 'No matching books.' : 'Type to search the library.'} onRename={setRenameBook} onDelete={setDeleteBook} />
        </div>
      )}

      {addOpen && <Suspense fallback={<Spinner />}><BookModal unitId={unitId} units={units} onClose={() => setAddOpen(false)} onSaved={() => { qc.invalidateQueries({ queryKey: ['books'] }); setAddOpen(false); }} /></Suspense>}
      {renameBook && <Suspense fallback={<Spinner />}><BookModal book={renameBook} unitId={unitId} units={units} onClose={() => setRenameBook(null)} onSaved={() => { qc.invalidateQueries({ queryKey: ['books'] }); setRenameBook(null); }} /></Suspense>}
      <ConfirmDialog
        open={!!deleteBook}
        onOpenChange={(o) => !o && setDeleteBook(null)}
        title={`Remove "${deleteBook?.title}"?`}
        description="This will permanently remove the book from the library."
        confirmLabel="Delete"
        onConfirm={handleDeleteBook}
      />
      </div>
    </div>
  );
}

function BookListTable({ list, emptyMessage, onRename, onDelete }) {
  if (list.length === 0) {
    return <div className="p-6 text-center text-sm text-muted-foreground">{emptyMessage || 'No books in this unit.'}</div>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead><tr className="border-b border-slate-100 bg-slate-50 text-left">
          <th className="px-4 py-2 font-medium text-slate-600">Title</th>
          <th className="px-4 py-2 font-medium text-slate-600">Author</th>
          <th className="px-4 py-2 font-medium text-right text-slate-600">Actions</th>
        </tr></thead>
        <tbody>
          {list.map((b) => (
            <tr key={b.id} className={`border-b border-slate-50 last:border-0 ${b.status === 'unavailable' ? 'bg-orange-50' : ''}`}>
              <td className="px-4 py-2 font-medium text-slate-900">{b.title}</td>
              <td className="px-4 py-2 text-slate-600">{b.author || '—'}</td>
              <td className="px-4 py-2">
                <div className="flex justify-end">
                  <CardMenu items={[
                    { label: 'Rename', icon: <Pencil size={14} />, onClick: () => onRename?.(b) },
                    { label: 'Delete', icon: <Trash2 size={14} />, danger: true, onClick: () => onDelete?.(b) },
                  ]} />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Spinner() {
  return <div className="flex h-40 items-center justify-center"><div className="w-8 h-8 border-4 border-muted border-t-foreground rounded-full animate-spin" /></div>;
}
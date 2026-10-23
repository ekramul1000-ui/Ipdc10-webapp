import React, { useMemo, useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useLookups, nameById, LEVEL_LABELS, COMMITMENT_LABELS, formatDate } from '@/hooks/useLookups';
import PageHeader from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { printTable } from '@/utils/print';
import { getSessionForDate } from '@/lib/session';
import { Badge } from '@/components/ui/badge';
import { FileBarChart, Download, Printer, SlidersHorizontal, X, Columns3, TrendingUp } from 'lucide-react';
import MultiSelectFilter from '@/components/MultiSelectFilter';

const REPORT_TYPES = [
  { value: 'library', label: 'Library Record' },
  { value: 'increase', label: 'Manpower Increase' },
  { value: 'complete', label: 'Complete Manpower Report' },
  { value: 'unitbook', label: 'Unit Report Book' },
  { value: 'financial', label: 'Financial Report' },
  { value: 'meetings', label: 'Meetings Report' },
];

const ALL_COLUMNS = [
  { key: 'full_name', label: 'Manpower' },
  { key: 'manpower_type_id', label: 'Manpower Type' },
  { key: 'state_id', label: 'State' },
  { key: 'zone_id', label: 'Zone' },
  { key: 'unit_id', label: 'Unit' },
  { key: 'role_id', label: 'Role' },
  { key: 'sector_id', label: 'Sector' },
  { key: 'phone', label: 'Phone' },
  { key: 'email', label: 'Email' },
  { key: 'address', label: 'Home Address' },
  { key: 'commitment_level', label: 'Commitment' },
  { key: 'status', label: 'Status' },
  { key: 'administrative_level', label: 'Level' },
];
const DEFAULT_COLUMNS = ['full_name', 'manpower_type_id', 'state_id'];

const FIN_COLUMNS = [
  { key: 'unit', label: 'Unit' },
  { key: 'contributed', label: 'Contributions ($)' },
  { key: 'other', label: 'Other Contributions ($)' },
  { key: 'expenses', label: 'Expenditure ($)' },
  { key: 'net', label: 'Net ($)' },
];

const LIB_COLUMNS = [
  { key: 'unit', label: 'Unit' },
  { key: 'book', label: 'Book' },
  { key: 'borrower', label: 'Borrower / Recipient' },
  { key: 'phone', label: 'Phone' },
  { key: 'issued', label: 'Issue Date' },
  { key: 'returned', label: 'Return Date' },
  { key: 'type', label: 'Type' },
];

const INCREASE_COLUMNS = [
  { key: 'name', label: 'Manpower' },
  { key: 'type', label: 'Increase Type' },
  { key: 'status', label: 'Status' },
  { key: 'date', label: 'Date' },
  { key: 'unit', label: 'Unit' },
];

const MEETING_COLUMNS = [
  { key: 'type', label: 'Meeting Type' },
  { key: 'level', label: 'Level' },
  { key: 'scope', label: 'Scope' },
  { key: 'date', label: 'Date' },
  { key: 'present', label: 'Present' },
  { key: 'apology', label: 'Apology' },
  { key: 'absent', label: 'Absent' },
];

const UNITBOOK_COLUMNS = [
  { key: 'unit', label: 'Unit' },
  { key: 'title', label: 'Title' },
  { key: 'type', label: 'Type' },
  { key: 'date', label: 'Date' },
  { key: 'description', label: 'Description' },
];

const EMPTY_FILTERS = {
  level: [], state: [], zone: [], unit: [], role: [], sector: [],
  responsibility: [], manpowerType: [], commitment: [], status: [],
};

export default function Reports() {
  const { isLoading: lookupsLoading, states, zones, units, roles, sectors, responsibilities, manpowerTypes } = useLookups();
  const manpower = useQuery({ queryKey: ['manpower'], queryFn: () => base44.entities.Manpower.list() });
  const qc = useQueryClient();
  const [reportType, setReportType] = useState('complete');
  const [showFilters, setShowFilters] = useState(false);
  const [showCols, setShowCols] = useState(false);
  const [filters, setFilters] = useState({ ...EMPTY_FILTERS });
  const [selectedCols, setSelectedCols] = useState(DEFAULT_COLUMNS);

  const currentSession = getSessionForDate(new Date().toISOString());
  const [sessionFilter, setSessionFilter] = useState('all');

  const isFinancial = reportType === 'financial';
  const isLibrary = reportType === 'library';
  const isIncrease = reportType === 'increase';
  const isMeetings = reportType === 'meetings';
  const isUnitBook = reportType === 'unitbook';
  const isManpowerTable = !isFinancial && !isLibrary && !isIncrease && !isMeetings && !isUnitBook;

  const contribQ = useQuery({ queryKey: ['unitContributions'], queryFn: () => base44.entities.UnitContribution.list(), enabled: isFinancial });
  const otherQ = useQuery({ queryKey: ['otherContributions'], queryFn: () => base44.entities.OtherContribution.list(), enabled: isFinancial });
  const finQ = useQuery({ queryKey: ['unitFinance'], queryFn: () => base44.entities.UnitFinance.list(), enabled: isFinancial });
  const distQ = useQuery({ queryKey: ['bookDistributions'], queryFn: () => base44.entities.BookDistribution.list(), enabled: isLibrary });
  const booksQ = useQuery({ queryKey: ['books'], queryFn: () => base44.entities.Book.list(), enabled: isLibrary });
  const meetingsQ = useQuery({ queryKey: ['meetings'], queryFn: () => base44.entities.Meeting.list(), enabled: isMeetings });
  // Unit Report Book: reads the same records filed in the Unit View record book.
  const unitRecordsQ = useQuery({ queryKey: ['unitRecords'], queryFn: () => base44.entities.UnitRecord.list(), enabled: isUnitBook });
  const unitActivitiesQ = useQuery({ queryKey: ['unitActivities'], queryFn: () => base44.entities.UnitActivity.list(), enabled: isUnitBook });

  useEffect(() => {
    if (unitRecordsQ.data) {
      const toDelete = unitRecordsQ.data.filter(
        (r) => r.record_type === 'finance_form' || /finance|lumiar/i.test(r.title || '') || /finance|lumiar/i.test(r.notes || '')
      );
      if (toDelete.length > 0) {
        Promise.all(toDelete.map((r) => base44.entities.UnitRecord.delete(r.id)))
          .then(() => qc.invalidateQueries({ queryKey: ['unitRecords'] }))
          .catch(() => {});
      }
    }
  }, [unitRecordsQ.data, qc]);

  const people = manpower.data || [];

  const resolve = (p, key) => {
    switch (key) {
      case 'full_name': return p.full_name || '';
      case 'manpower_type_id': return nameById(manpowerTypes, p.manpower_type_id);
      case 'state_id': return nameById(states, p.state_id);
      case 'zone_id': return nameById(zones, p.zone_id);
      case 'unit_id': return nameById(units, p.unit_id);
      case 'role_id': return nameById(roles, p.role_id);
      case 'sector_id': return nameById(sectors, p.sector_id);
      case 'phone': return p.phone || '';
      case 'email': return p.email || '';
      case 'address': return p.address || '';
      case 'commitment_level': return COMMITMENT_LABELS[p.commitment_level] || '';
      case 'status': return p.status || '';
      case 'administrative_level': return LEVEL_LABELS[p.administrative_level] || '';
      default: return '';
    }
  };

  // All sessions present in the data (from joining/status/transfer dates) + current session.
  const sessionOptions = useMemo(() => {
    const set = new Set([currentSession]);
    people.forEach((p) => {
      if (p.joining_date) set.add(getSessionForDate(p.joining_date));
      if (p.status_achieved_date) set.add(getSessionForDate(p.status_achieved_date));
      if (p.transfer_date) set.add(getSessionForDate(p.transfer_date));
      (p.previous_statuses || []).forEach((r) => { if (r.date) set.add(getSessionForDate(r.date)); });
    });
    return Array.from(set).filter(Boolean).sort().reverse();
  }, [people, currentSession]);

  const filtered = useMemo(() => {
    let list = [...people];
    if (reportType === 'central') list = list.filter((p) => p.administrative_level === 'central');
    if (reportType === 'state') list = list.filter((p) => p.administrative_level === 'state');
    if (reportType === 'zone') list = list.filter((p) => p.administrative_level === 'zone');
    if (reportType === 'unit') list = list.filter((p) => p.administrative_level === 'unit');
    const has = (arr) => arr.length > 0;
    if (has(filters.level)) list = list.filter((p) => filters.level.includes(p.administrative_level));
    if (has(filters.state)) list = list.filter((p) => filters.state.includes(p.state_id));
    if (has(filters.zone)) list = list.filter((p) => filters.zone.includes(p.zone_id));
    if (has(filters.unit)) list = list.filter((p) => filters.unit.includes(p.unit_id));
    if (has(filters.role)) list = list.filter((p) => filters.role.includes(p.role_id) || filters.role.includes(p.secondary_role_id));
    if (has(filters.sector)) list = list.filter((p) => filters.sector.includes(p.sector_id));
    if (has(filters.responsibility)) list = list.filter((p) => (p.responsibility_ids || []).some((rid) => filters.responsibility.includes(rid)));
    if (has(filters.manpowerType)) list = list.filter((p) => filters.manpowerType.includes(p.manpower_type_id));
    if (has(filters.commitment)) list = list.filter((p) => filters.commitment.includes(p.commitment_level));
    if (has(filters.status)) list = list.filter((p) => filters.status.includes(p.status));
    if (isManpowerTable && sessionFilter !== 'all') list = list.filter((p) => getSessionForDate(p.joining_date) === sessionFilter);
    return list;
  }, [people, reportType, filters, isManpowerTable, sessionFilter]);

  // Manpower increase in the selected session: status gains + internal transfers.
  const targetSession = sessionFilter === 'all' ? currentSession : sessionFilter;
  const increaseRows = useMemo(() => {
    if (!isIncrease) return [];
    const out = [];
    people.forEach((p) => {
      if (p.is_internal_transfer && p.transfer_date && getSessionForDate(p.transfer_date) === targetSession) {
        out.push({ name: p.full_name, type: 'Transfer', status: nameById(manpowerTypes, p.manpower_type_id) || '—', date: p.transfer_date, unit: nameById(units, p.unit_id) });
      }
      (p.previous_statuses || []).forEach((r) => {
        if (r.date && r.manpower_type_id && (r.session || getSessionForDate(r.date)) === targetSession) {
          out.push({ name: p.full_name, type: 'Status', status: nameById(manpowerTypes, r.manpower_type_id), date: r.date, unit: nameById(units, p.unit_id) });
        }
      });
      if (p.status_achieved_date && p.manpower_type_id && getSessionForDate(p.status_achieved_date) === targetSession) {
        out.push({ name: p.full_name, type: 'Status', status: nameById(manpowerTypes, p.manpower_type_id), date: p.status_achieved_date, unit: nameById(units, p.unit_id) });
      }
    });
    return out.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  }, [isIncrease, people, targetSession, manpowerTypes, units]);

  // Current-session increase badges for the standard manpower reports.
  const sessionIncreaseCounts = useMemo(() => {
    const counts = {};
    const add = (typeId) => { if (typeId) counts[typeId] = (counts[typeId] || 0) + 1; };
    filtered.forEach((p) => {
      if (p.is_internal_transfer && p.transfer_date && getSessionForDate(p.transfer_date) === currentSession) {
        const gains = [
          ...(p.previous_statuses || []),
          p.status_achieved_date ? { manpower_type_id: p.manpower_type_id, date: p.status_achieved_date } : null,
        ].filter((g) => g && g.date && g.manpower_type_id).sort((a, b) => a.date.localeCompare(b.date));
        add(gains[0]?.manpower_type_id || p.manpower_type_id);
      }
      (p.previous_statuses || []).forEach((r) => {
        if (r.date && r.manpower_type_id && (r.session || getSessionForDate(r.date)) === currentSession) add(r.manpower_type_id);
      });
      if (p.status_achieved_date && p.manpower_type_id && getSessionForDate(p.status_achieved_date) === currentSession) add(p.manpower_type_id);
    });
    return counts;
  }, [filtered, currentSession]);
  const totalIncreases = useMemo(() => Object.values(sessionIncreaseCounts).reduce((s, n) => s + n, 0), [sessionIncreaseCounts]);

  // Financial report: per-unit money totals.
  const finRows = useMemo(() => {
    if (!isFinancial) return [];
    const money = (n) => Number(n || 0);
    return units
      .map((u) => {
        const contributed = (contribQ.data || []).filter((c) => c.unit_id === u.id).reduce((s, c) => s + money(c.amount), 0);
        const other = (otherQ.data || []).filter((o) => o.unit_id === u.id).reduce((s, o) => s + money(o.amount), 0);
        const expenses = (finQ.data || []).filter((f) => f.unit_id === u.id && f.type === 'expense').reduce((s, f) => s + money(f.amount), 0);
        return { unit: u.name, contributed, other, expenses, net: contributed + other - expenses };
      })
      .filter((r) => r.contributed || r.other || r.expenses);
  }, [isFinancial, units, contribQ.data, otherQ.data, finQ.data]);

  // Library report: book distribution records.
  const libRows = useMemo(() => {
    if (!isLibrary) return [];
    const books = booksQ.data || [];
    let dists = distQ.data || [];
    if (sessionFilter !== 'all') dists = dists.filter((d) => getSessionForDate(d.issue_date) === sessionFilter);
    if (filters.unit.length) dists = dists.filter((d) => filters.unit.includes(d.unit_id));
    return dists.map((d) => ({
      unit: nameById(units, d.unit_id),
      book: books.find((b) => b.id === d.book_id)?.title || '—',
      borrower: d.borrower_name || '—',
      phone: d.phone || '—',
      issued: d.issue_date ? formatDate(d.issue_date) : '—',
      returned: d.return_date && !d.is_gift ? formatDate(d.return_date) : '—',
      type: d.is_gift ? 'Gift' : 'Borrowed',
    }));
  }, [isLibrary, distQ.data, booksQ.data, sessionFilter, filters.unit, units]);

  // Meetings report: meeting records within the selected session (and level filter).
  const meetingRows = useMemo(() => {
    if (!isMeetings) return [];
    let ms = meetingsQ.data || [];
    if (sessionFilter !== 'all') ms = ms.filter((m) => getSessionForDate(m.date) === sessionFilter);
    if (filters.level.length) ms = ms.filter((m) => filters.level.includes(m.level));
    return [...ms]
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      .map((m) => ({
        type: m.meeting_type || '—',
        level: LEVEL_LABELS[m.level] || m.level || '—',
        scope: m.scope_label || '—',
        date: m.date ? formatDate(m.date) : '—',
        present: (m.present_ids || []).length,
        apology: (m.apology_ids || []).length,
        absent: (m.absent_ids || []).length,
      }));
  }, [isMeetings, meetingsQ.data, sessionFilter, filters.level]);

  // Unit Report Book: record-book entries (manual records + saved programs)
  // across units, filterable by state / zone / unit and session.
  const unitBookRows = useMemo(() => {
    if (!isUnitBook) return [];
    const unitById = new Map(units.map((u) => [u.id, u]));
    let list = [
      ...(unitRecordsQ.data || [])
        .filter((r) => r.record_type !== 'finance_form' && !/finance|lumiar/i.test(r.title || '') && !/finance|lumiar/i.test(r.notes || ''))
        .map((r) => ({ unit_id: r.unit_id, title: r.title, type: r.record_type || 'other', date: r.date, desc: r.description || r.notes || '' })),
      ...(unitActivitiesQ.data || []).map((a) => ({ unit_id: a.unit_id, title: a.title, type: (a.activity_type || 'program').replace(/_/g, ' '), date: a.date, desc: a.notes || '' })),
    ];
    if (filters.state.length) list = list.filter((r) => filters.state.includes(unitById.get(r.unit_id)?.state_id));
    if (filters.zone.length) list = list.filter((r) => filters.zone.includes(unitById.get(r.unit_id)?.zone_id));
    if (filters.unit.length) list = list.filter((r) => filters.unit.includes(r.unit_id));
    if (sessionFilter !== 'all') list = list.filter((r) => r.date && getSessionForDate(r.date) === sessionFilter);
    const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '—');
    return list
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      .map((r) => ({
        unit: unitById.get(r.unit_id)?.name || '—',
        title: r.title || '—',
        type: cap(r.type),
        date: r.date ? formatDate(r.date) : '—',
        // Filed program forms store their raw JSON here — show a friendly label.
        description: /^[\[{]/.test((r.desc || '').trim()) ? 'Program form data' : (r.desc || '—'),
      }));
  }, [isUnitBook, unitRecordsQ.data, unitActivitiesQ.data, units, filters, sessionFilter]);

  // Library inventory (book list) shown alongside the distribution report.
  const bookListRows = useMemo(() => {
    if (!isLibrary) return [];
    let bs = booksQ.data || [];
    if (filters.unit.length) bs = bs.filter((b) => filters.unit.includes(b.unit_id));
    const bookUnit = (b) => nameById(units, b.unit_id);
    return bs.map((b) => ({
      status: b.status,
      cols: [bookUnit(b), b.title, b.author || '—', `${b.available_copies ?? 0}/${b.total_copies ?? 0}`, b.status || ''],
    }));
  }, [isLibrary, booksQ.data, filters.unit, units]);

  const fmtMoney = (n) => Number(n || 0).toLocaleString();

  let cols;
  let rows;
  if (isFinancial) {
    cols = FIN_COLUMNS;
    rows = [
      ...finRows.map((r) => [r.unit, fmtMoney(r.contributed), fmtMoney(r.other), fmtMoney(r.expenses), fmtMoney(r.net)]),
      ...(finRows.length ? [[
        'Total',
        fmtMoney(finRows.reduce((s, r) => s + r.contributed, 0)),
        fmtMoney(finRows.reduce((s, r) => s + r.other, 0)),
        fmtMoney(finRows.reduce((s, r) => s + r.expenses, 0)),
        fmtMoney(finRows.reduce((s, r) => s + r.net, 0)),
      ]] : []),
    ];
  } else if (isLibrary) {
    cols = LIB_COLUMNS;
    rows = libRows.map((r) => LIB_COLUMNS.map((c) => r[c.key]));
  } else if (isIncrease) {
    cols = INCREASE_COLUMNS;
    rows = increaseRows.map((r) => INCREASE_COLUMNS.map((c) => r[c.key]));
  } else if (isMeetings) {
    cols = MEETING_COLUMNS;
    rows = meetingRows.map((r) => MEETING_COLUMNS.map((c) => r[c.key]));
  } else if (isUnitBook) {
    cols = UNITBOOK_COLUMNS;
    rows = unitBookRows.map((r) => UNITBOOK_COLUMNS.map((c) => r[c.key]));
  } else {
    cols = ALL_COLUMNS.filter((c) => selectedCols.includes(c.key));
    rows = filtered.map((p) => cols.map((c) => resolve(p, c.key)));
  }
  const title = REPORT_TYPES.find((r) => r.value === reportType)?.label || 'Report';

  const zoneOptions = filters.state.length ? zones.filter((z) => filters.state.includes(z.state_id)) : zones;
  const unitOptions = filters.zone.length ? units.filter((u) => filters.zone.includes(u.zone_id)) : units;

  const setF = (key, arr) => setFilters((f) => {
    if (key === 'state') return { ...f, state: arr, zone: [], unit: [] };
    if (key === 'zone') return { ...f, zone: arr, unit: [] };
    return { ...f, [key]: arr };
  });

  const activeFilterCount = Object.values(filters).reduce((s, arr) => s + arr.length, 0);

  const exportCSV = () => {
    const csv = [cols.map((c) => c.label).join(','), ...rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `${reportType}_report.csv`; a.click();
    URL.revokeObjectURL(url);
    toast.success('CSV exported');
  };

  const increaseText = Object.entries(sessionIncreaseCounts).map(([id, n]) => `${nameById(manpowerTypes, id)} +${n}`).join(', ');
  const subtitleText = isFinancial
    ? `${finRows.length} unit(s)`
    : isLibrary
      ? `${libRows.length} record(s)`
      : isIncrease
        ? `${increaseRows.length} increase(s) · session ${targetSession}`
        : isMeetings
          ? `${meetingRows.length} meeting(s)`
          : isUnitBook
            ? `${unitBookRows.length} record(s)`
            : `${rows.length} record(s) · Current session ${currentSession} increase: ${increaseText || 'none'} — total +${totalIncreases}`;

  const printReport = () => printTable({
    title,
    subtitle: subtitleText,
    columns: cols.map((c) => ({ key: c.key, header: c.label })),
    rows: rows.map((r) => Object.fromEntries(cols.map((c, i) => [c.key, r[i]]))),
  });

  const toggleCol = (key) => setSelectedCols((s) => s.includes(key) ? s.filter((k) => k !== key) : [...s, key]);

  if (lookupsLoading || manpower.isLoading || (isFinancial && (contribQ.isLoading || otherQ.isLoading || finQ.isLoading)) || (isLibrary && (distQ.isLoading || booksQ.isLoading)) || (isMeetings && meetingsQ.isLoading) || (isUnitBook && (unitRecordsQ.isLoading || unitActivitiesQ.isLoading))) {
    return <div className="flex h-64 items-center justify-center"><div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin" /></div>;
  }

  return (
    <div>
      <PageHeader title="Reports" subtitle="Generate and export manpower reports" />

      <div className="mb-4 flex items-center gap-2">
        <Select value={reportType} onValueChange={setReportType} className="flex-1 sm:max-w-xs">
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>{REPORT_TYPES.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}</SelectContent>
        </Select>
        <Button variant="outline" onClick={() => setShowFilters((s) => !s)} className="gap-2 shrink-0">
          <SlidersHorizontal size={16} /> Filters
          {activeFilterCount > 0 && <span className="ml-1 rounded-full bg-slate-900 px-2 py-0.5 text-xs text-white">{activeFilterCount}</span>}
        </Button>
      </div>

      <div className="mb-6 grid w-full grid-cols-3 gap-2 sm:w-96">
        <div className="relative">
          <Button variant="outline" onClick={() => setShowCols((s) => !s)} className="w-full gap-2" disabled={!isManpowerTable}>
            <Columns3 size={16} /> Columns
          </Button>
          {showCols && isManpowerTable && (
            <div className="absolute z-50 mt-1 w-56 rounded-md border border-slate-200 bg-white p-2 shadow-lg">
              <div className="mb-1 flex items-center justify-between">
                <span className="text-xs font-medium text-slate-600">Visible columns</span>
                <button onClick={() => setSelectedCols(DEFAULT_COLUMNS)} className="text-xs text-slate-500 hover:text-slate-900">Reset</button>
              </div>
              <div className="max-h-60 overflow-auto space-y-0.5">
                {ALL_COLUMNS.map((c) => {
                  const checked = selectedCols.includes(c.key);
                  return (
                    <button key={c.key} onClick={() => toggleCol(c.key)} className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-slate-50">
                      <span className={`grid h-4 w-4 place-items-center rounded border ${checked ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300'}`}>
                        {checked && <X size={11} className="rotate-45" />}
                      </span>
                      {c.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
        <Button variant="outline" onClick={exportCSV} className="w-full gap-2"><Download size={15} /> CSV</Button>
        <Button variant="outline" onClick={printReport} className="w-full gap-2"><Printer size={15} /> Print</Button>
      </div>

      {showFilters && (
        <div className="mb-6 rounded-xl border border-slate-200 bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-700">Advanced Filters (multi-select)</h3>
            {activeFilterCount > 0 && (
              <button onClick={() => setFilters({ ...EMPTY_FILTERS })} className="flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900"><X size={14} /> Clear all</button>
            )}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="sm:col-span-2 lg:col-span-3">
              <Label className="mb-1 text-xs">Session</Label>
              <Select value={sessionFilter} onValueChange={setSessionFilter}>
                <SelectTrigger className="sm:w-72"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All sessions</SelectItem>
                  {sessionOptions.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="mb-1 text-xs">Administrative Level</Label>
              <MultiSelectFilter label="Level" options={Object.entries(LEVEL_LABELS).map(([k, v]) => ({ value: k, label: v }))} selected={filters.level} onChange={(a) => setF('level', a)} />
            </div>
            <div>
              <Label className="mb-1 text-xs">State</Label>
              <MultiSelectFilter label="State" options={states.map((s) => ({ value: s.id, label: s.name }))} selected={filters.state} onChange={(a) => setF('state', a)} />
            </div>
            <div>
              <Label className="mb-1 text-xs">Zone</Label>
              <MultiSelectFilter label="Zone" options={zoneOptions.map((z) => ({ value: z.id, label: z.name }))} selected={filters.zone} onChange={(a) => setF('zone', a)} />
            </div>
            <div>
              <Label className="mb-1 text-xs">Unit</Label>
              <MultiSelectFilter label="Unit" options={unitOptions.map((u) => ({ value: u.id, label: u.name }))} selected={filters.unit} onChange={(a) => setF('unit', a)} />
            </div>
            <div>
              <Label className="mb-1 text-xs">Role</Label>
              <MultiSelectFilter label="Role" options={roles.map((r) => ({ value: r.id, label: r.name }))} selected={filters.role} onChange={(a) => setF('role', a)} />
            </div>
            <div>
              <Label className="mb-1 text-xs">Sector</Label>
              <MultiSelectFilter label="Sector" options={sectors.map((s) => ({ value: s.id, label: s.name }))} selected={filters.sector} onChange={(a) => setF('sector', a)} />
            </div>
            <div>
              <Label className="mb-1 text-xs">Responsibility</Label>
              <MultiSelectFilter label="Responsibility" options={responsibilities.map((r) => ({ value: r.id, label: r.name }))} selected={filters.responsibility} onChange={(a) => setF('responsibility', a)} />
            </div>
            <div>
              <Label className="mb-1 text-xs">Manpower Type</Label>
              <MultiSelectFilter label="Type" options={manpowerTypes.map((t) => ({ value: t.id, label: t.name }))} selected={filters.manpowerType} onChange={(a) => setF('manpowerType', a)} />
            </div>
            <div>
              <Label className="mb-1 text-xs">Commitment Level</Label>
              <MultiSelectFilter label="Commitment" options={Object.entries(COMMITMENT_LABELS).map(([k, v]) => ({ value: k, label: v }))} selected={filters.commitment} onChange={(a) => setF('commitment', a)} />
            </div>
            <div>
              <Label className="mb-1 text-xs">Status</Label>
              <MultiSelectFilter label="Status" options={[{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }]} selected={filters.status} onChange={(a) => setF('status', a)} />
            </div>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-100 p-4">
          <div>
            <h3 className="font-semibold text-slate-900">{title}</h3>
            <p className="text-sm text-slate-500">{subtitleText}</p>
            {isManpowerTable && (
              <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs font-medium text-emerald-600">
                <TrendingUp size={13} className="shrink-0" /> Current session ({currentSession}):
                {Object.entries(sessionIncreaseCounts).map(([id, n]) => (
                  <Badge key={id} variant="secondary" className="text-xs">{nameById(manpowerTypes, id)}: +{n}</Badge>
                ))}
                <span>Total: +{totalIncreases}</span>
              </p>
            )}
          </div>
          <FileBarChart className="text-slate-300" size={28} />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50 text-left">
                {cols.map((c) => <th key={c.key} className="px-4 py-2.5 font-medium whitespace-nowrap text-slate-600">{c.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={cols.length} className="px-4 py-10 text-center text-slate-400">No records for this report.</td></tr>
              ) : rows.map((row, i) => (
                <tr key={i} className={`border-b border-slate-50 last:border-0 hover:bg-slate-50 ${isFinancial && i === rows.length - 1 ? 'font-semibold' : ''}`}>
                  {row.map((c, ci) => <td key={ci} className="whitespace-nowrap px-4 py-2.5 text-slate-700">{c || '—'}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="border-t border-slate-100 px-4 py-2 text-center text-xs text-muted-foreground sm:hidden">Swipe horizontally to view more</p>
      </div>

      {isLibrary && (
        <div className="mt-4 rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 p-4">
            <h3 className="font-semibold text-slate-900">Book List</h3>
            <p className="text-sm text-slate-500">{bookListRows.length} title(s)</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50 text-left">
                  <th className="px-4 py-2.5 font-medium text-slate-600">Unit</th>
                  <th className="px-4 py-2.5 font-medium text-slate-600">Title</th>
                  <th className="px-4 py-2.5 font-medium text-slate-600">Author</th>
                  <th className="px-4 py-2.5 font-medium text-slate-600">Copies</th>
                  <th className="px-4 py-2.5 font-medium text-slate-600">Status</th>
                </tr>
              </thead>
              <tbody>
                {bookListRows.length === 0 ? (
                  <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-400">No books in the library.</td></tr>
                ) : bookListRows.map((r, i) => (
                  <tr key={i} className={`border-b border-slate-50 last:border-0 hover:bg-slate-50 ${r.status === 'unavailable' ? 'bg-orange-50' : ''}`}>
                    {r.cols.map((c, ci) => <td key={ci} className="whitespace-nowrap px-4 py-2.5 text-slate-700">{c || '—'}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
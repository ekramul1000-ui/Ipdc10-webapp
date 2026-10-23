import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { printSections } from '@/utils/print';
import { formatDate } from '@/hooks/useLookups';
import EmptyState from '@/components/EmptyState';
import MonthFormCard from '@/components/unitview/MonthFormCard';
import CardMenu from '@/components/CardMenu';
import { getSessionForDate } from '@/lib/session';
import { HandCoins, Plus, Folder, FolderOpen, ChevronLeft, FileText, Trash2, Printer, Pencil } from 'lucide-react';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const SESSION_MONTH_ORDER = [9, 10, 11, 0, 1, 2, 3, 4, 5, 6, 7, 8]; // Oct→Sep
const CURRENT_SESSION = getSessionForDate(new Date().toISOString());
const sessionStartYear = (s) => (s ? Number(s.split('-')[0]) : 0);
const todayStr = () => new Date().toISOString().slice(0, 10);
const mkey = (d) => (d || '').slice(0, 7);
const uid = () => Math.random().toString(36).slice(2, 9);
const curKey = () => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}`; };
const emptyOther = () => ({ contributor_name: '', contributed_for: '', amount: '', date: todayStr(), notes: '' });
const emptyExp = () => ({ e1: '', e2: '', e3: '' });
const blankForm = (date = todayStr()) => ({ id: uid(), date, rows: [], other: emptyOther(), exp: emptyExp() });
// Migrate drafts saved by the previous single-form design (rows-only shape).
const normalize = (f) => ({ ...blankForm(f?.date || todayStr()), ...f, other: f?.other || emptyOther(), exp: f?.exp || emptyExp() });

const formsKeyFor = (unitId) => `unitForms_finance_${unitId}`;
const loadForms = (key) => {
  try {
    const s = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(s)) return s.map(normalize);
  } catch { /* ignore */ }
  return [];
};

export default function FinanceTab({ unitId, unitName, people }) {
  const qc = useQueryClient();
  const formsKey = formsKeyFor(unitId);
  const [forms, setForms] = useState(() => loadForms(formsKey));
  const [savingId, setSavingId] = useState(null);
  const [delTarget, setDelTarget] = useState(null);
  const prevUnit = useRef(unitId);

  // Reload the saved drafts when the unit changes (in-page switch).
  useEffect(() => {
    if (prevUnit.current === unitId) return;
    prevUnit.current = unitId;
    setForms(loadForms(formsKeyFor(unitId)));
  }, [unitId]);

  // Persist drafts (skip the stale render during a unit switch).
  useEffect(() => {
    if (prevUnit.current !== unitId) return;
    localStorage.setItem(formsKey, JSON.stringify(forms));
  }, [forms, formsKey, unitId]);

  const personName = (id) => people.find((p) => p.id === id)?.full_name || '—';
  const personCommitted = (id) => {
    const p = people.find((m) => m.id === id);
    return p?.financial_commitment ? Number(p.financial_commitment) : 0;
  };
  const rowCommitted = (r) => personCommitted(r.manpower_id);

  // Newest monthly form always appears at the top.
  const addForm = () => setForms((prev) => [blankForm(), ...prev]);
  const update = (id, patch) => setForms((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  const removeForm = (id) => setForms((prev) => prev.filter((f) => f.id !== id));

  // Saved financial entries (the same data shown in the summary), shown in the Records view.
  const contribQ = useQuery({ queryKey: ['unitContributions', unitId], queryFn: () => base44.entities.UnitContribution.list() });
  const otherQ = useQuery({ queryKey: ['otherContributions', unitId], queryFn: () => base44.entities.OtherContribution.list() });
  const financeQ = useQuery({ queryKey: ['unitFinance', unitId], queryFn: () => base44.entities.UnitFinance.list() });
  const [view, setView] = useState('forms');
  const [recSession, setRecSession] = useState(null);
  const [recMonth, setRecMonth] = useState(null);
  const [delMonth, setDelMonth] = useState(null);
  const [editMonthAsk, setEditMonthAsk] = useState(null);

  useEffect(() => { setView('forms'); setRecSession(null); setRecMonth(null); }, [unitId]);

  const financeEntries = useMemo(() => {
    const contribs = (contribQ.data || []).filter((c) => c.unit_id === unitId);
    const others = (otherQ.data || []).filter((o) => o.unit_id === unitId);
    const exps = (financeQ.data || []).filter((e) => e.unit_id === unitId && e.type === 'expense');
    return [
      ...contribs.map((c) => ({ id: c.id, _kind: 'contribution', title: personName(c.manpower_id), manpower_id: c.manpower_id, amount: c.amount, date: c.date, type: c.contribution_type || 'BM', detail: c.receipt_number || '' })),
      ...others.map((o) => ({ id: o.id, _kind: 'other', title: o.contributor_name, amount: o.amount, date: o.date, type: 'Other', detail: o.contributed_for || '' })),
      ...exps.map((e) => ({ id: e.id, _kind: 'expense', title: e.title || 'Expenditure', amount: -Math.abs(e.amount), date: e.date, type: 'Expense', detail: e.category || '' })),
    ];
  }, [contribQ.data, otherQ.data, financeQ.data, unitId, people]);

  const entrySessions = useMemo(() => {
    const set = new Set();
    financeEntries.forEach((r) => { if (r.date) set.add(getSessionForDate(r.date)); });
    return [...set].filter(Boolean).sort((a, b) => b.localeCompare(a));
  }, [financeEntries]);

  const entriesFor = (sess, m) => {
    const y = sessionStartYear(sess);
    const yr = m >= 9 ? y : y + 1;
    return financeEntries.filter((r) => r.date && new Date(r.date).getFullYear() === yr && new Date(r.date).getMonth() === m);
  };

  // Delete a whole monthly record: every entry saved in that month.
  const removeMonth = async () => {
    const t = delMonth;
    if (!t) return;
    const items = entriesFor(t.sess, t.m);
    try {
      for (const r of items) {
        try {
          if (r._kind === 'contribution') await base44.entities.UnitContribution.delete(r.id);
          else if (r._kind === 'other') await base44.entities.OtherContribution.delete(r.id);
          else await base44.entities.UnitFinance.delete(r.id);
        } catch { /* already removed */ }
      }
      qc.invalidateQueries({ queryKey: ['unitContributions'] });
      qc.invalidateQueries({ queryKey: ['otherContributions'] });
      qc.invalidateQueries({ queryKey: ['unitFinance'] });
      toast.success('Monthly record deleted');
    } catch { toast.error('Failed to delete'); }
    setDelMonth(null);
  };

  // Edit a monthly record: reopen its saved entries in a monthly form.
  // Saving that form replaces the month's existing entries.
  const loadMonthToForm = (sess, m) => {
    const yr = sessionStartYear(sess) + (m >= 9 ? 0 : 1);
    const key = `${yr}-${String(m + 1).padStart(2, '0')}`;
    const contribs = (contribQ.data || []).filter((c) => c.unit_id === unitId && mkey(c.date) === key);
    const others = (otherQ.data || []).filter((o) => o.unit_id === unitId && mkey(o.date) === key);
    const exps = (financeQ.data || []).filter((e) => e.unit_id === unitId && e.type === 'expense' && mkey(e.date) === key);
    const o = others[0];
    const f = {
      ...blankForm(`${key}-01`),
      rows: contribs.map((c) => ({ manpower_id: c.manpower_id, amount: String(c.amount ?? ''), contribution_type: c.contribution_type || 'BM', receipt_number: c.receipt_number || '' })),
      other: o ? { contributor_name: o.contributor_name || '', contributed_for: o.contributed_for || '', amount: o.amount != null ? String(o.amount) : '', date: o.date || todayStr(), notes: o.notes || '' } : emptyOther(),
      exp: { e1: exps[0] ? String(exps[0].amount ?? '') : '', e2: exps[1] ? String(exps[1].amount ?? '') : '', e3: exps[2] ? String(exps[2].amount ?? '') : '' },
      replacesMonth: key,
    };
    if (f.rows.length === 0) f.rows = [];
    setForms((prev) => [f, ...prev.filter((x) => x.replacesMonth !== key)]);
    setView('forms');
    setEditMonthAsk(null);
    setRecMonth(null);
    toast.info(`Editing ${MONTHS[m]} ${yr} — saving will replace this month's entries.`);
  };

  // Monthly record print: contributions first (name, committed, amount,
  // contributed in, receipt), then other contributions and expenditure.
  const printMonthEntries = (sess, m) => {
    const items = entriesFor(sess, m);
    const contribs = items.filter((r) => r._kind === 'contribution');
    const others = items.filter((r) => r._kind === 'other');
    const exps = items.filter((r) => r._kind === 'expense');
    printSections({
      title: `${unitName} — Unit Financial Records`,
      subtitle: `${MONTHS[m]} ${sess}`,
      sections: [
        {
          heading: 'Regular Contributions',
          columns: [
            { key: 'contributor', header: 'Contributor' },
            { key: 'committed', header: '$ Committed' },
            { key: 'amount', header: 'Amount Contributed' },
            { key: 'type', header: 'Contributed In' },
            { key: 'receipt', header: 'Receipt No.' },
          ],
          rows: contribs.map((r) => ({
            contributor: r.title,
            committed: personCommitted(r.manpower_id),
            amount: (r.amount !== '' && r.amount != null) ? `$${Number(r.amount).toLocaleString()}` : '—',
            type: r.type,
            receipt: r.detail || '',
          })),
        },
        {
          heading: 'Other Contributions',
          columns: [{ key: 'name', header: 'Contributor Name' }, { key: 'amount', header: 'Amount' }, { key: 'date', header: 'Date' }, { key: 'detail', header: 'Contributed For' }],
          rows: others.map((r) => ({ name: r.title, amount: (r.amount !== '' && r.amount != null) ? `$${Number(r.amount).toLocaleString()}` : '—', date: formatDate(r.date || ''), detail: r.detail || '' })),
        },
        {
          heading: 'Expenditure',
          columns: [{ key: 'amount', header: 'Amount' }, { key: 'date', header: 'Date' }],
          rows: exps.map((r) => ({ amount: (r.amount !== '' && r.amount != null) ? `$${Math.abs(Number(r.amount)).toLocaleString()}` : '—', date: formatDate(r.date || '') })),
        },
      ],
      footer: `Net: $${items.reduce((s, r) => s + (Number(r.amount) || 0), 0).toLocaleString()}`,
    });
  };

  const confirmDelete = async () => {
    const f = delTarget;
    if (!f) return;
    const ids = f.savedIds || {};
    try {
      for (const id of (ids.contributions || [])) { try { await base44.entities.UnitContribution.delete(id); } catch { /* already removed */ } }
      for (const id of (ids.others || [])) { try { await base44.entities.OtherContribution.delete(id); } catch { /* already removed */ } }
      for (const id of (ids.expenses || [])) { try { await base44.entities.UnitFinance.delete(id); } catch { /* already removed */ } }
      qc.invalidateQueries({ queryKey: ['unitContributions'] });
      qc.invalidateQueries({ queryKey: ['otherContributions'] });
      qc.invalidateQueries({ queryKey: ['unitFinance'] });
      toast.success('Form and saved entries removed');
    } catch { toast.error('Could not remove form'); }
    removeForm(f.id);
    setDelTarget(null);
  };

  const printForm = (f) => {
    const regRows = f.rows.filter((r) => r.manpower_id || r.amount !== '' || r.receipt_number !== '');
    const hasOther = f.other.contributor_name.trim() !== '';
    const expRows = [
      { label: 'Expenditure 1', amount: f.exp.e1 },
      { label: 'Expenditure 2', amount: f.exp.e2 },
      { label: 'Expenditure 3', amount: f.exp.e3 },
    ].filter((e) => e.amount !== '' && Number(e.amount) > 0);

    const pContrib = regRows.reduce((s, r) => s + (Number(r.amount) || 0), 0);
    const pCommitted = regRows.reduce((s, r) => s + rowCommitted(r), 0);
    const pExp = expRows.reduce((s, e) => s + Number(e.amount), 0);
    const pNet = pContrib - pExp;

    const sections = [];
    if (regRows.length > 0) {
      sections.push({
        heading: 'Regular Contributions',
        columns: [
          { key: 'sl', header: 'SL No.' },
          { key: 'contributor', header: 'Contributor' },
          { key: 'committed', header: '$ Committed' },
          { key: 'amount', header: 'Amount Contributed' },
          { key: 'type', header: 'Contributed In' },
          { key: 'receipt', header: 'Receipt No.' },
        ],
        rows: regRows.map((r, i) => ({
          sl: i + 1,
          contributor: personName(r.manpower_id),
          committed: rowCommitted(r),
          amount: r.amount ?? '',
          type: r.contribution_type || '',
          receipt: r.receipt_number || '',
        })),
      });
    }
    if (hasOther) {
      sections.push({
        heading: 'Other Contributions',
        columns: [
          { key: 'name', header: 'Contributor Name' },
          { key: 'for', header: 'Contributed For' },
          { key: 'amount', header: 'Amount' },
          { key: 'date', header: 'Date' },
          { key: 'note', header: 'Note' },
        ],
        rows: [{ name: f.other.contributor_name, for: f.other.contributed_for, amount: f.other.amount || '', date: f.other.date || '', note: f.other.notes || '' }],
      });
    }
    if (expRows.length > 0) {
      sections.push({
        heading: 'Expenditure',
        columns: [
          { key: 'title', header: 'Title' },
          { key: 'amount', header: 'Amount' },
        ],
        rows: expRows.map((e) => ({ title: e.label, amount: e.amount })),
      });
    }

    const d = f.date ? new Date(f.date) : new Date();
    printSections({
      title: `${unitName} — Unit Financial Report`,
      subtitle: `${MONTHS[d.getMonth()]} ${d.getFullYear()}`,
      sections,
      footer: `Total Contribution: $${pContrib.toLocaleString()} · Total Committed: $${pCommitted.toLocaleString()} · Total Expenditure: $${pExp.toLocaleString()} · Net: $${pNet.toLocaleString()}`,
    });
  };

  // Monthly report PDF, filed under the FORM's month (not today's).
  const generateReportPdf = async (cd, od, fd, formDate) => {
    const { jsPDF } = await import('jspdf');
    const now = formDate ? new Date(formDate) : new Date();
    const doc = new jsPDF();
    doc.setFontSize(16); doc.setTextColor(17, 24, 39);
    doc.text(`${unitName} — Unit Report`, 14, 18);
    doc.setFontSize(10); doc.setTextColor(120);
    doc.text(`${MONTHS[now.getMonth()]} ${now.getFullYear()}`, 14, 26);
    doc.setTextColor(40);
    let y = 34;
    const drawSection = (heading, headers, dataRows) => {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(12);
      if (y > 270) { doc.addPage(); y = 20; }
      doc.text(heading, 14, y); y += 6;
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
      doc.setTextColor(100);
      headers.forEach((h, i) => doc.text(h, 14 + i * 45, y));
      y += 4; doc.setDrawColor(200); doc.line(14, y, 196, y); y += 5;
      doc.setTextColor(40);
      dataRows.forEach((r) => {
        if (y > 280) { doc.addPage(); y = 20; }
        r.forEach((cell, i) => doc.text(String(cell ?? '').toString().slice(0, 24), 14 + i * 45, y));
        y += 5;
      });
      y += 6;
    };
    drawSection('Regular Contributions', ['Contributor', 'Committed', 'Amount', 'Contributed In', 'Receipt No.'],
      cd.map((c) => [personName(c.manpower_id), personCommitted(c.manpower_id), c.amount ?? '', c.contribution_type || '', c.receipt_number || '']));
    drawSection('Other Contributions', ['Contributor', 'For', 'Amount', 'Date', 'Note'],
      od.map((o) => [o.contributor_name, o.contributed_for, o.amount ?? '', formatDate(o.date), (o.notes || '').slice(0, 30)]));
    drawSection('Expenditure', ['Title', 'Amount', 'Date'],
      fd.map((f) => [f.title, f.amount ?? '', formatDate(f.date)]));
    // Compute totals from the freshly-fetched rows so the PDF footer matches the data shown above.
    const tContrib = cd.reduce((s, c) => s + (c.amount || 0), 0);
    const tCommitted = cd.reduce((s, c) => s + personCommitted(c.manpower_id), 0);
    const tExp = fd.reduce((s, f) => s + (f.amount || 0), 0);
    const tNet = tContrib - tExp;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(11);
    if (y > 262) { doc.addPage(); y = 20; }
    doc.text(`Total Contribution: $${tContrib.toLocaleString()}`, 14, y); y += 6;
    doc.text(`Total Committed: $${tCommitted.toLocaleString()}`, 14, y); y += 6;
    doc.text(`Total Expenditure: $${tExp.toLocaleString()}`, 14, y); y += 6;
    doc.text(`Net: $${tNet.toLocaleString()}`, 14, y);
    const blob = doc.output('blob');
    const file = new File([blob], `unit_report_${(formDate || curKey()).slice(0, 7)}.pdf`, { type: 'application/pdf' });
    const { file_url } = await base44.integrations.Core.UploadFile({ file });
    return file_url;
  };

  // File the saved form in the record book as ONE record named by its month.
  const fileMonthlyRecord = async (fileUrl, formDate) => {
    const d = formDate ? new Date(formDate) : new Date();
    const monthTitle = `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
    const recs = await base44.entities.UnitRecord.list();
    const existing = recs.find((r) => r.unit_id === unitId && r.record_type === 'finance_form' && r.title === monthTitle);
    if (existing) {
      await base44.entities.UnitRecord.update(existing.id, { file_url: fileUrl, date: formDate || todayStr(), notes: 'Monthly financial report' });
    } else {
      await base44.entities.UnitRecord.create({
        title: monthTitle,
        unit_id: unitId,
        record_type: 'finance_form',
        date: formDate || todayStr(),
        notes: 'Monthly financial report',
        file_url: fileUrl,
      });
    }
  };

  const saveForm = async (f) => {
    const validRows = f.rows.filter((r) => r.manpower_id && r.amount !== '');
    const hasOther = f.other.contributor_name.trim() !== '';
    const expVals = [f.exp.e1, f.exp.e2, f.exp.e3].filter((v) => v !== '' && Number(v) > 0);
    if (validRows.length === 0 && !hasOther && expVals.length === 0) {
      toast.error('Enter at least one entry to save');
      return;
    }
    setSavingId(f.id);
    try {
      // Editing an existing month: its previously saved entries are replaced.
      if (f.replacesMonth) {
        const key = f.replacesMonth;
        const olds = [
          ...(contribQ.data || []).filter((c) => c.unit_id === unitId && mkey(c.date) === key).map((c) => ['contribution', c.id]),
          ...(otherQ.data || []).filter((o) => o.unit_id === unitId && mkey(o.date) === key).map((o) => ['other', o.id]),
          ...(financeQ.data || []).filter((e) => e.unit_id === unitId && e.type === 'expense' && mkey(e.date) === key).map((e) => ['expense', e.id]),
        ];
        for (const [kind, id] of olds) {
          try {
            if (kind === 'contribution') await base44.entities.UnitContribution.delete(id);
            else if (kind === 'other') await base44.entities.OtherContribution.delete(id);
            else await base44.entities.UnitFinance.delete(id);
          } catch { /* already removed */ }
        }
      }
      const contribPayloads = validRows.map((r) => ({
        unit_id: unitId,
        manpower_id: r.manpower_id,
        amount: Number(r.amount),
        date: f.date,
        contribution_type: r.contribution_type,
        receipt_number: r.receipt_number,
      }));
      const createdContribs = contribPayloads.length > 0 ? await base44.entities.UnitContribution.bulkCreate(contribPayloads) : [];
      const createdContribIds = createdContribs.map((c) => c.id);

      let createdOtherId = null;
      if (hasOther) {
        const o = await base44.entities.OtherContribution.create({
          unit_id: unitId, contributor_name: f.other.contributor_name.trim(),
          contributed_for: f.other.contributed_for, amount: f.other.amount ? Number(f.other.amount) : null,
          date: f.other.date, notes: f.other.notes,
        });
        createdOtherId = o.id;
      }

      const expPayloads = expVals.map((v) => ({
        unit_id: unitId,
        title: 'Expenditure',
        type: 'expense',
        amount: Number(v),
        date: f.date,
        category: 'Expenditure',
      }));
      const createdExps = expPayloads.length > 0 ? await base44.entities.UnitFinance.bulkCreate(expPayloads) : [];
      const createdExpIds = createdExps.map((x) => x.id);
      toast.success('Financial data saved');
      // Reset this form's entries after saving (same behaviour as the old Save Entries).
      update(f.id, {
        rows: [],
        other: emptyOther(), exp: emptyExp(),
        savedIds: {
          contributions: [...(f.savedIds?.contributions || []), ...createdContribIds],
          others: [...(f.savedIds?.others || []), ...(createdOtherId ? [createdOtherId] : [])],
          expenses: [...(f.savedIds?.expenses || []), ...createdExpIds],
        },
      });
      qc.invalidateQueries({ queryKey: ['unitContributions'] });
      qc.invalidateQueries({ queryKey: ['otherContributions'] });
      qc.invalidateQueries({ queryKey: ['unitFinance'] });
      qc.invalidateQueries({ queryKey: ['unitRecords'] });

      // Run PDF generation and filing in the background asynchronously so Save is instant
      (async () => {
        try {
          const [c2, o2, f2] = await Promise.all([
            base44.entities.UnitContribution.list(),
            base44.entities.OtherContribution.list(),
            base44.entities.UnitFinance.list(),
          ]);
          const key = mkey(f.date);
          const cd = c2.filter((c) => c.unit_id === unitId && mkey(c.date) === key);
          const od = o2.filter((o) => o.unit_id === unitId && mkey(o.date) === key);
          const fd = f2.filter((x) => x.unit_id === unitId && x.type === 'expense' && mkey(x.date) === key);
          const fileUrl = await generateReportPdf(cd, od, fd, f.date);
          await fileMonthlyRecord(fileUrl, f.date);
          qc.invalidateQueries({ queryKey: ['unitRecords'] });
        } catch {
          // background sync warning ignored or logged
        }
      })();
    } catch {
      toast.error('Failed to save');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div>
      {/* Records view: year/month folders of saved finance entries */}
      {view === 'records' && recSession == null && (
        <div>
          <div className="mb-3 flex items-center justify-between">
            <button onClick={() => setView('forms')} className="flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-slate-900">
              <ChevronLeft size={16} /> Forms
            </button>
          </div>
          <div className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
            <div className="text-sm font-semibold text-emerald-800">Current Session {CURRENT_SESSION}</div>
            <div className="text-xs text-emerald-700">
              {financeEntries.filter((r) => r.date && getSessionForDate(r.date) === CURRENT_SESSION).length} entry(s) · Net ${financeEntries.filter((r) => r.date && getSessionForDate(r.date) === CURRENT_SESSION).reduce((s, r) => s + (Number(r.amount) || 0), 0).toLocaleString()}
            </div>
          </div>
          <h3 className="mb-3 text-sm font-semibold text-slate-700">Financial Record Folders</h3>
          {entrySessions.length === 0 ? (
            <EmptyState icon={Folder} title="No record folders" message="Saved financial entries will be filed here by month." />
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {entrySessions.map((s) => {
                const count = financeEntries.filter((r) => r.date && getSessionForDate(r.date) === s).length;
                return (
                  <button key={s} onClick={() => setRecSession(s)} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left transition-shadow hover:shadow-md">
                    <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-emerald-100 text-emerald-700"><FolderOpen size={16} /></div>
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-800">{s}</div>
                      <div className="text-xs text-slate-500">{count} entry(s)</div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {view === 'records' && recSession != null && recMonth == null && (
        <div>
          <div className="mb-3 flex items-center justify-between">
            <button onClick={() => setRecSession(null)} className="flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-slate-900">
              <ChevronLeft size={16} /> Financial Records
            </button>
          </div>
          <h3 className="mb-3 text-sm font-semibold text-slate-700">Session {recSession}</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {SESSION_MONTH_ORDER.map((idx) => {
              const m = MONTHS[idx];
              const count = entriesFor(recSession, idx).length;
              return (
                <button key={m} onClick={() => setRecMonth(idx)} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left transition-shadow hover:shadow-md">
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-amber-100 text-amber-700"><Folder size={16} /></div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-800">{m}</div>
                    <div className="text-xs text-slate-500">{count} entry(s)</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {view === 'records' && recSession != null && recMonth != null && (() => {
        const items = entriesFor(recSession, recMonth);
        const yr = sessionStartYear(recSession) + (recMonth >= 9 ? 0 : 1);
        const net = items.reduce((s, r) => s + (Number(r.amount) || 0), 0);
        return (
          <div>
            <div className="mb-3 flex items-center justify-between">
              <button onClick={() => setRecMonth(null)} className="flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-slate-900">
                <ChevronLeft size={16} /> {recSession} · {MONTHS[recMonth]}
              </button>
            </div>
            {items.length === 0 ? (
              <EmptyState icon={FileText} title={`No record in ${MONTHS[recMonth]} ${recSession}`} message="The saved monthly financial record for this month will appear here." />
            ) : (
              /* One card per month, named by the month — no names or details inside */
              <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-amber-100 text-amber-700"><FileText size={16} /></div>
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-slate-900">{MONTHS[recMonth]} {yr}</div>
                  <div className="text-xs text-slate-500">Monthly financial record · {items.length} entry(s) · Net ${net.toLocaleString()}</div>
                </div>
                <CardMenu items={[
                  { label: 'Edit', icon: <Pencil size={14} />, onClick: () => setEditMonthAsk({ sess: recSession, m: recMonth }) },
                  { label: 'Print', icon: <Printer size={14} />, onClick: () => printMonthEntries(recSession, recMonth) },
                  { label: 'Delete', icon: <Trash2 size={14} />, danger: true, onClick: () => setDelMonth({ sess: recSession, m: recMonth }) },
                ]} />
              </div>
            )}
          </div>
        );
      })()}

      {/* Forms view (default): monthly financial form cards */}
      {view === 'forms' && (
        <>
          <div className="mb-4 flex items-center justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setView('records')} className="gap-1.5"><FolderOpen size={14} /> Records</Button>
            <Button size="sm" onClick={addForm} className="gap-1.5"><Plus size={14} /> Month</Button>
          </div>

          {forms.length === 0 ? (
            <EmptyState
              icon={HandCoins}
              title="No monthly forms"
              message="Use + Month above to create a monthly financial form."
            />
          ) : (
            <div className="space-y-6">
              {forms.map((f) => (
                <MonthFormCard
                  key={f.id}
                  unitName={unitName}
                  form={f}
                  people={people}
                  saving={savingId === f.id}
                  onChange={(patch) => update(f.id, patch)}
                  onSave={saveForm}
                  onPrint={printForm}
                  onDelete={() => setDelTarget(f)}
                />
              ))}
            </div>
          )}
        </>
      )}

      <Dialog open={!!delTarget} onOpenChange={(o) => !o && setDelTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Remove form?</DialogTitle></DialogHeader>
          <p className="text-sm text-slate-500">
            {delTarget?.savedIds && ((delTarget.savedIds.contributions?.length || 0) + (delTarget.savedIds.others?.length || 0) + (delTarget.savedIds.expenses?.length || 0))
              ? 'This will also permanently delete the contributions and expenses saved from this form.'
              : 'This form has not been saved yet.'}
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDelTarget(null)}>Cancel</Button>
            <Button variant="destructive" onClick={confirmDelete}>Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editMonthAsk} onOpenChange={(o) => !o && setEditMonthAsk(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editMonthAsk ? `Edit ${MONTHS[editMonthAsk.m]} ${sessionStartYear(editMonthAsk.sess) + (editMonthAsk.m >= 9 ? 0 : 1)}` : 'Edit'}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-slate-500">The saved entries of this month will open in a monthly form. When you save, the month's existing entries are replaced.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditMonthAsk(null)}>Cancel</Button>
            <Button onClick={() => loadMonthToForm(editMonthAsk.sess, editMonthAsk.m)}>Edit</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!delMonth} onOpenChange={(o) => !o && setDelMonth(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{delMonth ? `Delete ${MONTHS[delMonth.m]} ${sessionStartYear(delMonth.sess) + (delMonth.m >= 9 ? 0 : 1)}?` : 'Delete'}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-slate-500">This permanently deletes the monthly record and all its saved entries.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDelMonth(null)}>Cancel</Button>
            <Button variant="destructive" onClick={removeMonth}>Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import PageHeader from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import {
  Building2, Palette, Moon, Sun, Monitor, Download, Upload, Info, ShieldCheck, UserCog, Trash2,
} from 'lucide-react';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { useAuth } from '@/lib/AuthContext';
import { useQueryClient } from '@tanstack/react-query';
import { applyTheme } from '@/lib/theme';
import { buildBackup, downloadBackup, normalizeBackupEntities } from '@/lib/backup';
import { restoreBackup } from '@/lib/restore';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';

export default function Settings() {
  const [orgName, setOrgName] = useState(() => localStorage.getItem('org_name') || 'My Organization');
  const [defaultLevel, setDefaultLevel] = useState(() => localStorage.getItem('default_level') || 'state');
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'light');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [sendingRequest, setSendingRequest] = useState(false);
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const qc = useQueryClient();
  const [importOpen, setImportOpen] = useState(false);
  const [importBackup, setImportBackup] = useState(null);
  const [importCounts, setImportCounts] = useState({});
  const [restoreText, setRestoreText] = useState('');
  const [restoring, setRestoring] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    localStorage.setItem('theme', theme);
    applyTheme(theme);
  }, [theme]);

  const saveGeneral = () => {
    localStorage.setItem('org_name', orgName);
    localStorage.setItem('default_level', defaultLevel);
    toast.success('Settings saved');
  };

  const exportData = async () => {
    setExporting(true);
    try {
      const backup = await buildBackup();
      downloadBackup(backup);
      toast.success('Backup downloaded');
    } catch {
      toast.error('Could not export data');
    } finally {
      setExporting(false);
    }
  };

  const handleImportFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        const entities = normalizeBackupEntities(parsed);
        const counts = {};
        let total = 0;
        for (const [name, recs] of Object.entries(entities)) {
          if (Array.isArray(recs)) { counts[name] = recs.length; total += recs.length; }
        }
        if (total === 0) { toast.error('No records found in this file'); return; }
        setImportBackup(parsed);
        setImportCounts(counts);
        setRestoreText('');
        setImportOpen(true);
      } catch {
        toast.error('Invalid file format');
      }
    };
    reader.onerror = () => toast.error('Could not read the file');
    reader.readAsText(file);
    e.target.value = '';
  };

  const confirmRestore = async () => {
    setRestoring(true);
    try {
      await restoreBackup(importBackup);
      toast.success('Data restored successfully');
      setImportOpen(false);
      setImportBackup(null);
      await qc.resetQueries();
      qc.invalidateQueries();
    } catch (e) {
      toast.error(e?.message || 'Restore failed');
    } finally {
      setRestoring(false);
    }
  };

  const requestDeletion = async () => {
    setSendingRequest(true);
    try {
      await base44.functions.invoke('requestAccountDeletion', { reason: 'Requested from Settings' });
      toast.success('Your deletion request has been sent to the administrators');
      setDeleteOpen(false);
      setConfirmText('');
    } catch {
      toast.error('Could not send the request. Please try again.');
    } finally {
      setSendingRequest(false);
    }
  };

  const themeOptions = [
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'dark', label: 'Dark', icon: Moon },
    { value: 'system', label: 'System', icon: Monitor },
  ];

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Settings" subtitle="Configure your application preferences" />

      <div className="space-y-6">
        {/* General */}
        <SettingCard icon={Building2} title="Organization">
          <div className="space-y-4">
            <div>
              <Label className="mb-1.5">Organization Name</Label>
              <Input value={orgName} onChange={(e) => setOrgName(e.target.value)} />
            </div>
            <div>
              <Label className="mb-1.5">Default Administrative Level</Label>
              <Select value={defaultLevel} onValueChange={setDefaultLevel}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="central">Central</SelectItem>
                  <SelectItem value="state">State</SelectItem>
                  <SelectItem value="zone">Zone</SelectItem>
                  <SelectItem value="unit">Unit</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button onClick={saveGeneral}>Save Changes</Button>
          </div>
        </SettingCard>

        {/* Appearance */}
        <SettingCard icon={Palette} title="Appearance">
          <Label className="mb-2">Theme</Label>
          <div className="grid grid-cols-3 gap-3">
            {themeOptions.map((opt) => (
              <button
                key={opt.value}
                onClick={() => setTheme(opt.value)}
                className={`flex flex-col items-center gap-2 rounded-xl border p-4 transition-colors ${theme === opt.value ? 'border-slate-900 bg-slate-50' : 'border-slate-200 hover:bg-slate-50'}`}
              >
                <opt.icon size={20} className={theme === opt.value ? 'text-slate-900' : 'text-slate-500'} />
                <span className={`text-sm font-medium ${theme === opt.value ? 'text-slate-900' : 'text-slate-600'}`}>{opt.label}</span>
              </button>
            ))}
          </div>
        </SettingCard>

        {/* Data */}
        <SettingCard icon={ShieldCheck} title="Data Management">
          {!isAdmin ? (
            <p className="text-sm text-slate-500">Only administrators can export or restore app data.</p>
          ) : (
            <>
              <div className="flex flex-wrap gap-3">
                <Button variant="outline" onClick={exportData} disabled={exporting} className="gap-2">
                  <Download size={15} /> {exporting ? 'Preparing…' : 'Export All Data'}
                </Button>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium hover:bg-slate-50">
                  <Upload size={15} /> Import / Restore
                  <input type="file" accept="application/json" className="hidden" onChange={handleImportFile} />
                </label>
              </div>
              <p className="mt-3 text-xs text-slate-400">
                Export downloads every record across all modules as a JSON backup file.
                Import performs a full restore — it replaces all current data with the contents of the file.
                Backup files are compatible across any version of this app.
              </p>
            </>
          )}
        </SettingCard>

        {/* Account */}
        <SettingCard icon={UserCog} title="Account">
          <div className="space-y-3">
            <p className="text-sm text-slate-600">
              Request permanent deletion of your account and all associated data. An administrator will
              review and complete the request.
            </p>
            <Button variant="destructive" onClick={() => setDeleteOpen(true)} className="gap-2">
              <Trash2 size={15} /> Delete Account
            </Button>
          </div>
        </SettingCard>

        {/* About */}
        <SettingCard icon={Info} title="About">
          <div className="space-y-1 text-sm text-slate-600">
            <div>Manpower Management System</div>
            <div className="text-slate-400">Version 1.0.0</div>
            <div className="text-slate-400">A scalable organizational manpower management platform.</div>
          </div>
        </SettingCard>
      </div>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Account</DialogTitle>
            <DialogDescription>
              This will permanently delete your account and all your data, including manpower records,
              events, contributions, and forms. This action is irreversible. Type DELETE to confirm.
            </DialogDescription>
          </DialogHeader>
          <Input
            placeholder="Type DELETE to confirm"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteOpen(false)} disabled={sendingRequest}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={confirmText !== 'DELETE' || sendingRequest}
              onClick={requestDeletion}
            >
              {sendingRequest ? 'Sending…' : 'Request Deletion'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={importOpen} onOpenChange={(o) => { setImportOpen(o); if (!o) setImportBackup(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Restore Data</DialogTitle>
            <DialogDescription>
              This will permanently replace all current data with the contents of the backup file. This action cannot be undone. Type RESTORE to confirm.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-52 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
            {Object.entries(importCounts).map(([name, count]) => (
              <div key={name} className="flex justify-between py-0.5">
                <span className="text-slate-600">{name}</span>
                <span className="font-medium text-slate-800">{count}</span>
              </div>
            ))}
          </div>
          <Input
            placeholder="Type RESTORE to confirm"
            value={restoreText}
            onChange={(e) => setRestoreText(e.target.value)}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setImportOpen(false)} disabled={restoring}>Cancel</Button>
            <Button variant="destructive" disabled={restoreText !== 'RESTORE' || restoring} onClick={confirmRestore}>
              {restoring ? 'Restoring…' : 'Restore Now'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SettingCard({ icon: Icon, title, children }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="mb-4 flex items-center gap-2">
        <div className="grid h-8 w-8 place-items-center rounded-lg bg-slate-100 text-slate-600"><Icon size={16} /></div>
        <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">{title}</h3>
      </div>
      {children}
    </div>
  );
}
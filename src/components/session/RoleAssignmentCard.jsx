import React, { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ChevronDown, ChevronRight, UserPlus, X } from 'lucide-react';
import ManpowerSearchPicker from '@/components/session/ManpowerSearchPicker';
import { nameById } from '@/hooks/useLookups';

// One collapsible role row. Collapsed → shows count of assigned manpower.
// Expanded → lists assigned members (removable) + a manpower search to assign more.
export default function RoleAssignmentCard({
  role,
  assigned,
  manpowers,
  expanded,
  onToggle,
  onAssign,
  onRemove,
  units,
  states,
  zones,
}) {
  const [adding, setAdding] = useState(false);
  const assignedIds = assigned.map((a) => a.manpower_id);

  return (
    <div className="rounded-xl border border-border bg-card">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center gap-3 px-4 py-3 text-left"
      >
        {expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        <span className="flex-1 font-medium text-foreground">{role.name}</span>
        <Badge variant="secondary">{assigned.length}</Badge>
      </button>

      {expanded && (
        <div className="border-t border-border px-4 py-3">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Role Assigned To</div>

          {assigned.length > 0 ? (
            <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {assigned.map((a) => {
                const m = manpowers.find((x) => x.id === a.manpower_id);
                return (
                  <div key={a.id} className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-foreground">{m?.full_name || 'Unknown'}</div>
                      <div className="truncate text-[11px] text-muted-foreground">
                        {[nameById(states, m?.state_id), nameById(units, m?.unit_id)].filter(Boolean).join(' · ') || '—'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemove(a)}
                      aria-label={`Remove ${m?.full_name || 'member'}`}
                      data-icon-btn
                      className="shrink-0 text-rose-600 hover:text-rose-700"
                    >
                      <X size={13} />
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="mb-3 text-sm text-muted-foreground">No manpower assigned to this role yet.</p>
          )}

          {adding ? (
            <div className="space-y-2">
              <ManpowerSearchPicker
                manpowers={manpowers}
                excludeIds={assignedIds}
                onPick={(m) => onAssign(role, m)}
                units={units}
                states={states}
                zones={zones}
              />
              <Button type="button" variant="ghost" size="sm" onClick={() => setAdding(false)}>Done</Button>
            </div>
          ) : (
            <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => setAdding(true)}>
              <UserPlus size={14} /> Assign Manpower
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
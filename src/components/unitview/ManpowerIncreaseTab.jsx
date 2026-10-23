import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import EmptyState from '@/components/EmptyState';
import { TrendingUp, ArrowRightLeft, BadgeCheck } from 'lucide-react';
import { formatDate } from '@/hooks/useLookups';
import { computeManpowerIncrease } from '@/lib/manpowerIncrease';

// Manpower Increase: every gain this unit recorded — internal transfers in,
// plus each status achieved (previous rows and the current status) — grouped
// by organization session (Oct → Sep).
export default function ManpowerIncreaseTab({ people = [], manpowerTypes = [], units = [] }) {
  const sessions = useMemo(
    () => computeManpowerIncrease(people, manpowerTypes, units),
    [people, manpowerTypes, units],
  );

  if (sessions.length === 0) {
    return (
      <EmptyState
        icon={TrendingUp}
        title="No manpower increase yet"
        message="Transfers into this unit and statuses achieved by its members will be listed here by session."
      />
    );
  }

  return (
    <div className="space-y-4">
      {sessions.map(({ session, events, counts }) => (
        <div key={session} className="rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-4 py-3">
            <h4 className="text-sm font-semibold text-slate-900">Session {session}</h4>
            <span className="text-xs text-slate-500">({events.length} increase{events.length > 1 ? 's' : ''})</span>
            <div className="ml-auto flex flex-wrap gap-1.5">
              {Object.entries(counts).map(([name, count]) => (
                <Badge key={name} variant="secondary" className="text-xs">{name}: +{count}</Badge>
              ))}
            </div>
          </div>
          <div>
            {events.map((ev, i) => (
              <div key={i} className="flex items-center gap-3 border-b border-slate-50 px-4 py-2.5 last:border-0">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-slate-100 text-sm font-semibold text-slate-500">
                  {(ev.person.full_name || '?').charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <Link to={`/manpower/${ev.person.id}`} className="truncate text-sm font-medium text-slate-900 hover:underline">
                    {ev.person.full_name}
                  </Link>
                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    {ev.kind === 'Internal Transfer' ? (
                      <><ArrowRightLeft size={12} className="text-blue-600" />
                        {ev.fromUnit ? `from ${ev.fromUnit}` : 'Internal transfer'}</>
                    ) : (
                      <><BadgeCheck size={12} className="text-emerald-600" /> Status gained</>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <Badge variant="outline" className="text-xs">{ev.typeName}</Badge>
                  <div className="mt-0.5 text-xs text-slate-400">{formatDate(ev.date)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
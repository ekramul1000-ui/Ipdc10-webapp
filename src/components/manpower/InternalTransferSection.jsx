import React from 'react';
import { ArrowRightLeft } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import DateField from '@/components/DateField';
import SearchableSelect from '@/components/SearchableSelect';

// Tick-box shown before the details: when ticked, the member is transferred
// from another unit and their details are carried over automatically instead
// of being entered manually.
export default function InternalTransferSection({
  checked, onCheckedChange,
  units, fromUnitId, onFromUnitChange,
  members, memberId, onMemberChange,
  transferDate, onTransferDateChange,
  targetUnitId,
}) {
  const sourceUnits = units.filter((u) => u.id !== targetUnitId);
  const selectedMember = members.find((m) => m.id === memberId);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-center gap-2">
        <ArrowRightLeft size={15} className="text-slate-500" />
        <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Internal Transfer</h3>
      </div>
      <div className="mt-3 flex items-center gap-2.5">
        <Checkbox
          id="internal-transfer"
          checked={checked}
          onCheckedChange={(v) => onCheckedChange(!!v)}
        />
        <label htmlFor="internal-transfer" className="cursor-pointer text-sm font-medium text-slate-700">
          This is an internal transfer
        </label>
      </div>

      {checked && (
        <div className="mt-4 space-y-4">
          <div>
            <Label className="mb-1.5 text-sm font-medium text-slate-700">Transfer From Unit</Label>
            <SearchableSelect
              options={sourceUnits.map((u) => ({ value: u.id, label: u.name }))}
              value={fromUnitId}
              onChange={onFromUnitChange}
              placeholder="Select the unit the member is coming from"
            />
          </div>
          {fromUnitId && (
            <div>
              <Label className="mb-1.5 text-sm font-medium text-slate-700">Select Member</Label>
              <SearchableSelect
                options={members.map((m) => ({ value: m.id, label: m.full_name }))}
                value={memberId}
                onChange={onMemberChange}
                placeholder="Choose the member to transfer"
              />
              {selectedMember && (
                <p className="mt-1 text-xs text-slate-400">
                  Details of {selectedMember.full_name} are loaded below — review and save to complete the transfer.
                </p>
              )}
            </div>
          )}
          <div className="max-w-xs">
            <Label className="mb-1.5 text-sm font-medium text-slate-700">Transfer Date</Label>
            <DateField value={transferDate} onChange={onTransferDateChange} />
          </div>
        </div>
      )}
    </div>
  );
}
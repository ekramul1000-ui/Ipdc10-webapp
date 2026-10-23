import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTabNavigation } from '@/lib/TabNavigationContext';
import { useAccessMode } from '@/lib/accessMode';
import { toast } from 'sonner';
import { base44 } from '@/api/base44Client';
import { Users, Layers, CalendarDays, FileBarChart, Settings as SettingsIcon } from 'lucide-react';

const TABS = [
  { key: 'manpower', label: 'Manpower', icon: Users },
  { key: 'unit', label: 'Unit', icon: Layers },
  { key: 'events', label: 'Events', icon: CalendarDays },
  { key: 'reports', label: 'Reports', icon: FileBarChart },
  { key: 'settings', label: 'Settings', icon: SettingsIcon },
];

export default function BottomTabBar() {
  const { activeTab, switchTab } = useTabNavigation();
  const menuEnabled = useAccessMode() === 'admin';
  const handleTab = (key) => {
    if (!menuEnabled && key !== 'unit') {
      toast.info('Enter the Admin PIN on the Unit page to unlock this');
      return;
    }
    switchTab(key);
  };

  const manpowerQ = useQuery({ queryKey: ['manpower'], queryFn: () => base44.entities.Manpower.list() });
  const unitQ = useQuery({ queryKey: ['units'], queryFn: () => base44.entities.Unit.list() });
  const counts = {
    manpower: manpowerQ.data?.length ?? null,
    unit: unitQ.data?.length ?? null,
  };

  return (
    <nav className="safe-bottom fixed bottom-0 left-0 right-0 z-50 flex border-t border-border bg-background/95 backdrop-blur lg:hidden">
      {TABS.map(({ key, label, icon: Icon }) => {
        const count = counts[key];
        return (
          <button
            key={key}
            type="button"
            onClick={() => handleTab(key)}
            aria-label={label}
            aria-current={activeTab === key ? 'page' : undefined}
            className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${
              activeTab === key ? 'text-tab' : 'text-muted-foreground'
            } ${!menuEnabled && key !== 'unit' ? 'opacity-40' : ''}`}
          >
            <span className="relative">
              <Icon size={20} />
              {count != null && (
                <span className="absolute top-0 -right-2.5 rounded-full bg-primary px-1.5 text-[9px] font-semibold leading-tight text-primary-foreground">
                  {count}
                </span>
              )}
            </span>
            {label}
          </button>
        );
      })}
    </nav>
  );
}
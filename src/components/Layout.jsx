import React, { useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import { useQueryClient } from '@tanstack/react-query';
import PullToRefresh from '@/components/PullToRefresh';
import BottomTabBar from '@/components/BottomTabBar';
import BrandLogo from '@/components/BrandLogo';
import { ORG_NAME, APP_NAME } from '@/lib/brand';
import {
  Users, Network, Briefcase, ListChecks, FolderTree,
  Tags, Search, FileBarChart, Settings as SettingsIcon, Menu, X,
  LogOut, ChevronDown, UserCircle, Library, Building2, Layers,
  CalendarDays, CalendarClock, LayoutDashboard, UsersRound,   ClipboardCheck, ClipboardList, MessageSquare,
  Ticket, Star, StickyNote, Mail, Settings2, Shield, KeyRound,
} from 'lucide-react';
import GenerateUnitPinDialog from '@/components/unitview/GenerateUnitPinDialog';
import AdminPinManager from '@/components/unitview/AdminPinManager';
import MenuAdminUnlock from '@/components/MenuAdminUnlock';
import { useAccessMode } from '@/lib/accessMode';

const NAV = [
  { to: '/unit-view', label: 'Unit', icon: Layers, end: true },
  { to: '/manpower', label: 'Manpower', icon: Users },
  { to: '/meetings', label: 'Meetings', icon: ClipboardList },
  { to: '/session-setup', label: 'Session Setup', icon: CalendarClock },
  { to: '/reports', label: 'Audit/Report', icon: FileBarChart },
  { to: '/organization', label: 'Organization', icon: Network },
  { to: '/library', label: 'Library', icon: Library },
  { to: '/centers', label: 'Centers', icon: Building2 },
  { to: '/roles', label: 'Roles', icon: Briefcase },
  { to: '/manpower-types', label: 'Manpower Status', icon: Tags },
  { to: '/search', label: 'Search & Filters', icon: Search },
];

const SETTINGS_SUB = [
  { to: '/settings', label: 'Settings', icon: SettingsIcon, end: true },
  { to: '/responsibilities', label: 'Responsibilities', icon: ListChecks },
  { to: '/sectors', label: 'Sectors', icon: FolderTree },
];

const EVENT_NAV = [
  { to: '/events', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/events/internal', label: 'Internal Events', icon: UsersRound },
  { to: '/events/external', label: 'External Events', icon: Users },
  { to: '/events/registrations', label: 'Registrations', icon: ClipboardCheck },
  { to: '/events/attendance', label: 'Attendance', icon: ClipboardCheck },
  { to: '/events/communication', label: 'Communication', icon: Mail },
  { to: '/events/raffle', label: 'Raffle / Lucky Draw', icon: Ticket },
  { to: '/events/feedback', label: 'Feedback', icon: Star },
  { to: '/events/notes', label: 'Event Notes', icon: StickyNote },
  { to: '/events/reports', label: 'Reports & Analytics', icon: FileBarChart },
  { to: '/events/settings', label: 'Event Settings', icon: Settings2 },
];

export default function Layout() {
  const [open, setOpen] = useState(false);
  const [eventOpen, setEventOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [generatePinOpen, setGeneratePinOpen] = useState(false);
  const { user, logout } = useAuth();
  const isAdmin = user?.role === 'admin';
  const menuEnabled = useAccessMode() === 'admin';
  const navigate = useNavigate();
  const qc = useQueryClient();

  const handleLogout = async () => {
    await logout();
    qc.clear();
    navigate('/login');
  };

  const SidebarContent = () => (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-2.5 px-5 border-b border-border">
        <BrandLogo className="h-12 w-12" />
        <div className="min-w-0">
          <div className="truncate text-[13px] font-semibold leading-tight text-foreground">{ORG_NAME}</div>
          <div className="truncate text-[11px] leading-tight text-muted-foreground">{APP_NAME}</div>
        </div>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {!menuEnabled && <MenuAdminUnlock />}
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={() => setOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                menuEnabled ? '' : 'pointer-events-none opacity-50'
              } ${
                isActive
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
              }`
            }
          >
            <item.icon className="h-4.5 w-4.5" size={18} />
            {item.label}
          </NavLink>
        ))}

        {/* Settings group */}
        <div className="pt-3">
          <button
            onClick={() => setSettingsOpen((o) => !o)}
            aria-expanded={settingsOpen}
            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-foreground hover:bg-accent ${
              menuEnabled ? '' : 'pointer-events-none opacity-50'
            }`}
          >
            <SettingsIcon size={18} className="text-foreground" />
            <span className="flex-1 text-left">Settings</span>
            <ChevronDown size={16} className={`transition-transform ${settingsOpen ? 'rotate-180' : ''}`} />
          </button>
          {settingsOpen && (
            <div className="mt-1 space-y-0.5 pl-2">
              {SETTINGS_SUB.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors ${
                      menuEnabled ? '' : 'pointer-events-none opacity-50'
                    } ${
                      isActive ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                    }`
                  }
                >
                  <item.icon size={15} />
                  {item.label}
                </NavLink>
              ))}
            </div>
          )}
        </div>

        {/* Event Management group */}
        <div className="pt-3">
          <button
            onClick={() => setEventOpen((o) => !o)}
            aria-expanded={eventOpen}
            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-foreground hover:bg-accent ${
              menuEnabled ? '' : 'pointer-events-none opacity-50'
            }`}
          >
            <CalendarDays size={18} className="text-foreground" />
            <span className="flex-1 text-left">Event Management</span>
            <ChevronDown size={16} className={`transition-transform ${eventOpen ? 'rotate-180' : ''}`} />
          </button>
          {eventOpen && (
            <div className="mt-1 space-y-0.5 pl-2">
              {EVENT_NAV.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors ${
                      menuEnabled ? '' : 'pointer-events-none opacity-50'
                    } ${
                      isActive ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                    }`
                  }
                >
                  <item.icon size={15} />
                  {item.label}
                </NavLink>
              ))}
            </div>
          )}
        </div>

        {/* Admin group (admin only) */}
        {(isAdmin || menuEnabled) && (
          <div className="pt-3">
            <div className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-foreground">
              <Shield size={18} className="text-foreground" />
              Admin
            </div>
            <div className="mt-1 space-y-0.5 pl-2">
              <button
                onClick={() => { setGeneratePinOpen(true); setOpen(false); }}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground ${
                  menuEnabled ? '' : 'pointer-events-none opacity-50'
                }`}
              >
                <KeyRound size={15} />
                Generate Unit PIN
              </button>
              <AdminPinManager disabled={!menuEnabled} />
            </div>
          </div>
        )}
      </nav>
      <div className="border-t border-border p-3">
        <div className="flex items-center gap-3 rounded-lg px-2 py-2">
          <div className="grid h-9 w-9 place-items-center rounded-full bg-muted text-foreground">
            <UserCircle size={20} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium text-foreground">{user?.full_name || user?.email || 'User'}</div>
            <div className="truncate text-[11px] capitalize text-muted-foreground">{user?.role || ''}</div>
          </div>
          <button
            onClick={handleLogout}
            aria-label="Sign out"
            className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-accent-foreground"
            title="Sign out"
          >
            <LogOut size={18} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-border bg-background lg:block">
        <SidebarContent />
      </aside>

      {/* Mobile sidebar */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64 bg-background shadow-xl">
            <SidebarContent />
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        {/* Top bar (mobile) */}
        <header className="safe-top sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-border bg-background/80 px-4 backdrop-blur lg:hidden">
          <button onClick={() => setOpen(true)} aria-label="Open menu" className="rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-accent-foreground">
            <Menu size={20} />
          </button>
          <BrandLogo className="h-10 w-10 rounded-md" />
          <div className="min-w-0">
            <div className="truncate text-[13px] font-semibold leading-tight text-foreground">{ORG_NAME}</div>
            <div className="truncate text-[11px] leading-tight text-muted-foreground">{APP_NAME}</div>
          </div>
        </header>
        <main className="overscroll-contain p-4 pb-24 sm:p-6 sm:pb-24 lg:p-8">
          <PullToRefresh onRefresh={async () => { await qc.invalidateQueries(); }}>
            <Outlet />
          </PullToRefresh>
        </main>
      </div>

      <BottomTabBar />

      {(isAdmin || menuEnabled) && (
        <GenerateUnitPinDialog open={generatePinOpen} onOpenChange={setGeneratePinOpen} />
      )}
    </div>
  );
}
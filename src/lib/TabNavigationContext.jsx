import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

const TAB_ROOTS = {
  manpower: '/manpower',
  unit: '/unit-view',
  events: '/events',
  reports: '/reports',
  settings: '/settings',
};

function tabForPath(pathname) {
  if (pathname.startsWith('/manpower')) return 'manpower';
  if (pathname.startsWith('/unit-view')) return 'unit';
  if (pathname.startsWith('/events')) return 'events';
  if (pathname.startsWith('/reports')) return 'reports';
  if (pathname.startsWith('/settings')) return 'settings';
  return null;
}

const TabNavigationContext = createContext(null);

export function TabNavigationProvider({ children }) {
  const location = useLocation();
  const navigate = useNavigate();
  // One history stack per bottom tab, seeded with each tab's root route.
  const stacks = useRef(
    Object.fromEntries(Object.entries(TAB_ROOTS).map(([tab, root]) => [tab, [root]]))
  );
  const [activeTab, setActiveTab] = useState('unit');

  useEffect(() => {
    const tab = tabForPath(location.pathname);
    if (!tab) return;
    const stack = stacks.current[tab];
    if (tab !== activeTab) {
      // Tab switch (via tab bar, sidebar or browser back to another tab).
      setActiveTab(tab);
      if (stack[stack.length - 1] !== location.pathname) stack.push(location.pathname);
    } else if (stack.length > 1 && stack[stack.length - 2] === location.pathname) {
      stack.pop(); // browser back within the tab
    } else if (stack[stack.length - 1] !== location.pathname) {
      stack.push(location.pathname);
    }
  }, [location.pathname, activeTab]);

  const switchTab = (tab) => {
    if (!TAB_ROOTS[tab]) return;
    if (tab === activeTab) {
      // Re-tapping the active tab resets that tab's stack to its root.
      stacks.current[tab] = [TAB_ROOTS[tab]];
      navigate(TAB_ROOTS[tab]);
    } else {
      // Restore the tab's last visited route.
      const stack = stacks.current[tab];
      navigate(stack[stack.length - 1]);
    }
  };

  const value = useMemo(() => ({ activeTab, switchTab }), [activeTab]);
  return <TabNavigationContext.Provider value={value}>{children}</TabNavigationContext.Provider>;
}

export function useTabNavigation() {
  return useContext(TabNavigationContext);
}
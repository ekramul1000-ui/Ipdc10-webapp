import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  Select as DesktopSelect, SelectTrigger as DesktopSelectTrigger, SelectValue as DesktopSelectValue,
  SelectContent as DesktopSelectContent, SelectItem as DesktopSelectItem,
} from '@/components/ui/select';
import { Drawer, DrawerContent, DrawerTitle } from '@/components/ui/drawer';
import { useIsMobile } from '@/hooks/use-mobile';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

// Drop-in replacement for the Radix Select: identical popover behavior on desktop,
// a native-feeling bottom sheet (vaul Drawer) on mobile. Exposes the same compound
// API (Select, SelectTrigger, SelectValue, SelectContent, SelectItem) so existing
// usage only needs the import path changed.
const MobileSelectContext = createContext(null);

export function Select({ value, onValueChange, disabled, children, ...props }) {
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState({});

  const register = (val, label) => {
    if (val == null || val === '') return;
    setOptions((prev) => (prev[val] === label ? prev : { ...prev, [val]: label }));
  };

  if (!isMobile) {
    return (
      <DesktopSelect value={value} onValueChange={onValueChange} disabled={disabled} {...props}>
        {children}
      </DesktopSelect>
    );
  }

  return (
    <MobileSelectContext.Provider value={{ value, onValueChange, disabled, open, setOpen, options, register }}>
      {children}
    </MobileSelectContext.Provider>
  );
}

export function SelectTrigger({ className, children, ...props }) {
  const ctx = useContext(MobileSelectContext);
  if (!ctx) return <DesktopSelectTrigger className={className} {...props}>{children}</DesktopSelectTrigger>;
  return (
    <button
      type="button"
      disabled={ctx.disabled}
      onClick={() => ctx.setOpen(true)}
      className={cn(
        'flex h-9 w-full items-center justify-between gap-2 whitespace-nowrap rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm ring-offset-background focus:outline-none focus:ring-1 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50 [&>span]:line-clamp-1 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
        className
      )}
      {...props}
    >
      {children}
      <ChevronDown className="h-4 w-4 opacity-50" />
    </button>
  );
}

export function SelectValue({ placeholder, children, ...props }) {
  const ctx = useContext(MobileSelectContext);
  if (!ctx) return <DesktopSelectValue placeholder={placeholder} {...props}>{children}</DesktopSelectValue>;
  const label = ctx.value != null && ctx.value !== '' ? ctx.options[ctx.value] : undefined;
  return <span className={cn('truncate', !label && 'text-muted-foreground')}>{label || placeholder || ''}</span>;
}

export function SelectContent({ children, ...props }) {
  const ctx = useContext(MobileSelectContext);
  if (!ctx) return <DesktopSelectContent {...props}>{children}</DesktopSelectContent>;
  return (
    <>
      {/* Always-mounted hidden pass so the trigger can resolve the selected label before opening */}
      <div className="hidden" aria-hidden="true">{children}</div>
      <Drawer open={ctx.open} onOpenChange={ctx.setOpen}>
        <DrawerContent aria-describedby={undefined} className="safe-bottom">
          <DrawerTitle className="sr-only">Select an option</DrawerTitle>
          <div className="max-h-[65vh] overflow-y-auto px-3 pb-6 pt-1">{children}</div>
        </DrawerContent>
      </Drawer>
    </>
  );
}

export function SelectItem({ value, children, ...props }) {
  const ctx = useContext(MobileSelectContext);
  const label = React.Children.toArray(children)
    .map((c) => (typeof c === 'string' || typeof c === 'number' ? String(c) : ''))
    .join('');
  useEffect(() => {
    ctx?.register(value, label);
  }, [value, label]);
  if (!ctx) return <DesktopSelectItem value={value} {...props}>{children}</DesktopSelectItem>;
  const selected = ctx.value === value;
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      onClick={() => { ctx.onValueChange(value); ctx.setOpen(false); }}
      className={cn(
        'flex min-h-[44px] w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors',
        selected ? 'bg-accent font-medium text-accent-foreground' : 'text-foreground hover:bg-accent'
      )}
    >
      <span className="truncate">{children}</span>
      {selected && <Check className="h-4 w-4 shrink-0" />}
    </button>
  );
}
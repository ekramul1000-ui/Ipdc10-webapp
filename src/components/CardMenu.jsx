import React from 'react';
import { MoreVertical } from 'lucide-react';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';

/**
 * Compact three-dot dropdown for card/list-row actions.
 * `items`: [{ label, icon, danger?, onClick }]
 */
export default function CardMenu({ items = [], align = 'end', className = '' }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" data-icon-btn className={className} aria-label="More actions">
          <MoreVertical size={16} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align}>
        {items.filter(Boolean).map((it, i) => (
          <DropdownMenuItem
            key={i}
            onClick={it.onClick}
            className={`gap-2 ${it.danger ? 'text-rose-600 focus:text-rose-600' : ''}`}
          >
            {it.icon}
            <span>{it.label}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
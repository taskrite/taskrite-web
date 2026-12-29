import React from 'react';
import { PriorityBars } from '@/components/ui/PriorityBars';

/** Priority glyph shared by the queue table and list (same mark as the task board). */
function SupportPriorityIcon({ priority }: { priority: string }) {
  return <PriorityBars priority={priority} />;
}

export function SupportPriority({ priority, label }: { priority: string; label: string }) {
  return (
    <span className="support-priority" data-priority={priority}>
      <SupportPriorityIcon priority={priority} />
      <span>{label}</span>
    </span>
  );
}

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toLocaleUpperCase() || '?';
}

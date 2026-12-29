import React from 'react';

// TaskRite's own priority mark: signal-strength bars (1 low, 2 medium, 3 high; critical = 3 bars in the
// danger colour plus a dot). Deliberately not arrows/chevrons, so the product keeps its own visual identity.
const LEVEL: Record<string, number> = { low: 1, medium: 2, high: 3, critical: 3, urgent: 3 };
const BARS = [
  { x: 1.5, height: 5 },
  { x: 6, height: 8 },
  { x: 10.5, height: 11 },
];

export function PriorityBars({ priority, size = 14 }: { priority: string; size?: number }) {
  const level = LEVEL[priority] ?? 2;
  return (
    <svg
      className="tr-priority-bars"
      data-priority={priority}
      aria-hidden="true"
      viewBox="0 0 16 16"
      width={size}
      height={size}
    >
      {BARS.map((bar, index) => (
        <rect
          key={bar.x}
          x={bar.x}
          y={14 - bar.height}
          width="3.5"
          height={bar.height}
          rx="1"
          fill="currentColor"
          opacity={index < level ? 1 : 0.22}
        />
      ))}
      {priority === 'critical' || priority === 'urgent' ? (
        <circle cx="14.5" cy="2" r="1.5" fill="currentColor" />
      ) : null}
    </svg>
  );
}

import React from 'react';

// One outline icon set for the navigation: 24px grid, 1.8px stroke, round caps and joins.
const rr = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 -${r} ${r}h-${w - 2 * r}a${r} ${r} 0 0 1 -${r} -${r}v-${h - 2 * r}a${r} ${r} 0 0 1 ${r} -${r}z`;
const ci = (cx: number, cy: number, r: number) =>
  `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 -${2 * r} 0z`;

const paths = {
  dash: rr(3, 3, 7, 9, 1.5) + rr(14, 3, 7, 5, 1.5) + rr(14, 12, 7, 9, 1.5) + rr(3, 16, 7, 5, 1.5),
  kanban: rr(3, 3, 18, 18, 2.5) + 'M8 7v7M12 7v4M16 7v9',
  layers:
    'M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83zM2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17',
  send: 'M16 16l2 2 4-4M21 10V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l2-1.14M7.5 4.27l9 5.15M3.29 7 12 12l8.71-5M12 22V12',
  chat: 'M14 9a2 2 0 0 1-2 2H6l-4 4V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2zM18 9h2a2 2 0 0 1 2 2v11l-4-4h-6a2 2 0 0 1-2-2v-1',
  calendar: rr(3, 4, 18, 18, 2) + 'M16 2v4M8 2v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01',
  ticket:
    'M3 11h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5a9 9 0 0 1 18 0v5a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3M21 16v2a4 4 0 0 1-4 4h-5',
  report: rr(4, 2, 16, 20, 2) + 'M8 7h8M8 11h8M8 15h5',
  clock: 'M10 2h4M12 14l3-3' + ci(12, 14, 8),
  check: 'M3 17l2 2 4-4M3 7l2 2 4-4M13 6h8M13 12h8M13 18h8',
  merge: ci(18, 18, 3) + ci(6, 6, 3) + 'M6 21V9a9 9 0 0 0 9 9',
  box:
    rr(14, 3, 7, 7, 1) + 'M10 21V8a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5a1 1 0 0 0-1-1H3',
  card: rr(2, 5, 20, 14, 2) + 'M2 10h20M6 15h4',
  tree:
    rr(16, 16, 6, 6, 1) + rr(2, 16, 6, 6, 1) + rr(9, 2, 6, 6, 1) + 'M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3M12 12V8',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75' + ci(9, 7, 4),
};

const navigationIcons = {
  dashboard: paths.dash,
  taskManagement: paths.kanban,
  taskBacklog: paths.layers,
  deliveryControl: paths.send,
  calendar: paths.calendar,
  clockwork: paths.clock,
  todos: paths.check,
  supportRequests: paths.ticket,
  customerTicketReporting: paths.report,
  gitlab: paths.merge,
  groupChat: paths.chat,
  productManagement: paths.box,
  billing: paths.card,
  departments: paths.tree,
  systemUserManagement: paths.users,
};

export function SidebarIcon({ name }: { name: keyof typeof navigationIcons }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={20}
      height={20}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={navigationIcons[name]} />
    </svg>
  );
}

/** Theme switch: a half-filled circle (contrast) reads as "appearance" in either theme, unlike sun/moon. */
export function ThemeToggleIcon({ filled = 'half' }: { theme?: 'light' | 'dark'; filled?: 'none' | 'half' }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={18}
      height={18}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
    >
      <circle cx="12" cy="12" r="8.5" />
      {filled === 'half' && <path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" stroke="none" />}
    </svg>
  );
}

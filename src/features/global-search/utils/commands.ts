import { translateFor } from '@/i18n';
import type React from 'react';
import type { SidebarIcon } from '@/components/icons/SidebarIcon';
import { createTicketHref } from '@/features/support-tickets/utils/createTicketIntent';
import { createTaskHref } from '@/features/task-management/utils/editor/createTaskIntent';

// Command-center actions and the keyboard shortcuts that trigger them. Pure logic: the palette and
// the global key listener only render or run what these functions decide. Every command is a link to
// a screen that re-checks access; nothing here grants a permission.

export type PaletteIcon = React.ComponentProps<typeof SidebarIcon>['name'];
export type PaletteCommand = {
  id: string;
  label: string;
  hint: string;
  keywords: string[];
  icon: PaletteIcon;
  href: string;
};
export type NavigationTarget = { label: string; path: string; icon: PaletteIcon };

type CommandContext = {
  tr: boolean;
  productId: number | null;
  canCreateTask: boolean;
  canCreateTicket: boolean;
  workItems: readonly NavigationTarget[];
  labelFor: (label: string) => string;
};

// Extra words people type for a screen, beyond its own label.
const NAVIGATION_KEYWORDS: Record<string, string[]> = {
  '/': ['dashboard', 'pano', 'ana sayfa', 'home', 'özet'],
  '/crm/chat': ['chat', 'sohbet', 'mesaj', 'message', 'grup'],
  '/crm/task-management': ['task', 'görev', 'board', 'kanban', 'sprint', 'pano'],
  '/crm/task-backlog': ['backlog', 'sprint', 'planlama', 'planning', 'iş listesi'],
  '/crm/calendar': ['takvim', 'calendar', 'toplantı', 'meeting', 'etkinlik'],
  '/crm/support-tickets': ['ticket', 'destek', 'talep', 'support', 'request'],
  '/crm/todos': ['todo', 'yapılacak', 'liste'],
  '/crm/delivery-control': ['teslimat', 'delivery', 'takip', 'follow-up'],
  '/crm/clockwork': ['zaman', 'time', 'clockwork', 'mesai'],
  '/crm/gitlab': ['gitlab', 'git', 'branch', 'merge request', 'mr'],
};

const CALENDAR_PATH = '/crm/calendar';

export function buildCommands(context: CommandContext): PaletteCommand[] {
  const { tr, productId, canCreateTask, canCreateTicket, workItems, labelFor } = context;
  const commands: PaletteCommand[] = [];
  if (canCreateTask && productId)
    commands.push({
      id: 'create-task',
      icon: 'taskManagement',
      href: createTaskHref(productId),
      label: translateFor(tr, 'ui.commands.createTask'),
      hint: translateFor(tr, 'ui.commands.shortcutC'),
      keywords: ['yeni', 'oluştur', 'görev', 'ekle', 'new', 'create', 'task', 'add'],
    });
  if (canCreateTicket && productId)
    commands.push({
      id: 'create-ticket',
      icon: 'supportRequests',
      href: createTicketHref(productId),
      label: translateFor(tr, 'ui.commands.createSupportRequest'),
      hint: translateFor(tr, 'ui.commands.requestHelpDepartment'),
      keywords: ['yeni', 'oluştur', 'destek', 'talep', 'ticket', 'new', 'create', 'support', 'request'],
    });
  if (workItems.some(item => item.path === CALENDAR_PATH))
    commands.push({
      id: 'create-event',
      icon: 'calendar',
      href: `${CALENDAR_PATH}?newEvent=1`,
      label: translateFor(tr, 'ui.commands.scheduleMeetingEvent'),
      hint: translateFor(tr, 'ui.commands.newCalendarEvent'),
      keywords: [
        'toplantı',
        'etkinlik',
        'planla',
        'takvim',
        'davet',
        'meeting',
        'event',
        'schedule',
        'calendar',
        'invite',
      ],
    });
  for (const item of workItems)
    commands.push({
      id: `go-${item.path}`,
      icon: item.icon,
      href: item.path,
      label: tr ? `Git: ${labelFor(item.label)}` : `Go to ${labelFor(item.label)}`,
      hint: shortcutHint(item.path, tr),
      keywords: [
        labelFor(item.label),
        ...(NAVIGATION_KEYWORDS[item.path] ?? []),
        translateFor(tr, 'ui.commands.go'),
        'aç',
        'open',
      ],
    });
  return commands;
}

const fold = (value: string) => value.toLocaleLowerCase('tr').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i');

// Every typed word must prefix a word of the label or a keyword; label prefix matches rank first.
export function matchCommands(commands: readonly PaletteCommand[], query: string, limit = 5): PaletteCommand[] {
  const terms = fold(query).split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  const scored: Array<{ command: PaletteCommand; score: number; order: number }> = [];
  commands.forEach((command, order) => {
    const labelWords = fold(command.label)
      .split(/[\s:]+/)
      .filter(Boolean);
    const words = [...labelWords, ...command.keywords.flatMap(keyword => fold(keyword).split(/\s+/))];
    let score = 0;
    for (const term of terms) {
      if (labelWords.some(word => word.startsWith(term))) score += 2;
      else if (words.some(word => word.startsWith(term))) score += 1;
      else return;
    }
    scored.push({ command, score, order });
  });
  return scored
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .slice(0, limit)
    .map(entry => entry.command);
}

// "g" then a letter navigates (Linear style); "c" creates a task; "?" lists the shortcuts.
export const GO_SHORTCUTS: ReadonlyArray<{ key: string; path: string }> = [
  { key: 'd', path: '/' },
  { key: 't', path: '/crm/task-management' },
  { key: 'b', path: '/crm/task-backlog' },
  { key: 'c', path: '/crm/chat' },
  { key: 'k', path: CALENDAR_PATH },
  { key: 's', path: '/crm/support-tickets' },
  { key: 'o', path: '/crm/todos' },
];
export const SEQUENCE_TIMEOUT_MS = 1200;

function shortcutHint(path: string, tr: boolean) {
  const shortcut = GO_SHORTCUTS.find(entry => entry.path === path);
  return shortcut ? `${translateFor(tr, 'ui.commands.shortcut')}: G ${shortcut.key.toUpperCase()}` : '';
}

type ShortcutAction =
  { type: 'navigate'; path: string } | { type: 'create-task' } | { type: 'help' } | { type: 'pending' } | null;

export type ShortcutKey = {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  editable: boolean;
  dialogOpen: boolean;
  repeat: boolean;
};

// Returns what a key press means given whether "g" was pressed just before. "pending" = wait for the 2nd key.
export function resolveShortcut(
  event: ShortcutKey,
  awaitingGo: boolean,
  allowedPaths: ReadonlySet<string>,
): ShortcutAction {
  if (event.ctrlKey || event.metaKey || event.altKey || event.editable || event.dialogOpen || event.repeat) return null;
  const key = event.key.toLowerCase();
  if (awaitingGo) {
    const target = GO_SHORTCUTS.find(entry => entry.key === key);
    return target && allowedPaths.has(target.path) ? { type: 'navigate', path: target.path } : null;
  }
  if (key === 'g') return { type: 'pending' };
  if (key === 'c') return { type: 'create-task' };
  if (event.key === '?') return { type: 'help' };
  return null;
}

export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.getAttribute('role') === 'textbox';
}

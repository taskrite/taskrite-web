import {
  buildCommands,
  isEditableTarget,
  matchCommands,
  resolveShortcut,
  type NavigationTarget,
  type ShortcutKey,
} from '../commands';

const targets: NavigationTarget[] = [
  { label: 'dashboard', path: '/', icon: 'dashboard' },
  { label: 'taskBacklog', path: '/crm/task-backlog', icon: 'taskBacklog' },
  { label: 'calendar', path: '/crm/calendar', icon: 'calendar' },
];
const labels: Record<string, string> = { dashboard: 'Dashboard', taskBacklog: 'Backlog', calendar: 'Takvim' };
const build = (overrides: Partial<Parameters<typeof buildCommands>[0]> = {}) =>
  buildCommands({
    tr: true,
    productId: 7,
    canCreateTask: true,
    canCreateTicket: true,
    workItems: targets,
    labelFor: label => labels[label],
    ...overrides,
  });
const key = (value: string, extra: Partial<ShortcutKey> = {}): ShortcutKey => ({
  key: value,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  editable: false,
  dialogOpen: false,
  repeat: false,
  ...extra,
});
const allowed = new Set(targets.map(target => target.path));

describe('command center commands', () => {
  test('creation commands follow permissions and the selected project', () => {
    expect(build().map(command => command.id)).toEqual([
      'create-task',
      'create-ticket',
      'create-event',
      'go-/',
      'go-/crm/task-backlog',
      'go-/crm/calendar',
    ]);
    expect(build({ canCreateTask: false }).some(command => command.id === 'create-task')).toBe(false);
    expect(
      build({ productId: null })
        .filter(command => command.id.startsWith('create-'))
        .map(command => command.id),
    ).toEqual(['create-event']);
    expect(
      build({ workItems: targets.filter(target => target.path !== '/crm/calendar') }).some(
        command => command.id === 'create-event',
      ),
    ).toBe(false);
    expect(build()[0].href).toBe('/crm/task-management?newTask=1&createProductId=7');
  });

  test('matching is accent- and case-insensitive and ranks label matches first', () => {
    const commands = build();
    expect(matchCommands(commands, 'toplanti')[0].id).toBe('create-event');
    expect(matchCommands(commands, 'GÖREV')[0].id).toBe('create-task');
    expect(matchCommands(commands, 'sprint').map(command => command.id)).toEqual(['go-/crm/task-backlog']);
    expect(matchCommands(commands, 'yeni gör').map(command => command.id)).toEqual(['create-task']);
    expect(matchCommands(commands, 'zzz')).toEqual([]);
    expect(matchCommands(commands, '   ')).toEqual([]);
    expect(matchCommands(commands, 'git', 2)).toHaveLength(2);
  });
});

describe('keyboard shortcuts', () => {
  test('g + letter navigates only to visible screens', () => {
    expect(resolveShortcut(key('g'), false, allowed)).toEqual({ type: 'pending' });
    expect(resolveShortcut(key('b'), true, allowed)).toEqual({ type: 'navigate', path: '/crm/task-backlog' });
    expect(resolveShortcut(key('t'), true, allowed)).toBeNull(); // task management not visible here
    expect(resolveShortcut(key('b'), false, allowed)).toBeNull();
  });

  test('c creates a task and ? opens help', () => {
    expect(resolveShortcut(key('c'), false, allowed)).toEqual({ type: 'create-task' });
    expect(resolveShortcut(key('C'), false, allowed)).toEqual({ type: 'create-task' });
    expect(resolveShortcut(key('?'), false, allowed)).toEqual({ type: 'help' });
  });

  test('never fires while typing, with modifiers, in dialogs or on key repeat', () => {
    for (const extra of [
      { editable: true },
      { ctrlKey: true },
      { metaKey: true },
      { altKey: true },
      { dialogOpen: true },
      { repeat: true },
    ])
      expect(resolveShortcut(key('c', extra), false, allowed)).toBeNull();
  });

  test('editable targets are recognized', () => {
    const input = document.createElement('input');
    const div = document.createElement('div');
    const editor = document.createElement('div');
    editor.setAttribute('role', 'textbox');
    expect(isEditableTarget(input)).toBe(true);
    expect(isEditableTarget(editor)).toBe(true);
    expect(isEditableTarget(div)).toBe(false);
    expect(isEditableTarget(null)).toBe(false);
  });
});

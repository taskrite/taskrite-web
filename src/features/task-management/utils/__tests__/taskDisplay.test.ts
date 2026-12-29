import {
  calculateHours,
  buildDisplayName,
  buildTeamWorkloadInsights,
  COLUMN_ICON_OPTIONS,
  normalizeColumnIcon,
  countOpenOverdueTasks,
  extractDateOnly,
  formatDateSafe,
  formatHistoryFieldLabel,
  formatHistoryValue,
  getColumnColorOption,
  getColumnColorOptions,
  formatPickerDate,
  formatTime,
  getColumnStatusLabel,
  getSubtaskCompletionStats,
  getAvatarColorClass,
  getAvatarInitials,
  getSafeDisplayName,
  isColumnDoneLike,
  isTaskOverdue,
  parseTaskIdParam,
  parsePickerDate,
  sanitizeDescriptionForPreview,
} from '../taskDisplay';
import type { ProductColumn, ProjectUserOption, Task } from '../../types';

describe('task-management utils', () => {
  it('guards blank display names', () => {
    expect(getSafeDisplayName(undefined, 'Fallback')).toBe('Fallback');
    expect(getSafeDisplayName('   ', 'Fallback')).toBe('Fallback');
  });

  it('creates safe initials', () => {
    expect(getAvatarInitials('Ada Lovelace')).toBe('AL');
    expect(getAvatarInitials(undefined, '?')).toBe('?');
  });

  it('returns stable avatar colors', () => {
    const palette = ['a', 'b', 'c'];
    expect(getAvatarColorClass('Ada', palette)).toBe(getAvatarColorClass('Ada', palette));
  });

  it('formats and parses dates safely', () => {
    expect(formatDateSafe('2026-03-29T10:30:00')).toBe('29.03.2026');
    expect(formatPickerDate(new Date('2026-03-29T00:00:00'))).toBe('2026-03-29');
    expect(parsePickerDate('2026-03-29')).not.toBeNull();
    expect(extractDateOnly('2026-03-29T10:30:00')).toBe('2026-03-29');
  });

  it('calculates and formats durations', () => {
    expect(calculateHours('09:00', '10:30')).toBe(1.5);
    expect(formatTime(1.5)).toBe('1sa 30dk');
  });

  it('keeps time-entry duration units explicit across edge cases', () => {
    expect(calculateHours('09:00:00', '09:00:01')).toBeCloseTo(1 / 3600);
    expect(formatTime(calculateHours('09:00:00', '09:00:01'))).toBe('1sn');
    expect(calculateHours('09:00', '09:01')).toBeCloseTo(1 / 60);
    expect(formatTime(calculateHours('09:00', '09:01'))).toBe('1dk');
    expect(calculateHours('09:00', '10:00')).toBe(1);
    expect(formatTime(calculateHours('09:00', '10:00'))).toBe('1sa');
    expect(formatTime(calculateHours('09:00', '12:30'))).toBe('3sa 30dk');
    expect(formatTime(calculateHours('23:30', '00:15'))).toBe('45dk');
    expect(formatTime(calculateHours('23:30:30', '00:30:30'))).toBe('1sa');
    expect(calculateHours('bad', '10:00')).toBe(0);
  });

  it('parses direct and suffixed task ids', () => {
    expect(parseTaskIdParam('42')).toBe(42);
    expect(parseTaskIdParam('TASK-42')).toBe(42);
    expect(parseTaskIdParam('TASK')).toBeNull();
  });

  it('builds display names from common backend shapes', () => {
    expect(buildDisplayName({ name: 'Ada', surname: 'Lovelace' })).toBe('Ada Lovelace');
    expect(buildDisplayName({ DisplayName: 'Grace Hopper' })).toBe('Grace Hopper');
    expect(buildDisplayName({ Code: 'agent-1' })).toBe('agent-1');
  });

  it('formats task board labels and history values', () => {
    expect(getColumnStatusLabel('done', 'tr')).toBe('Tamamlandı');
    expect(getColumnStatusLabel('inprogress', 'en')).toBe('In progress');
    expect(formatHistoryFieldLabel('Task.Assignee', 'tr')).toBe('Sorumlu');
    expect(formatHistoryFieldLabel('custom_field', 'en')).toBe('custom field');
    expect(formatHistoryValue('ready-to-deploy', 'en')).toBe('Ready to deploy');
    expect(formatHistoryValue('false', 'tr')).toBe('Hayır');
  });

  it('sanitizes code blocks in description previews', () => {
    expect(sanitizeDescriptionForPreview('Before\n```ts\nconst x = 1;\n```\nAfter')).toBe('Before\n [Kod]\nAfter');
    expect(sanitizeDescriptionForPreview('**Bold** _italic_ [link](https://example.com) <b>html</b>')).toBe(
      'Bold italic link html',
    );
  });

  it('drops list bullets and checklist boxes from previews', () => {
    expect(
      sanitizeDescriptionForPreview('**Kabul kriterleri**\n- [ ] Giriş yapılabilmeli\n- [x] Hata mesajı\n1. Adım'),
    ).toBe('Kabul kriterleri\nGiriş yapılabilmeli\nHata mesajı\nAdım');
  });

  it('detects completed workflow columns from common cues', () => {
    expect(isColumnDoneLike({ status: 'done' })).toBe(true);
    expect(isColumnDoneLike({ columnLabel: 'Production' })).toBe(true);
    expect(isColumnDoneLike({ icon: 'check' })).toBe(true);
    expect(isColumnDoneLike({ color: 'emerald' })).toBe(true);
    expect(isColumnDoneLike({ status: 'review', color: 'yellow' })).toBe(false);
    // The saved workflow status wins over the green color or check icon cues.
    expect(isColumnDoneLike({ status: 'todo', color: 'green', icon: 'check' })).toBe(false);
  });

  it('counts only overdue tasks that are not in done-like columns', () => {
    const columns = [
      { id: 1, status: 'todo' },
      { id: 2, status: 'done' },
      { id: 3, columnLabel: 'Production' },
    ];

    const tasks = [
      { dueDate: '2026-03-01', productColumnId: 1 },
      { dueDate: '2026-03-05T12:00:00', productColumnId: 1 },
      { dueDate: '2026-03-01', productColumnId: 2 },
      { dueDate: '2026-03-01', productColumnId: 3 },
      { dueDate: '2026-03-10', productColumnId: 1 },
      { dueDate: null, productColumnId: 1 },
    ];

    expect(countOpenOverdueTasks(tasks, columns, '2026-03-06')).toBe(2);
  });

  it('detects overdue tasks only when their workflow column is open', () => {
    expect(isTaskOverdue({ dueDate: '2026-03-01' }, { status: 'todo' }, '2026-03-06')).toBe(true);
    expect(isTaskOverdue({ dueDate: '2026-03-01' }, { status: 'done' }, '2026-03-06')).toBe(false);
    expect(isTaskOverdue({ dueDate: '2026-03-06' }, { status: 'todo' }, '2026-03-06')).toBe(false);
    expect(isTaskOverdue({ dueDate: '' }, { status: 'todo' }, '2026-03-06')).toBe(false);
  });

  it('summarizes subtask completion without leaking UI math into pages', () => {
    expect(getSubtaskCompletionStats([{ isCompleted: true }, { isCompleted: false }, { isCompleted: true }])).toEqual({
      completed: 2,
      remaining: 1,
      percent: 67,
    });
    expect(getSubtaskCompletionStats([])).toEqual({ completed: 0, remaining: 0, percent: 0 });
  });

  it('builds sorted team workload insights from open assigned tasks', () => {
    const columns = [
      {
        id: 1,
        status: 'todo',
        columnName: 'todo',
        columnLabel: 'Todo',
        icon: '',
        color: '',
        productId: 1,
        columnOrder: 1,
        isDefault: true,
      },
      {
        id: 2,
        status: 'done',
        columnName: 'done',
        columnLabel: 'Done',
        icon: '',
        color: '',
        productId: 1,
        columnOrder: 2,
        isDefault: false,
      },
    ] satisfies ProductColumn[];
    const users = [
      { userId: 1, principalId: 1, name: 'Ada', type: 'USER' },
      { userId: 2, principalId: 2, name: 'Grace', type: 'USER' },
    ] satisfies ProjectUserOption[];
    const baseTask = {
      productId: 1,
      title: 'Task',
      description: '',
      status: 'todo',
      priority: 'low',
      assignee: '',
      dueDate: '',
      createdAt: '',
      tags: '',
      comments: [],
      attachments: [],
    } satisfies Omit<Task, 'id'>;
    const tasks = [
      {
        ...baseTask,
        id: 1,
        assigneeId: 1,
        assignee: 'Ada',
        productColumnId: 1,
        priority: 'high',
        storyPoints: 3,
        dueDate: '2026-03-02',
      },
      { ...baseTask, id: 2, assigneeId: 1, assignee: 'Ada', productColumnId: 2, storyPoints: 8, dueDate: '2026-03-02' },
      {
        ...baseTask,
        id: 3,
        assigneeId: 2,
        assignee: 'Grace',
        productColumnId: 1,
        storyPoints: 1,
        dueDate: '2026-03-09',
      },
      {
        ...baseTask,
        id: 4,
        assigneeId: 2,
        assignee: 'Grace',
        productColumnId: 1,
        storyPoints: 13,
        dueDate: '2026-03-02',
      },
    ] satisfies Task[];

    const insights = buildTeamWorkloadInsights({
      users,
      tasks,
      columns,
      currentTaskId: 4,
      todayIso: '2026-03-01',
      dueSoonIso: '2026-03-04',
    });

    expect(insights.map(item => item.name)).toEqual(['Grace', 'Ada']);
    expect(insights.find(item => item.name === 'Ada')).toMatchObject({
      openTasks: 1,
      storyPoints: 3,
      urgentTasks: 1,
      dueSoonTasks: 1,
    });
    expect(insights.find(item => item.name === 'Grace')).toMatchObject({
      openTasks: 1,
      storyPoints: 1,
      urgentTasks: 0,
      dueSoonTasks: 0,
    });
  });

  it('provides workflow column visual options', () => {
    expect(COLUMN_ICON_OPTIONS).toContain('check');
    expect(normalizeColumnIcon('\u2705')).toBe('check');
    expect(normalizeColumnIcon('\ud83d\udccc')).toBe('pin');
    expect(normalizeColumnIcon('loader-circle')).toBe('hourglass');
    expect(normalizeColumnIcon('rocket')).toBe('rocket');
    expect(normalizeColumnIcon('')).toBe('note');
    expect(normalizeColumnIcon('unknown')).toBe('note');
    expect(getColumnColorOptions('en').map(option => option.name)).toEqual([
      'blue',
      'yellow',
      'purple',
      'cyan',
      'green',
    ]);
    expect(getColumnColorOption('green', 'tr')).toMatchObject({ name: 'green', accent: 'bg-emerald-300' });
    expect(getColumnColorOption('missing', 'en')).toMatchObject({ name: 'blue' });
  });
});

it.each([
  [0, '0m'],
  [1 / 3600, '1s'],
  [1 / 60, '1m'],
  [1, '1h'],
  [1.5, '1h 30m'],
])('formats task duration %s in English without changing hours', (hours, text) => {
  expect(formatTime(Number(hours), 'en')).toBe(text);
});

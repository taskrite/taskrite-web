import { buildTaskHistoryViewModel, buildTaskWorkspaceToolbarModel } from '../viewModels';
import type { TaskHistoryEntry } from '../../types';

const entry = (overrides: Partial<TaskHistoryEntry>): TaskHistoryEntry => ({
  id: Math.floor(Math.random() * 100000),
  taskId: 45,
  actionType: 'FIELD_UPDATED',
  fieldChanged: 'Priority',
  oldValue: 'Low',
  newValue: 'Medium',
  actorUserId: 7,
  actorName: 'Task Rite',
  createdAt: '2026-10-03T10:00:00.000Z',
  ...overrides,
});

describe('buildTaskHistoryViewModel', () => {
  it('groups consecutive updates from the same actor and logical type inside the time window', () => {
    const result = buildTaskHistoryViewModel({
      taskHistory: [
        entry({ id: 1, fieldChanged: 'Priority', createdAt: '2026-10-03T10:04:00.000Z' }),
        entry({ id: 2, fieldChanged: 'priority', createdAt: '2026-10-03T10:00:00.000Z' }),
      ],
      historyFilter: 'all',
      historySearch: '',
      localTodayIso: '2026-10-03',
    });

    expect(result.groupedTaskHistory).toHaveLength(1);
    expect(result.groupedTaskHistory[0].entries.map(item => item.id)).toEqual([1, 2]);
  });

  it('does not group unrelated logical event types in the same window', () => {
    const result = buildTaskHistoryViewModel({
      taskHistory: [
        entry({ id: 1, fieldChanged: 'Priority', createdAt: '2026-10-03T10:04:00.000Z' }),
        entry({ id: 2, fieldChanged: 'Assignee', createdAt: '2026-10-03T10:00:00.000Z' }),
      ],
      historyFilter: 'all',
      historySearch: '',
      localTodayIso: '2026-10-03',
    });

    expect(result.groupedTaskHistory).toHaveLength(2);
  });

  it('does not group matching event types outside the time window', () => {
    const result = buildTaskHistoryViewModel({
      taskHistory: [
        entry({ id: 1, fieldChanged: 'Priority', createdAt: '2026-10-03T10:30:00.000Z' }),
        entry({ id: 2, fieldChanged: 'priority', createdAt: '2026-10-03T10:00:00.000Z' }),
      ],
      historyFilter: 'all',
      historySearch: '',
      localTodayIso: '2026-10-03',
    });

    expect(result.groupedTaskHistory).toHaveLength(2);
  });
});

describe('buildTaskWorkspaceToolbarModel', () => {
  it.each([
    {
      isTurkish: false,
      productName: null,
      currentSprint: undefined,
      projectLabel: 'Active project',
      sprintLabel: 'No active sprint',
      sprintActionLabel: 'Plan a sprint',
      exportLabel: 'Export',
      newTaskLabel: 'New task',
      moreActionsLabel: 'More actions',
      tabLabels: ['Board', 'List', 'Deadline timeline'],
    },
    {
      isTurkish: true,
      productName: '',
      currentSprint: null,
      projectLabel: 'Aktif proje',
      sprintLabel: 'Aktif sprint yok',
      sprintActionLabel: 'Sprint planla',
      exportLabel: 'Dışa aktar',
      newTaskLabel: 'Yeni görev',
      moreActionsLabel: 'Diğer işlemler',
      tabLabels: ['Pano', 'Liste', 'Termin çizelgesi'],
    },
  ])(
    'keeps empty defaults and stable tab order when isTurkish=$isTurkish',
    ({ isTurkish, productName, currentSprint, tabLabels, ...expected }) => {
      const model = buildTaskWorkspaceToolbarModel({ isTurkish, productName, currentSprint, filteredTaskCount: 0 });
      expect(model).toEqual({
        ...expected,
        exportDisabled: true,
        sprintDaysLabel: null,
        sprintDaysTone: null,
        sprintGoal: null,
        sprintNoGoalLabel: null,
        sprintCapacityLabel: null,
        sprintOverCapacity: false,
        sprintRangeLabel: null,
        sprintProgressLabel: null,
        sprintProgressAria: null,
        sprintProgressPercent: 0,
        tabs: ['board', 'list', 'gantt'].map((id, index) => ({ id, label: tabLabels[index] })),
      });
    },
  );

  it('shows the days left, the overdue state and the goal of the active sprint', () => {
    const today = new Date(2026, 11, 4);
    const build = (endDate: string, isTurkish = false) =>
      buildTaskWorkspaceToolbarModel(
        {
          currentSprint: { name: 'Sprint 4', status: 'active', endDate, goal: ' Ship billing ' },
          filteredTaskCount: 1,
          isTurkish,
        },
        today,
      );
    expect(build('2026-12-10')).toMatchObject({
      sprintDaysLabel: '6 days left',
      sprintDaysTone: 'normal',
      sprintGoal: 'Ship billing',
    });
    expect(build('2026-12-05', true)).toMatchObject({ sprintDaysLabel: '1 gün kaldı', sprintDaysTone: 'soon' });
    expect(build('2026-12-02')).toMatchObject({ sprintDaysLabel: '2 days overdue', sprintDaysTone: 'overdue' });
  });

  it('compares planned points with capacity and points out an active sprint without a goal', () => {
    const build = (plannedPoints: number, goal?: string) =>
      buildTaskWorkspaceToolbarModel({
        currentSprint: { name: 'Sprint 2', status: 'active', capacityPoints: 10, goal },
        filteredTaskCount: 1,
        isTurkish: true,
        plannedPoints,
      });
    expect(build(13)).toMatchObject({
      sprintCapacityLabel: 'Kapasite aşıldı: 13/10 SP',
      sprintOverCapacity: true,
      sprintNoGoalLabel: 'Sprint hedefi belirlenmedi.',
    });
    expect(build(8, 'Ship OTP')).toMatchObject({
      sprintCapacityLabel: '8/10 SP planlandı',
      sprintOverCapacity: false,
      sprintNoGoalLabel: null,
    });
    expect(
      buildTaskWorkspaceToolbarModel({
        currentSprint: { name: 'Sprint 3', status: 'planned' },
        filteredTaskCount: 0,
        isTurkish: false,
        plannedPoints: 5,
      }),
    ).toMatchObject({ sprintCapacityLabel: null, sprintNoGoalLabel: null });
  });

  it('formats the sprint date range and the story point progress', () => {
    const model = buildTaskWorkspaceToolbarModel({
      currentSprint: { name: 'Sprint 12', startDate: '2026-12-02T00:00:00', endDate: '2026-12-15' },
      filteredTaskCount: 1,
      isTurkish: true,
      plannedPoints: 68,
      completedPoints: 31,
    });
    expect(model).toMatchObject({
      sprintRangeLabel: '2 Ara – 15 Ara',
      sprintProgressLabel: '31 / 68 SP',
      sprintProgressPercent: 46,
      sprintProgressAria: '68 puanın 31 tanesi tamamlandı',
    });
    expect(
      buildTaskWorkspaceToolbarModel({
        currentSprint: { name: 'S', startDate: 'bad' },
        filteredTaskCount: 0,
        isTurkish: false,
        plannedPoints: 0,
      }),
    ).toMatchObject({ sprintRangeLabel: null, sprintProgressLabel: null });
  });

  it('offers to start a sprint only when one is planned', () => {
    expect(
      buildTaskWorkspaceToolbarModel({ hasPlannedSprint: true, filteredTaskCount: 0, isTurkish: false }),
    ).toMatchObject({ sprintLabel: 'No active sprint', sprintActionLabel: 'Start sprint' });
  });

  it('uses the supplied project and active sprint and enables export with matching tasks', () => {
    expect(
      buildTaskWorkspaceToolbarModel({
        productName: 'Workspace',
        currentSprint: { name: 'Sprint 4' },
        filteredTaskCount: 2,
        isTurkish: false,
      }),
    ).toMatchObject({
      projectLabel: 'Workspace',
      sprintLabel: 'Sprint 4',
      sprintActionLabel: 'Manage sprint',
      exportDisabled: false,
    });
  });

  it.each([
    ['', ''],
    [null, 'Aktif sprint yok'],
  ])('keeps the manage action for an existing sprint with name %s', (name, sprintLabel) => {
    expect(
      buildTaskWorkspaceToolbarModel({
        currentSprint: { name },
        filteredTaskCount: 1,
        isTurkish: true,
      }),
    ).toMatchObject({ sprintLabel, sprintActionLabel: 'Sprinti yönet', exportDisabled: false });
  });
});

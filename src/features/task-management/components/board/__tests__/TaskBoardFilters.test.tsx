import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import TaskBoardWorkspace from '../TaskBoardWorkspace';
import { buildFilterAssigneeOptions } from '@/features/task-management/utils/board/boardSelectors';
import { UNASSIGNED_FILTER_VALUE } from '@/features/task-management/utils/taskAssignee';
import { getDefaultTaskCardDisplaySettings } from '@/features/task-management/utils/board/boardDisplayPreferences';
import type { Filter } from '@/features/task-management/types';

it.each(['light', 'dark'] as const)('keeps explicit avatar selections ring-free in %s mode', theme => {
  function Fixture() {
    const [filter, setFilter] = React.useState<Filter & { assignees: string[] }>({
      priority: '',
      assignee: '',
      assignees: [],
      search: '',
    });
    const [assigneeDropdownOpen, setAssigneeDropdownOpen] = React.useState(false);
    const noop = jest.fn();
    const props: React.ComponentProps<typeof TaskBoardWorkspace> = {
      theme,
      locale: 'en',
      t: (key: string) => key,
      columns: [],
      columnLoadState: 'ready',
      filter,
      setFilter,
      assigneeDropdownOpen,
      setAssigneeDropdownOpen,
      assigneeFilterRef: React.useRef(null),
      filterAssigneeOptions: [
        ...buildFilterAssigneeOptions([], []),
        { value: 'Ada', label: 'Ada' },
        { value: 'Deniz', label: 'Deniz' },
      ],
      hasActiveFilters: false,
      activeFilterCount: 0,
      filteredTasks: [],
      density: 'comfortable',
      cardDisplaySettings: getDefaultTaskCardDisplaySettings('comfortable'),
      currentSprint: null,
      tasksByColumn: {},
      totalTasksByColumn: {},
      scrollContainerRef: React.useRef(null),
      boardRailGapClass: 'gap-3',
      boardColumnWidth: 300,
      boardUtilityColumnWidth: 148,
      setShowAddColumnModal: jest.fn(),
      retryColumns: noop,
      handleOpenModal: noop,
      isColumnDone: () => false,
      todayIso: '2026-11-10',
      draggedColumnId: null,
      dragOverColumnId: null,
      handleColumnDragLeave: noop,
      openColumnMenuId: null,
      getColumnStatusLabel: value => value,
      handleColumnDragStart: noop,
      handleColumnDragOver: noop,
      handleColumnDragEnter: noop,
      handleColumnDrop: noop,
      setOpenColumnMenuId: noop,
      setSelectedColumn: noop,
      setRenameValue: noop,
      setRenameStatus: noop,
      setShowRenameColumnModal: noop,
      setShowDeleteColumnModal: noop,
      draggedTask: null,
      mousePos: { x: 0, y: 0 },
      dragSource: undefined,
      openTaskMenuId: null,
      resolveAssigneeOption: () => null,
      getTaskAssigneeAvatarUrl: () => null,
      handleDropTask: noop,
      handleMouseDown: noop,
      handleMouseUpOnTask: noop,
      setOpenTaskMenuId: noop,
      setSelectedTask: noop,
      setEditDetailTab: noop,
      setShowTaskDetail: noop,
      setPendingTaskDelete: noop,
      showAddColumnModal: false,
      columnFormData: { columnLabel: '', icon: '', color: 'blue', status: 'todo' },
      columnStatusOptions: [],
      columnColorOptions: [],
      setColumnFormData: noop,
      handleSaveColumn: noop,
    };
    return (
      <>
        <TaskBoardWorkspace {...props} />
        <output data-testid="filter">{JSON.stringify(filter)}</output>
      </>
    );
  }
  render(<Fixture />);
  const trigger = screen.getByRole('button', { name: /Assignee/ });
  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole('button', { name: 'Unassigned' }));
  expect(trigger).toHaveTextContent('Unassigned');
  expect(trigger).not.toHaveTextContent(UNASSIGNED_FILTER_VALUE);
  expect(JSON.parse(screen.getByTestId('filter').textContent!)).toMatchObject({ assignees: [UNASSIGNED_FILTER_VALUE] });
  fireEvent.click(screen.getByRole('button', { name: 'My tasks' }));
  expect(JSON.parse(screen.getByTestId('filter').textContent!)).toMatchObject({ myTasks: true, assignees: [] });
  fireEvent.click(screen.getByRole('button', { name: 'Unassigned' }));
  expect(JSON.parse(screen.getByTestId('filter').textContent!)).toMatchObject({
    myTasks: false,
    assignees: [UNASSIGNED_FILTER_VALUE],
  });
  const popover = within(document.getElementById(trigger.getAttribute('aria-controls')!)!);
  const ada = popover.getByRole('button', { name: /Ada/ });
  const deniz = popover.getByRole('button', { name: /Deniz/ });
  fireEvent.click(ada);
  fireEvent.click(deniz);
  expect(ada).toHaveAttribute('aria-pressed', 'true');
  expect(deniz).toHaveAttribute('aria-pressed', 'true');
  expect(trigger.querySelector('[aria-hidden="true"] > *')).toBeInTheDocument();
  expect(trigger.querySelector('[class*="ring-"]')).toBeNull();
  trigger.focus();
  expect(trigger).toHaveFocus();
  fireEvent.click(popover.getByRole('button', { name: 'taskManagement.clearFilters' }));
  expect(JSON.parse(screen.getByTestId('filter').textContent!)).toMatchObject({ assignees: [] });
});

it('shows one column at a time on a phone, picked from the column chips', () => {
  const original = window.matchMedia;
  window.matchMedia = ((query: string) => ({
    matches: true,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia;
  try {
    const columns = [
      {
        id: 1,
        productId: 1,
        columnName: 'todo',
        columnLabel: 'To do',
        columnOrder: 0,
        icon: '',
        color: 'blue',
        status: 'todo',
        isDefault: true,
      },
      {
        id: 2,
        productId: 1,
        columnName: 'doing',
        columnLabel: 'Doing',
        columnOrder: 1,
        icon: '',
        color: 'amber',
        status: 'in-progress',
        isDefault: true,
      },
    ] as React.ComponentProps<typeof TaskBoardWorkspace>['columns'];
    const task = (id: number, productColumnId: number) =>
      ({
        id,
        productId: 1,
        productColumnId,
        title: `Task ${id}`,
        status: 'todo',
        priority: 'medium',
        tags: '',
        description: '',
        assignee: '',
        dueDate: '',
        createdAt: '2026-11-01',
        comments: [],
        attachments: [],
      }) as unknown as React.ComponentProps<typeof TaskBoardWorkspace>['filteredTasks'][number];
    const tasksByColumn = { 1: [], 2: [task(1, 2), task(2, 2)] };
    const noop = jest.fn();
    function Fixture() {
      const [filter, setFilter] = React.useState<Filter & { assignees: string[] }>({
        priority: '',
        assignee: '',
        assignees: [],
        search: '',
      });
      const props = {
        theme: 'light',
        locale: 'en',
        t: (key: string) => key,
        columns,
        columnLoadState: 'ready',
        filter,
        setFilter,
        assigneeDropdownOpen: false,
        setAssigneeDropdownOpen: noop,
        assigneeFilterRef: React.useRef(null),
        filterAssigneeOptions: buildFilterAssigneeOptions([], []),
        hasActiveFilters: false,
        activeFilterCount: 0,
        filteredTasks: tasksByColumn[2],
        density: 'comfortable',
        cardDisplaySettings: getDefaultTaskCardDisplaySettings('comfortable'),
        currentSprint: null,
        tasksByColumn,
        totalTasksByColumn: tasksByColumn,
        scrollContainerRef: React.useRef(null),
        boardRailGapClass: 'gap-3',
        boardColumnWidth: 300,
        boardUtilityColumnWidth: 44,
        setShowAddColumnModal: noop,
        retryColumns: noop,
        handleOpenModal: noop,
        isColumnDone: () => false,
        todayIso: '2026-11-10',
        draggedColumnId: null,
        dragOverColumnId: null,
        handleColumnDragLeave: noop,
        openColumnMenuId: null,
        getColumnStatusLabel: (value: string) => value,
        handleColumnDragStart: noop,
        handleColumnDragOver: noop,
        handleColumnDragEnter: noop,
        handleColumnDrop: noop,
        setOpenColumnMenuId: noop,
        setSelectedColumn: noop,
        setRenameValue: noop,
        setRenameStatus: noop,
        setShowRenameColumnModal: noop,
        setShowDeleteColumnModal: noop,
        draggedTask: null,
        mousePos: { x: 0, y: 0 },
        dragSource: undefined,
        openTaskMenuId: null,
        resolveAssigneeOption: () => null,
        getTaskAssigneeAvatarUrl: () => null,
        handleDropTask: noop,
        handleMouseDown: noop,
        handleMouseUpOnTask: noop,
        setOpenTaskMenuId: noop,
        setSelectedTask: noop,
        setEditDetailTab: noop,
        setShowTaskDetail: noop,
        setPendingTaskDelete: noop,
        showAddColumnModal: false,
        columnFormData: { columnLabel: '', icon: '', color: 'blue', status: 'todo' },
        columnStatusOptions: [],
        columnColorOptions: [],
        setColumnFormData: noop,
        handleSaveColumn: noop,
      } as unknown as React.ComponentProps<typeof TaskBoardWorkspace>;
      return <TaskBoardWorkspace {...props} />;
    }
    render(<Fixture />);
    const chips = screen.getByRole('navigation', { name: 'Columns' });
    // The first open column with work is shown; empty columns are skipped.
    expect(within(chips).getByRole('button', { name: /Doing/ })).toHaveAttribute('aria-current', 'true');
    expect(screen.getByText('Task 1')).toBeInTheDocument();
    expect(screen.queryByText('Add column')).not.toBeInTheDocument();
    fireEvent.click(within(chips).getByRole('button', { name: /To do/ }));
    expect(within(chips).getByRole('button', { name: /To do/ })).toHaveAttribute('aria-current', 'true');
    expect(screen.queryByText('Task 1')).not.toBeInTheDocument();
  } finally {
    window.matchMedia = original;
  }
});

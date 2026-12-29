import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import TaskCard from '../TaskCard';
import { getDefaultTaskCardDisplaySettings } from '@/features/task-management/utils/board/boardDisplayPreferences';
import type { ProductColumn, Task, TaskCardDisplaySettings } from '@/features/task-management/types';

const columns = [
  {
    id: 1,
    productId: 1,
    columnName: 'todo',
    columnLabel: 'Todo',
    columnOrder: 1,
    icon: '',
    color: 'blue',
    status: 'todo',
    isDefault: true,
  },
  {
    id: 2,
    productId: 1,
    columnName: 'done',
    columnLabel: 'Done',
    columnOrder: 2,
    icon: '',
    color: 'green',
    status: 'done',
    isDefault: false,
  },
] satisfies ProductColumn[];

const baseTask = {
  id: 42,
  productId: 1,
  title: 'Ship enterprise board cards',
  description: '**Bold** task [link](https://example.com)',
  status: 'todo',
  productColumnId: 1,
  priority: 'high',
  assignee: 'Ada Lovelace',
  dueDate: '2026-10-04',
  createdAt: '2026-10-01',
  tags: '',
  storyPoints: 3,
  comments: [{ id: 1, author: 'Grace', authorId: 1, text: 'Looks good', createdAt: '2026-10-02' }],
  attachments: [],
  subtasks: [
    { id: 1, taskId: 42, title: 'One', isCompleted: true, createdAt: '2026-10-01' },
    { id: 2, taskId: 42, title: 'Two', isCompleted: false, createdAt: '2026-10-01' },
  ],
} satisfies Task;

function renderCard(
  task: Task = baseTask,
  displaySettings: TaskCardDisplaySettings = getDefaultTaskCardDisplaySettings('comfortable'),
  density: 'compact' | 'comfortable' = 'comfortable',
  actions: Partial<React.ComponentProps<typeof TaskCard>> = {},
) {
  return render(
    <TaskCard
      task={task}
      columns={columns}
      density={density}
      displaySettings={displaySettings}
      draggedTaskId={null}
      openTaskMenuId={null}
      theme="light"
      locale="en"
      todayIso="2026-10-05"
      t={key => key}
      isColumnDone={column => column?.status === 'done'}
      resolveAssigneeOption={() => null}
      getTaskAssigneeAvatarUrl={() => null}
      onMouseDown={jest.fn()}
      onMouseUp={jest.fn()}
      onToggleMenu={jest.fn()}
      onOpenDetail={jest.fn()}
      onDelete={jest.fn()}
      {...actions}
    />,
  );
}

describe('TaskCard', () => {
  it('shows Unassigned instead of Unknown on unassigned cards', () => {
    renderCard({ ...baseTask, assignee: '' });
    expect(screen.getByRole('img', { name: 'Unassigned' })).toBeInTheDocument();
    expect(screen.queryByText('Unknown')).not.toBeInTheDocument();
  });
  it('renders selected metadata and sanitizes markdown description previews', () => {
    renderCard(baseTask, { ...getDefaultTaskCardDisplaySettings('comfortable'), description: true });

    expect(screen.getByText('Ship enterprise board cards')).toBeInTheDocument();
    expect(screen.getByText('Bold task link')).toBeInTheDocument();
    expect(screen.queryByText(/\*\*Bold\*\*/)).not.toBeInTheDocument();
    expect(screen.getByText('3 story points')).toBeInTheDocument();
    expect(screen.getByText('☑ 1/2')).toBeInTheDocument();
    expect(screen.getByText('3 SP')).toBeInTheDocument();
    expect(screen.getByText('High')).toBeInTheDocument();
    expect(screen.getByText('TR-42')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Ada Lovelace' })).toBeInTheDocument();
  });

  it('leaves the description and comment count off by default, like the design', () => {
    renderCard();
    expect(screen.queryByText('Bold task link')).not.toBeInTheDocument();
    expect(screen.queryByText('1 comments')).not.toBeInTheDocument();
  });

  it('uses compact density and metadata preferences to hide optional card fields', () => {
    renderCard(baseTask, getDefaultTaskCardDisplaySettings('compact'), 'compact');

    expect(screen.queryByText('Bold task link')).not.toBeInTheDocument();
    // Compact cards keep the story-point badge: it is the one number planners scan the board for.
    expect(screen.getByText('3 story points')).toBeInTheDocument();
    expect(screen.queryByText('☑ 1/2')).not.toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Ada Lovelace' })).toBeInTheDocument();
  });

  it('keeps compact unassigned cards to the icon only', () => {
    renderCard(
      { ...baseTask, assignee: '', assigneeId: undefined, assigneePrincipalId: undefined } as Task,
      getDefaultTaskCardDisplaySettings('compact'),
      'compact',
    );
    expect(screen.getByRole('img', { name: /Unassigned/i })).toBeInTheDocument();
  });

  it('marks open overdue tasks and does not mark completed tasks as overdue', () => {
    renderCard();
    expect(screen.getByText(/· overdue/)).toBeInTheDocument();

    const { container } = renderCard({ ...baseTask, id: 43, productColumnId: 2, dueDate: '2026-10-04' });
    expect(within(container).getByText('Oct 4')).toBeInTheDocument();
    expect(within(container).queryByText(/overdue/)).not.toBeInTheDocument();
  });

  it('opens from the keyboard and keeps the card menu out of the pointer and keyboard open paths', () => {
    const open = jest.fn(),
      toggle = jest.fn(),
      down = jest.fn(),
      up = jest.fn();
    const { container } = renderCard(baseTask, undefined, undefined, {
      onOpenDetail: open,
      onToggleMenu: toggle,
      onMouseDown: down,
      onMouseUp: up,
    });
    const title = screen.getByRole('button', { name: /TR-42 Ship/ });
    userEvent.tab();
    expect(title).toHaveFocus();
    userEvent.keyboard('{Enter}');
    expect(open).toHaveBeenCalledTimes(1);
    const menu = container.querySelector<HTMLButtonElement>('button[aria-haspopup=menu]')!;
    userEvent.tab();
    expect(menu).toHaveFocus();
    userEvent.keyboard('{Enter}');
    fireEvent.mouseDown(menu);
    fireEvent.mouseUp(menu);
    expect(toggle).toHaveBeenCalledWith(42);
    expect(open).toHaveBeenCalledTimes(1);
    expect(down).not.toHaveBeenCalled();
    expect(up).not.toHaveBeenCalled();
  });
});

describe('TaskCard delete action', () => {
  it.each([true, false])('offers delete only to members who may delete tasks (canDelete=%s)', canDelete => {
    renderCard(baseTask, getDefaultTaskCardDisplaySettings('comfortable'), 'comfortable', {
      openTaskMenuId: 42,
      canDelete,
    });
    expect(screen.getByText('taskManagement.detail')).toBeInTheDocument();
    if (canDelete) expect(screen.getByText('taskManagement.delete')).toBeInTheDocument();
    else expect(screen.queryByText('taskManagement.delete')).not.toBeInTheDocument();
  });
});

describe('TaskCard shortcuts', () => {
  it("offers assign to me, duplicate and move to backlog, and runs them for the card's task", () => {
    const onAssignToMe = jest.fn(),
      onDuplicate = jest.fn(),
      onMoveToBacklog = jest.fn();
    renderCard({ ...baseTask, sprintIds: [3] }, getDefaultTaskCardDisplaySettings('comfortable'), 'comfortable', {
      openTaskMenuId: 42,
      currentUserId: 7,
      onAssignToMe,
      onDuplicate,
      onMoveToBacklog,
    });
    fireEvent.click(screen.getByText('Assign to me'));
    fireEvent.click(screen.getByText('Duplicate'));
    fireEvent.click(screen.getByText('Move to backlog'));
    expect(onAssignToMe).toHaveBeenCalledWith(expect.objectContaining({ id: 42 }));
    expect(onDuplicate).toHaveBeenCalledWith(expect.objectContaining({ id: 42 }));
    expect(onMoveToBacklog).toHaveBeenCalledWith(expect.objectContaining({ id: 42 }));
  });

  it('hides assign to me when the task is already mine and move to backlog when it is in no sprint', () => {
    renderCard({ ...baseTask, assigneeUserId: 7 }, getDefaultTaskCardDisplaySettings('comfortable'), 'comfortable', {
      openTaskMenuId: 42,
      currentUserId: 7,
      onAssignToMe: jest.fn(),
      onMoveToBacklog: jest.fn(),
    });
    expect(screen.queryByText('Assign to me')).not.toBeInTheDocument();
    expect(screen.queryByText('Move to backlog')).not.toBeInTheDocument();
  });
});

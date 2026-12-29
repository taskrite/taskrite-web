jest.mock('@/features/delivery-control/components/DeliveryFollowups', () => () => null);
// The planning section loads the product's tasks on render; tests that wait for effects must stay off the network.
jest.mock('@/features/task-management/api/taskData', () => ({
  ...jest.requireActual('@/features/task-management/api/taskData'),
  fetchTasksForProduct: () => Promise.resolve([]),
}));
jest.mock('@/features/task-management/api/taskApi', () => ({
  ...jest.requireActual('@/features/task-management/api/taskApi'),
  fetchTaskSummariesForProduct: () => Promise.resolve([]),
}));
jest.mock('@/features/task-management/api/taskPlanningApi', () => ({
  ...jest.requireActual('@/features/task-management/api/taskPlanningApi'),
  getTaskDependencies: () => Promise.resolve({ blockedBy: [], blocks: [], relatesTo: [] }),
}));
jest.mock('@/features/task-management/api/taskWatchersApi', () => ({
  ...jest.requireActual('@/features/task-management/api/taskWatchersApi'),
  getTaskWatchers: () => Promise.resolve({ available: false, isWatching: false, watchers: [] }),
}));
import React from 'react';
import { buildTaskAssigneeChange } from '@/features/task-management/utils/taskAssignee';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import TaskDetailDrawer from '../TaskDetailDrawer';
import TaskDetailHeader from '../TaskDetailHeader';
import TaskDetailTabs from '../TaskDetailTabs';
import TaskSubtasksPanel from '../TaskSubtasksPanel';
import { CommentComposer } from '../../comments/TaskCommentsPanel';
import { describeHistoryEntry, formatHistoryActionType } from '../../activity/TaskHistoryPanel';
import { formatHistoryFieldLabel, formatHistoryValue } from '@/features/task-management/utils/taskDisplay';
import { taskDetailFixture } from '../__fixtures__/taskDetailFixture';
import TaskDocumentsPanel from '../../attachments/TaskDocumentsPanel';
import TaskDescriptionSection from '../TaskDescriptionSection';
import TaskPrivateNoteSection from '../TaskPrivateNoteSection';
import TaskPropertiesInspector from '../TaskPropertiesInspector';
import TaskManagementOverlays from '../../TaskManagementOverlays';
import { overlaysFixture } from '../../__fixtures__/overlaysFixture';
import { workflowStatusLabel } from '@/features/task-management/utils/taskDisplay';

it('can clear an existing assignment from the picker', async () => {
  const onSaveAssignee = jest.fn().mockResolvedValue(undefined);
  render(<TaskPropertiesInspector {...taskDetailFixture({ isEditingAssignee: true, onSaveAssignee })} />);
  const button = screen.getByRole('button', { name: 'Unassigned', hidden: true });
  expect(button).toHaveAttribute('aria-pressed', 'false');
  await act(async () => {
    fireEvent.click(button);
  });
  expect(onSaveAssignee).toHaveBeenCalledWith(null);
  expect(onSaveAssignee).toHaveBeenCalledTimes(1);
});

it('shows the localized unassigned choice as selected and waits for its save', async () => {
  let finish!: () => void;
  const onSaveAssignee = jest.fn(
    () =>
      new Promise<void>(resolve => {
        finish = resolve;
      }),
  );
  const props = taskDetailFixture({ isEditingAssignee: true, locale: 'tr', onSaveAssignee });
  render(
    <TaskPropertiesInspector
      {...props}
      resolveAssigneeOption={() => null}
      selectedTask={{ ...props.selectedTask, ...buildTaskAssigneeChange(null).patch }}
    />,
  );
  const button = screen.getByRole('button', { name: 'Atanmamış', pressed: true, hidden: true });
  fireEvent.click(button);
  expect(button).toBeDisabled();
  fireEvent.click(button);
  expect(onSaveAssignee).toHaveBeenCalledTimes(1);
  await act(async () => {
    finish();
  });
  expect(button).toBeEnabled();
});

it('labels an empty assignee as Unassigned in task properties', () => {
  const props = taskDetailFixture();
  render(
    <TaskPropertiesInspector
      {...props}
      resolveAssigneeOption={() => null}
      selectedTask={{
        ...props.selectedTask,
        assignee: '',
        assigneePrincipalId: null,
        assigneeId: undefined,
        assigneeUserId: null,
        assigneeType: null,
      }}
    />,
  );
  expect(screen.getByText('Unassigned')).toBeInTheDocument();
});

it('keeps summary previews out of editable detail controls and exposes loading/retry/close', () => {
  const close = jest.fn(),
    retry = jest.fn();
  const props = overlaysFixture({
    showTaskDetail: true,
    selectedTask: { ...taskDetailFixture().selectedTask, summaryOnly: true },
    columns: [],
    locale: 'en',
    theme: 'light',
    handleCloseTaskDetail: close,
    onRetrySummaryDetail: retry,
  });
  const view = render(<TaskManagementOverlays {...props} />);
  const dialog = screen.getByRole('dialog', { name: `Task #${props.selectedTask.id}` });
  expect(within(dialog).getByRole('heading', { name: props.selectedTask.title })).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('Loading task detail');
  expect(within(dialog).getByRole('button', { name: 'Close' })).toHaveFocus();
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  view.rerender(<TaskManagementOverlays {...props} summaryDetailError="Detail failed" />);
  expect(screen.getByRole('alert')).toHaveTextContent('Detail failed');
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(retry).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(close).toHaveBeenCalledTimes(1);
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  expect(close).toHaveBeenCalledTimes(2);
});

jest.mock('react-markdown', () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('remark-breaks', () => ({ __esModule: true, default: () => undefined }));
jest.mock('remark-gfm', () => ({ __esModule: true, default: () => undefined }));

it.each([false, true])('branch linking is available only with an admitted GitLab mapping (%s)', canLinkTaskBranch => {
  const onOpenBranchModalForDetail = jest.fn();
  const props = taskDetailFixture({ variant: 'page', canLinkTaskBranch, onOpenBranchModalForDetail });
  const { container } = render(<TaskDetailDrawer {...props} />);
  // The branch link lives once, in the properties panel; Details no longer repeats the development section.
  const branchButtons = Array.from(container.querySelectorAll('button')).filter(
    button => button.textContent === 'Link branch',
  );
  expect(branchButtons.length).toBe(canLinkTaskBranch ? 1 : 0);
  if (canLinkTaskBranch) {
    fireEvent.click(branchButtons[0]);
    expect(onOpenBranchModalForDetail).toHaveBeenCalledTimes(1);
  } else expect(onOpenBranchModalForDetail).not.toHaveBeenCalled();
});
it('does not turn a historical branch into an action after GitLab is disconnected', () => {
  const props = taskDetailFixture({ variant: 'page', canLinkTaskBranch: false });
  render(<TaskDetailDrawer {...props} selectedTask={{ ...props.selectedTask, branchName: 'historic-branch' }} />);
  expect(screen.queryByRole('button', { name: 'historic-branch', hidden: true })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Link branch', hidden: true })).not.toBeInTheDocument();
});
it('suppresses already-open branch dialogs when the integration becomes unavailable', () => {
  const task = taskDetailFixture().selectedTask;
  const props = overlaysFixture({
    columns: [],
    tasksByColumn: {},
    locale: 'en',
    theme: 'light',
    pendingBranchMove: { task, targetColumnId: 2 },
    showBranchPromptModal: true,
    showBranchNameModal: true,
  });
  const { container, rerender } = render(<TaskManagementOverlays {...props} canLinkTaskBranch={false} />);
  expect(container).toBeEmptyDOMElement();
  rerender(<TaskManagementOverlays {...props} showBranchNameModal={false} canLinkTaskBranch />);
  expect(screen.getByText(task.title)).toBeInTheDocument();
  rerender(<TaskManagementOverlays {...props} canLinkTaskBranch={false} />);
  expect(container).toBeEmptyDOMElement();
});

it('cancels a title draft with Escape and saves only changed titles', () => {
  const onSaveTitle = jest.fn();
  const props = taskDetailFixture({ onSaveTitle });
  render(<TaskDetailHeader {...props} propertiesOpen={false} onToggleProperties={jest.fn()} />);
  const title = screen.getByRole('textbox', { name: 'Task title' });
  fireEvent.focus(title);
  fireEvent.change(title, { target: { value: 'Cancelled title' } });
  fireEvent.keyDown(title, { key: 'Escape' });
  fireEvent.blur(title);
  expect(onSaveTitle).not.toHaveBeenCalled();
  fireEvent.change(title, { target: { value: 'Saved title' } });
  fireEvent.blur(title);
  expect(onSaveTitle).toHaveBeenCalledWith('Saved title');
});

it('supports arrow-key tab navigation and updates selection', () => {
  const onChange = jest.fn();
  render(
    <TaskDetailTabs
      value="edit"
      tabs={[
        { id: 'edit', label: 'Details' },
        { id: 'preview', label: 'Comments' },
      ]}
      onChange={onChange}
    />,
  );
  fireEvent.keyDown(screen.getByRole('tab', { name: 'Details' }), { key: 'ArrowRight' });
  expect(onChange).toHaveBeenCalledWith({ id: 'preview', label: 'Comments' });
  expect(screen.getByRole('tab', { name: 'Comments' })).toHaveFocus();
});

it('changes the status only in the header and shows estimate and time in the properties panel', () => {
  const props = taskDetailFixture();
  render(
    <TaskDetailDrawer
      {...props}
      columns={props.columns.map(column => ({ ...column, columnLabel: 'QA' }))}
      selectedTask={{ ...props.selectedTask, originalEstimateMinutes: 240, remainingEstimateMinutes: null }}
      totalTrackedHours={1.5}
    />,
  );
  expect(screen.getAllByRole('combobox', { name: 'Status' })).toHaveLength(1);
  expect(screen.queryByLabelText('Column')).not.toBeInTheDocument();
  expect(screen.queryByText('Workflow')).not.toBeInTheDocument();
  const card = screen.getByRole('region', { name: 'Estimate and time' });
  expect(card).toHaveTextContent('Spent 1h 30m');
  expect(card).toHaveTextContent('Remaining 2h 30m');
  expect(within(card).getByRole('img')).toHaveAccessibleName('1h 30m of the 4h estimate spent');
  expect(within(card).getByLabelText('Original estimate')).toHaveValue('4h');
});

it('uses the same workspace in both variants and retains direct links', () => {
  const props = taskDetailFixture();
  const { rerender, unmount } = render(<TaskDetailDrawer {...props} />);
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Full page/ })).toHaveAttribute('href', '/crm/products/1/tasks/42');
  expect(screen.getByRole('combobox', { name: 'Status' })).toHaveValue('1');
  expect(workflowStatusLabel('review', 'en')).toBe('In review');
  expect(screen.queryByText('Workflow')).not.toBeInTheDocument();
  expect(screen.queryByText('in-progress')).not.toBeInTheDocument();
  expect(document.body.style.overflow).toBe('hidden');
  rerender(<TaskDetailDrawer {...props} variant="page" />);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Back to board' })).toBeInTheDocument();
  expect(document.body.style.overflow).not.toBe('hidden');
  unmount();
});

it('keeps private notes outside the public chronological activity and wires property mutations', async () => {
  const onSavePriority = jest.fn();
  render(<TaskDetailDrawer {...taskDetailFixture({ variant: 'page', onSavePriority })} />);
  const activity = screen.getByRole('heading', { name: 'Activity' }).closest('section')!;
  expect(activity).not.toHaveTextContent('Personal follow-up');
  expect(within(activity).getByText(/changed priority/)).toBeInTheDocument();
  expect(within(activity).getByText('Grace Hopper')).toBeInTheDocument();
  await act(async () => {
    fireEvent.change(screen.getByLabelText('Priority'), { target: { value: 'low' } });
  });
  expect(onSavePriority).toHaveBeenCalledWith('low');
  fireEvent.click(within(activity).getByRole('button', { name: 'History' }));
  expect(within(activity).queryByText('Grace Hopper')).not.toBeInTheDocument();
});

it('toggles a checkbox once, edits a subtask through the existing callback, and deletes without toggling', async () => {
  const onToggleSubTask = jest.fn();
  const onDeleteSubTask = jest.fn();
  const onEditSubTask = jest.fn().mockResolvedValue(true);
  render(<TaskSubtasksPanel {...taskDetailFixture({ onToggleSubTask, onDeleteSubTask, onEditSubTask })} />);
  fireEvent.click(screen.getByRole('checkbox', { name: /Confirm keyboard/ }));
  expect(onToggleSubTask).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Edit: Confirm keyboard navigation' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Subtask title' }), {
    target: { value: 'Updated checklist item' },
  });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  });
  expect(onEditSubTask).toHaveBeenCalledWith(expect.objectContaining({ id: 2 }), 'Updated checklist item');
  fireEvent.click(screen.getByRole('button', { name: 'Delete: Confirm keyboard navigation' }));
  expect(onDeleteSubTask).toHaveBeenCalledWith(2);
  expect(onToggleSubTask).toHaveBeenCalledTimes(1);
});

it('disables comment submission while the existing async mutation is pending', async () => {
  let resolve: () => void = () => undefined;
  const onAddComment = jest.fn(
    () =>
      new Promise<void>(done => {
        resolve = done;
      }),
  );
  render(<CommentComposer {...taskDetailFixture({ commentText: 'Ready to release', onAddComment })} isDark={false} />);
  fireEvent.click(screen.getByRole('button', { name: 'Send comment' }));
  expect(screen.getByRole('button', { name: 'Sending…' })).toBeDisabled();
  await act(async () => resolve());
  expect(onAddComment).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('button', { name: 'Send comment' })).toBeEnabled();
});

it('does not describe subtask creation as completion', () => {
  expect(
    describeHistoryEntry(
      { actionType: 'SubtaskCreated', actorName: 'Ada', createdAt: '2026-10-15' },
      'en',
      value => value || '',
      value => value || '',
    ),
  ).not.toContain('completed');
});

it('describes planning-field history in the interface language', () => {
  const label = (field?: string | null) => formatHistoryFieldLabel(field, 'tr');
  const value = (raw?: string | null) => formatHistoryValue(raw, 'tr');
  const describe = (entry: Partial<Parameters<typeof describeHistoryEntry>[0]>) =>
    describeHistoryEntry(
      { actionType: 'Field Updated', actorName: 'Ada', createdAt: '2026-12-04', ...entry },
      'tr',
      label,
      value,
    );
  expect(describe({ fieldChanged: 'TaskType', oldValue: 'task', newValue: 'story' })).toBe(
    'Ada, İş tipi alanını Görev yerine Hikâye olarak değiştirdi.',
  );
  expect(describe({ fieldChanged: 'OriginalEstimate', newValue: '150' })).toBe(
    'Ada, İlk tahmin alanını 2s 30d olarak ayarladı.',
  );
  expect(describe({ fieldChanged: 'BlockedBy', newValue: '4' })).toBe('Ada, #4 görevini engelleyen olarak ekledi.');
  expect(describe({ fieldChanged: 'RelatesTo', newValue: '4' })).toBe('Ada, #4 görevini ilişkili olarak bağladı.');
  expect(describe({ fieldChanged: 'RelatesTo', oldValue: '4' })).toBe('Ada, #4 ilişkili görevini kaldırdı.');
  expect(describe({ fieldChanged: 'AcceptanceCriteria' })).toBe('Ada, Kabul kriterleri alanını güncelledi.');
  expect(formatHistoryActionType('Field Updated', 'tr')).toBe('Alan güncellendi');
});

it('keeps document transfers on the existing upload/download/delete callbacks and shows the real plan limit', () => {
  const onUpload = jest.fn();
  const onDownload = jest.fn();
  const onDelete = jest.fn();
  const file = {
    id: 12,
    originalName: 'release.txt',
    mimeType: 'text/plain',
    fileSize: 1024,
    uploadDate: '2026-10-15',
    uploaderName: 'Ada',
    uploadedBy: 7,
    module: 'tasks',
    entityId: 42,
    url: 'https://unused.example/file',
  };
  const props = {
    selectedTaskId: 42,
    cdnFiles: [file],
    maxUploadFileMb: 25,
    loadingCdnFiles: false,
    cdnUploading: false,
    cdnDragOver: false,
    cdnImageObjectUrls: {},
    imageCdnFileCount: 0,
    totalCdnFileSizeLabel: '1 KB',
    latestCdnFile: file,
    locale: 'en',
    theme: 'light',
    t: (key: string) => key,
    onDragOverChange: jest.fn(),
    onUpload,
    onPreview: jest.fn(),
    onDownload,
    onDelete,
  };
  const { container, rerender } = render(<TaskDocumentsPanel {...props} />);
  expect(screen.getByText(/Maximum per file: 25 MB/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'taskManagement.downloadBtn' }));
  expect(onDownload).toHaveBeenCalledWith(12, 'release.txt');
  fireEvent.click(screen.getByRole('button', { name: 'taskManagement.delete' }));
  expect(onDelete).toHaveBeenCalledWith(12);
  expect(container.querySelector('a[href]')).toBeNull();
  const upload = new File(['content'], 'release.txt', { type: 'text/plain' });
  fireEvent.change(container.querySelector('input[type=file]')!, { target: { files: [upload] } });
  expect(onUpload).toHaveBeenCalledWith(upload);
  onUpload.mockClear();
  rerender(<TaskDocumentsPanel {...props} cdnUploading />);
  const dropZone = container.querySelector('input[type=file]')!.parentElement!;
  fireEvent.drop(dropZone, { dataTransfer: { files: [upload] } });
  expect(onUpload).not.toHaveBeenCalled();
});

it('preserves description editing callbacks', () => {
  const onSaveDescription = jest.fn();
  const onCancelEditDescription = jest.fn();
  const onEditDetailTextChange = jest.fn();
  render(
    <TaskDescriptionSection
      {...taskDetailFixture({
        isEditingDetailDescription: true,
        editDetailText: 'Draft',
        onSaveDescription,
        onCancelEditDescription,
        onEditDetailTextChange,
      })}
    />,
  );
  fireEvent.change(screen.getByRole('textbox', { name: 'Edit description' }), { target: { value: 'Edited draft' } });
  expect(onEditDetailTextChange).toHaveBeenCalledWith('Edited draft');
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(onCancelEditDescription).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(onSaveDescription).toHaveBeenCalledTimes(1);
});

it('keeps private notes collapsible and delegates saving to the personal note mutation', () => {
  const onSaveTaskNote = jest.fn();
  const onTaskNoteChange = jest.fn();
  const props = taskDetailFixture({ isTaskNoteDirty: true, onSaveTaskNote, onTaskNoteChange });
  const { container, rerender } = render(<TaskPrivateNoteSection {...props} />);
  expect(container.querySelector('details')).not.toHaveAttribute('open');
  fireEvent.click(screen.getByText(/Private work note/));
  fireEvent.change(screen.getByLabelText('Private work note'), { target: { value: 'My personal draft' } });
  expect(onTaskNoteChange).toHaveBeenCalledWith('My personal draft');
  fireEvent.click(screen.getByRole('button', { name: 'Save note' }));
  expect(onSaveTaskNote).toHaveBeenCalledTimes(1);
  rerender(<TaskPrivateNoteSection {...props} savingTaskNote />);
  expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled();
});

it('locks the property inspector while a mutation is pending and shows unexpected save failures', async () => {
  let reject: () => void = () => undefined;
  const onSavePriority = () =>
    new Promise<void>((_resolve, fail) => {
      reject = () => fail(new Error('Failure'));
    });
  render(<TaskPropertiesInspector {...taskDetailFixture({ onSavePriority })} />);
  fireEvent.change(screen.getByLabelText('Priority'), { target: { value: 'low' } });
  expect(screen.getByLabelText('Priority')).toBeDisabled();
  expect(screen.getByRole('status')).toHaveTextContent('Saving…');
  await act(async () => reject());
  expect(screen.getByRole('alert')).toHaveTextContent('could not be saved');
  expect(screen.getByLabelText('Priority')).toBeEnabled();
});

it('opens and closes the responsive inspector without mutating task fields', () => {
  const onSavePriority = jest.fn();
  const { container } = render(<TaskDetailDrawer {...taskDetailFixture({ onSavePriority })} />);
  const button = screen.getByRole('button', { name: /Properties/ });
  fireEvent.click(button);
  expect(button).toHaveAttribute('aria-expanded', 'true');
  expect(container.querySelector('.task-workspace-body')).toHaveClass('task-properties-open');
  fireEvent.click(screen.getAllByRole('button', { name: 'Close properties' }).at(-1)!);
  expect(button).toHaveAttribute('aria-expanded', 'false');
  expect(onSavePriority).not.toHaveBeenCalled();
});

it('drawer shows comments and history in the Details activity stream instead of separate tabs', () => {
  render(<TaskDetailDrawer {...taskDetailFixture({ currentDetailTab: 'history' })} />);
  expect(screen.queryByRole('tab', { name: /Comments/ })).not.toBeInTheDocument();
  expect(screen.queryByRole('tab', { name: /History/ })).not.toBeInTheDocument();
  // An old deep link to the history tab lands on Details with the merged activity.
  expect(screen.getByRole('tab', { name: /Details/ })).toHaveAttribute('aria-selected', 'true');
  const activity = screen.getByRole('heading', { name: 'Activity' }).closest('section')!;
  expect(within(activity).getByText(/changed priority/)).toBeInTheDocument();
});

it('header status control moves the task to another board column', async () => {
  const onSaveColumnId = jest.fn().mockResolvedValue(undefined);
  const fixture = taskDetailFixture({ onSaveColumnId });
  const done = { ...fixture.columns[0], id: 2, columnName: 'done', columnLabel: 'Done', status: 'done' as const };
  render(
    <TaskDetailHeader
      {...fixture}
      columns={[...fixture.columns, done]}
      propertiesOpen={false}
      onToggleProperties={() => undefined}
    />,
  );
  const status = screen.getByRole('combobox', { name: 'Status' });
  expect(status).toHaveValue('1');
  await act(async () => {
    fireEvent.change(status, { target: { value: '2' } });
  });
  expect(onSaveColumnId).toHaveBeenCalledWith(2);
});

describe('task detail shortcuts and branch name', () => {
  const writeText = jest.fn().mockResolvedValue(undefined);
  beforeEach(() => {
    writeText.mockClear();
    Object.assign(navigator, { clipboard: { writeText } });
  });

  it('copies the linked branch with B and the link with L, but not while typing', async () => {
    const onCopyTaskLink = jest.fn();
    const props = taskDetailFixture({ variant: 'page', onCopyTaskLink });
    render(<TaskDetailDrawer {...props} selectedTask={{ ...props.selectedTask, branchName: 'feature/linked' }} />);
    await act(async () => {
      fireEvent.keyDown(document.body, { key: 'b' });
    });
    expect(writeText).toHaveBeenCalledWith('feature/linked');
    expect(screen.getByRole('status')).toHaveTextContent('Copied: feature/linked');
    fireEvent.keyDown(document.body, { key: 'l' });
    expect(onCopyTaskLink).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Task title' }), { key: 'l' });
    expect(onCopyTaskLink).toHaveBeenCalledTimes(1);
  });

  it('suggests a branch from the task key and title when none is linked, from the header button', async () => {
    const props = taskDetailFixture({ variant: 'page' });
    render(
      <TaskDetailDrawer
        {...props}
        selectedTask={{ ...props.selectedTask, branchName: undefined, title: 'Fix login timeout' }}
      />,
    );
    await act(async () => {
      fireEvent.click(screen.getByRole('menuitem', { name: 'Copy branch name' }));
    });
    expect(writeText).toHaveBeenCalledWith(
      expect.stringMatching(new RegExp(`-${props.selectedTask.id}-fix-login-timeout$`)),
    );
  });

  it('switches sections with number keys and loads the section like a click does', () => {
    const onFetchSubTasks = jest.fn();
    const props = taskDetailFixture({ variant: 'page', onFetchSubTasks });
    render(<TaskDetailDrawer {...props} />);
    fireEvent.keyDown(document.body, { key: '2' });
    expect(screen.getAllByRole('tab')[1]).toHaveFocus();
    expect(onFetchSubTasks).toHaveBeenCalledWith(props.selectedTask.id);
  });
});

describe('activity stream and timer in the task detail', () => {
  afterEach(() => localStorage.clear());

  it("groups one person's burst of changes in the All stream and names the fields", () => {
    const base = taskDetailFixture({ variant: 'page' });
    const taskHistory = [
      {
        id: 21,
        taskId: 42,
        actionType: 'Updated',
        fieldChanged: 'priority',
        oldValue: 'medium',
        newValue: 'high',
        actorUserId: 3,
        actorName: 'Ada Lovelace',
        createdAt: '2026-10-15T12:00:00',
      },
      {
        id: 22,
        taskId: 42,
        actionType: 'Updated',
        fieldChanged: 'storyPoints',
        oldValue: '3',
        newValue: '5',
        actorUserId: 3,
        actorName: 'Ada Lovelace',
        createdAt: '2026-10-15T12:03:00',
      },
    ];
    render(<TaskDetailDrawer {...base} taskHistory={taskHistory as never} />);
    expect(screen.getByText(/Ada Lovelace made 2 updates:/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Comments' })).toHaveTextContent('Comments1');
  });

  it('starts a timer from the detail and opens the entry form with its times when stopped', () => {
    const onSaveTimerEntry = jest.fn();
    const props = taskDetailFixture({ variant: 'page', onSaveTimerEntry });
    render(<TaskDetailDrawer {...props} />);
    fireEvent.click(screen.getByRole('button', { name: 'Start timer' }));
    expect(JSON.parse(localStorage.getItem('task-timer:7') ?? '{}')).toMatchObject({ taskId: props.selectedTask.id });
    fireEvent.click(screen.getByRole('button', { name: 'Stop timer and log time' }));
    expect(onSaveTimerEntry).toHaveBeenCalledWith(
      expect.objectContaining({ task: props.selectedTask.title, startTime: expect.stringMatching(/^\d\d:\d\d$/) }),
    );
    expect(localStorage.getItem('task-timer:7')).toBeNull();
  });

  it('points to the task whose timer is running instead of starting a second one', () => {
    localStorage.setItem(
      'task-timer:7',
      JSON.stringify({ taskId: 999, productId: null, title: 'Other work', startedAt: new Date().toISOString() }),
    );
    render(<TaskDetailDrawer {...taskDetailFixture({ variant: 'page', onSaveTimerEntry: jest.fn() })} />);
    expect(screen.queryByRole('button', { name: 'Start timer' })).not.toBeInTheDocument();
    expect(screen.getByTitle(/Timer is running on .*-999 · Other work/)).toBeInTheDocument();
  });

  it('hides the timer when the host cannot log time', () => {
    render(<TaskDetailDrawer {...taskDetailFixture({ variant: 'page' })} />);
    expect(screen.queryByRole('button', { name: 'Start timer' })).not.toBeInTheDocument();
  });
});

it('offers "Share in chat" only when the host can open chat', () => {
  const onShareInChat = jest.fn();
  const view = render(<TaskDetailDrawer {...taskDetailFixture({ variant: 'page', onShareInChat })} />);
  fireEvent.click(screen.getByRole('menuitem', { name: 'Share in chat' }));
  expect(onShareInChat).toHaveBeenCalledTimes(1);
  view.unmount();
  render(<TaskDetailDrawer {...taskDetailFixture({ variant: 'page' })} />);
  expect(screen.queryByRole('menuitem', { name: 'Share in chat' })).not.toBeInTheDocument();
});

describe('on a phone', () => {
  const original = window.matchMedia;
  beforeEach(() => {
    window.matchMedia = ((query: string) => ({
      matches: true,
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    })) as unknown as typeof window.matchMedia;
  });
  afterEach(() => {
    window.matchMedia = original;
  });

  it('shows the 2×2 property summary and a pinned comment bar that sends', async () => {
    const onAddComment = jest.fn().mockResolvedValue(undefined);
    const onCommentTextChange = jest.fn();
    const props = taskDetailFixture({ commentText: 'Looks good', onAddComment, onCommentTextChange });
    render(<TaskDetailDrawer {...props} />);
    const summary = screen.getByLabelText('Task summary');
    expect(summary).toHaveAccessibleName('Task summary');
    expect(
      within(summary)
        .getAllByRole('definition')
        .map(item => item.textContent),
    ).toEqual(['Ada Lovelace', 'High', expect.stringMatching(/^Oct 22 · \d+ days late$/), '5']);
    const input = screen.getByRole('textbox', { name: 'Write a comment' });
    fireEvent.change(input, { target: { value: 'Ship it' } });
    expect(onCommentTextChange).toHaveBeenCalledWith('Ship it');
    await act(async () => {
      fireEvent.click(within(input.closest('form')!).getByRole('button', { name: 'Send comment' }));
    });
    expect(onAddComment).toHaveBeenCalledTimes(1);
  });
});

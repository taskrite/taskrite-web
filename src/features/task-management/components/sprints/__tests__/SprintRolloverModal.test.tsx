import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import SprintRolloverModal from '../SprintRolloverModal';
import { loadSprintTasks } from '@/features/task-backlog/api/loadSprintTasks';
import type { SprintItem, TaskItem } from '@/features/task-management/api/taskData';
import type { ProductColumn } from '@/features/task-management/types';

jest.mock('@/features/task-backlog/api/loadSprintTasks', () => ({ loadSprintTasks: jest.fn() }));
const load = loadSprintTasks as jest.MockedFunction<typeof loadSprintTasks>;
const originalCrypto = Object.getOwnPropertyDescriptor(global, 'crypto');
beforeEach(() => {
  Object.defineProperty(global, 'crypto', {
    value: { randomUUID: () => 'e06ac05b-b775-4f18-b665-5ebd14a2489e' },
    configurable: true,
  });
});
afterAll(() => {
  if (originalCrypto) Object.defineProperty(global, 'crypto', originalCrypto);
});

const column = (id: number, status: ProductColumn['status']) =>
  ({
    id,
    productId: 1,
    columnName: status,
    columnLabel: status,
    columnOrder: id,
    icon: '',
    color: 'blue',
    status,
    isDefault: true,
  }) as ProductColumn;
const columns = [column(1, 'todo'), column(2, 'done')];
const active = {
  id: 12,
  productId: 1,
  name: 'Sprint 12',
  status: 'active',
  sprintRevision: 4,
  goal: 'Ship quotes',
  capacityPoints: 70,
  startDate: '2026-12-02',
  endDate: '2026-12-15',
} as SprintItem;
const next = {
  id: 13,
  productId: 1,
  name: 'Sprint 13',
  status: 'planned',
  startDate: '2026-12-16',
  endDate: '2026-12-29',
} as SprintItem;
const tasks = [
  { id: 1, productColumnId: 2, storyPoints: 5, sprintRevision: 1 },
  { id: 2, productColumnId: 1, storyPoints: 3, sprintRevision: 2 },
  { id: 3, productColumnId: 1, storyPoints: 8, sprintRevision: 0 },
] as TaskItem[];
const form = {
  name: '',
  goal: '',
  startDate: '2026-12-16',
  durationWeeks: 2 as const,
  endDate: '',
  capacityPoints: '',
};

function renderModal(overrides: Partial<React.ComponentProps<typeof SprintRolloverModal>> = {}) {
  const props: React.ComponentProps<typeof SprintRolloverModal> = {
    sprintForm: form,
    creatingSprint: false,
    openItemsCount: 2,
    hasCurrentSprint: true,
    locale: 'en',
    productName: 'UI Review',
    currentSprint: active,
    sprints: [active, next],
    columns,
    onClose: jest.fn(),
    onSprintFormChange: jest.fn(),
    onCreateSprint: jest.fn(),
    onCompleteSprint: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  };
  render(<SprintRolloverModal {...props} />);
  return props;
}

beforeEach(() => load.mockResolvedValue(tasks));

it('summarises the active sprint and moves unfinished work to the chosen planned sprint without the report email', async () => {
  const props = renderModal();
  expect(screen.getByRole('dialog', { name: 'Sprint management' })).toHaveTextContent(
    'UI Review · Active sprint: Sprint 12',
  );
  expect(screen.getByRole('tab', { name: 'Active sprint' })).toHaveAttribute('aria-selected', 'true');
  const summary = await screen.findByRole('region', { name: 'Sprint summary' });
  expect(await within(summary).findByText('5 / 16')).toBeInTheDocument();
  expect(within(summary).getByText('1 / 3')).toBeInTheDocument();
  expect(within(summary).getByText('70 SP')).toBeInTheDocument();
  expect(screen.getByText('What happens to the 2 unfinished tasks (11 SP)?')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('radio', { name: /Move to a planned sprint/ }));
  expect(screen.getByLabelText('Destination sprint')).toHaveValue('13');
  fireEvent.click(screen.getByRole('checkbox', { name: 'Email the sprint report to the team' }));
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Finish sprint' }));
  });
  expect(props.onCompleteSprint).toHaveBeenCalledWith(
    expect.objectContaining({
      unfinishedDisposition: 'sprint',
      targetSprintId: 13,
      sendReportEmail: false,
      expectedSprintRevision: 4,
      idempotencyKey: 'e06ac05b-b775-4f18-b665-5ebd14a2489e',
      expectedTaskRevisions: [1, 2, 3].map((taskId, index) =>
        expect.objectContaining({ taskId, sprintRevision: [1, 2, 0][index] }),
      ),
    }),
  );
});

it('keeps the planned-sprint option off without a later planned sprint and shows a failed finish', async () => {
  const onCompleteSprint = jest.fn().mockRejectedValue(new Error('Sprint state changed'));
  renderModal({ sprints: [active], onCompleteSprint });
  expect(await screen.findByRole('radio', { name: /Move to a planned sprint/ })).toBeDisabled();
  expect(screen.getByRole('radio', { name: /Move to the backlog/ })).toBeChecked();
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Finish sprint' }));
  });
  expect(onCompleteSprint).toHaveBeenCalledWith(
    expect.objectContaining({ unfinishedDisposition: 'backlog', sendReportEmail: true }),
  );
  expect(screen.getByRole('alert')).toBeInTheDocument();
});

it('plans the next sprint in its own tab and shows only the plan form without an active sprint', async () => {
  const props = renderModal();
  await screen.findByRole('region', { name: 'Sprint summary' });
  fireEvent.click(screen.getByRole('tab', { name: 'Plan the next sprint' }));
  expect(screen.getByRole('note')).toHaveTextContent('The new sprint is saved as planned.');
  fireEvent.change(screen.getByLabelText(/^Sprint name/), { target: { value: 'Sprint 13' } });
  expect(props.onSprintFormChange).toHaveBeenCalledWith(expect.objectContaining({ name: 'Sprint 13' }));
});

it('opens straight on planning when no sprint is active', () => {
  renderModal({ currentSprint: null, hasCurrentSprint: false });
  expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
  expect(load).not.toHaveBeenCalled();
  expect(screen.getByRole('textbox', { name: /Sprint name/ })).toBeInTheDocument();
});

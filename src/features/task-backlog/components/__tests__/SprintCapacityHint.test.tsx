import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SprintCapacityHint } from '../SprintCapacityHint';
import { fetchSprintHistory } from '../../api/sprintPlanningApi';

jest.mock('../../api/sprintPlanningApi', () => ({ fetchSprintHistory: jest.fn() }));
const history = jest.mocked(fetchSprintHistory);
const item = (id: number, completed: number, startDate: string, endDate: string) => ({
  sprintId: id,
  name: `S${id}`,
  startDate,
  endDate,
  completedAtUtc: `${endDate}T18:00:00Z`,
  plannedStoryPoints: null,
  completedStoryPoints: completed,
  totalTasks: null,
  completedTasks: null,
  incompleteTasks: null,
  completionPercent: null,
  historyAvailable: true,
});

function renderHint(currentValue = '', onApply = jest.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <SprintCapacityHint
        productId={4}
        startDate="2026-12-01"
        endDate="2026-12-14"
        currentValue={currentValue}
        locale="en"
        onApply={onApply}
      />
    </QueryClientProvider>,
  );
  return onApply;
}

test('offers the velocity-based capacity and applies it', async () => {
  history.mockResolvedValue({
    items: [item(1, 20, '2026-11-01', '2026-11-14'), item(2, 28, '2026-11-15', '2026-11-28')],
    page: 1,
    totalCount: 2,
    totalPages: 1,
    averageVelocity: 24,
  });
  const onApply = renderHint();
  expect(await screen.findByText(/Suggested: 24 SP/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Use' }));
  expect(onApply).toHaveBeenCalledWith(24);
});

test('hides the button once the suggestion is in the field, and stays silent without history', async () => {
  history.mockResolvedValue({
    items: [item(1, 24, '2026-11-01', '2026-11-14')],
    page: 1,
    totalCount: 1,
    totalPages: 1,
    averageVelocity: 24,
  });
  renderHint('24');
  expect(await screen.findByText(/Suggested: 24 SP/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Use' })).not.toBeInTheDocument();
});

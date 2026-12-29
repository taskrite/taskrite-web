import { ApiError } from '@/lib/api/apiErrors';
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { SprintScheduleDialog } from '../SprintScheduleDialog';
import { updateSprintSchedule } from '../../api/sprintPlanningApi';
import type { SprintItem } from '@/features/task-management';

jest.mock('../../api/sprintPlanningApi', () => ({ updateSprintSchedule: jest.fn() }));
jest.mock('@/context/NotificationContext', () => ({ useNotification: () => ({ addNotification: jest.fn() }) }));
const update = updateSprintSchedule as jest.MockedFunction<typeof updateSprintSchedule>;
const sprint = {
  id: 4,
  productId: 1,
  name: 'Sprint 4',
  status: 'planned',
  startDate: '2026-11-01',
  endDate: '2026-11-08',
  sprintRevision: 7,
} as SprintItem;
beforeEach(() => update.mockReset());

it('validates the range before sending and keeps edited dates after a conflict', async () => {
  const saved = jest.fn();
  update.mockRejectedValue(new ApiError(409, { body: { code: 'sprint_state_conflict' } }));
  render(<SprintScheduleDialog sprint={sprint} theme="dark" onClose={jest.fn()} onSaved={saved} />);
  fireEvent.change(screen.getByLabelText('Başlangıç tarihi'), { target: { value: '2026-11-10' } });
  fireEvent.click(screen.getByRole('button', { name: 'Kaydet' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Geçerli bir tarih aralığı');
  expect(update).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Bitiş tarihi'), { target: { value: '2026-11-24' } });
  fireEvent.click(screen.getByRole('button', { name: 'Kaydet' }));
  await screen.findByText('The sprint changed or cannot be edited in its current state. Load the latest information.');
  expect(update).toHaveBeenCalledWith(4, '2026-11-10', '2026-11-24', 7);
  // The date picker shows the edited dates in the interface format; the API received ISO dates (asserted above).
  expect(screen.getByLabelText('Başlangıç tarihi')).toHaveValue('10.11.2026');
  expect(screen.getByLabelText('Bitiş tarihi')).toHaveValue('24.11.2026');
  expect(saved).not.toHaveBeenCalled();
});

it('blocks repeated saves and updates the screen only after API success', async () => {
  let resolve!: (result: any) => void;
  update.mockImplementation(
    () =>
      new Promise(done => {
        resolve = done;
      }),
  );
  const saved = jest.fn();
  render(<SprintScheduleDialog sprint={sprint} theme="light" onClose={jest.fn()} onSaved={saved} />);
  const button = screen.getByRole('button', { name: 'Kaydet' });
  fireEvent.click(button);
  fireEvent.click(button);
  expect(update).toHaveBeenCalledTimes(1);
  expect(saved).not.toHaveBeenCalled();
  resolve({ id: 4, startDate: '2026-11-01', endDate: '2026-11-08', sprintRevision: 8 });
  await waitFor(() => expect(saved).toHaveBeenCalledTimes(1));
});

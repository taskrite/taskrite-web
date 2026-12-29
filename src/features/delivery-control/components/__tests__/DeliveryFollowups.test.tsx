import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import DeliveryFollowups from '../DeliveryFollowups';
import { fetchFollowups, mutateFollowup, FollowupApiError } from '../../api/deliveryControlApi';

jest.mock('../../api/deliveryControlApi', () => ({
  ...jest.requireActual('../../api/deliveryControlApi'),
  fetchFollowups: jest.fn(),
  mutateFollowup: jest.fn(),
}));
const row = {
  id: 1,
  requestedByUserId: 7,
  requestedToUserId: 8,
  requestedAt: '2026-11-08T09:00:00Z',
  status: 'awaitingResponse',
};
beforeEach(() => {
  jest.clearAllMocks();
  (fetchFollowups as jest.Mock).mockResolvedValue([]);
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: { getRandomValues: (bytes: Uint8Array) => bytes.fill(1) },
  });
});

test('unavailable backend does not present a working request action', async () => {
  (fetchFollowups as jest.Mock).mockRejectedValue(new FollowupApiError(503, 'followups_unavailable'));
  const { container } = render(<DeliveryFollowups productId={10} workType="Task" workId={1} userId={7} allowRequest />);
  await waitFor(() => expect(container).toBeEmptyDOMElement());
  expect(mutateFollowup).not.toHaveBeenCalled();
});

test('request uses a persisted API operation and ambiguous retries preserve its identity', async () => {
  (mutateFollowup as jest.Mock).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(row);
  render(<DeliveryFollowups productId={10} workType="Task" workId={1} userId={7} enabled allowRequest />);
  fireEvent.click(await screen.findByRole('button', { name: 'Request update' }));
  await screen.findByRole('alert');
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Request update' }));
  await waitFor(() => expect(mutateFollowup).toHaveBeenCalledTimes(2));
  expect((mutateFollowup as jest.Mock).mock.calls[0][2].operationId).toBe(
    (mutateFollowup as jest.Mock).mock.calls[1][2].operationId,
  );
});

test('only recipient sees explicit answer; normal comments never call this flow', async () => {
  (fetchFollowups as jest.Mock).mockResolvedValue([row]);
  (mutateFollowup as jest.Mock).mockResolvedValue({ ...row, status: 'answered' });
  render(<DeliveryFollowups productId={10} workType="Task" workId={1} userId={8} enabled />);
  fireEvent.change(await screen.findByRole('textbox'), { target: { value: 'Ready tomorrow' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send response' }));
  await waitFor(() =>
    expect(mutateFollowup).toHaveBeenCalledWith(10, 'answer', expect.objectContaining({ text: 'Ready tomorrow' }), 1),
  );
  expect(screen.queryByRole('button', { name: 'Send reminder' })).not.toBeInTheDocument();
});

test('late list results cannot expose a previous product request', async () => {
  let finish!: (value: unknown) => void;
  (fetchFollowups as jest.Mock)
    .mockImplementationOnce(
      () =>
        new Promise(resolve => {
          finish = resolve;
        }),
    )
    .mockResolvedValue([]);
  const view = render(<DeliveryFollowups productId={10} workType="Task" workId={1} userId={7} enabled />);
  view.rerender(<DeliveryFollowups productId={20} workType="Task" workId={2} userId={7} enabled />);
  await screen.findByText('No update requests.');
  await act(async () => {
    finish([row]);
  });
  expect(screen.queryByText('Awaiting response')).not.toBeInTheDocument();
});

test('hideWhenEmpty renders nothing without requests and shows rows once they exist', async () => {
  const { container } = render(
    <DeliveryFollowups productId={10} workType="Task" workId={1} userId={8} hideWhenEmpty />,
  );
  await waitFor(() => expect(fetchFollowups).toHaveBeenCalled());
  expect(container).toBeEmptyDOMElement();
  (fetchFollowups as jest.Mock).mockResolvedValue([row]);
  render(<DeliveryFollowups productId={10} workType="Task" workId={2} userId={8} hideWhenEmpty />);
  expect(await screen.findByText('Awaiting response')).toBeInTheDocument();
});

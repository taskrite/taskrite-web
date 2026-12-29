import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { PendingTaskShare } from '../PendingTaskShare';

test('asks for a conversation first and offers no share button yet', () => {
  render(
    <PendingTaskShare
      taskLabel="MOB-12"
      conversationName={null}
      locale="en"
      onShare={jest.fn()}
      onCancel={jest.fn()}
    />,
  );
  expect(screen.getByRole('status')).toHaveTextContent('Pick a conversation to share MOB-12 in.');
  expect(screen.queryByRole('button', { name: 'Share here' })).not.toBeInTheDocument();
});

test('shares only on confirm and reports a failure', async () => {
  const onShare = jest.fn().mockResolvedValue(false);
  render(
    <PendingTaskShare
      taskLabel="MOB-12"
      conversationName="Design"
      locale="en"
      onShare={onShare}
      onCancel={jest.fn()}
    />,
  );
  expect(screen.getByRole('status')).toHaveTextContent('Share MOB-12 in “Design”?');
  expect(onShare).not.toHaveBeenCalled();
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Share here' }));
  });
  expect(onShare).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('status')).toHaveTextContent('Could not share the task.');
});

test('cancel dismisses without sharing', () => {
  const onShare = jest.fn();
  const onCancel = jest.fn();
  render(
    <PendingTaskShare taskLabel="MOB-12" conversationName="Design" locale="en" onShare={onShare} onCancel={onCancel} />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(onCancel).toHaveBeenCalled();
  expect(onShare).not.toHaveBeenCalled();
});

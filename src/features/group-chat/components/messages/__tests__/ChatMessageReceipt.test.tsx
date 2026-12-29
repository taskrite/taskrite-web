import React from 'react';
import { act, render, screen } from '@testing-library/react';
import ChatMessageReceipt from '../ChatMessageReceipt';
import { TooltipLayer } from '@/components/ui/TooltipLayer';

test('sent and at-least-one read are compact icons with distinct accessible labels', async () => {
  const readLabel = 'Read by at least one participant';
  render(
    <>
      <TooltipLayer />
      <ChatMessageReceipt status="sent" label="Sent" />
      <ChatMessageReceipt status="read" label={readLabel} />
    </>,
  );
  const sent = screen.getByRole('img', { name: 'Sent' });
  const read = screen.getByRole('img', { name: readLabel });
  expect(sent.querySelector('path')?.getAttribute('d')).not.toBe(read.querySelector('path')?.getAttribute('d'));
  expect(screen.queryByText(readLabel)).not.toBeInTheDocument();
  act(() => {
    read.focus();
  });
  expect(read).toHaveFocus();
  expect(await screen.findByRole('tooltip')).toHaveTextContent(readLabel);
});

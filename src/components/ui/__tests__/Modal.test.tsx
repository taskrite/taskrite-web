import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import Modal from '../Modal';

test('dialog traps Tab and restores the opener on close', () => {
  const opener = document.createElement('button');
  document.body.appendChild(opener);
  opener.focus();
  const close = jest.fn();
  const { rerender, unmount } = render(
    <Modal open onClose={close} ariaLabel="Edit task">
      <input aria-label="Title" />
    </Modal>,
  );
  expect(screen.getByRole('dialog', { name: 'Edit task' })).toBeInTheDocument();
  expect(screen.getByLabelText('Title')).toHaveFocus();
  const closeButton = screen.getByRole('button', { name: 'Close' });
  closeButton.focus();
  fireEvent.keyDown(document, { key: 'Tab' });
  expect(screen.getByLabelText('Title')).toHaveFocus();
  fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
  expect(closeButton).toHaveFocus();
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(close).toHaveBeenCalledTimes(1);
  rerender(
    <Modal open={false} onClose={close}>
      <span />
    </Modal>,
  );
  expect(opener).toHaveFocus();
  unmount();
  opener.remove();
});

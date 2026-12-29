import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EnterpriseButton, enterpriseButtonClassName } from '../EnterpriseButton';
import { ConfirmationDialog } from '../ConfirmationDialog';
import { useDraftDismiss } from '@/hooks/useDraftDismiss';
import { LanguageProvider } from '@/context/LanguageContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';

test('async actions lock immediately, expose busy, and permit a later deliberate action', async () => {
  let finish!: () => void;
  const handler = jest.fn(
    () =>
      new Promise<void>(resolve => {
        finish = resolve;
      }),
  );
  render(
    <EnterpriseButton variant="primary" onClick={handler}>
      Save
    </EnterpriseButton>,
  );
  const button = screen.getByRole('button', { name: 'Save' });
  fireEvent.click(button);
  fireEvent.click(button);
  expect(handler).toHaveBeenCalledTimes(1);
  expect(button).toBeDisabled();
  expect(button).toHaveAttribute('aria-busy', 'true');
  await act(async () => finish());
  expect(button).toBeEnabled();
  userEvent.tab();
  userEvent.keyboard('{Enter}');
  expect(handler).toHaveBeenCalledTimes(2);
  await act(async () => finish());
});

test.each(['light', 'dark'])('%s semantic variants have focus/disabled states and named icon actions', theme => {
  render(
    <EnterpriseButton theme={theme} variant="ghost" size="touch" aria-label="Refresh" disabled>
      ↻
    </EnterpriseButton>,
  );
  expect(screen.getByRole('button', { name: 'Refresh' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Refresh' })).toHaveClass(
    'tr-enterprise-button',
    'tr-button-touch',
    'tr-button-ghost',
  );
  for (const variant of ['primary', 'secondary', 'ghost', 'destructive'] as const)
    expect(enterpriseButtonClassName(variant, 'default', theme)).toMatch(/focus-visible:outline/);
  expect(getWorkspaceStyles(theme === 'dark').textLabel).toBe('text-tr-text-secondary');
});

test('confirmation cancel, busy Escape, duplicate confirm, failure and retry', async () => {
  let reject!: (error: Error) => void;
  const cancel = jest.fn();
  const confirm = jest.fn(
    () =>
      new Promise<void>((_, no) => {
        reject = no;
      }),
  );
  render(
    <LanguageProvider initialLocale="en">
      <ConfirmationDialog
        open
        theme="light"
        title="Remove member"
        description="Access will be removed."
        objectName="Ada"
        onCancel={cancel}
        onConfirm={confirm}
      />
    </LanguageProvider>,
  );
  expect(screen.getByRole('dialog')).toHaveAccessibleName('Remove member');
  expect(screen.getByRole('dialog')).toHaveAccessibleDescription('Access will be removed.');
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
  expect(confirm).toHaveBeenCalledTimes(1);
  expect(cancel).not.toHaveBeenCalled();
  await act(async () => reject(new Error('synthetic')));
  expect(screen.getByRole('alert')).toHaveTextContent('could not be completed');
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(cancel).toHaveBeenCalledTimes(1);
});

test('draft close asks before discarding; cancel retains the draft and focus returns to opener', async () => {
  function Form() {
    const [open, setOpen] = React.useState(false);
    const [value, setValue] = React.useState('');
    const d = useDraftDismiss({ open, value, busy: false, onClose: () => setOpen(false), theme: 'light', scope: '1' });
    return (
      <>
        <button onClick={() => setOpen(true)}>Edit</button>
        {open && (
          <>
            <input aria-label="Draft" value={value} onChange={e => setValue(e.target.value)} />
            <button onClick={d.requestClose}>Close</button>
          </>
        )}
        {d.discardDialog}
      </>
    );
  }
  render(
    <LanguageProvider initialLocale="en">
      <Form />
    </LanguageProvider>,
  );
  fireEvent.click(screen.getByText('Edit'));
  fireEvent.change(screen.getByLabelText('Draft'), { target: { value: 'Unsaved' } });
  const close = screen.getByText('Close');
  close.focus();
  fireEvent.click(close);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus());
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(screen.getByLabelText('Draft')).toHaveValue('Unsaved');
  await waitFor(() => expect(close).toHaveFocus());
  fireEvent.click(close);
  await act(async () => fireEvent.click(screen.getByText('Discard changes')));
  expect(screen.queryByLabelText('Draft')).not.toBeInTheDocument();
});

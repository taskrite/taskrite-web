import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { LanguageProvider } from '../LanguageContext';
import { NotificationProvider, NotificationToaster, useNotification } from '../NotificationContext';
import { EnterpriseModal } from '@/components/layout/EnterpriseShell';

function renderNotifications(scopeKey = 'product:1') {
  let notify!: ReturnType<typeof useNotification>['addNotification'];
  function Probe() {
    notify = useNotification().addNotification;
    const [open, setOpen] = React.useState(false);
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>
          Open form
        </button>
        <EnterpriseModal theme="light" open={open} onClose={() => setOpen(false)} ariaLabel="Edit name">
          <label>
            Name <input defaultValue="Keep this draft" />
          </label>
          <button type="button" onClick={() => setOpen(false)}>
            Cancel
          </button>
        </EnterpriseModal>
      </>
    );
  }
  const view = (key: string) => (
    <LanguageProvider initialLocale="en">
      <NotificationProvider scopeKey={key}>
        <NotificationToaster />
        <Probe />
      </NotificationProvider>
    </LanguageProvider>
  );
  const result = render(view(scopeKey));
  return { changeScope: (key: string) => result.rerender(view(key)), add: () => notify, unmount: result.unmount };
}

const advance = (ms: number) =>
  act(() => {
    jest.advanceTimersByTime(ms);
  });
beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

it('announces successive messages in order and suppresses an active duplicate', () => {
  const { add, unmount } = renderNotifications();
  const trigger = screen.getByRole('button', { name: 'Open form' });
  trigger.focus();
  act(() => {
    add()('Saved A', 'success', 1);
    add()('Saved B', 'info');
    add()('Save failed', 'error');
    add()('Save failed', 'error');
  });
  expect(screen.getAllByRole('button', { name: /dismiss notification/i })).toHaveLength(3);
  expect(screen.getByRole('status')).toBeEmptyDOMElement();
  advance(80);
  expect(screen.getByRole('status')).toHaveTextContent('Saved A');
  expect(screen.getByRole('alert')).toBeEmptyDOMElement();
  expect(trigger).toHaveFocus();
  advance(850);
  expect(screen.getByRole('status')).toHaveTextContent('Saved B');
  advance(850);
  expect(screen.getByRole('alert')).toHaveTextContent('Save failed');
  expect(screen.getByRole('status')).toBeEmptyDOMElement();
  fireEvent.click(screen.getAllByRole('button', { name: /dismiss notification/i })[1]);
  expect(screen.getByRole('alert')).toBeEmptyDOMElement();
  advance(3500);
  expect(screen.queryByRole('button', { name: /dismiss notification/i })).toBeNull();
  unmount();
  expect(jest.getTimerCount()).toBe(0);
});

it('uses the open dialog for new announcements without taking focus or losing form input', () => {
  const { add } = renderNotifications();
  const trigger = screen.getByRole('button', { name: 'Open form' });
  fireEvent.click(trigger);
  const dialog = screen.getByRole('dialog', { name: 'Edit name' });
  const input = within(dialog).getByRole('textbox', { name: 'Name' });
  input.focus();
  fireEvent.change(input, { target: { value: 'Unsaved changes' } });
  act(() => add()('Unable to save', 'error'));
  advance(80);
  expect(within(dialog).getByRole('alert')).toHaveTextContent('Unable to save');
  expect(input).toHaveFocus();
  expect(input).toHaveValue('Unsaved changes');
  expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeEnabled();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
  expect(screen.getByRole('alert')).toBeEmptyDOMElement();
  expect(screen.getByRole('button', { name: /dismiss notification/i })).toBeVisible();
});

it('clears queued and displayed notifications and rejects old callbacks after A to B to A', () => {
  const { add, changeScope } = renderNotifications();
  const original = add();
  act(() => original('Old product', 'success'));
  changeScope('product:2');
  act(() => original('Old callback', 'error'));
  expect(screen.queryByText('Old product')).toBeNull();
  changeScope('product:1');
  act(() => {
    original('Old callback again', 'error');
    add()('Current product', 'info');
  });
  advance(80);
  expect(screen.getByRole('status')).toHaveTextContent('Current product');
  expect(screen.getByRole('alert')).toBeEmptyDOMElement();
  expect(screen.queryByText(/old callback/i)).toBeNull();
});

it('shows only the newest three floating toasts and collapses the rest', () => {
  const { add } = renderNotifications();
  act(() => {
    for (const name of ['One', 'Two', 'Three', 'Four', 'Five']) add()(name, 'info', 60_000);
  });
  expect(screen.getAllByRole('button', { name: /dismiss notification/i })).toHaveLength(3);
  expect(screen.queryByText('One')).not.toBeInTheDocument();
  expect(screen.getByText('Five')).toBeInTheDocument();
  expect(screen.getByText('+2 more')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Dismiss all' }));
  expect(screen.queryAllByRole('button', { name: /dismiss notification/i })).toHaveLength(0);
});

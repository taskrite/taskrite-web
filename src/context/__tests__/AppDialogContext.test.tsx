import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppDialogProvider, useAppDialog } from '../AppDialogContext';

const mutation = jest.fn();
function Owner({
  scope = 'product-1',
  title = 'Confirm removal',
  kind = 'confirm',
}: {
  scope?: string;
  title?: string;
  kind?: 'confirm' | 'input' | 'info' | 'error';
}) {
  const dialog = useAppDialog(() => scope);
  return (
    <button
      onClick={async () =>
        dialog.guard(async () => {
          if (kind === 'input') {
            const value = await dialog.input({ title, description: 'Plain input', label: 'Name', required: true });
            if (value !== null) await mutation(value);
          } else if (kind === 'info' || kind === 'error') {
            await dialog[kind === 'info' ? 'inform' : 'error']({
              title,
              description: '<b data-testid="untrusted-markup">plain & safe</b>',
            });
          } else if (
            await dialog.confirm({
              title,
              description: '<b data-testid="untrusted-markup">plain & safe</b>',
              objectName: '<i>record</i>',
              variant: 'danger',
            })
          )
            await mutation(scope);
        }, undefined)
      }
    >
      Open {title}
    </button>
  );
}
const tree = (scope = 'product-1', providerScope = 'workspace-1') => (
  <AppDialogProvider scopeKey={providerScope}>
    <Owner scope={scope} />
  </AppDialogProvider>
);
beforeEach(() => mutation.mockReset().mockResolvedValue(undefined));

test('plain text, accessible labels, safe initial focus, keyboard trap and focus restoration', async () => {
  render(tree());
  const opener = screen.getByRole('button', { name: 'Open Confirm removal' });
  opener.focus();
  fireEvent.click(opener);
  const modal = await screen.findByRole('dialog', { name: 'Confirm removal' });
  expect(modal).toHaveAttribute('aria-modal', 'true');
  expect(modal.getAttribute('aria-labelledby')).toBeTruthy();
  expect(modal.getAttribute('aria-describedby')).toBeTruthy();
  expect(within(modal).getByText('<b data-testid="untrusted-markup">plain & safe</b>')).toBeInTheDocument();
  expect(within(modal).getByText('<i>record</i>')).toBeInTheDocument();
  expect(within(modal).queryByTestId('untrusted-markup')).not.toBeInTheDocument();
  const cancel = within(modal).getByRole('button', { name: 'Cancel' });
  await waitFor(() => expect(cancel).toHaveFocus());
  userEvent.tab();
  expect(within(modal).getByRole('button', { name: 'Confirm' })).toHaveFocus();
  userEvent.tab();
  expect(cancel).toHaveFocus();
  fireEvent.click(cancel);
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(mutation).not.toHaveBeenCalled();
  await waitFor(() => expect(opener).toHaveFocus());
});

test.each(['cancel', 'escape', 'backdrop'])('%s never starts a mutation', async action => {
  render(tree());
  fireEvent.click(screen.getByText('Open Confirm removal'));
  const modal = await screen.findByRole('dialog');
  if (action === 'cancel') fireEvent.click(within(modal).getByText('Cancel'));
  else if (action === 'escape') fireEvent.keyDown(window, { key: 'Escape' });
  else {
    fireEvent.pointerDown(modal);
    fireEvent.pointerUp(modal);
  }
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(mutation).not.toHaveBeenCalled();
});

test('confirm and repeated activation start exactly one pending mutation', async () => {
  let done!: () => void;
  mutation.mockImplementation(
    () =>
      new Promise<void>(resolve => {
        done = resolve;
      }),
  );
  render(tree());
  const opener = screen.getByText('Open Confirm removal');
  fireEvent.click(opener);
  const confirm = within(await screen.findByRole('dialog')).getByText('Confirm');
  fireEvent.click(confirm);
  fireEvent.click(confirm);
  await waitFor(() => expect(mutation).toHaveBeenCalledTimes(1));
  fireEvent.click(opener);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(mutation).toHaveBeenCalledWith('product-1');
  await act(async () => done());
});

test.each(['entity', 'provider'])('%s scope change cancels the old action', async scopeKind => {
  const view = render(tree());
  fireEvent.click(screen.getByText('Open Confirm removal'));
  await screen.findByRole('dialog');
  view.rerender(
    tree(scopeKind === 'entity' ? 'product-2' : 'product-1', scopeKind === 'provider' ? 'workspace-2' : 'workspace-1'),
  );
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(mutation).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Open Confirm removal'));
  fireEvent.click(within(await screen.findByRole('dialog')).getByText('Confirm'));
  await waitFor(() => expect(mutation).toHaveBeenCalledTimes(1));
});

test('owner unmount and provider unmount cancel pending results', async () => {
  const view = render(tree());
  fireEvent.click(screen.getByText('Open Confirm removal'));
  await screen.findByRole('dialog');
  view.rerender(
    <AppDialogProvider>
      <span>No owner</span>
    </AppDialogProvider>,
  );
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(mutation).not.toHaveBeenCalled();
  view.rerender(tree());
  fireEvent.click(screen.getByText('Open Confirm removal'));
  await screen.findByRole('dialog');
  view.unmount();
  await act(async () => undefined);
  expect(mutation).not.toHaveBeenCalled();
});

test('independent owners queue without mixing results', async () => {
  render(
    <AppDialogProvider>
      <Owner title="One" scope="one" />
      <Owner title="Two" scope="two" />
    </AppDialogProvider>,
  );
  const first = screen.getByText('Open One'),
    second = screen.getByText('Open Two');
  first.focus();
  fireEvent.click(first);
  fireEvent.click(second);
  expect(await screen.findByRole('dialog', { name: 'One' })).toBeInTheDocument();
  fireEvent.click(screen.getByText('Cancel'));
  const next = await screen.findByRole('dialog', { name: 'Two' });
  fireEvent.click(within(next).getByText('Confirm'));
  await waitFor(() => expect(mutation).toHaveBeenCalledWith('two'));
  expect(mutation).toHaveBeenCalledTimes(1);
});

test('input validates required content and returns typed plain text', async () => {
  render(
    <AppDialogProvider>
      <Owner kind="input" />
    </AppDialogProvider>,
  );
  fireEvent.click(screen.getByText('Open Confirm removal'));
  const modal = await screen.findByRole('dialog');
  fireEvent.click(within(modal).getByText('Confirm'));
  expect(mutation).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: '<b>plain name</b>' } });
  fireEvent.click(within(modal).getByText('Confirm'));
  await waitFor(() => expect(mutation).toHaveBeenCalledWith('<b>plain name</b>'));
});

test.each(['info', 'error'] as const)(
  '%s acknowledgement renders safe text without a destructive action',
  async kind => {
    render(
      <AppDialogProvider theme="dark" locale="tr">
        <Owner kind={kind} />
      </AppDialogProvider>,
    );
    fireEvent.click(screen.getByText('Open Confirm removal'));
    const modal = await screen.findByRole('dialog');
    expect(within(modal).getByText('<b data-testid="untrusted-markup">plain & safe</b>')).toBeInTheDocument();
    expect(within(modal).getAllByRole('button')).toHaveLength(1);
    fireEvent.click(screen.getByText('Kapat'));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(mutation).not.toHaveBeenCalled();
  },
);

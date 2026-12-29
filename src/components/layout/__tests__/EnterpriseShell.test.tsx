import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EnterpriseModal, EnterpriseStatusBadge, PageHeader, PageTabs } from '../EnterpriseShell';

it('preserves native keyboard activation and exposes each view selection', () => {
  const tabs = [
    { id: 'board', label: 'Board' },
    { id: 'list', label: 'List' },
  ];
  function Views({ initial }: { initial: string }) {
    const [view, setView] = React.useState(initial);
    return <PageTabs theme="light" activeId={view} tabs={tabs} onChange={setView} />;
  }
  const { rerender } = render(<Views initial="board" />);
  expect(screen.getByRole('button', { name: 'Board' })).toHaveAttribute('aria-pressed', 'true');
  userEvent.tab();
  userEvent.tab();
  expect(screen.getByRole('button', { name: 'List' })).toHaveFocus();
  userEvent.keyboard('{enter}');
  expect(screen.getByRole('button', { name: 'List' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('button', { name: 'Board' })).toHaveAttribute('aria-pressed', 'false');
  rerender(<Views key="reopen" initial="list" />);
  expect(screen.getByRole('button', { name: 'List' })).toHaveAttribute('aria-pressed', 'true');
});

it('keeps page summary available and exposes header actions to the keyboard', () => {
  const onCreate = jest.fn();
  render(
    <PageHeader
      theme="dark"
      title="Products"
      meta={<span>4 products</span>}
      actions={[{ label: 'Create product', variant: 'primary', onClick: onCreate }]}
    />,
  );
  expect(screen.getByRole('heading', { name: 'Products', level: 1 })).toBeInTheDocument();
  expect(screen.getByText('4 products')).toBeVisible();
  userEvent.tab();
  expect(screen.getByRole('button', { name: 'Create product' })).toHaveFocus();
  userEvent.keyboard('{enter}');
  expect(onCreate).toHaveBeenCalledTimes(1);
});

it.each(['light', 'dark'] as const)('maps semantic status tokens in %s theme without changing its tone API', theme => {
  render(
    <EnterpriseStatusBadge theme={theme} tone="success" dot>
      Connected
    </EnterpriseStatusBadge>,
  );
  const badge = screen.getByText('Connected').closest('[data-status-tone="success"]');
  expect(badge).toHaveClass('tr-status-badge--success');
  expect(badge).toHaveAttribute('data-theme', theme);
  expect(badge?.querySelector('[aria-hidden="true"]')).toHaveClass('tr-status-indicator--success');
});

it('names the dialog, moves focus inside, closes on Escape and restores the trigger', async () => {
  function Example() {
    const [open, setOpen] = React.useState(false);
    return (
      <>
        <button onClick={() => setOpen(true)}>Edit product</button>
        <EnterpriseModal theme="light" open={open} onClose={() => setOpen(false)} ariaLabel="Product settings">
          <button onClick={() => setOpen(false)}>Cancel</button>
          <input aria-label="Product name" />
        </EnterpriseModal>
      </>
    );
  }
  render(<Example />);
  const trigger = screen.getByRole('button', { name: 'Edit product' });
  userEvent.click(trigger);
  const dialog = await screen.findByRole('dialog', { name: 'Product settings' });
  await waitFor(() => expect(dialog).toHaveFocus());
  userEvent.tab();
  expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
  userEvent.keyboard('{esc}');
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  await waitFor(() => expect(trigger).toHaveFocus());
});

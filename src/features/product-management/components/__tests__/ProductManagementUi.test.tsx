import { MemoryRouter } from 'react-router-dom';
import React from 'react';

import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ProductDrawerPanel } from '../ProductDrawerPanel';
import { ProductListCard } from '../ProductManagementUi';
import { emptyProductOpsSignal } from '../../utils/productManagementViewModel';

jest.mock('react-router-dom', () => {
  const { TextEncoder, TextDecoder } = jest.requireActual('util');
  Object.assign(global, { TextEncoder, TextDecoder });
  return jest.requireActual('react-router');
});

const ScopeContext = React.createContext({ companyId: 12, productId: 34 });

function DrawerForm() {
  const scope = React.useContext(ScopeContext);
  return (
    <>
      <input aria-label="Product name" defaultValue="Operations" />
      <button type="button">Save product</button>
      <output aria-label="Selected scope">
        {scope.companyId}:{scope.productId}
      </output>
    </>
  );
}

function DrawerHarness() {
  const [open, setOpen] = React.useState(false);
  return (
    <ScopeContext.Provider value={{ companyId: 56, productId: 78 }}>
      <button type="button" onClick={() => setOpen(true)}>
        Open products
      </button>
      <button type="button">Background action</button>
      <ProductDrawerPanel
        theme="dark"
        open={open}
        title="Product settings"
        subtitle="Operations"
        onClose={() => setOpen(false)}
      >
        <DrawerForm />
      </ProductDrawerPanel>
    </ScopeContext.Provider>
  );
}

it('excludes the closed drawer from accessibility and keyboard navigation without unmounting its form', () => {
  render(<DrawerHarness />);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  const hiddenDialog = screen.getByRole('dialog', { hidden: true });
  expect(hiddenDialog.parentElement).toHaveAttribute('inert');
  expect(hiddenDialog.parentElement).toHaveAttribute('aria-hidden', 'true');
  expect(screen.getByLabelText('Product name')).toHaveValue('Operations');
  userEvent.tab();
  expect(screen.getByRole('button', { name: 'Open products' })).toHaveFocus();
  userEvent.tab();
  expect(screen.getByRole('button', { name: 'Background action' })).toHaveFocus();
  // user-event v13/jsdom does not implement native inert tab exclusion.
  // Assert the inert/hidden contract above; do not claim a real browser Tab test.
  expect(hiddenDialog.parentElement).not.toBeVisible();
});

it('names the open dialog, focuses its first control and traps forward/reverse tab and outside focus', () => {
  const { container } = render(<DrawerHarness />);
  userEvent.click(screen.getByRole('button', { name: 'Open products' }));
  const dialog = screen.getByRole('dialog', { name: 'Product settings' });
  expect(dialog).toHaveAttribute('aria-modal', 'true');
  expect(container).toHaveAttribute('inert');
  const close = screen.getByRole('button', { name: 'Close panel' });
  const save = screen.getByRole('button', { name: 'Save product' });
  expect(close).toHaveFocus();
  userEvent.tab({ shift: true });
  expect(save).toHaveFocus();
  userEvent.tab();
  expect(close).toHaveFocus();
  userEvent.tab();
  expect(screen.getByRole('textbox', { name: 'Product name' })).toHaveFocus();
  userEvent.tab();
  expect(save).toHaveFocus();
  container.querySelector<HTMLButtonElement>('button')!.focus();
  expect(close).toHaveFocus();
});

it('closes with Escape, restores the opener and preserves form values and React company/product context', () => {
  // Model the native browser blur when the focused opener's subtree becomes inert.
  const setAttribute = HTMLElement.prototype.setAttribute;
  const inertSpy = jest.spyOn(HTMLElement.prototype, 'setAttribute').mockImplementation(function (
    this: HTMLElement,
    name,
    value,
  ) {
    setAttribute.call(this, name, value);
    if (name === 'inert' && this.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
  });
  const { container } = render(<DrawerHarness />);
  const opener = screen.getByRole('button', { name: 'Open products' });
  userEvent.click(opener);
  const input = screen.getByRole('textbox', { name: 'Product name' });
  userEvent.clear(input);
  userEvent.type(input, 'Draft name');
  expect(screen.getByLabelText('Selected scope')).toHaveTextContent('56:78');
  userEvent.keyboard('{esc}');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(container).not.toHaveAttribute('inert');
  expect(opener).toHaveFocus();
  userEvent.click(opener);
  expect(screen.getByRole('textbox', { name: 'Product name' })).toBe(input);
  expect(input).toHaveValue('Draft name');
  expect(screen.getByLabelText('Selected scope')).toHaveTextContent('56:78');
  userEvent.click(screen.getByRole('button', { name: 'Close panel' }));
  expect(opener).toHaveFocus();
  inertSpy.mockRestore();
});

it('closes only on the backdrop and restores prior inert attributes on unmount', () => {
  const existing = document.createElement('div');
  existing.setAttribute('inert', '');
  document.body.appendChild(existing);
  const { container, unmount } = render(<DrawerHarness />);
  userEvent.click(screen.getByRole('button', { name: 'Open products' }));
  fireEvent.click(screen.getByRole('dialog'));
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('dialog').parentElement!);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(container).not.toHaveAttribute('inert');
  expect(existing).toHaveAttribute('inert');
  userEvent.click(screen.getByRole('button', { name: 'Open products' }));
  unmount();
  expect(container).not.toHaveAttribute('inert');
  expect(existing).toHaveAttribute('inert');
  existing.remove();
});

it('selects a directory row with the keyboard and distinguishes unknown integration data from zero', async () => {
  const onClick = jest.fn();
  const props = {
    href: '/crm/products/1',
    theme: 'light' as const,
    locale: 'en',
    selected: true,
    onClick,
    health: 'healthy' as const,
    product: {
      id: 1,
      name: 'Operations',
      manager: 'Ada',
      managerUserId: 7,
      status: 'active' as const,
      teamSize: 4,
      createdAt: '',
      description: '',
    },
    signal: emptyProductOpsSignal,
    copy: {
      owner: 'Manager',
      members: 'Members',
      integrations: 'Integrations',
      active: 'Active',
      inactive: 'Inactive',
      attentionRequired: 'Attention required',
      setupRequired: 'Setup required',
    },
  };
  const { rerender } = render(<ProductListCard {...props} />, { wrapper: MemoryRouter });
  const row = screen.getByRole('link', { name: /Operations/ });
  expect(row).toHaveAttribute('aria-current', 'true');
  expect(row).toHaveAttribute('href', '/crm/products/1');
  expect(row).toHaveTextContent('—');
  userEvent.tab();
  expect(row).toHaveFocus();
  await act(async () => {
    userEvent.keyboard('{enter}');
  });
  expect(onClick).toHaveBeenCalledTimes(1);
  rerender(
    <ProductListCard
      {...props}
      theme="dark"
      signal={{ ...emptyProductOpsSignal, gitlabLoaded: true, gitlabConnections: 2 }}
    />,
  );
  expect(row).not.toHaveTextContent('—');
  expect(row).toHaveTextContent('2');
});

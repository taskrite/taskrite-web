import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { ProductOverview, ProductTabs, type ProductSection } from '../ProductWorkspace';
import { buildProductManagementCopy } from '../../utils/productManagementCopy';
import { emptyProductOpsSignal } from '../../utils/productManagementViewModel';
import { getT } from '@/i18n';
import type { Product } from '../../types';

jest.mock('react-router-dom', () => {
  const { TextEncoder, TextDecoder } = jest.requireActual('util');
  Object.assign(global, { TextEncoder, TextDecoder });
  return jest.requireActual('react-router');
});

const copy = buildProductManagementCopy(getT('en'));
const product: Product = {
  id: 9,
  name: 'Operations',
  description: '',
  manager: 'Ada',
  managerUserId: 7,
  teamSize: 2,
  status: 'active',
  createdAt: '2026-10-01',
};

test.each(['light', 'dark'] as const)(
  '%s overview distinguishes unknown and optional configuration and hides manager actions for members',
  theme => {
    render(
      <ProductOverview
        product={product}
        theme={theme}
        locale="en"
        copy={copy}
        signal={emptyProductOpsSignal}
        memberCount={2}
        canManage={false}
        onEdit={jest.fn()}
        onSelect={jest.fn()}
      />,
    );
    const health = screen.getByRole('heading', { name: 'Product health' }).closest('section')!;
    expect(within(health).getByText('Not verified')).toBeInTheDocument();
    expect(within(health).getByText('Optional')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Quick actions' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  },
);

test('tabs support roving focus and arrow/home/end navigation with their accessible panel', () => {
  function Tabs() {
    const [active, setActive] = React.useState<ProductSection>('overview');
    return (
      <>
        <ProductTabs
          active={active}
          onSelect={setActive}
          label="Product tabs"
          items={[
            { id: 'overview', label: 'Overview' },
            { id: 'members', label: 'Members' },
            { id: 'settings', label: 'Settings' },
          ]}
        />
        <div id="product-tab-panel" role="tabpanel" aria-labelledby={`product-tab-${active}`}>
          {active}
        </div>
      </>
    );
  }
  render(<Tabs />);
  const overview = screen.getByRole('tab', { name: 'Overview' });
  expect(overview).toHaveAttribute('tabindex', '0');
  fireEvent.keyDown(overview, { key: 'ArrowRight' });
  expect(screen.getByRole('tab', { name: 'Members' })).toHaveFocus();
  expect(screen.getByRole('tabpanel', { name: 'Members' })).toHaveTextContent('members');
  fireEvent.keyDown(document.activeElement!, { key: 'End' });
  expect(screen.getByRole('tab', { name: 'Settings' })).toHaveFocus();
  fireEvent.keyDown(document.activeElement!, { key: 'Home' });
  expect(overview).toHaveFocus();
  expect(overview).toHaveAttribute('aria-selected', 'true');
});

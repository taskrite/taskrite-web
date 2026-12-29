import React from 'react';
import { render, screen } from '@testing-library/react';
import { ProductManagerIdentity } from '../ProductManagerIdentity';
import type { Product } from '../../types';
jest.mock('@/components/ui/AuthenticatedImage', () => ({
  __esModule: true,
  default: (props: any) => <img src={props.src} alt={props.alt} data-authenticated="true" />,
}));
const product: Product = {
  id: 1,
  name: 'Operations',
  manager: 'Ada Lovelace',
  managerUserId: 7,
  status: 'active',
  teamSize: 3,
  createdAt: '',
  description: '',
  managerAvatarUrl: '/api/UserProfiles/avatar/7',
};
test.each(['light', 'dark'] as const)('manager uses existing private avatar in %s theme', theme => {
  render(<ProductManagerIdentity product={product} theme={theme} label="Manager" />);
  expect(screen.getByText('Ada Lovelace')).toBeInTheDocument();
  expect(screen.getByAltText('Ada Lovelace')).toHaveAttribute('data-authenticated', 'true');
});
test('missing photo uses full-name initials', () => {
  render(<ProductManagerIdentity product={{ ...product, managerAvatarUrl: null }} theme="light" />);
  expect(screen.getByText('AL')).toBeInTheDocument();
  expect(screen.queryByRole('img')).not.toBeInTheDocument();
});

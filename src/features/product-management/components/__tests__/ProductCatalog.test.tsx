import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { Product } from '../../types';
import { ProductCatalog } from '../ProductCatalog';

test('bounds the first render to 50 of 5,000 products and searches beyond the current page', () => {
  const products: Product[] = Array.from({ length: 5000 }, (_, i) => ({
    id: i + 1,
    name: `Product ${i + 1}`,
    description: '',
    manager: 'Ada',
    managerUserId: 1,
    teamSize: 1,
    createdAt: '',
    status: i % 2 === 0 ? 'active' : 'inactive',
  }));
  render(
    <ProductCatalog
      products={products}
      locale="en"
      renderProduct={product => <article key={product.id}>{product.name}</article>}
    />,
  );
  expect(screen.getAllByRole('article')).toHaveLength(50);
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(screen.getAllByRole('article')[0]).toHaveTextContent('Product 51');
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search products' }), { target: { value: 'Product 5000' } });
  expect(screen.getByRole('article')).toHaveTextContent('Product 5000');
  fireEvent.change(screen.getByRole('combobox', { name: 'Status' }), { target: { value: 'active' } });
  expect(screen.getByRole('status')).toHaveTextContent('No products match');
});

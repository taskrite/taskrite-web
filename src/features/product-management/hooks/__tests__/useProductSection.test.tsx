import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { useProductSection } from '../useProductSection';

jest.mock('react-router-dom', () => {
  const { TextEncoder, TextDecoder } = jest.requireActual('util');
  Object.assign(global, { TextEncoder, TextDecoder });
  return jest.requireActual('react-router');
});

const open = (address: string, canManage = false) =>
  renderHook((props: { canManage: boolean }) => useProductSection(props.canManage), {
    initialProps: { canManage },
    wrapper: ({ children }) => <MemoryRouter initialEntries={[address]}>{children}</MemoryRouter>,
  });

test('opens the tab a link names, and other tabs from there', () => {
  const { result } = open('/crm/products/1?section=members');
  expect(result.current[0]).toBe('members');
  act(() => result.current[1]('overview'));
  expect(result.current[0]).toBe('overview');
});

test.each(['/crm/products/1', '/crm/products/1?section=unknown'])('opens the overview for %s', address => {
  expect(open(address).result.current[0]).toBe('overview');
});

test('shows a tab of the manager only while the user may manage the product', () => {
  const { result, rerender } = open('/crm/products/1?section=settings');
  expect(result.current[0]).toBe('overview');
  rerender({ canManage: true });
  expect(result.current[0]).toBe('settings');
});

import React from 'react';
import { createPortal } from 'react-dom';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { AuthorizationBoundary } from '../AuthorizationBoundary';
import { acquireInert } from '@/lib/browser/inertLease';
jest.mock('react-router-dom', () => ({ useLocation: () => ({ pathname: '/test' }) }));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { userId: 7 } }) }));
jest.mock('@/context/ProductContext', () => ({ useProduct: () => ({ currentAccountId: 1, currentProductId: 2 }) }));

let mounts = 0;
const action = jest.fn();
function PrivateForm({ label = 'Tenant A' }: { label?: string }) {
  const [value, setValue] = React.useState('unsaved');
  React.useEffect(() => {
    mounts++;
  }, []);
  return (
    <>
      <input aria-label={label} value={value} onChange={event => setValue(event.target.value)} />
      {createPortal(<button onClick={action}>Private portal action</button>, document.body)}
    </>
  );
}
const fallback = <div role="status">Checking access</div>;
beforeAll(() => {
  const fs = require('fs');
  const style = document.createElement('style');
  style.setAttribute('data-test-auth-css', '');
  style.textContent = fs.readFileSync('src/components/feedback/authorizationBoundary.css', 'utf8');
  document.head.appendChild(style);
});
afterAll(() => document.querySelector('[data-test-auth-css]')?.remove());
beforeEach(() => {
  mounts = 0;
  action.mockClear();
});

test('initial pending never mounts private content, including portals', () => {
  render(
    <AuthorizationBoundary scope="A" status="pending" fallback={fallback}>
      <PrivateForm />
    </AuthorizationBoundary>,
  );
  expect(mounts).toBe(0);
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  expect(screen.queryByText('Private portal action')).not.toBeInTheDocument();
  expect(document.body).toHaveAttribute('data-taskrite-auth-checking');
});

test('same-scope checking retains the form but hides and blocks it and its body portal', () => {
  const tree = (status: 'allowed' | 'pending') => (
    <AuthorizationBoundary scope="A" status={status} fallback={fallback}>
      <PrivateForm />
    </AuthorizationBoundary>
  );
  const view = render(tree('allowed'));
  const input = screen.getByRole('textbox');
  fireEvent.change(input, { target: { value: 'My draft' } });
  const portal = screen.getByRole('button', { name: 'Private portal action' });
  view.rerender(tree('pending'));
  expect(input).toBeInTheDocument();
  expect(input).not.toBeVisible();
  expect(input.closest('[data-authorization-content]')).toHaveAttribute('inert');
  expect(input.closest('[data-authorization-content]')).toHaveAttribute('aria-hidden', 'true');
  expect(portal).not.toBeVisible();
  fireEvent.click(portal);
  expect(action).not.toHaveBeenCalled();
  view.rerender(tree('allowed'));
  expect(mounts).toBe(1);
  expect(screen.getByRole('textbox')).toHaveValue('My draft');
  expect(screen.getByRole('button', { name: 'Private portal action' })).toBeVisible();
  expect(document.body).not.toHaveAttribute('data-taskrite-auth-checking');
});

test('scope change drops the previous subtree immediately and never admits a new scope while pending', () => {
  const tree = (scope: string, status: 'allowed' | 'pending') => (
    <AuthorizationBoundary scope={scope} status={status} fallback={fallback}>
      <PrivateForm label={scope} />
    </AuthorizationBoundary>
  );
  const view = render(tree('A', 'allowed'));
  const old = screen.getByRole('textbox', { name: 'A' });
  view.rerender(tree('B', 'pending'));
  expect(old).not.toBeInTheDocument();
  expect(screen.queryByText('Private portal action')).not.toBeInTheDocument();
  expect(mounts).toBe(1);
  view.rerender(tree('B', 'allowed'));
  expect(screen.getByRole('textbox', { name: 'B' })).toHaveValue('unsaved');
  expect(mounts).toBe(2);
});

test.each(['revoke', 'network failure', 'logout'])(
  '%s removes retained content and retry remains closed until allowed',
  () => {
    const tree = (status: 'allowed' | 'pending' | 'denied') => (
      <AuthorizationBoundary scope="A" status={status} fallback={fallback}>
        <PrivateForm />
      </AuthorizationBoundary>
    );
    const view = render(tree('allowed'));
    view.rerender(tree('pending'));
    view.rerender(tree('denied'));
    expect(screen.queryByRole('textbox', { hidden: true })).not.toBeInTheDocument();
    expect(screen.queryByText('Private portal action')).not.toBeInTheDocument();
    view.rerender(tree('pending'));
    expect(mounts).toBe(1);
    view.rerender(tree('allowed'));
    expect(mounts).toBe(2);
  },
);

test('nested pending boundaries keep a single shield until all validators finish', () => {
  const tree = (outer: 'allowed' | 'pending', inner: 'allowed' | 'pending') => (
    <AuthorizationBoundary scope="A" status={outer} fallback={fallback}>
      <AuthorizationBoundary scope="A" status={inner} fallback={fallback}>
        <PrivateForm />
      </AuthorizationBoundary>
    </AuthorizationBoundary>
  );
  const view = render(tree('allowed', 'allowed'));
  view.rerender(tree('pending', 'pending'));
  expect(document.querySelectorAll('[data-taskrite-auth-shield]')).toHaveLength(1);
  view.rerender(tree('allowed', 'pending'));
  expect(document.body).toHaveAttribute('data-taskrite-auth-checking');
  view.rerender(tree('allowed', 'allowed'));
  expect(document.body).not.toHaveAttribute('data-taskrite-auth-checking');
  expect(mounts).toBe(1);
  act(() => view.unmount());
  expect(document.querySelectorAll('[data-taskrite-auth-shield]')).toHaveLength(0);
});

test('new body portals stay inaccessible without CSS and their latest display style is restored', async () => {
  const css = document.querySelector('[data-test-auth-css]')!;
  css.remove();
  const view = render(
    <AuthorizationBoundary scope="A" status="pending" fallback={fallback}>
      <PrivateForm />
    </AuthorizationBoundary>,
  );
  const portal = document.createElement('button');
  portal.textContent = 'Late private portal';
  portal.style.display = 'flex';
  portal.onclick = action;
  await act(async () => {
    document.body.appendChild(portal);
  });
  expect(portal).not.toBeVisible();
  fireEvent.click(portal);
  expect(action).not.toHaveBeenCalled();
  await act(async () => {
    portal.style.display = 'grid';
  });
  expect(portal).not.toBeVisible();
  expect(fireEvent.keyDown(document.body, { key: 'F5' })).toBe(true);
  expect(fireEvent.keyDown(document.body, { key: 'r', ctrlKey: true })).toBe(true);
  view.unmount();
  expect(portal.style.display).toBe('grid');
  portal.remove();
  document.head.appendChild(css);
});

test('same-scope updates continue through a retained hidden subtree', () => {
  const tree = (status: 'allowed' | 'pending', label: string) => (
    <AuthorizationBoundary scope="A" status={status} fallback={fallback}>
      <PrivateForm label={label} />
    </AuthorizationBoundary>
  );
  const view = render(tree('allowed', 'Original'));
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Keep draft' } });
  view.rerender(tree('pending', 'Realtime update'));
  view.rerender(tree('allowed', 'Realtime update'));
  expect(screen.getByRole('textbox', { name: 'Realtime update' })).toHaveValue('Keep draft');
  expect(mounts).toBe(1);
});

test('the real app root and retained page keep layout while private content and portals are blocked', async () => {
  const root = document.createElement('div');
  root.id = 'root';
  document.body.appendChild(root);
  const tree = (status: 'allowed' | 'pending' | 'denied') => (
    <>
      <header>Application shell</header>
      <AuthorizationBoundary scope="A" status={status} fallback={fallback}>
        <PrivateForm />
      </AuthorizationBoundary>
    </>
  );
  const view = render(tree('allowed'), { container: root });
  const input = screen.getByRole('textbox');
  fireEvent.change(input, { target: { value: 'Keep this draft' } });
  root.scrollTop = 120;
  view.rerender(tree('pending'));
  const content = input.closest('[data-authorization-content]') as HTMLElement;
  expect(root.style.display).not.toBe('none');
  expect(root).toHaveAttribute('inert');
  expect(root).toHaveAttribute('aria-hidden', 'true');
  expect(root.scrollTop).toBe(120); // DOM property retention, not a native scroll/layout measurement.
  expect(screen.getByText('Application shell')).toBeVisible();
  expect(content.style.display).not.toBe('none');
  expect(content.style.opacity).toBe('0');
  expect(input).not.toBeVisible();
  expect(screen.getByText('Private portal action')).not.toBeVisible();
  fireEvent.click(screen.getByText('Private portal action'));
  expect(action).not.toHaveBeenCalled();
  view.rerender(tree('allowed'));
  expect(input).toHaveValue('Keep this draft');
  expect(mounts).toBe(1);
  expect(root).not.toHaveAttribute('inert');
  expect(root).not.toHaveAttribute('aria-hidden');
  view.rerender(tree('denied'));
  expect(input).not.toBeInTheDocument();
  expect(screen.queryByText('Private portal action')).not.toBeInTheDocument();
  view.unmount();
  root.remove();
});

test.each([true, false])(
  'dialog and pending authorization release independent interaction locks: dialog closes first %s',
  dialogFirst => {
    const root = document.createElement('div');
    root.id = 'root';
    document.body.appendChild(root);
    const tree = (status: 'allowed' | 'pending') => (
      <AuthorizationBoundary scope="A" status={status} fallback={fallback}>
        <PrivateForm />
      </AuthorizationBoundary>
    );
    const view = render(tree('allowed'), { container: root });
    view.rerender(tree('pending'));
    const closeDialog = acquireInert(root);
    if (dialogFirst) {
      closeDialog();
      expect(root).toHaveAttribute('inert');
      view.rerender(tree('allowed'));
    } else {
      view.rerender(tree('allowed'));
      expect(root).toHaveAttribute('inert');
      closeDialog();
    }
    expect(root).not.toHaveAttribute('inert');
    view.unmount();
    root.remove();
  },
);

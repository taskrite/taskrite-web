import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import { useTaskCreateIntent } from '../useTaskCreateIntent';
import { canOfferTaskCreation, createTaskHref } from '../../utils/editor/createTaskIntent';
jest.mock('react-router-dom', () => {
  const util = jest.requireActual('util');
  Object.assign(global, { TextEncoder: util.TextEncoder, TextDecoder: util.TextDecoder });
  return jest.requireActual('react-router');
});
const open = jest.fn(),
  noSprint = jest.fn();
function Fixture({
  productId = 7,
  hasSprint = true,
  ready = true,
}: {
  productId?: number;
  hasSprint?: boolean;
  ready?: boolean;
}) {
  const location = useLocation(),
    navigate = useNavigate();
  const [shown, setShown] = React.useState(false);
  const [draft, setDraft] = React.useState('');
  useTaskCreateIntent({
    search: location.search,
    pathname: location.pathname,
    ready,
    productId,
    formOpen: shown,
    hasSprint,
    navigate,
    onOpen: backlog => {
      open(backlog);
      setShown(true);
      setDraft('');
    },
    onNoSprint: noSprint,
  });
  return (
    <>
      <output>{location.search || 'consumed'}</output>
      <button onClick={() => navigate(createTaskHref(7))}>New Task</button>
      <button onClick={() => navigate(-1)}>Back</button>
      <button onClick={() => navigate(1)}>Forward</button>
      {shown && (
        <section aria-label="Create task">
          <input aria-label="Draft" value={draft} onChange={e => setDraft(e.target.value)} />
          <button onClick={() => setShown(false)}>Close</button>
        </section>
      )}
    </>
  );
}
beforeEach(() => {
  open.mockClear();
  noSprint.mockClear();
});
test('intent opens once, preserves an open draft, is consumed with replace, and can reopen after close', () => {
  render(
    <MemoryRouter initialEntries={['/crm/dashboard', '/crm/task-management']}>
      <Fixture />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByText('New Task'));
  expect(screen.getByLabelText('Create task')).toBeInTheDocument();
  expect(open).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('status')).toHaveTextContent('consumed');
  fireEvent.change(screen.getByLabelText('Draft'), { target: { value: 'Keep unsaved' } });
  fireEvent.click(screen.getByText('New Task'));
  expect(open).toHaveBeenCalledTimes(1);
  expect(screen.getByLabelText('Draft')).toHaveValue('Keep unsaved');
  fireEvent.click(screen.getByText('Close'));
  fireEvent.click(screen.getByText('Back'));
  fireEvent.click(screen.getByText('Forward'));
  expect(screen.queryByLabelText('Create task')).not.toBeInTheDocument();
  fireEvent.click(screen.getByText('New Task'));
  expect(open).toHaveBeenCalledTimes(2);
});
test('wrong product is consumed without opening and no sprint uses the existing backlog flow', () => {
  const view = render(
    <MemoryRouter initialEntries={[createTaskHref(8)]}>
      <Fixture />
    </MemoryRouter>,
  );
  expect(open).not.toHaveBeenCalled();
  expect(screen.getByRole('status')).toHaveTextContent('consumed');
  view.unmount();
  render(
    <MemoryRouter initialEntries={[createTaskHref(7)]}>
      <Fixture hasSprint={false} />
    </MemoryRouter>,
  );
  expect(open).toHaveBeenCalledWith(true);
  expect(noSprint).toHaveBeenCalledTimes(1);
});
test.each([
  ['pending', 'Software Developer', 7],
  ['denied', 'CTO', 7],
  ['authorized', 'Other', 7],
  ['authorized', 'unknown', 7],
  ['authorized', 'CTO', null],
])('hides affordance for %s / %s / %s', (status, role, id) => {
  expect(canOfferTaskCreation(status, role, id)).toBe(false);
});
test.each(['CTO', 'Software Developer', 'Product Owner', 'member'])(
  'authorized %s retains the existing task API authority',
  role => expect(canOfferTaskCreation('authorized', role, 7)).toBe(true),
);

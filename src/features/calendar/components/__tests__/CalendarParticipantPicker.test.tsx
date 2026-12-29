import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CalendarParticipantPicker from '../CalendarParticipantPicker';
import { buildCalendarCopy } from '../../utils/copy';
import type { ProductUserOption } from '../../types';

const copy = buildCalendarCopy('en');
const users = Array.from({ length: 100 }, (_, index) => ({
  userId: index + 1,
  name: `Person ${index + 1}`,
  email: `person${index + 1}@example.test`,
}));
const originalResizeObserver = global.ResizeObserver;
beforeAll(() => {
  global.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});
afterAll(() => {
  global.ResizeObserver = originalResizeObserver;
});

function Picker({
  initial = [],
  directory = users,
  locale = 'en',
  theme = 'light',
}: {
  initial?: number[];
  directory?: ProductUserOption[];
  locale?: 'tr' | 'en';
  theme?: 'light' | 'dark';
}) {
  const [ids, setIds] = React.useState(initial);
  return (
    <>
      <CalendarParticipantPicker
        users={directory}
        value={ids}
        onChange={setIds}
        copy={buildCalendarCopy(locale)}
        theme={theme}
        disabled={false}
      />
      <output aria-label="IDs">{JSON.stringify(ids)}</output>
    </>
  );
}

it.each([15, 100])(
  'keeps %i users collapsed, searches email, toggles selection and shows empty results',
  async count => {
    render(<Picker directory={users.slice(0, count)} />);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: copy.invitePeople }));
    expect(await screen.findAllByRole('option')).toHaveLength(count);
    const search = screen.getByRole('combobox', { name: copy.searchParticipants });
    fireEvent.change(search, { target: { value: 'person12@' } });
    expect(screen.getAllByRole('option')).toHaveLength(1);
    userEvent.click(screen.getByRole('option', { name: /Person 12/ }));
    expect(screen.getByLabelText('IDs')).toHaveTextContent('[12]');
    expect(search).toHaveValue('person12@');
    userEvent.click(screen.getByRole('option', { name: /Person 12/ }));
    expect(screen.getByLabelText('IDs')).toHaveTextContent('[]');
    fireEvent.change(search, { target: { value: 'missing' } });
    expect(screen.getByText(copy.noParticipantsFound)).toBeInTheDocument();
  },
);

it('caps the summary, preserves unknown edit IDs and allows each visible selection to be removed', async () => {
  render(<Picker initial={[1, 2, 3, 999]} directory={[...users, users[0]]} />);
  expect(screen.getAllByRole('button', { name: /Remove participant/ })).toHaveLength(2);
  fireEvent.click(screen.getByRole('button', { name: '+2 more' }));
  expect(await screen.findAllByRole('option')).toHaveLength(101);
  expect(screen.getByRole('option', { name: 'Person 1 person1@example.test' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  fireEvent.click(screen.getByRole('button', { name: 'Remove participant: Person 1' }));
  expect(screen.getByLabelText('IDs')).toHaveTextContent('[2,3,999]');
  userEvent.click(screen.getByRole('option', { name: 'Existing participant #999' }));
  expect(screen.getByLabelText('IDs')).toHaveTextContent('[2,3]');
  fireEvent.click(screen.getByRole('button', { name: copy.clearSelection }));
  expect(screen.getByLabelText('IDs')).toHaveTextContent('[]');
});

it('supports ArrowDown/Enter selection, Escape and Tab without duplicating IDs', async () => {
  render(<Picker directory={users.slice(0, 2)} />);
  const search = screen.getByRole('combobox', { name: copy.searchParticipants });
  search.focus();
  userEvent.keyboard('{arrowdown}');
  await screen.findByRole('listbox');
  userEvent.keyboard('{enter}');
  await waitFor(() => expect(screen.getByLabelText('IDs')).toHaveTextContent('[1]'));
  userEvent.keyboard('{esc}');
  await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
  expect(search).toHaveFocus();
  userEvent.tab();
  expect(screen.getByRole('button', { name: 'Remove participant: Person 1' })).toHaveFocus();
});

it.each(['tr', 'en'] as const)('uses %s copy in a dark picker', async locale => {
  const localized = buildCalendarCopy(locale);
  render(<Picker locale={locale} theme="dark" />);
  fireEvent.click(screen.getByRole('button', { name: localized.invitePeople }));
  expect(await screen.findByRole('listbox')).toHaveClass('calendar-dark');
  expect(screen.getByRole('combobox', { name: localized.searchParticipants })).toHaveAttribute(
    'placeholder',
    localized.searchParticipantsPlaceholder,
  );
});

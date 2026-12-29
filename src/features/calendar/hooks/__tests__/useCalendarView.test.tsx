import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useCalendarView } from '../useCalendarView';
beforeEach(() => window.localStorage.clear());
function Fixture() {
  const state = useCalendarView(new URLSearchParams('view=week'));
  return (
    <>
      <output>
        {state.view}|{state.desktopView}|{state.mobileView}
      </output>
      <button onClick={() => state.setView('day')}>Day</button>
    </>
  );
}
const resize = (width: number) =>
  act(() => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
    window.dispatchEvent(new Event('resize'));
  });
test.each([390, 768, 1280, 1440])('%ipx preserves the desktop preference with mobile agenda priority', width => {
  resize(width);
  render(<Fixture />);
  expect(screen.getByRole('status')).toHaveTextContent(width < 768 ? 'agenda|week|agenda' : 'week|week|agenda');
  fireEvent.click(screen.getByText('Day'));
  expect(screen.getByRole('status')).toHaveTextContent(width < 768 ? 'day|week|day' : 'day|day|agenda');
});
test('resizing never overwrites the other device preference', () => {
  resize(1440);
  render(<Fixture />);
  resize(390);
  fireEvent.click(screen.getByText('Day'));
  resize(1280);
  expect(screen.getByRole('status')).toHaveTextContent('week|week|day');
  resize(390);
  expect(screen.getByRole('status')).toHaveTextContent('day|week|day');
});

test('remembers the selected view after remounting without overriding explicit links', () => {
  resize(1440);
  const first = render(<Fixture />);
  fireEvent.click(screen.getByText('Day'));
  first.unmount();
  function Saved() {
    const state = useCalendarView(new URLSearchParams());
    return <output>{state.view}</output>;
  }
  const saved = render(<Saved />);
  expect(screen.getByRole('status')).toHaveTextContent('day');
  saved.unmount();
  render(<Fixture />);
  expect(screen.getByRole('status')).toHaveTextContent('week|week|agenda');
});

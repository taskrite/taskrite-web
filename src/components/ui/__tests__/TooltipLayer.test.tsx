import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { TooltipLayer } from '../TooltipLayer';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

function setup(button: React.ReactElement) {
  return render(
    <>
      <TooltipLayer />
      {button}
    </>,
  );
}

test('hover shows a styled tooltip after a short delay and suppresses the native title', () => {
  setup(
    <button type="button" title="Archive task">
      A
    </button>,
  );
  const button = screen.getByRole('button');
  fireEvent.mouseOver(button);
  expect(button).not.toHaveAttribute('title');
  expect(screen.queryByRole('tooltip')).toBeNull();
  act(() => {
    jest.advanceTimersByTime(400);
  });
  expect(screen.getByRole('tooltip')).toHaveTextContent('Archive task');
  expect(button).toHaveAttribute('aria-describedby', 'tr-tooltip');
  fireEvent.mouseOut(button);
  expect(screen.queryByRole('tooltip')).toBeNull();
  expect(button).not.toHaveAttribute('aria-describedby');
});

test('an icon-only button keeps its accessible name when the title is moved', () => {
  setup(
    <button type="button" title="Close">
      <svg aria-hidden="true" />
    </button>,
  );
  const button = screen.getByRole('button');
  fireEvent.mouseOver(button);
  expect(screen.getByRole('button', { name: 'Close' })).toBe(button);
  act(() => {
    jest.advanceTimersByTime(400);
  });
  // The tooltip would only repeat the name, so it is not added as a description.
  expect(button).not.toHaveAttribute('aria-describedby');
});

// Touch-follow-up hovers are filtered by time; that path is covered in the browser, not in jsdom.
test('Escape closes the tooltip', () => {
  setup(
    <button type="button" title="Details">
      D
    </button>,
  );
  const button = screen.getByRole('button');
  fireEvent.mouseOver(button);
  act(() => {
    jest.advanceTimersByTime(400);
  });
  expect(screen.getByRole('tooltip')).toBeInTheDocument();
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('tooltip')).toBeNull();
});

test('elements can opt out of the shared tooltip', () => {
  setup(
    <button type="button" title="Native" data-tooltip-native="">
      N
    </button>,
  );
  const button = screen.getByRole('button');
  fireEvent.mouseOver(button);
  act(() => {
    jest.advanceTimersByTime(400);
  });
  expect(button).toHaveAttribute('title', 'Native');
  expect(screen.queryByRole('tooltip')).toBeNull();
});

import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { TraceViewer } from '../TraceViewer';

test('search navigates across loaded log pages and retains context around a match', () => {
  const lines = Array.from({ length: 601 }, (_, index) =>
    index === 300 || index === 600 ? `needle ${index}` : `line ${index}`,
  );
  render(<TraceViewer locale="en" trace={lines.join('\n')} truncated />);

  const log = screen.getByLabelText('Job log');
  expect(log).toHaveTextContent('line 199');
  expect(log).not.toHaveTextContent('line 200');
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'needle' } });
  expect(screen.getByText('1 / 2 · matching lines')).toBeInTheDocument();
  expect(log.querySelector('mark')).toHaveTextContent('needle 300');
  expect(log).toHaveTextContent('line 299');
  fireEvent.click(screen.getByRole('button', { name: 'Next match' }));
  expect(log.querySelector('mark')).toHaveTextContent('needle 600');
  fireEvent.click(screen.getByRole('button', { name: 'Wrap lines' }));
  expect(log).toHaveAttribute('data-wrap', 'true');
  expect(screen.getByText(/loaded log only.*truncated/)).toBeInTheDocument();
});

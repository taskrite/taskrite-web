import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { ColumnQuickCreate } from '../ColumnQuickCreate';

test('creates tasks one after another from the column footer and closes on Escape', async () => {
  const onCreate = jest.fn().mockResolvedValue(true);
  render(<ColumnQuickCreate columnLabel="Review" locale="en" onCreate={onCreate} />);
  fireEvent.click(screen.getByRole('button', { name: /Create task/ }));
  const input = screen.getByRole('textbox', { name: 'New task title in Review' });
  expect(input).toHaveFocus();
  fireEvent.change(input, { target: { value: '  Fix tax rounding  ' } });
  await act(async () => {
    fireEvent.submit(input.closest('form')!);
  });
  expect(onCreate).toHaveBeenCalledWith('Fix tax rounding');
  expect(input).toHaveValue('');
  // Blank titles are not sent.
  await act(async () => {
    fireEvent.submit(input.closest('form')!);
  });
  expect(onCreate).toHaveBeenCalledTimes(1);
  fireEvent.keyDown(input, { key: 'Escape' });
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
});

test('keeps the typed title when creation fails', async () => {
  const onCreate = jest.fn().mockResolvedValue(false);
  render(<ColumnQuickCreate columnLabel="Todo" locale="tr" onCreate={onCreate} />);
  fireEvent.click(screen.getByRole('button', { name: /Görev oluştur/ }));
  const input = screen.getByRole('textbox');
  fireEvent.change(input, { target: { value: 'Kampanya kodu' } });
  await act(async () => {
    fireEvent.submit(input.closest('form')!);
  });
  expect(input).toHaveValue('Kampanya kodu');
});

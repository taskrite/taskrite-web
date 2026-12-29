import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DatePicker, {
  DateInput,
  DateTimePicker,
  formatDateOnly,
  formatDateTimeLocal,
  parseDateOnly,
  parseDateTimeLocal,
} from '../DatePicker';

describe('DatePicker utilities', () => {
  it('parses manual DD.MM.YYYY dates and serializes date-only values without timezone shifts', () => {
    const parsed = parseDateOnly('29.02.2024');

    expect(parsed).not.toBeNull();
    expect(formatDateOnly(parsed)).toBe('2024-02-29');
  });

  it('rejects invalid dates', () => {
    expect(parseDateOnly('31.02.2024')).toBeNull();
    expect(parseDateOnly('not a date')).toBeNull();
  });

  it('keeps local date-time values in input format', () => {
    const parsed = parseDateTimeLocal('2026-10-04T09:30');

    expect(formatDateTimeLocal(parsed)).toBe('2026-10-04T09:30');
  });
});

describe('DatePicker components', () => {
  it('commits manual date entry as yyyy-MM-dd through DateInput', async () => {
    const onChange = jest.fn();
    render(<DateInput value="" onChange={onChange} aria-label="Due date" />);

    await userEvent.type(screen.getByLabelText('Due date'), '04.10.2026');

    expect(onChange).toHaveBeenLastCalledWith('2026-10-04');
  });

  it('marks invalid manual dates without committing them', async () => {
    const onChange = jest.fn();
    render(<DateInput value="" onChange={onChange} aria-label="Due date" />);

    await userEvent.type(screen.getByLabelText('Due date'), '31.02.2026');

    expect(screen.getByLabelText('Due date')).toHaveAttribute('aria-invalid', 'true');
    expect(onChange).not.toHaveBeenCalledWith('2026-02-31');
  });

  it('clears optional dates', async () => {
    const onChange = jest.fn();
    render(<DatePicker selected={new Date(2026, 9, 4)} onChange={onChange} isClearable aria-label="Due date" />);

    await userEvent.click(screen.getByRole('button', { name: 'Open Due date calendar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Clear' }));

    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it('prevents selecting dates before minDate', async () => {
    const onChange = jest.fn();
    render(
      <DatePicker
        selected={new Date(2026, 9, 4)}
        onChange={onChange}
        minDate={new Date(2026, 9, 4)}
        aria-label="Start date"
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Open Start date calendar' }));

    const blockedDay = screen.getByRole('button', { name: '3' });
    expect(blockedDay).toBeDisabled();
  });

  it('updates date-time values with 24-hour time controls', async () => {
    const onChange = jest.fn();
    render(<DateTimePicker value="2026-10-04T09:00" onChange={onChange} aria-label="Starts" />);

    await userEvent.click(screen.getByRole('button', { name: 'Open Starts calendar' }));
    await userEvent.selectOptions(screen.getByLabelText('Minute'), '30');

    expect(onChange).toHaveBeenLastCalledWith('2026-10-04T09:30');
  });
});

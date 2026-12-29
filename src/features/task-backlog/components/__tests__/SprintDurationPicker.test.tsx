import { fireEvent, render, screen } from '@testing-library/react';
import { SprintDurationPicker } from '../SprintDurationPicker';

it('shows every length as a radio and reports the picked one', () => {
  const onChange = jest.fn();
  render(<SprintDurationPicker value={2} onChange={onChange} label="Süre" locale="tr" name="duration" />);
  const group = screen.getByRole('group', { name: 'Süre' });
  expect(group).toBeInTheDocument();
  expect(screen.getAllByRole('radio')).toHaveLength(5);
  expect(screen.getByRole('radio', { name: '2 hafta' })).toBeChecked();
  fireEvent.click(screen.getByRole('radio', { name: '3 hafta' }));
  expect(onChange).toHaveBeenLastCalledWith(3);
  fireEvent.click(screen.getByRole('radio', { name: 'Özel tarih' }));
  expect(onChange).toHaveBeenLastCalledWith('custom');
});

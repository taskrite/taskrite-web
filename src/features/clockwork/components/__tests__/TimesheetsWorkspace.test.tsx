import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { buildTimesheetModel } from '../../utils/model';
import { TimesheetsWorkspace } from '../TimesheetsWorkspace';
import { LanguageProvider } from '@/context/LanguageContext';

it('exposes the horizontally scrollable timesheet as a keyboard reachable region', () => {
  const weekDays = Array.from({ length: 7 }, (_, index) => new Date(2026, 9, 12 + index));
  const rows = buildTimesheetModel([], weekDays);
  render(
    <LanguageProvider initialLocale="tr">
      <TimesheetsWorkspace
        theme="light"
        locale="tr-TR"
        rows={rows}
        weekDays={weekDays}
        todayKey="2026-10-15"
        totalHours={0}
        billableHours={0}
        getCategoryLabel={category => category}
        formatDate={(value, options) =>
          new Intl.DateTimeFormat('tr-TR', options).format(value instanceof Date ? value : new Date(value))
        }
        currentUserId={1}
        setSelectedCell={jest.fn()}
      />
    </LanguageProvider>,
  );

  const region = screen.getByRole('region', { name: 'Haftalık zaman çizelgesi tablosu, yatay kaydırılabilir' });
  expect(region).toHaveAttribute('tabindex', '0');
  expect(region).toHaveClass('clockwork-timesheet-scroll');
});

it('shows developer rows including members without worklogs and opens the clicked person/day', () => {
  const weekDays = [new Date(2026, 9, 15)];
  const rows = buildTimesheetModel([], weekDays, [
    { userId: 1, name: 'Ada', roleName: 'Software Developer' },
    { userId: 2, name: 'Grace', roleName: 'QA Engineer' },
  ]);
  const selected = jest.fn();
  render(
    <LanguageProvider initialLocale="tr">
      <TimesheetsWorkspace
        theme="light"
        locale="tr-TR"
        rows={rows}
        weekDays={weekDays}
        todayKey="2026-10-15"
        totalHours={0}
        billableHours={0}
        currentUserId={1}
        getCategoryLabel={value => value}
        formatDate={() => '15 Ekim'}
        setSelectedCell={selected}
      />
    </LanguageProvider>,
  );
  expect(screen.getByRole('columnheader', { name: 'Geliştirici' })).toBeInTheDocument();
  expect(screen.getByText('Ada')).toBeInTheDocument();
  expect(screen.getByText('Grace')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Grace · 15 Ekim/ }));
  expect(selected).toHaveBeenCalledWith(
    expect.objectContaining({ developer: 'Grace', developerId: 2, date: '2026-10-15', entries: [] }),
  );
  expect(screen.queryByRole('columnheader', { name: 'Görev / Proje' })).toBeNull();
});

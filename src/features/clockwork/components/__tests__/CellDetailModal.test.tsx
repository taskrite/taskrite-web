import React from 'react';
import { render, screen } from '@testing-library/react';
import { CellDetailModal } from '../CellDetailModal';
import { LanguageProvider } from '@/context/LanguageContext';
import type { TimeEntry } from '../../types';

const entry = (patch: Partial<TimeEntry>): TimeEntry => ({
  id: 1,
  task: 'Saved task title',
  taskId: 99,
  developer: 'Ada',
  developerId: 1,
  project: 'TaskRite',
  date: '2026-11-10',
  hours: 1,
  category: 'development',
  notes: 'Private note not part of the summary',
  startTime: '09:00',
  endTime: '10:00',
  ...patch,
});
const props = {
  theme: 'light' as const,
  canEdit: () => false,
  onClose: jest.fn(),
  onAdd: jest.fn(),
  onEntryClick: jest.fn(),
  onEntryEdit: jest.fn(),
  formatDate: () => '10 Kasım',
};

test('person/day details display the assigned task title or the manual worklog title', () => {
  render(
    <LanguageProvider initialLocale="tr">
      <CellDetailModal
        {...props}
        canAdd={false}
        cell={{
          developer: 'Ada',
          developerId: 1,
          date: '2026-11-10',
          entries: [entry({}), entry({ id: 2, taskId: undefined, task: 'Planning workshop' })],
        }}
        tasks={new Map([[99, { id: 99, title: 'Current linked task', status: 'open', priority: 'medium' }]])}
      />
    </LanguageProvider>,
  );
  expect(screen.getByRole('heading', { name: 'Ada' })).toBeInTheDocument();
  expect(screen.getByText('Current linked task')).toBeInTheDocument();
  expect(screen.getByText('Planning workshop')).toBeInTheDocument();
  expect(screen.queryByText('Saved task title')).toBeNull();
  expect(screen.queryByText('Private note not part of the summary')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Zaman kaydı ekle' })).toBeNull();
});

test('empty cells show no records and only offer adding a worklog for the current user', () => {
  const tree = (canAdd: boolean) => (
    <LanguageProvider initialLocale="tr">
      <CellDetailModal
        {...props}
        canAdd={canAdd}
        cell={{ developer: 'Ada', developerId: 1, date: '2026-11-10', entries: [] }}
      />
    </LanguageProvider>
  );
  const result = render(tree(false));
  expect(screen.getByText('Bu hücrede zaman kaydı yok')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Zaman kaydı ekle' })).toBeNull();
  result.rerender(tree(true));
  expect(screen.getByRole('button', { name: 'Zaman kaydı ekle' })).toBeInTheDocument();
});

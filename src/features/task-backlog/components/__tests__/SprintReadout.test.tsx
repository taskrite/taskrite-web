import React from 'react';
import { render, screen } from '@testing-library/react';
import { SprintReadout } from '../SprintReadout';
import { summarizeSprintTasks } from '../../utils/sprintPlanningModel';
import type { TaskItem } from '@/features/task-management';

jest.mock('../../api/sprintPlanningApi', () => ({ fetchSprintAnalytics: () => Promise.resolve({}) }));
const tasks = [
  { id: 1, storyPoints: 8 },
  { id: 2, storyPoints: 5 },
] as TaskItem[];
const summary = summarizeSprintTasks(tasks, () => false);

test('warns when the planned points exceed the sprint capacity', () => {
  render(<SprintReadout summary={summary} total={2} target={10} locale="en" />);
  expect(screen.getByRole('status')).toHaveTextContent('13 SP');
  expect(screen.getByRole('status')).toHaveTextContent('10 SP');
});

test('stays quiet within capacity or while only part of the sprint is loaded', () => {
  const { rerender } = render(<SprintReadout summary={summary} total={2} target={20} locale="en" />);
  expect(screen.queryByRole('status')).toBeNull();
  rerender(<SprintReadout summary={summary} total={5} target={10} locale="en" />);
  expect(screen.queryByRole('status')).toBeNull();
});

import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import TaskDetailHeader from '../TaskDetailHeader';
import { taskDetailFixture } from '../__fixtures__/taskDetailFixture';

// The watch button loads its state over the network; these tests only cover the title draft.
jest.mock('../TaskWatchButton', () => ({ __esModule: true, default: () => null }));

test('optimistic title at an already observed revision cannot acknowledge a dirty draft before409', () => {
  const props = taskDetailFixture({ onSaveTitle: jest.fn() });
  const base = { ...props.selectedTask, revision: '0x0000000000000001' };
  const renderHeader = (task: any) => (
    <TaskDetailHeader {...props} selectedTask={task} propertiesOpen={false} onToggleProperties={jest.fn()} />
  );
  const { rerender } = render(renderHeader(base));
  const input = screen.getByRole('textbox', { name: 'Task title' });
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value: 'Keep this draft' } });
  const remote = { ...base, title: 'Other tab', revision: '0x0000000000000002' };
  rerender(renderHeader(remote));
  fireEvent.blur(input);
  rerender(renderHeader({ ...remote, title: 'Keep this draft' }));
  rerender(renderHeader(remote));
  expect(input).toHaveValue('Keep this draft');
  // A real canonical success at a newer-than-submission revision may acknowledge the draft.
  fireEvent.blur(input);
  rerender(renderHeader({ ...remote, title: 'Keep this draft', revision: '0x0000000000000003' }));
  rerender(renderHeader({ ...remote, title: 'Later canonical', revision: '0x0000000000000004' }));
  expect(input).toHaveValue('Later canonical');
});

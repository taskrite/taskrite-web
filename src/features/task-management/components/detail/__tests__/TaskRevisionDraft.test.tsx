import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import TaskDetailHeader from '../TaskDetailHeader';
import { taskDetailFixture } from '../__fixtures__/taskDetailFixture';

// The watch button loads its state over the network; these tests only cover the title draft.
jest.mock('../TaskWatchButton', () => ({ __esModule: true, default: () => null }));

test('a newer canonical title cannot silently erase a dirty versioned draft', () => {
  const onSaveTitle = jest.fn();
  const props = taskDetailFixture({ onSaveTitle });
  const task = { ...props.selectedTask, revision: '0x0000000000000001' };
  const { rerender } = render(
    <TaskDetailHeader {...props} selectedTask={task} propertiesOpen={false} onToggleProperties={jest.fn()} />,
  );
  const input = screen.getByRole('textbox', { name: 'Task title' });
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value: 'Unsaved local draft' } });
  rerender(
    <TaskDetailHeader
      {...props}
      selectedTask={{ ...task, title: 'New canonical title', revision: '0x0000000000000002' }}
      propertiesOpen={false}
      onToggleProperties={jest.fn()}
    />,
  );
  expect(input).toHaveValue('Unsaved local draft');
  fireEvent.blur(input);
  expect(onSaveTitle).toHaveBeenCalledWith('Unsaved local draft');
  expect(input).toHaveValue('Unsaved local draft');
});

test('changing task identity discards the previous task draft', () => {
  const props = taskDetailFixture();
  const task = { ...props.selectedTask, revision: '0x0000000000000001' };
  const { rerender } = render(
    <TaskDetailHeader {...props} selectedTask={task} propertiesOpen={false} onToggleProperties={jest.fn()} />,
  );
  const input = screen.getByRole('textbox', { name: 'Task title' });
  fireEvent.change(input, { target: { value: 'Previous task draft' } });
  rerender(
    <TaskDetailHeader
      {...props}
      selectedTask={{ ...task, id: 99, title: 'Other task', revision: '0x0000000000000002' }}
      propertiesOpen={false}
      onToggleProperties={jest.fn()}
    />,
  );
  expect(input).toHaveValue('Other task');
});

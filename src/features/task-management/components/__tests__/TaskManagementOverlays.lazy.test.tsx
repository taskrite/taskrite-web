import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import Overlays from '../TaskManagementOverlays';
import { overlaysFixture } from '../__fixtures__/overlaysFixture';
const mockModuleLoad = jest.fn();
jest.mock('../detail/TaskDetailDrawer', () => {
  mockModuleLoad();
  return { __esModule: true, default: ({ selectedTask }: any) => <div data-testid="drawer">{selectedTask.title}</div> };
});

test('board does not load detail code until opened, and closing during import does not reopen it', async () => {
  const close = jest.fn();
  const props = overlaysFixture({
    locale: 'en',
    theme: 'dark',
    columns: [],
    tasksByColumn: {},
    handleCloseTaskDetail: close,
    selectedTask: { id: 1, title: 'Draft' },
  });
  const view = render(<Overlays {...props} showTaskDetail={false} />);
  expect(mockModuleLoad).not.toHaveBeenCalled();
  view.rerender(<Overlays {...props} showTaskDetail />);
  expect(screen.getByRole('status')).toHaveTextContent('Loading task details');
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(close).toHaveBeenCalledTimes(1);
  view.rerender(<Overlays {...props} showTaskDetail={false} />);
  await act(async () => {});
  expect(screen.queryByTestId('drawer')).not.toBeInTheDocument();
  view.rerender(
    <Overlays {...props} {...overlaysFixture({ showTaskDetail: true, selectedTask: { id: 2, title: 'New task' } })} />,
  );
  expect(await screen.findByTestId('drawer')).toHaveTextContent('New task');
  expect(mockModuleLoad).toHaveBeenCalledTimes(1);
});

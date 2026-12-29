jest.mock('@/features/delivery-control/components/DeliveryFollowups', () => () => null);
import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import GlobalTaskDetailDrawer from '../GlobalTaskDetailDrawer';
import { getTaskDetail } from '@/features/task-management';
import { authFetch } from '@/lib/api/apiClient';

let mockLocation = { pathname: '/crm/dashboard', search: '?taskId=1' };
const mockNavigate = jest.fn();
jest.mock('@/context/LanguageContext', () => ({ useI18n: () => ({ locale: 'tr', t: require('@/i18n').getT('tr') }) }));
let mockRestricted = false;
let mockWorkspaceLoading = false;
jest.mock('@/context/WorkspaceExperienceContext', () => ({
  useWorkspaceExperience: () => ({
    isRestrictedSupportUser: mockRestricted,
    isLoading: mockWorkspaceLoading,
    productRoleName: mockRestricted ? 'Other' : 'Software Developer',
  }),
}));
jest.mock('react-router-dom', () => ({ useLocation: () => mockLocation, useNavigate: () => mockNavigate }));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { userId: 7, name: 'User' } }) }));
jest.mock('@/context/ProductContext', () => ({ useProduct: () => ({ currentProductId: 10 }) }));
jest.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));
jest.mock('@/features/task-management', () => ({ getTaskDetail: jest.fn() }));
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
jest.mock('@/components/ui/GlobalObjectDrawerShell', () => ({
  __esModule: true,
  default: ({ title, actions, children }: any) => (
    <section>
      <h1>{title}</h1>
      {actions}
      {children}
    </section>
  ),
}));

const task = (id: number) => ({
  id,
  productId: id === 1 ? 10 : 20,
  title: `Task ${id}`,
  status: 'todo',
  priority: 'medium',
  description: '',
  comments: [],
  attachments: [],
  tags: [],
  assignee: 'Owner',
});
beforeEach(() => {
  mockRestricted = false;
  mockWorkspaceLoading = false;
  mockLocation = { pathname: '/crm/dashboard', search: '?taskId=1' };
  jest.clearAllMocks();
});

test('same-scope permission revalidation preserves the unsaved global task comment', async () => {
  (getTaskDetail as jest.Mock).mockResolvedValue(task(1));
  const view = render(<GlobalTaskDetailDrawer />);
  await screen.findByRole('heading', { name: 'Task 1' });
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Keep global task draft' } });
  mockWorkspaceLoading = true;
  await act(async () => {
    view.rerender(<GlobalTaskDetailDrawer />);
  });
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  mockWorkspaceLoading = false;
  await act(async () => {
    view.rerender(<GlobalTaskDetailDrawer />);
  });
  expect(screen.getByRole('textbox')).toHaveValue('Keep global task draft');
  expect(getTaskDetail).toHaveBeenCalledTimes(2);
});

test('Other cannot bypass task access through a manually entered drawer URL', async () => {
  mockRestricted = true;
  render(<GlobalTaskDetailDrawer />);
  await act(async () => {});
  expect(getTaskDetail).not.toHaveBeenCalled();
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  expect(screen.getByText(/görüntüleme yetkiniz yok/)).toBeInTheDocument();
});

test('late task detail cannot replace the newly selected task or its full-page product context', async () => {
  let old!: (value: any) => void;
  (getTaskDetail as jest.Mock)
    .mockImplementationOnce(
      () =>
        new Promise(resolve => {
          old = resolve;
        }),
    )
    .mockResolvedValueOnce(task(2));
  const { rerender } = render(<GlobalTaskDetailDrawer />);
  expect(screen.getByRole('button', { name: /yönetiminde aç/ })).toBeDisabled();
  mockLocation = { ...mockLocation, search: '?taskId=2' };
  rerender(<GlobalTaskDetailDrawer />);
  await screen.findByRole('heading', { name: 'Task 2' });
  await act(async () => {
    old(task(1));
  });
  expect(screen.getByRole('heading', { name: 'Task 2' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /yönetiminde aç/ }));
  expect(mockNavigate).toHaveBeenCalledWith('/crm/products/20/tasks/2');
});

test('a comment completion from the old task preserves the new task draft and does not refresh the old selection', async () => {
  (getTaskDetail as jest.Mock).mockImplementation(async id => task(id));
  let finish!: (value: any) => void;
  (authFetch as jest.Mock).mockImplementationOnce(
    () =>
      new Promise(resolve => {
        finish = resolve;
      }),
  );
  const { rerender } = render(<GlobalTaskDetailDrawer />);
  await screen.findByRole('heading', { name: 'Task 1' });
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Comment for task 1' } });
  fireEvent.click(screen.getByRole('button', { name: /yorum ekle/i }));
  mockLocation = { ...mockLocation, search: '?taskId=2' };
  rerender(<GlobalTaskDetailDrawer />);
  await screen.findByRole('heading', { name: 'Task 2' });
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Draft for task 2' } });
  await act(async () => {
    finish({ ok: true, json: async () => ({ id: 99 }) });
  });
  expect(screen.getByRole('textbox')).toHaveValue('Draft for task 2');
  expect(screen.queryByText('Comment for task 1')).not.toBeInTheDocument();
  expect(getTaskDetail).toHaveBeenCalledTimes(2);
});

test('a response received after the drawer closes cannot reappear when another task opens', async () => {
  let old!: (value: any) => void;
  (getTaskDetail as jest.Mock)
    .mockImplementationOnce(
      () =>
        new Promise(resolve => {
          old = resolve;
        }),
    )
    .mockResolvedValueOnce(task(2));
  const { rerender } = render(<GlobalTaskDetailDrawer />);
  mockLocation = { ...mockLocation, search: '' };
  rerender(<GlobalTaskDetailDrawer />);
  await act(async () => {
    old(task(1));
  });
  mockLocation = { ...mockLocation, search: '?taskId=2' };
  rerender(<GlobalTaskDetailDrawer />);
  await waitFor(() => expect(screen.getByRole('heading', { name: 'Task 2' })).toBeInTheDocument());
  expect(screen.queryByRole('heading', { name: 'Task 1' })).not.toBeInTheDocument();
});

test('a native failure is presented with the reviewed task error', async () => {
  (getTaskDetail as jest.Mock).mockRejectedValueOnce(new Error('fixture detail'));
  render(<GlobalTaskDetailDrawer />);
  const translate = require('@/i18n').getT('tr');
  expect(await screen.findByText(translate('ui.taskManagement.taskDetailCouldNot'))).toBeInTheDocument();
  expect(screen.queryByText('fixture detail')).not.toBeInTheDocument();
});

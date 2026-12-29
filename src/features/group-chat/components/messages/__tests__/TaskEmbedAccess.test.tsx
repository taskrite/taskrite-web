import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { SupportTicketEmbed, TaskEmbed } from '../MessageEmbeds';
import { authFetch } from '@/lib/api/apiClient';

let mockRestricted = false;
const mockOpen = jest.fn();
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { userId: 7 } }) }));
jest.mock('@/context/ProductContext', () => ({ useProduct: () => ({ currentProductId: 10 }) }));
jest.mock('@/context/WorkspaceExperienceContext', () => ({
  useWorkspaceExperience: () => ({
    isRestrictedSupportUser: mockRestricted,
    isLoading: false,
    authorizationStatus: 'authorized',
    productRoleName: mockRestricted ? 'Other' : 'Software Developer',
  }),
}));
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
const snapshot = {
  taskId: 5,
  title: 'SECRET SNAPSHOT',
  priority: 'high',
  assignedTo: 'Private assignee',
  dueDate: null,
  statusText: 'todo',
  statusColumn: 'Todo',
};
const viewTask = () => <TaskEmbed task={snapshot} isDark={false} locale="en" onOpen={mockOpen} />;

beforeEach(() => {
  mockRestricted = false;
  jest.clearAllMocks();
});

test('Other sees no snapshot details or clickable task and makes no task request', () => {
  mockRestricted = true;
  render(viewTask());
  expect(screen.queryByText('SECRET SNAPSHOT')).not.toBeInTheDocument();
  expect(screen.queryByText('Private assignee')).not.toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
  expect(authFetch).not.toHaveBeenCalled();
  expect(screen.getByRole('status')).toHaveTextContent(/permission/);
});

test('authorized task data comes from the server and never from the shared snapshot', async () => {
  (authFetch as jest.Mock).mockResolvedValue({
    ok: true,
    json: async () => ({ ...snapshot, title: 'Authorized current title' }),
  });
  render(viewTask());
  expect(screen.queryByText('SECRET SNAPSHOT')).not.toBeInTheDocument();
  fireEvent.click(await screen.findByRole('button', { name: /Authorized current title/ }));
  expect(mockOpen).toHaveBeenCalledWith(5);
});

test('a forbidden response shows no metadata or task action', async () => {
  (authFetch as jest.Mock).mockResolvedValue({ ok: false, status: 403 });
  render(viewTask());
  await act(async () => {});
  expect(screen.getByRole('status')).toHaveTextContent(/permission/);
  expect(screen.queryByText('SECRET SNAPSHOT')).not.toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});

test('a role downgrade immediately hides existing data and ignores an old in-flight response', async () => {
  let finish!: (response: unknown) => void;
  (authFetch as jest.Mock).mockReturnValue(
    new Promise(resolve => {
      finish = resolve;
    }),
  );
  const view = render(viewTask());
  mockRestricted = true;
  view.rerender(viewTask());
  await act(async () => {
    finish({ ok: true, json: async () => ({ ...snapshot, title: 'Late private title' }) });
  });
  expect(screen.queryByText('Late private title')).not.toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});

const ticket = {
  id: 8,
  title: 'Private ticket snapshot',
  description: 'Private description',
  status: 'open',
  priority: 'high',
  fromDepartment: 'Finance',
  toDepartment: 'IT',
  createdBy: '',
  assignedTo: '',
  createdAt: '',
  updatedAt: '',
};

test.each([403, 404])(
  'ticket card uses a neutral fallback on %s and does not expose the embedded snapshot',
  async status => {
    (authFetch as jest.Mock).mockResolvedValue({ ok: false, status });
    render(<SupportTicketEmbed ticket={ticket} isDark={false} locale="en" onOpen={mockOpen} />);
    expect(await screen.findByText(/do not have permission/)).toBeInTheDocument();
    expect(screen.queryByText(ticket.title)).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(authFetch).toHaveBeenCalledWith(expect.stringContaining('/api/products/10/tickets/8'), expect.anything());
  },
);

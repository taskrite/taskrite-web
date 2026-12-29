import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import FirstWorkGuide, { onboardingKey } from '../FirstWorkGuide';
import { onboardingFacts } from '../../utils/onboardingFacts';
import type { TaskItem } from '@/features/task-management/api/taskData';
import { authFetch } from '@/lib/api/apiClient';
import { fetchTaskSummariesForProduct } from '@/features/task-management/api/taskApi';

jest.mock('react-router-dom', () => ({ Link: ({ to, children }: any) => <a href={to}>{children}</a> }));
let mockProductId = 101;
let mockUserId = 7;
let mockLocale = 'en';
let mockTheme = 'dark';
let mockCanManageMembers = false;
let mockAuthorizationStatus = 'authorized';
let mockProductRole = 'Software Developer';
let mockRestrictedSupport = false;
jest.mock('@/context/ProductContext', () => ({
  useProduct: () => ({
    currentProductId: mockProductId,
    currentProduct: `Product ${mockProductId}`,
    currentAccountName: `Workspace ${mockProductId}`,
    isLoading: false,
    loadError: null,
  }),
}));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { userId: mockUserId } }) }));
jest.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: mockTheme }) }));
jest.mock('@/context/LanguageContext', () => ({ useI18n: () => ({ locale: mockLocale }) }));
jest.mock('@/context/WorkspaceExperienceContext', () => ({
  useWorkspaceExperience: () => ({
    canManageMembers: mockCanManageMembers,
    authorizationStatus: mockAuthorizationStatus,
    productRoleName: mockProductRole,
    isRestrictedSupportUser: mockRestrictedSupport,
  }),
}));
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
jest.mock('@/features/task-management/api/taskApi', () => ({ fetchTaskSummariesForProduct: jest.fn() }));

beforeEach(() => {
  localStorage.clear();
  jest.clearAllMocks();
  mockProductId = 101;
  mockUserId = 7;
  mockLocale = 'en';
  mockTheme = 'dark';
  mockCanManageMembers = false;
  mockAuthorizationStatus = 'authorized';
  mockProductRole = 'Software Developer';
  mockRestrictedSupport = false;
  (fetchTaskSummariesForProduct as jest.Mock).mockResolvedValue([]);
  (authFetch as jest.Mock).mockImplementation(async (url: string) => ({
    ok: true,
    json: async () =>
      url.includes('/permissions')
        ? { canManageSprints: false }
        : url.includes('/sprints')
          ? []
          : url.includes('team')
            ? { members: [{ userId: 7 }] }
            : [{ id: 2, status: 'done' }],
  }));
});

test('does not surface onboarding for existing products without a creation handoff', () => {
  render(<FirstWorkGuide />);
  expect(screen.queryByRole('button', { name: 'Continue setup guide' })).not.toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'Getting started guide' })).not.toBeInTheDocument();
  expect(fetchTaskSummariesForProduct).not.toHaveBeenCalled();
});

test('shows the product context and only role-authorized steps for a new product', async () => {
  localStorage.setItem(onboardingKey(7, 101), 'open');
  render(<FirstWorkGuide />);
  expect(await screen.findByText('Create your first task')).toBeInTheDocument();
  expect(screen.getByText('Workspace 101')).toBeInTheDocument();
  expect(screen.getByText('Product 101')).toBeInTheDocument();
  expect(screen.getByText('Understand your workspace and product')).toBeInTheDocument();
  expect(screen.queryByText('Invite a colleague')).not.toBeInTheDocument();
  expect(screen.queryByText('Assign a task to your colleague')).not.toBeInTheDocument();
  expect(screen.queryByText('Create first product')).not.toBeInTheDocument();
});

test('dismisses and resumes only the current product guide', async () => {
  localStorage.setItem(onboardingKey(7, 101), 'open');
  const view = render(<FirstWorkGuide />);
  await screen.findByText('Create your first task');
  fireEvent.click(screen.getByRole('button', { name: 'Do this later' }));
  expect(screen.getByRole('button', { name: 'Continue setup guide' })).toBeInTheDocument();
  expect(localStorage.getItem(onboardingKey(7, 101))).toBe('dismissed');
  fireEvent.click(screen.getByRole('button', { name: 'Continue setup guide' }));
  await screen.findByRole('region', { name: 'Getting started guide' });
  expect(localStorage.getItem(onboardingKey(7, 101))).toBe('open');
  mockProductId = 202;
  view.rerender(<FirstWorkGuide />);
  expect(screen.queryByRole('region', { name: 'Getting started guide' })).not.toBeInTheDocument();
  expect(screen.queryByText('Workspace 101')).not.toBeInTheDocument();
});

test('shows member invitation and assignment steps only with member management permission', async () => {
  mockCanManageMembers = true;
  localStorage.setItem(onboardingKey(7, 101), 'open');
  render(<FirstWorkGuide />);
  expect(await screen.findByRole('link', { name: 'Invite a colleague' })).toHaveAttribute(
    'href',
    '/crm/products/101?section=members',
  );
  expect(screen.getByRole('link', { name: 'Assign a task to your colleague' })).toHaveAttribute(
    'href',
    '/crm/task-management',
  );
});

test('hides task creation for roles without that affordance while keeping authorized member steps', async () => {
  mockCanManageMembers = true;
  mockProductRole = 'Other';
  localStorage.setItem(onboardingKey(7, 101), 'open');
  render(<FirstWorkGuide />);
  expect(await screen.findByRole('link', { name: 'Invite a colleague' })).toBeInTheDocument();
  expect(screen.queryByText('Create your first task')).not.toBeInTheDocument();
  expect(screen.queryByText('Assign a task to your colleague')).toBeInTheDocument();
});

test('hides the guide while authorization is unresolved or denied', () => {
  mockAuthorizationStatus = 'loading';
  localStorage.setItem(onboardingKey(7, 101), 'open');
  const view = render(<FirstWorkGuide />);
  expect(screen.queryByRole('region', { name: 'Getting started guide' })).not.toBeInTheDocument();
  expect(fetchTaskSummariesForProduct).not.toHaveBeenCalled();
  mockAuthorizationStatus = 'unauthorized';
  view.rerender(<FirstWorkGuide />);
  expect(screen.queryByRole('region', { name: 'Getting started guide' })).not.toBeInTheDocument();
  expect(fetchTaskSummariesForProduct).not.toHaveBeenCalled();
});

test('shows a failure instead of inventing empty progress and retries on request', async () => {
  localStorage.setItem(onboardingKey(7, 101), 'open');
  (fetchTaskSummariesForProduct as jest.Mock).mockRejectedValueOnce(new Error('503'));
  render(<FirstWorkGuide />);
  await screen.findByRole('alert');
  expect(screen.queryAllByLabelText('Pending')).toHaveLength(0);
  fireEvent.click(screen.getByText('Refresh progress'));
  await waitFor(() => expect(screen.getAllByLabelText('Pending')).toHaveLength(2));
  expect(fetchTaskSummariesForProduct).toHaveBeenCalledTimes(2);
});

test('localizes onboarding and uses theme-specific surface classes', async () => {
  mockLocale = 'tr';
  mockTheme = 'light';
  localStorage.setItem(onboardingKey(7, 101), 'open');
  render(<FirstWorkGuide />);
  expect(await screen.findByRole('region', { name: 'İlk kullanım rehberi' })).toHaveClass('tr-onboarding-card-light');
  expect(screen.getByText('Ekibinizle çalışmaya başlayın')).toBeInTheDocument();
});

test('onboarding facts require a colleague-assigned task in a completed column', () => {
  const task = { id: 1, status: 'production', assigneeUserId: 8, productColumnId: 1 } as TaskItem;
  expect(onboardingFacts([task], [7, 8], 7, [2])).toEqual([true, true, true, false]);
  expect(onboardingFacts([{ ...task, productColumnId: 2 }], [7, 8], 7, [2])).toEqual([true, true, true, true]);
  expect(onboardingFacts([{ ...task, productColumnId: 2, assigneeUserId: 7 }], [7, 8], 7, [2])[3]).toBe(false);
  expect(onboardingFacts([{ ...task, productColumnId: 2, assigneeType: 'TEAM' }], [7, 8], 7, [2])[3]).toBe(false);
});

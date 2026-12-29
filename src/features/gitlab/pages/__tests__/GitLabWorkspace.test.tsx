import React from 'react';
import { act, render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import GitLabWorkspace from '../GitLabWorkspace';
import { authFetch } from '@/lib/api/apiClient';
import { fetchTasksForProduct } from '@/features/task-management';

jest.mock('react-router-dom', () => {
  const { TextEncoder, TextDecoder } = jest.requireActual('util');
  Object.assign(global, { TextEncoder, TextDecoder });
  return jest.requireActual('react-router');
});
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
jest.mock('react-markdown', () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
jest.mock('remark-gfm', () => ({ __esModule: true, default: () => undefined }));
jest.mock('@/features/task-management', () => ({ fetchTasksForProduct: jest.fn().mockResolvedValue([]) }));
jest.mock('@/context/AuthContext', () => {
  const user = { userId: 7, username: 'anna', name: 'Anna' };
  return { useAuth: () => ({ user }) };
});
jest.mock('@/context/ProductContext', () => {
  const product = { currentProductId: 1, currentProduct: 'Synthetic workspace' };
  return { useProduct: () => product };
});
jest.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: mockTheme }) }));
jest.mock('@/context/LanguageContext', () => {
  return { useI18n: () => ({ locale: mockLocale, t: jest.requireActual('@/i18n').getT(mockLocale) }) };
});
jest.mock('@/context/NotificationContext', () => {
  const addNotification = jest.fn();
  return { useNotification: () => ({ addNotification }) };
});
jest.mock('../../hooks/useGitLabPermissions', () => ({
  useGitLabPermissions: () => ({
    can: (key: string) => mockPermissions.includes(key) || (mockCanReadTrace && key === 'gitlab.pipeline.logs.view'),
  }),
}));

const fetchMock = authFetch as jest.Mock;
function response(data: any, status = 200): any {
  return { ok: status >= 200 && status < 300, status, json: async () => data, clone: () => response(data, status) };
}
const configs = [
  {
    id: 3,
    projectId: 'synthetic/project',
    projectName: 'Fixture repository',
    baseUrl: 'https://gitlab.invalid',
    isActive: true,
    defaultBranch: 'main',
  },
];
const mr = {
  id: 1,
  iid: 10,
  configId: 3,
  projectId: 'synthetic/project',
  baseUrl: 'https://gitlab.invalid',
  title: 'Synthetic MR',
  state: 'opened',
  draft: false,
  assigneeName: 'Joanna',
  assigneeUsername: 'joanna',
  sourceBranch: 'feature',
  targetBranch: 'main',
};
let jobsStatus = 200;
let mrStatus = 200;
let configStatus = 200;
let branchStatus = 200;
let branchItems: any[] = [];
let mockTheme = 'light';
let mockCanReadTrace = false;
let mockPermissions: string[] = [];
let mockLocale: 'en' | 'tr' = 'en';
beforeEach(() => {
  mockTheme = 'light';
  mockLocale = 'en';
  mockCanReadTrace = false;
  mockPermissions = [];
  (fetchTasksForProduct as jest.Mock).mockResolvedValue([]);
  jobsStatus = 200;
  mrStatus = 200;
  configStatus = 200;
  branchStatus = 200;
  branchItems = [];
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (url: string) => {
    if (url.endsWith('/config')) return response({ configs }, configStatus);
    if (url.includes('/branches/')) return response({ items: branchItems }, branchStatus);
    if (url.includes('/merge-requests')) return response({ items: [mr] }, mrStatus);
    if (url.endsWith('/jobs'))
      return response(
        jobsStatus === 200 ? { items: [] } : { upstreamStatus: jobsStatus },
        jobsStatus === 200 ? 200 : 502,
      );
    if (url.includes('/pipelines'))
      return response({
        items: [{ id: 3013005195, configId: 3, projectId: 'synthetic/project', status: 'failed', ref: 'feature' }],
      });
    return response({ items: [] });
  });
});
function open(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <GitLabWorkspace />
    </MemoryRouter>,
  );
}

test('an unavailable merge request list does not report a successful empty result', async () => {
  mrStatus = 403;
  open('/crm/gitlab/merge-requests');
  expect(await screen.findByRole('alert')).toHaveTextContent('Access denied');
  expect(screen.queryByText('No merge requests yet')).not.toBeInTheDocument();
  expect(screen.queryByText('0 / 0 items')).not.toBeInTheDocument();
});

test('discussion errors use localized access copy and discard late responses after navigation', async () => {
  const notify = jest.requireMock('@/context/NotificationContext').useNotification().addNotification as jest.Mock;
  notify.mockClear();
  const previous = fetchMock.getMockImplementation()!;
  let finish: ((value: unknown) => void) | undefined;
  let hold = false;
  fetchMock.mockImplementation((url: string, options?: RequestInit) => {
    if (url.endsWith('/3/10')) return Promise.resolve(response(mr));
    if (url.endsWith('/discussions')) {
      if (hold)
        return new Promise(resolve => {
          finish = resolve;
        });
      return Promise.resolve(response({ message: 'fixture diagnostic' }, 403));
    }
    return previous(url, options);
  });
  function Navigation() {
    const navigate = useNavigate();
    return (
      <>
        <button onClick={() => navigate('/crm/gitlab/merge-requests')}>Fixture list</button>
        <button onClick={() => navigate('/crm/gitlab/merge-requests/3-10')}>Fixture detail</button>
      </>
    );
  }
  render(
    <MemoryRouter initialEntries={['/crm/gitlab/merge-requests/3-10']}>
      <Navigation />
      <GitLabWorkspace />
    </MemoryRouter>,
  );
  await waitFor(() => expect(notify).toHaveBeenCalledWith(expect.stringContaining('Access denied'), 'error'));
  expect(JSON.stringify(notify.mock.calls)).not.toContain('fixture diagnostic');
  fireEvent.click(screen.getByRole('button', { name: 'Fixture list' }));
  notify.mockClear();
  hold = true;
  fireEvent.click(screen.getByRole('button', { name: 'Fixture detail' }));
  await waitFor(() => expect(finish).toBeDefined());
  fireEvent.click(screen.getByRole('button', { name: 'Fixture list' }));
  await act(async () => {
    finish?.(response({ message: 'late fixture diagnostic' }, 500));
  });
  expect(notify).not.toHaveBeenCalled();
});
test('queue is compact semantic table and has a single create action with permission disabled', async () => {
  open('/crm/gitlab/merge-requests');
  expect(await screen.findByRole('table')).toBeInTheDocument();
  expect(screen.getAllByRole('button', { name: 'New Merge Request' })).toHaveLength(1);
  expect(screen.getByRole('button', { name: 'New Merge Request' })).toBeDisabled();
  expect(screen.getByRole('columnheader', { name: 'Branches' })).toBeInTheDocument();
});
test('an old link to a filter the list cannot answer still shows the requests', async () => {
  open('/crm/gitlab/merge-requests?view=needs-review&pipeline=failed&assignee=joanna');
  expect(await screen.findByRole('table')).toBeInTheDocument();
  expect(screen.queryByRole('combobox', { name: 'Pipeline status' })).not.toBeInTheDocument();
  expect(screen.getAllByRole('row').length).toBeGreaterThan(1);
});
test('assignee substring never becomes personal reviewer identity', async () => {
  open('/crm/gitlab/reviews');
  expect(await screen.findByText('GitLab identity not linked')).toBeInTheDocument();
  expect(screen.queryByText('Joanna')).not.toBeInTheDocument();
  expect(screen.getByText(/Assignees are not reviewers/)).toBeInTheDocument();
});
test('job load error is distinct from an empty jobs response and retry recovers', async () => {
  jobsStatus = 403;
  open('/crm/gitlab/pipelines');
  expect(await screen.findByText(/Access denied/)).toBeInTheDocument();
  expect(screen.queryByText('No jobs returned for this pipeline.')).not.toBeInTheDocument();
  expect(screen.getByText('Pipeline #3013005195')).toBeInTheDocument();
  jobsStatus = 200;
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByText('No jobs returned for this pipeline.')).toBeInTheDocument();
});
test('API failure displays unavailable values rather than successful empty data', async () => {
  mrStatus = 500;
  open('/crm/gitlab');
  expect(await screen.findByRole('alert')).toHaveTextContent('Data could not be loaded');
  const metric = screen.getByRole('button', { name: /Open MR/ });
  expect(metric).toHaveTextContent('—');
});
test('URL query restores search filter and reports no matches separately', async () => {
  open('/crm/gitlab/merge-requests?q=unmatched');
  expect(await screen.findByText('No matching requests')).toBeInTheDocument();
  expect(screen.getByPlaceholderText('Search title, branch, task, author...')).toHaveValue('unmatched');
});
test('repositories describe configuration without inventing verified health', async () => {
  open('/crm/gitlab/repositories');
  expect(await screen.findByText('Configured')).toBeInTheDocument();
  expect(screen.queryByText('Active')).not.toBeInTheDocument();
});
test('dark mode and Turkish use the same workspace structure and localized statuses', async () => {
  mockTheme = 'dark';
  mockLocale = 'tr';
  open('/crm/gitlab');
  expect(await screen.findByText('GitLab çalışma alanı')).toBeInTheDocument();
  expect(screen.getByText('GitLab çalışma alanı').closest('.gitlab-workspace')).toHaveAttribute('data-theme', 'dark');
  expect(await screen.findByText('Başarısız')).toBeInTheDocument();
});
test('manual list refresh keeps unsaved creation form state', async () => {
  open('/crm/gitlab/merge-requests/new');
  const title = await screen.findByPlaceholderText('feat(tasks): improve review handling for sprint backlog');
  fireEvent.change(title, { target: { value: 'Unsaved synthetic title' } });
  fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
  await waitFor(() => expect(title).toHaveValue('Unsaved synthetic title'));
});
test('a revoked list response removes previously loaded content', async () => {
  open('/crm/gitlab/merge-requests');
  expect(await screen.findByText('Synthetic MR')).toBeInTheDocument();
  mrStatus = 403;
  fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Access denied');
  expect(screen.queryByText('Synthetic MR')).not.toBeInTheDocument();
});
test('unconfigured integration does not fetch MR data or show a service failure', async () => {
  configStatus = 204;
  open('/crm/gitlab');
  await waitFor(() => expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith('/config'))).toBe(true));
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/merge-requests'))).toBe(false);
});
test('creation loads real branch options in both selectors and keeps default branch', async () => {
  branchItems = [
    { name: 'Development', isDefault: true },
    { name: 'feature/upload-fix', isDefault: false },
  ];
  open('/crm/gitlab/merge-requests/new');
  const source = await screen.findByRole('combobox', { name: 'Source branch' });
  const target = screen.getByRole('combobox', { name: 'Target branch' });
  await waitFor(() => expect(source).toBeEnabled());
  expect(source.querySelectorAll('option')).toHaveLength(3);
  expect(target).toHaveValue('Development');
  fireEvent.change(source, { target: { value: 'feature/upload-fix' } });
  expect(source).toHaveValue('feature/upload-fix');
  expect(fetchMock.mock.calls.filter(([url]) => String(url).includes('/branches/'))).toHaveLength(1);
});
test('failed branch request is visible and retry recovers without clearing unsaved title', async () => {
  branchStatus = 403;
  open('/crm/gitlab/merge-requests/new');
  expect(await screen.findByRole('alert')).toHaveTextContent('Access denied');
  const title = screen.getByPlaceholderText('feat(tasks): improve review handling for sprint backlog');
  fireEvent.change(title, { target: { value: 'Unsaved branch fixture' } });
  branchStatus = 200;
  branchItems = [{ name: 'main', isDefault: true }, { name: 'feature/fix' }];
  fireEvent.click(screen.getByRole('button', { name: 'Reload branches' }));
  await waitFor(() => expect(screen.getByRole('combobox', { name: 'Source branch' })).toBeEnabled());
  expect(title).toHaveValue('Unsaved branch fixture');
});
test('reopening creation reloads an earlier empty cache instead of silently skipping the request', async () => {
  function Navigation() {
    const navigate = useNavigate();
    return (
      <>
        <button onClick={() => navigate('/crm/gitlab/merge-requests')}>Fixture list</button>
        <button onClick={() => navigate('/crm/gitlab/merge-requests/new')}>Fixture create</button>
      </>
    );
  }
  render(
    <MemoryRouter initialEntries={['/crm/gitlab/merge-requests/new']}>
      <Navigation />
      <GitLabWorkspace />
    </MemoryRouter>,
  );
  expect(await screen.findByText(/No branches were returned/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Fixture list' }));
  expect(await screen.findByRole('table')).toBeInTheDocument();
  branchItems = [{ name: 'main', isDefault: true }, { name: 'new-remote-branch' }];
  fireEvent.click(screen.getByRole('button', { name: 'Fixture create' }));
  await waitFor(() => expect(screen.getByRole('combobox', { name: 'Source branch' })).toBeEnabled());
  expect(fetchMock.mock.calls.filter(([url]) => String(url).includes('/branches/'))).toHaveLength(2);
  expect(screen.getAllByRole('option', { name: 'new-remote-branch' })).toHaveLength(2);
});

test('trace responses from a previous job do not replace the selected job trace', async () => {
  mockCanReadTrace = true;
  const fallback = fetchMock.getMockImplementation()!;
  let resolveOld!: (value: Response) => void;
  fetchMock.mockImplementation((url: string) => {
    if (url.endsWith('/jobs'))
      return Promise.resolve(
        response({
          items: [
            { id: 81, configId: 3, name: 'First fixture job', stage: 'test', status: 'failed' },
            { id: 82, configId: 3, name: 'Second fixture job', stage: 'build', status: 'success' },
          ],
        }),
      );
    if (url.includes('/81/trace'))
      return new Promise<Response>(resolve => {
        resolveOld = resolve;
      });
    if (url.includes('/82/trace')) return Promise.resolve(response({ trace: 'Selected trace content' }));
    return fallback(url);
  });
  open('/crm/gitlab/pipelines');
  await waitFor(() => expect(resolveOld).toBeDefined());
  fireEvent.click(screen.getByRole('button', { name: /Second fixture job/ }));
  expect(await screen.findByText('Selected trace content')).toBeInTheDocument();
  await act(async () => {
    resolveOld(response({ trace: 'Expired trace content' }));
  });
  expect(screen.queryByText('Expired trace content')).not.toBeInTheDocument();
  expect(screen.getByText('Selected trace content')).toBeInTheDocument();
});

test.each([
  { permissions: ['gitlab.mr.review'], approve: 2, reject: 0 },
  { permissions: ['gitlab.mr.close'], approve: 0, reject: 0 },
  { permissions: ['gitlab.mr.review', 'gitlab.mr.close'], approve: 2, reject: 2 },
])('rejecting needs the review and the close permission: $permissions', async ({ permissions, approve, reject }) => {
  mockPermissions = permissions;
  const previous = fetchMock.getMockImplementation()!;
  fetchMock.mockImplementation((url: string, options?: RequestInit) => {
    if (url.endsWith('/3/10')) return Promise.resolve(response(mr));
    if (url.endsWith('/discussions')) return Promise.resolve(response({ items: [] }));
    return previous(url, options);
  });
  open('/crm/gitlab/merge-requests/3-10');
  await waitFor(() => expect(screen.getAllByRole('button', { name: 'Approve' }).length).toBeGreaterThan(0));
  const enabled = (name: string) =>
    screen.queryAllByRole('button', { name }).filter(button => !(button as HTMLButtonElement).disabled);
  expect(enabled('Approve')).toHaveLength(approve);
  expect(screen.queryAllByRole('button', { name: 'Withdraw approval' })).toHaveLength(reject);
});

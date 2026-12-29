import {
  deleteProductGitLabConfigResponse,
  fetchProductTeamMemberPermissionsResponse,
  fetchProductTeamMemberGitLabPermissionsResponse,
  updateProductTeamMemberGitLabPermissionsResponse,
} from '../productManagementApi';
import { authFetch } from '@/lib/api/apiClient';
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
test('delete identifies the exact GitLab configuration', async () => {
  (authFetch as jest.Mock).mockResolvedValue({ ok: true });
  await deleteProductGitLabConfigResponse(10, 23);
  expect(authFetch).toHaveBeenCalledWith(expect.stringMatching(/\/api\/products\/10\/gitlab\/config\/23$/), {
    method: 'DELETE',
  });
  await expect(deleteProductGitLabConfigResponse(10, 0)).rejects.toThrow('Invalid GitLab');
});

test('permission reads retain the member, product and optional repository scope when cancelled', async () => {
  const controller = new AbortController();
  (authFetch as jest.Mock).mockResolvedValue({ ok: true });
  await fetchProductTeamMemberPermissionsResponse(10, 7, controller.signal);
  expect(authFetch).toHaveBeenLastCalledWith(expect.stringMatching(/\/10\/users\/7\/permissions$/), {
    signal: controller.signal,
  });
  await fetchProductTeamMemberGitLabPermissionsResponse(10, 7, 23, controller.signal);
  expect(authFetch).toHaveBeenLastCalledWith(
    expect.stringMatching(/\/10\/users\/7\/gitlab-permissions\?configId=23$/),
    { signal: controller.signal },
  );
  controller.abort();
  expect(controller.signal.aborted).toBe(true);
});

test('repository permission writes preserve the backend override states', async () => {
  const permissions = [
    { permission: 'gitlab.repository.view', state: 'inherit' },
    { permission: 'gitlab.mr.view', state: 'deny' },
  ];
  (authFetch as jest.Mock).mockResolvedValue({ ok: true });
  await updateProductTeamMemberGitLabPermissionsResponse(10, 7, 23, { permissions });
  expect(authFetch).toHaveBeenLastCalledWith(
    expect.stringMatching(/\/10\/users\/7\/gitlab-permissions\?configId=23$/),
    expect.objectContaining({ method: 'PUT', body: JSON.stringify({ permissions }) }),
  );
});

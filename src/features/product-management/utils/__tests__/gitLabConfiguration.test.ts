import { buildGitLabConfigPayload, gitLabFormErrors } from '../gitLabConfiguration';
import { createEmptyGitLabForm, mapGitLabConfigToForm } from '../../api/productManagementAdapters';
import type { GitLabIntegrationConfig } from '../../types';

const config: GitLabIntegrationConfig = {
  id: 3,
  productId: 9,
  baseUrl: 'https://gitlab.company.local',
  projectName: 'Platform',
  projectId: 'team/platform',
  isActive: true,
  hasToken: true,
};
test('one existing connection uses ID-preserving list contract and omits unchanged token', () => {
  const form = { ...mapGitLabConfigToForm(config), projectName: 'Renamed' };
  const payload = buildGitLabConfigPayload(9, [config], form);
  expect(payload.configs).toEqual([
    {
      id: 3,
      baseUrl: config.baseUrl,
      projectName: 'Renamed',
      projectId: config.projectId,
      defaultBranch: null,
      isActive: true,
    },
  ]);
  expect(JSON.stringify(payload)).not.toContain('personalAccessToken');
  expect(gitLabFormErrors(form, config)).toEqual({});
});
test('new connection sends token only on the new entry and retains the other repositories', () => {
  const form = {
    ...createEmptyGitLabForm(),
    baseUrl: 'https://gitlab.fixture.test',
    projectName: 'New',
    projectId: '2',
    personalAccessToken: 'synthetic-new-token',
  };
  const payload = buildGitLabConfigPayload(9, [config], form);
  expect(payload.configs).toHaveLength(2);
  expect(payload.configs[0]).not.toHaveProperty('personalAccessToken');
  expect(payload.configs[1]).toMatchObject({ personalAccessToken: 'synthetic-new-token', projectId: '2' });
});
test('replacement updates only the selected ID', () => {
  const second = { ...config, id: 4, projectId: 'other' };
  const payload = buildGitLabConfigPayload(9, [config, second], {
    ...mapGitLabConfigToForm(second),
    personalAccessToken: 'synthetic-replaced',
  });
  expect(payload.configs[0]).not.toHaveProperty('personalAccessToken');
  expect(payload.configs[1]).toMatchObject({ id: 4, personalAccessToken: 'synthetic-replaced' });
});
test('foreign product and unknown connection IDs fail before a request can be built', () => {
  expect(() => buildGitLabConfigPayload(10, [config], mapGitLabConfigToForm(config))).toThrow('Invalid product scope');
  expect(() => buildGitLabConfigPayload(9, [config], { ...mapGitLabConfigToForm(config), id: 77 })).toThrow(
    'Unknown connection',
  );
});
test('new token is required; same-origin edits may preserve it; changed origin requires replacement', () => {
  expect(gitLabFormErrors(createEmptyGitLabForm(), null)).toHaveProperty('personalAccessToken', 'required');
  expect(
    gitLabFormErrors({ ...mapGitLabConfigToForm(config), baseUrl: 'https://GITLAB.company.local:443/' }, config),
  ).toEqual({});
  expect(
    gitLabFormErrors({ ...mapGitLabConfigToForm(config), baseUrl: 'https://different.fixture.test' }, config),
  ).toHaveProperty('personalAccessToken', 'originToken');
});
test.each([
  'javascript:alert(1)',
  'https://user:secret@gitlab.fixture.test',
  'https://gitlab.fixture.test?token=synthetic',
  'https://gitlab.fixture.test#fragment',
  'not a URL',
])('invalid or credential-bearing URL is rejected: %s', baseUrl => {
  expect(gitLabFormErrors({ ...mapGitLabConfigToForm(config), baseUrl }, config)).toHaveProperty(
    'baseUrl',
    'invalidUrl',
  );
});
test('self-hosted HTTP configuration remains possible; the backend enforces deployment-specific policy', () => {
  expect(
    gitLabFormErrors(
      {
        ...mapGitLabConfigToForm(config),
        baseUrl: 'http://gitlab.company.local:8080',
        personalAccessToken: 'synthetic',
      },
      config,
    ),
  ).toEqual({});
});

import { getGitLabConfigKey } from '../../api/productManagementAdapters';
import type { GitLabIntegrationConfig } from '../../types';
import { gitLabConnectionSignal, pickGitLabConfig } from '../gitLabConfiguration';

const config = (id: number, fields: Partial<GitLabIntegrationConfig> = {}): GitLabIntegrationConfig => ({
  id,
  productId: 9,
  baseUrl: 'https://gitlab.example.test',
  projectId: `team/${id}`,
  isActive: true,
  ...fields,
});
const configs = [config(1), config(2), config(3, { isActive: false, projectName: 'Mobile' })];

test('after a load the just saved connection wins, then the selected one, then the first', () => {
  const selected = getGitLabConfigKey(configs[1]);
  expect(pickGitLabConfig(configs, configs[2], selected)).toBe(configs[2]);
  // A new connection has no id before it is saved.
  expect(pickGitLabConfig(configs, { baseUrl: configs[2].baseUrl, projectId: 'team/3' }, selected)).toBe(configs[2]);
  expect(pickGitLabConfig(configs, null, selected)).toBe(configs[1]);
  expect(pickGitLabConfig(configs, null, null)).toBe(configs[0]);
});

test('the card signal counts active connections and falls back to the project id as name', () => {
  expect(gitLabConnectionSignal(configs)).toEqual({
    gitlabLoaded: true,
    gitlabConnections: 3,
    activeGitlabConnections: 2,
    gitlabProjectNames: ['team/1', 'team/2', 'Mobile'],
  });
});

import { failureKey, gitLabErrorMessage, isMergeReady, safeLog } from '../workspaceModel';
import { workspaceText } from '../workspaceText';
import { translate } from '@/i18n';

const ready = {
  state: 'opened',
  draft: false,
  hasConflicts: false,
  approvalsLeft: 0,
  detailedMergeStatus: 'mergeable',
  pipelineStatus: 'success',
};
test('only known passing merge conditions enable merge', () => {
  expect(isMergeReady(ready)).toBe(true);
  for (const patch of [
    { draft: true },
    { hasConflicts: true },
    { hasConflicts: null },
    { approvalsLeft: null },
    { approvalsLeft: 1 },
    { detailedMergeStatus: 'not_mergeable' },
    { pipelineStatus: 'failed' },
    { pipelineStatus: 'running' },
    { state: 'closed' },
  ]) {
    expect(isMergeReady({ ...ready, ...patch })).toBe(false);
  }
});
test.each([
  [401, 'authentication'],
  [403, 'forbidden'],
  [404, 'notFound'],
  [429, 'rateLimited'],
  [500, 'unavailable'],
  [502, 'unavailable'],
])('HTTP %s has a distinct error state', (status, key) => {
  expect(failureKey(status as number)).toBe(key);
  expect(translate('tr', `gitlabWorkspace.${key}`)).not.toContain('gitlabWorkspace.');
});
test('logs stay bounded plain text; HTML remains literal text', () => {
  expect(safeLog('\x1b[31mERROR\x1b[0m\x00\n<script>alert(1)</script>')).toBe('ERROR\n<script>alert(1)</script>');
  expect(safeLog('x'.repeat(200005))).toHaveLength(200000);
});
test('statuses and interface text use both existing locales', () => {
  expect(workspaceText('tr', 'failed')).toBe('Başarısız');
  expect(workspaceText('en', 'failed')).toBe('Failed');
  expect(workspaceText('tr', 'New Merge Request')).toBe('Yeni merge request');
  expect(workspaceText('tr', 'a user-provided repository name')).toBe('a user-provided repository name');
});

test.each(['tr', 'en'] as const)('GitLab errors use reviewed status copy in %s', locale => {
  expect(gitLabErrorMessage({ status: 403, message: 'fixture diagnostic' }, locale, 'fallback')).toBe(
    translate(locale, 'gitlabWorkspace.forbidden'),
  );
  expect(gitLabErrorMessage(new Error('fixture diagnostic'), locale, 'fallback')).toBe('fallback');
});

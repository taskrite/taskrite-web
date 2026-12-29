import type { GitLabPipelineJob } from '../../types';
import { groupPipelineJobs } from '../pipelineJobs';

const job = (id: number, status: string) => ({ id, status, name: `job ${id}` }) as GitLabPipelineJob;

test('jobs are grouped by outcome, failures first and unknown states last', () => {
  const groups = groupPipelineJobs(
    [job(1, 'success'), job(2, 'manual'), job(3, 'failed'), job(4, 'created'), job(5, 'success')],
    40,
    'en',
  );
  expect(groups.map(group => [group.label, group.jobs.map(item => item.id)])).toEqual([
    ['Failed', [3]],
    ['Pending', [4]],
    ['Passed', [1, 5]],
    ['Other', [2]],
  ]);
});

test('the limit spans all groups while the totals still count every job', () => {
  const groups = groupPipelineJobs([job(1, 'success'), job(2, 'success'), job(3, 'failed')], 2, 'tr');
  expect(groups).toEqual([
    { label: 'Başarısız', jobs: [job(3, 'failed')], total: 1 },
    { label: 'Başarılı', jobs: [job(1, 'success')], total: 2 },
  ]);
});

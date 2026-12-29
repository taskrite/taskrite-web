import type { Locale } from '@/i18n';
import type { GitLabPipelineJob } from '../types';

export const JOB_PAGE_SIZE = 40;

const JOB_GROUPS: Array<{ statuses: string[]; label: Record<Locale, string> }> = [
  { statuses: ['failed'], label: { tr: 'Başarısız', en: 'Failed' } },
  { statuses: ['running'], label: { tr: 'Çalışıyor', en: 'Running' } },
  {
    statuses: ['pending', 'created', 'preparing', 'waiting_for_resource', 'scheduled'],
    label: { tr: 'Bekliyor', en: 'Pending' },
  },
  { statuses: ['success'], label: { tr: 'Başarılı', en: 'Passed' } },
  { statuses: ['skipped', 'canceled'], label: { tr: 'Atlandı / İptal', en: 'Skipped / canceled' } },
];
const OTHER_JOBS_LABEL: Record<Locale, string> = { tr: 'Diğer', en: 'Other' };

/** Groups jobs by outcome, most urgent first, and shows at most `limit` jobs over all groups. */
export function groupPipelineJobs(jobs: GitLabPipelineJob[], limit: number, locale: Locale) {
  const known = new Set(JOB_GROUPS.flatMap(group => group.statuses));
  const groups = [
    ...JOB_GROUPS.map(({ statuses, label }) => ({
      label: label[locale],
      jobs: jobs.filter(job => statuses.includes(job.status)),
    })),
    { label: OTHER_JOBS_LABEL[locale], jobs: jobs.filter(job => !known.has(job.status)) },
  ];
  let remaining = limit;
  return groups
    .map(group => {
      const visible = group.jobs.slice(0, remaining);
      remaining -= visible.length;
      return { label: group.label, jobs: visible, total: group.jobs.length };
    })
    .filter(group => group.jobs.length > 0);
}

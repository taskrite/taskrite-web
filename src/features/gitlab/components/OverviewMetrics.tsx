import { translate } from '@/i18n';
import { useI18n } from '@/context/LanguageContext';
import type { OverviewSummary } from '../utils/overviewSummary';
import type { ViewPreset } from '../types';

const METRICS: Array<{ preset: ViewPreset; labelKey: string; hintKey: string }> = [
  { preset: 'all-open', labelKey: 'gitlabWorkspace.text52', hintKey: 'gitlabWorkspace.text182' },
  { preset: 'failed-pipelines', labelKey: 'gitlabWorkspace.text181', hintKey: 'gitlabWorkspace.text184' },
  { preset: 'recently-merged', labelKey: 'gitlabWorkspace.text169', hintKey: 'gitlabWorkspace.text188' },
];

export function OverviewMetrics({
  summary: { counts, listAvailable },
  onOpenPreset,
}: {
  summary: OverviewSummary;
  onOpenPreset: (preset: ViewPreset) => void;
}) {
  const { locale } = useI18n();
  return (
    <div className="gl-metrics">
      {METRICS.map(({ preset, labelKey, hintKey }) => {
        // Pipelines come from their own request and stay valid when the merge request list failed.
        const isAvailable = listAvailable || preset === 'failed-pipelines';
        return (
          <button key={preset} className="gl-metric" type="button" onClick={() => onOpenPreset(preset)}>
            <span>{translate(locale, labelKey)}</span>
            <strong>{(isAvailable ? counts[preset] : null) ?? '—'}</strong>
            <span>{translate(locale, hintKey)}</span>
          </button>
        );
      })}
    </div>
  );
}

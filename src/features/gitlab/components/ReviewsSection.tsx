import { translate } from '@/i18n';
import { useWorkspaceView } from '../hooks/useWorkspaceView';
import { EmptyWorkspaceState, SectionEyebrow } from './WorkspacePrimitives';

/**
 * Personal review inbox. TaskRite users are not linked to GitLab reviewers yet, so it explains that and
 * points to the shared queue instead of guessing from assignee names.
 */
export function ReviewsSection({ onOpenQueue }: { onOpenQueue: () => void }) {
  const { locale, workspace } = useWorkspaceView();
  return (
    <section className={`rounded-md border p-5 ${workspace.surface}`}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <SectionEyebrow>{translate(locale, 'gitlabWorkspace.text22')}</SectionEyebrow>
          <h2 className={`mt-2 text-xl font-semibold ${workspace.textPrimary}`}>
            {translate(locale, 'gitlabWorkspace.text4')}
          </h2>
          <p className={`mt-1 text-sm ${workspace.textSecondary}`}>{translate(locale, 'gitlabWorkspace.text23')}</p>
        </div>
        <button
          type="button"
          onClick={onOpenQueue}
          className={`rounded-md border px-3 py-2 text-sm font-semibold ${workspace.buttonSecondary}`}
        >
          {translate(locale, 'gitlabWorkspace.text10')}
        </button>
      </div>
      <div className="mt-5 overflow-hidden rounded-md border">
        <EmptyWorkspaceState
          title={translate(locale, 'gitlabWorkspace.text25')}
          description={translate(locale, 'gitlabWorkspace.text26')}
        />
      </div>
    </section>
  );
}

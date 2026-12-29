import { translate } from '@/i18n';
import { useWorkspaceView } from '../hooks/useWorkspaceView';
import type { DeveloperSection } from '../types';

const SECTIONS: Array<{ id: DeveloperSection; labelKey: string }> = [
  { id: 'overview', labelKey: 'gitlabWorkspace.text2' },
  { id: 'merge-requests', labelKey: 'gitlabWorkspace.text3' },
  { id: 'reviews', labelKey: 'gitlabWorkspace.text4' },
  { id: 'pipelines', labelKey: 'gitlabWorkspace.text5' },
  { id: 'repositories', labelKey: 'gitlabWorkspace.text6' },
];

export function WorkspaceTabs({
  current,
  onSelect,
}: {
  current: DeveloperSection;
  onSelect: (section: DeveloperSection) => void;
}) {
  const { locale, t, workspace, activeTabClass } = useWorkspaceView();
  return (
    <nav aria-label={t('gitlabWorkspace.workspace')} className={`gl-tabs flex items-center ${workspace.surfaceSoft}`}>
      {SECTIONS.map(({ id, labelKey }) => (
        <button
          key={id}
          type="button"
          aria-current={current === id ? 'page' : undefined}
          onClick={() => onSelect(id)}
          className={`rounded-md px-3 py-2 text-sm font-semibold transition ${current === id ? activeTabClass : workspace.buttonGhost}`}
        >
          {translate(locale, labelKey)}
        </button>
      ))}
    </nav>
  );
}

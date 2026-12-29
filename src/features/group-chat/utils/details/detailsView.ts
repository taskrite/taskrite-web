export type DetailsView = 'overview' | 'members' | 'work' | 'files' | 'links';

/** The page keeps a finer tab name (tasks, photos, ...); the details panel has one view per kind. */
export function detailsViewForTab(tab: string): DetailsView {
  switch (tab) {
    case 'members':
    case 'links':
      return tab;
    case 'tasks':
    case 'tickets':
      return 'work';
    case 'files':
    case 'photos':
    case 'documents':
      return 'files';
    default:
      return 'overview';
  }
}

export const tabForDetailsView = (view: DetailsView) => (view === 'work' ? 'tasks' : view);

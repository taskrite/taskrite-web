import { taskHref } from '../../utils/taskKey';

const BACKLOG_PATH = '/crm/task-backlog';

type PageLocation = { pathname: string; search: string };

/** The backlog page to come back to after opening the full task page from it, without the open task in its URL. */
const backlogReturnPath = ({ pathname, search }: PageLocation) => {
  if (pathname !== BACKLOG_PATH) return null;
  const params = new URLSearchParams(search);
  params.delete('backlogTaskId');
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
};

/** Address of a task's full page; opened from the backlog it also carries the way back. */
export function buildTaskDetailHref(taskId: number, productId: number | null, location: PageLocation): string {
  const href = productId ? taskHref(taskId, productId) : `/crm/task-management?taskId=${taskId}`;
  const returnPath = backlogReturnPath(location);
  if (!returnPath) return href;
  return `${href}${href.includes('?') ? '&' : '?'}returnTo=${encodeURIComponent(returnPath)}`;
}

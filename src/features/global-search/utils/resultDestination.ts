import type { To } from 'react-router-dom';
import type { SearchResult } from './searchResults';

/** Records with a detail drawer that every page can show, and the page that has its own way to open them. */
const DRAWER_HOME_PAGES: Partial<Record<SearchResult['type'], string>> = {
  task: '/crm/task-management',
  ticket: '/crm/support-tickets',
};
const DRAWER_PARAMS = ['taskId', 'taskDrawer', 'ticketId', 'ticketDrawer'];

/** Tasks and tickets open in a drawer over the current page, so that the user keeps their place. */
export function resultDestination(result: SearchResult, current: { pathname: string; search: string }): To {
  const homePage = DRAWER_HOME_PAGES[result.type];
  if (!homePage || homePage === current.pathname) return result.url;
  const params = new URLSearchParams(current.search);
  DRAWER_PARAMS.forEach(name => params.delete(name));
  params.set(`${result.type}Id`, String(result.id));
  params.set(`${result.type}Drawer`, '1');
  return { pathname: current.pathname, search: `?${params}` };
}

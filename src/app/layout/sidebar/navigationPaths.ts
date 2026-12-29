import { matchPath } from 'react-router-dom';

function sidebarSectionPath(pathname: string): string {
  if (matchPath('/crm/products/:productId/departments/:departmentId', pathname)) return '/crm/departments';
  if (matchPath('/crm/products/:productId/tasks/:taskId', pathname)) return '/crm/task-management';
  if (matchPath('/crm/products/:productId?', pathname)) return '/crm/products';
  return pathname;
}

export function isSidebarItemActive(itemPath: string, pathname: string): boolean {
  const path = sidebarSectionPath(pathname);
  if (itemPath === '/') return path === '/';
  return Boolean(matchPath(itemPath, path) || matchPath(`${itemPath}/*`, path));
}

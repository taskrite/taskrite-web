import { resultDestination } from '../resultDestination';
import type { SearchResult } from '../searchResults';

const result = (type: SearchResult['type']): SearchResult => ({ id: 4, type, title: 'x', url: `/home?${type}Id=4` });

it('opens a drawer over the current page and replaces the one that is open', () => {
  const current = { pathname: '/crm/calendar', search: '?view=week&ticketId=9&ticketDrawer=1' };
  expect(resultDestination(result('task'), current)).toEqual({
    pathname: '/crm/calendar',
    search: '?view=week&taskId=4&taskDrawer=1',
  });
});

it('uses the record link on the page that owns the record type', () => {
  expect(resultDestination(result('ticket'), { pathname: '/crm/support-tickets', search: '?x=1' })).toBe(
    '/home?ticketId=4',
  );
});

it('always uses the link for to-dos, which have no drawer', () => {
  expect(resultDestination(result('todo'), { pathname: '/crm/calendar', search: '' })).toBe('/home?todoId=4');
});

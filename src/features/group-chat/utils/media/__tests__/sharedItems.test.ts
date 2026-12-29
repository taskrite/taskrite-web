import { createSharedItemMatcher, linkParts } from '../sharedItems';

test('a link is shown as its host and path', () => {
  expect(linkParts('https://www.example.com/a/b/?q=1')).toEqual({ host: 'example.com', path: '/a/b/?q=1' });
  expect(linkParts('https://example.com/')).toEqual({ host: 'example.com', path: '' });
  expect(linkParts('not a url')).toEqual({ host: 'not a url', path: '' });
});

test('the filter ignores case the Turkish way and matches any of the values', () => {
  const filter = createSharedItemMatcher(' İstanbul ');
  expect(filter.isActive).toBe(true);
  expect(filter.matches('plan.pdf', 'istanbul ekibi')).toBe(true);
  expect(filter.matches('plan.pdf', undefined)).toBe(false);
});

test('a blank filter matches everything', () => {
  const filter = createSharedItemMatcher('   ');
  expect(filter.isActive).toBe(false);
  expect(filter.matches(undefined)).toBe(true);
});

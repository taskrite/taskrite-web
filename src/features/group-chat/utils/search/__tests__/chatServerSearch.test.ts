import { buildSearchUrl, countActiveFilters, EMPTY_SEARCH_FILTERS, parseSearchQuery } from '../chatServerSearch';

const base = {
  baseUrl: 'http://api.test',
  groupId: 7,
  productId: 3,
  userIdFor: (name: string) => (name === 'mert' ? 12 : null),
};
const query = (url: string | null) => new URL(url ?? 'http://none').searchParams;

describe('parseSearchQuery', () => {
  it('reads shortcuts and keeps the remaining words', () => {
    expect(parseSearchQuery('zamanlayıcı from:@mert has:dosya before:2026-12-01 değişikliği')).toEqual({
      text: 'zamanlayıcı değişikliği',
      fromUsername: 'mert',
      hasFile: true,
      hasTask: false,
      before: '2026-12-01',
      after: null,
    });
  });

  it('leaves unknown or malformed shortcuts as text', () => {
    const parsed = parseSearchQuery('has:resim before:dün https://example.test/a');
    expect(parsed.text).toBe('has:resim before:dün https://example.test/a');
    expect(parsed.hasFile).toBe(false);
  });
});

describe('buildSearchUrl', () => {
  it('asks for nothing until there is text or a filter', () => {
    expect(buildSearchUrl({ ...base, query: '   ', scope: 'conversation', filters: EMPTY_SEARCH_FILTERS })).toBeNull();
  });

  it('searches one conversation with the chosen filters', () => {
    const params = query(
      buildSearchUrl({
        ...base,
        query: 'rapor',
        scope: 'conversation',
        filters: { ...EMPTY_SEARCH_FILTERS, fromUserId: 5, days: 7, kind: 'files', mentionsMe: true, sort: 'oldest' },
        now: new Date(2026, 11, 6),
      }),
    );
    expect(Object.fromEntries(params)).toEqual({
      groupId: '7',
      q: 'rapor',
      from: '5',
      since: '2026-11-29',
      mentionsMe: 'true',
      kind: 'files',
      sort: 'oldest',
    });
  });

  it('searches the whole product and resolves typed shortcuts', () => {
    const params = query(
      buildSearchUrl({
        ...base,
        query: 'from:mert has:görev before:2026-12-01',
        scope: 'all',
        filters: EMPTY_SEARCH_FILTERS,
      }),
    );
    expect(params.get('productId')).toBe('3');
    expect(params.get('groupId')).toBeNull();
    expect(params.get('from')).toBe('12');
    expect(params.get('hasTask')).toBe('true');
    // "before" is exclusive; the server's "until" covers the whole day.
    expect(params.get('until')).toBe('2026-11-30');
    expect(params.get('q')).toBeNull();
  });

  it('needs a product to search every channel', () => {
    expect(
      buildSearchUrl({ ...base, productId: null, query: 'rapor', scope: 'all', filters: EMPTY_SEARCH_FILTERS }),
    ).toBeNull();
  });
});

it('counts the filters that narrow the search', () => {
  expect(countActiveFilters(EMPTY_SEARCH_FILTERS)).toBe(0);
  expect(countActiveFilters({ ...EMPTY_SEARCH_FILTERS, hasFile: true, days: 30 })).toBe(2);
});

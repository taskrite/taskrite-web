import { QueryClient } from '@tanstack/react-query';
import { bindQueryCacheToUser, resetQueryCache } from '../queryClient';

const seeded = () => {
  const client = new QueryClient();
  client.setQueryData(['private', 1], { secret: 'user-1 data' });
  return client;
};

describe('query cache session boundary', () => {
  test('reset drops every cached response', () => {
    const client = seeded();
    resetQueryCache(client);
    expect(client.getQueryData(['private', 1])).toBeUndefined();
  });

  test('a different user empties the cache, the same user keeps it', () => {
    const client = seeded();
    resetQueryCache(new QueryClient());
    bindQueryCacheToUser(1, client);
    bindQueryCacheToUser(1, client);
    expect(client.getQueryData(['private', 1])).toEqual({ secret: 'user-1 data' });
    bindQueryCacheToUser(2, client);
    expect(client.getQueryData(['private', 1])).toBeUndefined();
  });
});

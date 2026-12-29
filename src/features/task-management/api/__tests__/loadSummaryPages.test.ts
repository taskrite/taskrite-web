import { loadSummaryPages } from '../loadSummaryPages';
import { normalizeTask } from '../taskData';

const pageData = (page: number, count = 1500) => ({
  page,
  pageSize: 250,
  totalCount: count,
  totalPages: Math.max(1, Math.ceil(count / 250)),
  items: Array.from({ length: Math.min(250, Math.max(0, count - (page - 1) * 250)) }, (_, i) =>
    normalizeTask({ id: (page - 1) * 250 + i + 1, productId: 10, revision: '0x0000000000000001' }),
  ),
});

test('bounded parallel pages keep server order despite reverse completion and preserve complete counts', async () => {
  let active = 0,
    maxActive = 0;
  const fetchPage = jest.fn(async (page: number) => {
    active++;
    maxActive = Math.max(maxActive, active);
    await new Promise(resolve => setTimeout(resolve, 8 - page));
    active--;
    return pageData(page);
  });
  const tasks = await loadSummaryPages(fetchPage);
  expect(maxActive).toBe(4);
  expect(fetchPage).toHaveBeenCalledTimes(6);
  expect(tasks.map(t => t.id)).toEqual(Array.from({ length: 1500 }, (_, i) => i + 1));
});

test.each(['total', 'duplicate', 'missing'])(
  '%s drift rejects the whole snapshot instead of silently dropping tasks',
  async defect => {
    const fetchPage = async (page: number) => {
      const result = pageData(page);
      if (page === 2) {
        if (defect === 'total') result.totalCount++;
        if (defect === 'duplicate') result.items[0] = normalizeTask({ id: 1 });
        if (defect === 'missing') result.items.pop();
      }
      return result;
    };
    await expect(loadSummaryPages(fetchPage)).rejects.toThrow(/summary/);
  },
);

test('scope change stops before dispatching later pages and never returns the prior account snapshot', async () => {
  let current = true;
  const fetchPage = jest.fn(async (page: number) => {
    current = false;
    return pageData(page);
  });
  await expect(loadSummaryPages(fetchPage, undefined, () => current)).rejects.toMatchObject({ name: 'AbortError' });
  expect(fetchPage).toHaveBeenCalledTimes(1);
});

test('pre-aborted request makes no calls and failed batch aborts outstanding siblings', async () => {
  const abort = new AbortController();
  abort.abort();
  const never = jest.fn();
  await expect(loadSummaryPages(never, abort.signal)).rejects.toMatchObject({ name: 'AbortError' });
  expect(never).not.toHaveBeenCalled();
  const signals: AbortSignal[] = [];
  await expect(
    loadSummaryPages(async (page, signal) => {
      signals.push(signal);
      if (page === 3) throw Error('failed');
      return pageData(page);
    }),
  ).rejects.toThrow('failed');
  expect(signals.every(s => s.aborted)).toBe(true);
});

test('empty product preserves a valid zero-task board', async () => {
  const fetchPage = jest.fn(async (page: number) => pageData(page, 0));
  expect(await loadSummaryPages(fetchPage)).toEqual([]);
  expect(fetchPage).toHaveBeenCalledTimes(1);
});

test('first page is published before later pages are requested, then the full snapshot resolves', async () => {
  const events: string[] = [];
  const fetchPage = jest.fn(async (page: number) => {
    events.push(`fetch:${page}`);
    return pageData(page, 600);
  });
  const tasks = await loadSummaryPages(
    fetchPage,
    undefined,
    () => true,
    (items, totalCount) => {
      events.push(`first:${items.length}/${totalCount}`);
    },
  );
  expect(events[0]).toBe('fetch:1');
  expect(events[1]).toBe('first:250/600');
  expect(tasks).toHaveLength(600);
});

test('a single-page board does not publish a partial snapshot', async () => {
  const onFirstPage = jest.fn();
  await loadSummaryPages(
    async (page: number) => pageData(page, 40),
    undefined,
    () => true,
    onFirstPage,
  );
  expect(onFirstPage).not.toHaveBeenCalled();
});

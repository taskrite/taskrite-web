const { summarize, scenarios } = require('../../../test-infrastructure/performance/plan.cjs');
const { fixtureFor } = require('../../../test-infrastructure/performance/fixtures.cjs');
test('performance aggregation requires five valid samples and uses nearest-rank p95', () => {
  expect(summarize([]).status).toBe('NOT_MEASURED');
  expect(summarize([1, 2, 3, 4, NaN]).status).toBe('NOT_MEASURED');
  expect(summarize([5, 1, 4, 3, 2])).toEqual({ status: 'MEASURED', samples: 5, median: 3, p95: 5 });
});
test('plan retains task/chat scale matrix and synthetic pagination completeness', () => {
  expect(scenarios.filter((s: any) => s.kind === 'tasks')).toHaveLength(8);
  expect(scenarios.filter((s: any) => s.kind === 'chat').map((s: any) => s.messages)).toEqual([50, 500, 2000]);
  const ids = new Set<number>();
  for (let page = 1; page <= 20; page++) {
    const data = fixtureFor(new URL(`https://fixture.invalid/api/tasks/summary?page=${page}&pageSize=250`), {
      tasks: 5000,
      columns: 20,
    });
    expect(data.totalCount).toBe(5000);
    expect(data.totalPages).toBe(20);
    data.items.forEach((task: any) => ids.add(task.id));
  }
  expect(ids.size).toBe(5000);
  expect(fixtureFor(new URL('https://fixture.invalid/api/unqualified'), {})).toBeUndefined();
});

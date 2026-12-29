import type { ProductWorkspace } from '../productAccount';
import { filterOptions, groupByAccount, productOptions } from '../pickerOptions';

const product = (id: number, name: string, accountId: number | null = 1, description?: string) =>
  ({ id, name, accountId, accountName: 'Acme', description }) as ProductWorkspace;

it('groups products by the account that owns them', () => {
  const groups = groupByAccount([product(1, 'A', 1), product(2, 'B', 2), product(3, 'C', 1), product(4, 'D', null)]);

  expect(groups.get(1)?.map(item => item.id)).toEqual([1, 3]);
  expect(groups.get(null)?.map(item => item.id)).toEqual([4]);
});

it('adds the id only to products that share a name', () => {
  const options = productOptions([product(1, 'Web'), product(2, 'web'), product(3, 'Mobile')], undefined, 'en');

  expect(options.map(option => option.context)).toEqual(['Acme · #1', 'Acme · #2', 'Acme']);
  expect(options[0].label).toBe('Web, Acme, #1');
});

it('searches name and description with the case rules of the locale', () => {
  const options = productOptions([product(1, 'İzmir'), product(2, 'Web', 1, 'izmir office')], 'Acme', 'tr');

  expect(filterOptions(options, ' İZMİR ', 'tr').map(option => option.id)).toEqual([1, 2]);
  expect(filterOptions(options, '', 'tr')).toHaveLength(2);
});

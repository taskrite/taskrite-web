import {
  deriveProductKey,
  deriveProductKeys,
  productIdForKey,
  productKeyFor,
  registerProductKeys,
} from '../productKeys';
import { parseTaskKeyParts, taskHref, taskKey } from '@/features/task-management/utils/taskKey';

afterEach(() => registerProductKeys([], null));

test('derives Jira-style keys from product names, folding Turkish letters', () => {
  expect(deriveProductKey('Mobil')).toBe('MOB');
  expect(deriveProductKey('Acme Mobil')).toBe('AM');
  expect(deriveProductKey('Müşteri Destek Portalı')).toBe('MDP');
  expect(deriveProductKey('Şirket')).toBe('SIR');
  expect(deriveProductKey('2026 roadmap')).toBe('ROA');
  expect(deriveProductKey('   ')).toBe('TR');
});

test('keys are unique within the product list in a stable order', () => {
  const keys = deriveProductKeys([
    { id: 7, name: 'Mobile Banking' },
    { id: 3, name: 'Mobil' },
    { id: 9, name: 'Mobil' },
  ]);
  expect([keys.get(3), keys.get(9), keys.get(7)]).toEqual(['MOB', 'MOB2', 'MB']);
});

test('task keys, links and parsing follow the registered product', () => {
  registerProductKeys(
    [
      { id: 1, name: 'Mobil' },
      { id: 2, name: 'Web Portal' },
    ],
    1,
  );
  expect(taskKey(12)).toBe('MOB-12');
  expect(taskKey(12, 2)).toBe('WP-12');
  expect(taskHref(16, 2)).toBe('/crm/task/WP-16');
  expect(productKeyFor(99)).toBe('TR');
  expect(taskHref(5, 99)).toBe('/crm/products/99/tasks/5');
  expect(productIdForKey('wp')).toBe(2);
  expect(productIdForKey('XYZ')).toBeNull();
  expect(parseTaskKeyParts('mob-12')).toEqual({ prefix: 'MOB', id: 12 });
  expect(parseTaskKeyParts('#12')).toEqual({ prefix: null, id: 12 });
  expect(parseTaskKeyParts('MOB-')).toBeNull();
});

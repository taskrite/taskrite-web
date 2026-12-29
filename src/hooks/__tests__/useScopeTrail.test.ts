import { scopeTrail } from '../useScopeTrail';

test('shows the workspace and product once each', () => {
  expect(scopeTrail('Acme', 'Mobile app')).toEqual(['Acme', 'Mobile app']);
  expect(scopeTrail('Acme', 'Acme')).toEqual(['Acme']);
  expect(scopeTrail(' Acme ', 'Acme')).toEqual(['Acme']);
  expect(scopeTrail('', 'Mobile app')).toEqual(['Mobile app']);
  expect(scopeTrail(null, null)).toEqual([]);
});

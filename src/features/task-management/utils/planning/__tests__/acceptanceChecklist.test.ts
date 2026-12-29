import { openCriteriaCount, parseCriteria, toggleCriterion } from '../acceptanceChecklist';

const criteria =
  '**Kabul kriterleri**\n- [ ] Giriş yapılabilir\n- [x] Hata mesajı gösterilir\n* Şifre sıfırlanabilir\n\n1. Mobilde çalışır';

test('list lines become criteria and other lines stay as text', () => {
  const parsed = parseCriteria(criteria);
  expect(parsed.total).toBe(4);
  expect(parsed.done).toBe(1);
  expect(parsed.lines[0]).toEqual({ kind: 'text', line: 0, text: '**Kabul kriterleri**' });
  expect(parsed.lines.filter(line => line.kind === 'item').map(line => line.text)).toEqual([
    'Giriş yapılabilir',
    'Hata mesajı gösterilir',
    'Şifre sıfırlanabilir',
    'Mobilde çalışır',
  ]);
});

test('ticking rewrites only that line', () => {
  const ticked = toggleCriterion(criteria, 3, true);
  expect(ticked.split('\n')[3]).toBe('* [x] Şifre sıfırlanabilir');
  expect(ticked.split('\n').filter((_, index) => index !== 3)).toEqual(
    criteria.split('\n').filter((_, index) => index !== 3),
  );
  expect(toggleCriterion(criteria, 2, false).split('\n')[2]).toBe('- [ ] Hata mesajı gösterilir');
  expect(toggleCriterion(criteria, 0, true)).toBe(criteria);
});

test('counts what is still open', () => {
  expect(openCriteriaCount(criteria)).toBe(3);
  expect(openCriteriaCount('Serbest metin, liste yok')).toBe(0);
  expect(openCriteriaCount(null)).toBe(0);
});

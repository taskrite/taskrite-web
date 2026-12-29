import { parseTaskKey, taskKey } from '../taskKey';

test('tasks have one visible key and search accepts its common spellings', () => {
  expect(taskKey(12)).toBe('TR-12');
  for (const value of ['TR-12', 'tr-12', ' #12 ', '12']) expect(parseTaskKey(value)).toBe(12);
  for (const value of ['TR-', 'TR-12a', '0', '']) expect(parseTaskKey(value)).toBeNull();
});

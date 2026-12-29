import { insertText, mentionBeforeCaret, mentionTriggerAfter } from '../textareaEditing';

test('inserted text replaces the selection and leaves the caret behind it', () => {
  expect(insertText('hello world', 6, 11, 'you')).toEqual({ value: 'hello you', insertedAt: 6, caret: 9 });
});

test.each([
  ['hey @ad', 7, { start: 4, query: 'ad' }],
  ['hey @', 5, { start: 4, query: '' }],
  ['hey @ada and', 12, null],
  ['hey', 3, null],
  ['@ada later', 3, { start: 0, query: 'ad' }],
])('mention before the caret of %j at %i', (value, caret, expected) => {
  expect(mentionBeforeCaret(value, caret)).toEqual(expected);
});

test('the mention sign is separated from the word before it', () => {
  expect(mentionTriggerAfter('hey')).toBe(' @');
  expect(mentionTriggerAfter('hey ')).toBe('@');
  expect(mentionTriggerAfter('')).toBe('@');
});

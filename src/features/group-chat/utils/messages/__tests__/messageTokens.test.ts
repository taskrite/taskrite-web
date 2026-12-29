import { registerProductKeys } from '@/lib/format/productKeys';
import { tokenizeChatInline } from '../messageTokens';

beforeEach(() =>
  registerProductKeys(
    [
      { id: 1, name: 'Acme Mobil' },
      { id: 2, name: 'Mobil' },
    ],
    1,
  ),
);

test('links task keys of known products only', () => {
  expect(tokenizeChatInline('AM-1 and mob-3, not COVID-19')).toEqual([
    { type: 'task', text: 'AM-1', key: 'AM-1', id: 1, productId: 1 },
    { type: 'text', text: ' and ' },
    { type: 'task', text: 'mob-3', key: 'MOB-3', id: 3, productId: 2 },
    { type: 'text', text: ', not COVID-19' },
  ]);
});

test('keeps mentions and trims trailing punctuation from links', () => {
  expect(tokenizeChatInline('@deniz see https://example.com/a?b=1.')).toEqual([
    { type: 'mention', text: '@deniz', username: 'deniz' },
    { type: 'text', text: ' see ' },
    { type: 'url', text: 'https://example.com/a?b=1', href: 'https://example.com/a?b=1' },
    { type: 'text', text: '.' },
  ]);
});

test('task keys inside a link stay part of the link; tasks can be turned off', () => {
  expect(tokenizeChatInline('https://x.test/AM-1').map(token => token.type)).toEqual(['url']);
  expect(tokenizeChatInline('AM-1', { tasks: false })).toEqual([{ type: 'text', text: 'AM-1' }]);
});

test('an e-mail address is not a mention', () => {
  expect(tokenizeChatInline('write to mert@example.test or @mert')).toEqual([
    { type: 'text', text: 'write to mert@example.test or ' },
    { type: 'mention', text: '@mert', username: 'mert' },
  ]);
});

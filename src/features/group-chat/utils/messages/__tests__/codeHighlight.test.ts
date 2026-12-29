import { highlightCode } from '../codeHighlight';

const classOf = (content: string, language: string, text: string) =>
  highlightCode(content, language).find(token => token.text === text)?.className;

test('tokens together are exactly the source, so copying the rendered code loses nothing', () => {
  const source = 'const a = "x"; // note\n\tif (a) { return 12.5; }  \n';
  expect(
    highlightCode(source, 'typescript')
      .map(token => token.text)
      .join(''),
  ).toBe(source);
});

test('keywords, strings, numbers and comments are coloured per language', () => {
  const source = 'SELECT 42 from "users" # all';
  expect(classOf(source, 'sql', 'SELECT')).toContain('blue');
  expect(classOf(source, 'sql', '42')).toContain('amber');
  expect(classOf(source, 'sql', '"users"')).toContain('emerald');
  expect(classOf(source, 'sql', '# all')).toContain('text-tertiary');
  expect(classOf(source, 'text', 'SELECT')).toBe('');
});

test('a language named like an object property is treated as unknown', () => {
  expect(highlightCode('select 1', 'constructor').map(token => token.text)).toEqual(['select', ' ', '1']);
});

import { splitInlineFormatting, stripInlineFormatting, wrapSelection } from '../messageInlineFormat';

describe('splitInlineFormatting', () => {
  it('reads bold, italic, strike and code', () => {
    expect(splitInlineFormatting('**Sprint** ve `npm test` ile ~~eski~~ _yeni_')).toEqual([
      { text: 'Sprint', format: 'bold' },
      { text: ' ve ', format: 'plain' },
      { text: 'npm test', format: 'code' },
      { text: ' ile ', format: 'plain' },
      { text: 'eski', format: 'strike' },
      { text: ' ', format: 'plain' },
      { text: 'yeni', format: 'italic' },
    ]);
  });

  it('leaves arithmetic, snake_case and links alone', () => {
    expect(splitInlineFormatting('2 * 3 * 4 = snake_case_name')).toEqual([
      { text: '2 * 3 * 4 = snake_case_name', format: 'plain' },
    ]);
    expect(splitInlineFormatting('https://example.test/a_b_c')).toEqual([
      { text: 'https://example.test/a_b_c', format: 'plain' },
    ]);
  });

  it('needs markers that hug the text', () => {
    expect(splitInlineFormatting('** not bold **')).toEqual([{ text: '** not bold **', format: 'plain' }]);
  });
});

it('strips markers for previews', () => {
  expect(stripInlineFormatting('**Sprint** `npm` ~~x~~ _y_')).toBe('Sprint npm x y');
});

describe('wrapSelection', () => {
  it('wraps the selected text and keeps it selected', () => {
    expect(wrapSelection('merhaba dünya', 8, 13, { before: '**', after: '**', placeholder: 'kalın' })).toEqual({
      value: 'merhaba **dünya**',
      selectionStart: 10,
      selectionEnd: 15,
    });
  });

  it('inserts a placeholder when nothing is selected', () => {
    expect(wrapSelection('a ', 2, 2, { before: '`', after: '`', placeholder: 'kod' })).toEqual({
      value: 'a `kod`',
      selectionStart: 3,
      selectionEnd: 6,
    });
  });
});

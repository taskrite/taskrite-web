import {
  continueBulletList,
  continueNumberedList,
  exitListOnEmptyItem,
  getCurrentComposerLine,
  renumberOrderedList,
} from '../composerFormatting';

describe('group chat composer formatting helpers', () => {
  it('finds the current line around the caret', () => {
    expect(getCurrentComposerLine('first\nsecond\nthird', 8)).toEqual({
      lineStart: 6,
      lineEnd: 12,
      line: 'second',
    });
  });

  it('continues bullet lists with matching indentation', () => {
    const value = 'Intro\n  - item';
    expect(continueBulletList(value, value.length)).toEqual({
      value: 'Intro\n  - item\n  - ',
      caret: 'Intro\n  - item\n  - '.length,
    });
  });

  it('continues numbered lists and renumbers following items', () => {
    const value = '1. First\n3. Second';
    expect(continueNumberedList(value, '1. First'.length)).toEqual({
      value: '1. First\n2. \n3. Second',
      caret: '1. First\n2. '.length,
    });
  });

  it('exits empty list items', () => {
    const value = '- done\n- ';
    expect(exitListOnEmptyItem(value, 7, value.length, '- ')).toEqual({
      value: '- done\n',
      caret: 7,
    });
  });

  it('renumbers contiguous ordered lists independently', () => {
    expect(renumberOrderedList('4. One\n9. Two\nPlain\n6. Next')).toBe('1. One\n2. Two\nPlain\n1. Next');
  });
});

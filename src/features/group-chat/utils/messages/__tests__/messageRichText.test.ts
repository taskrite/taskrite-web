import { parseChatTextBlocks } from '../messageRichText';

describe('group chat rich text parsing', () => {
  it('parses bullet lists after plain text', () => {
    expect(parseChatTextBlocks('Notes\n- First\n- Second')).toEqual([
      { type: 'paragraph', lines: ['Notes'] },
      {
        type: 'list',
        ordered: false,
        start: 1,
        items: [
          { content: 'First', children: [] },
          { content: 'Second', children: [] },
        ],
      },
    ]);
  });

  it('preserves ordered list starting number', () => {
    expect(parseChatTextBlocks('3. First\n4. Second')).toEqual([
      {
        type: 'list',
        ordered: true,
        start: 3,
        items: [
          { content: 'First', children: [] },
          { content: 'Second', children: [] },
        ],
      },
    ]);
  });

  it('parses nested list items', () => {
    const [block] = parseChatTextBlocks('- Parent\n  - Child');

    expect(block).toMatchObject({
      type: 'list',
      ordered: false,
      items: [
        {
          content: 'Parent',
          children: [
            {
              type: 'list',
              ordered: false,
              items: [{ content: 'Child', children: [] }],
            },
          ],
        },
      ],
    });
  });

  it('keeps multiline list item continuation', () => {
    const [block] = parseChatTextBlocks('- First line\ncontinued line');

    expect(block).toMatchObject({
      type: 'list',
      items: [
        {
          content: 'First line',
          children: [{ type: 'paragraph', lines: ['continued line'] }],
        },
      ],
    });
  });
});

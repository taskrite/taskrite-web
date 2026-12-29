export type ChatTextBlock =
  { type: 'paragraph'; lines: string[] } | { type: 'list'; ordered: boolean; start: number; items: ChatListItem[] };

export type ChatListItem = {
  content: string;
  children: ChatTextBlock[];
};

type ListLine = {
  indent: number;
  ordered: boolean;
  marker: string;
  content: string;
  number?: number;
};

function parseListLine(line: string): ListLine | null {
  const match = line.match(/^(\s*)((?:[-*])|(?:\d+\.))\s+(.*)$/);
  if (!match) return null;

  const marker = match[2];
  const ordered = marker.endsWith('.');
  return {
    indent: match[1].replace(/\t/g, '  ').length,
    ordered,
    marker,
    content: match[3],
    number: ordered ? Number(marker.slice(0, -1)) : undefined,
  };
}

function parseBlocks(
  lines: string[],
  startIndex: number,
  baseIndent: number,
): { blocks: ChatTextBlock[]; index: number } {
  const blocks: ChatTextBlock[] = [];
  let index = startIndex;
  let paragraph: string[] = [];

  const flushParagraph = () => {
    if (paragraph.length > 0) {
      blocks.push({ type: 'paragraph', lines: paragraph });
      paragraph = [];
    }
  };

  while (index < lines.length) {
    const line = lines[index];
    const parsed = parseListLine(line);

    if (parsed && parsed.indent < baseIndent) break;

    if (parsed && parsed.indent === baseIndent) {
      flushParagraph();
      const list = parseList(lines, index, baseIndent, parsed.ordered);
      blocks.push(list.block);
      index = list.index;
      continue;
    }

    paragraph.push(line);
    index += 1;
  }

  flushParagraph();
  return { blocks, index };
}

function parseList(
  lines: string[],
  startIndex: number,
  indent: number,
  ordered: boolean,
): { block: ChatTextBlock; index: number } {
  const first = parseListLine(lines[startIndex]);
  const block: ChatTextBlock = {
    type: 'list',
    ordered,
    start: ordered ? (first?.number ?? 1) : 1,
    items: [],
  };
  let index = startIndex;
  let currentItem: ChatListItem | null = null;
  let continuation: string[] = [];

  const flushContinuation = () => {
    if (currentItem && continuation.length > 0) {
      currentItem.children.push({ type: 'paragraph', lines: continuation });
      continuation = [];
    }
  };

  while (index < lines.length) {
    const line = lines[index];
    const parsed = parseListLine(line);

    if (!parsed) {
      if (currentItem && line.trim()) continuation.push(line.trim());
      index += 1;
      continue;
    }

    if (parsed.indent < indent || (parsed.ordered !== ordered && parsed.indent === indent)) break;

    if (parsed.indent === indent) {
      flushContinuation();
      currentItem = { content: parsed.content, children: [] };
      block.items.push(currentItem);
      index += 1;
      continue;
    }

    if (currentItem && parsed.indent > indent) {
      flushContinuation();
      const nested = parseBlocks(lines, index, parsed.indent);
      currentItem.children.push(...nested.blocks);
      index = nested.index;
      continue;
    }

    index += 1;
  }

  flushContinuation();
  return { block, index };
}

export function parseChatTextBlocks(message: string): ChatTextBlock[] {
  const normalizedLines = message.replace(/\r\n/g, '\n').split('\n');
  return parseBlocks(normalizedLines, 0, 0).blocks;
}

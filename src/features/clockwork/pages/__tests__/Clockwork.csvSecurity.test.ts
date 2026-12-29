import fs from 'fs';
import path from 'path';
import ts from 'typescript';
import * as spreadsheet from '@/lib/files/spreadsheetExport';

// Run the actual Clockwork CSV handler with synthetic DOM/Blob adapters, not a copied serializer.
function csv(rows: Record<string, string | number>[], entriesFailure: { status: number } | null = null) {
  const source = ts.createSourceFile(
    'Clockwork.tsx',
    fs.readFileSync(path.join(process.cwd(), 'src/features/clockwork/hooks/useClockworkExport.ts'), 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  let handler = '';
  function visit(node: ts.Node) {
    if (ts.isVariableDeclaration(node) && node.name.getText(source) === 'exportCsv')
      handler = node.initializer!.getText(source);
    ts.forEachChild(node, visit);
  }
  visit(source);
  if (!handler) throw new Error('Clockwork exportCsv handler not found');
  const code = ts.transpileModule(`const handler = ${handler};`, {
    compilerOptions: { target: ts.ScriptTarget.ES2019, module: ts.ModuleKind.None },
  }).outputText;
  let content = '';
  const BlobAdapter = class {
    constructor(parts: string[]) {
      content = parts.join('');
    }
  };
  const anchor = { href: '', download: '', click: jest.fn(), remove: jest.fn() };
  const url = { createObjectURL: jest.fn(() => 'blob:synthetic'), revokeObjectURL: jest.fn() };
  const documentAdapter = { createElement: () => anchor, body: { appendChild: jest.fn() } };
  new Function(
    'exportEntries',
    'exportRows',
    'getTodayLocalDate',
    'Blob',
    'URL',
    'document',
    'escapeCsvCell',
    'entriesFailure',
    `${code};handler();`,
  )(
    rows,
    () => rows,
    () => '2026-10-27',
    BlobAdapter,
    url,
    documentAdapter,
    (spreadsheet as any).escapeCsvCell,
    entriesFailure,
  );
  return { content, anchor, url };
}

test.each(['=1+1', '+SUM(1)', '-SUM(1)', '@SUM(1)', '  =1+1', '\t=1+1', '\r=1+1', '\n=1+1'])(
  'neutralizes formula text in every exported user field: %p',
  value => {
    const { content } = csv([{ Project: value, Task: value, User: value, Notes: value }]);
    expect(content.split("'").length - 1).toBe(4);
  },
);

test('escapes headers and preserves quotes, delimiters, CR/LF and ordinary values', () => {
  const { content, anchor, url } = csv([{ '=1+1': 'normal', Notes: 'a,"b"\r\nc', Hours: 2.5 }]);
  expect(content).toContain("'=1+1");
  expect(content).toContain('"a,""b""\r\nc"');
  expect(content).toContain('2.5');
  expect(anchor.click).toHaveBeenCalledTimes(1);
  expect(url.revokeObjectURL).toHaveBeenCalledWith('blob:synthetic');
});

test('empty selection does not create a download', () => {
  const { content, anchor } = csv([]);
  expect(content).toBe('');
  expect(anchor.click).not.toHaveBeenCalled();
});

test('a failed authorization prevents downloading existing rows', () => {
  const { anchor } = csv([{ Task: 'Previously visible task' }], { status: 403 });
  expect(anchor.click).not.toHaveBeenCalled();
});

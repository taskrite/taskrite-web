import { exportRowsToXlsx } from '../spreadsheetExport';

class CapturingBlob {
  static instances: CapturingBlob[] = [];

  readonly parts: BlobPart[];
  readonly options?: BlobPropertyBag;

  constructor(parts: BlobPart[], options?: BlobPropertyBag) {
    this.parts = parts;
    this.options = options;
    CapturingBlob.instances.push(this);
  }
}

describe('exportRowsToXlsx CSV fallback', () => {
  let originalBlob: typeof Blob;
  let originalCreateObjectUrl: typeof URL.createObjectURL;
  let originalRevokeObjectUrl: typeof URL.revokeObjectURL;
  let clickSpy: jest.SpyInstance;

  beforeEach(() => {
    CapturingBlob.instances = [];
    originalBlob = global.Blob;
    originalCreateObjectUrl = URL.createObjectURL;
    originalRevokeObjectUrl = URL.revokeObjectURL;
    global.Blob = CapturingBlob as unknown as typeof Blob;
    URL.createObjectURL = jest.fn(() => 'blob:test-url');
    URL.revokeObjectURL = jest.fn();
    clickSpy = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
  });

  afterEach(() => {
    global.Blob = originalBlob;
    URL.createObjectURL = originalCreateObjectUrl;
    URL.revokeObjectURL = originalRevokeObjectUrl;
    clickSpy.mockRestore();
    document.body.innerHTML = '';
  });

  function exportedText(): string {
    return CapturingBlob.instances[0].parts.join('');
  }

  it('quotes CSV metacharacters and neutralizes spreadsheet formulas', async () => {
    await exportRowsToXlsx(
      [
        {
          Formula: "=cmd|' /C calc'!A0",
          LeadingWhitespaceFormula: '  +SUM(1,2)',
          TabFormula: '\t@HYPERLINK("http://example.invalid")',
          Quote: 'He said "hello"',
          Multiline: 'line1\r\nline2',
          Semicolon: 'a;b',
        },
      ],
      'Security Export',
      'tickets.xlsx',
    );

    expect(exportedText()).toBe(
      '\uFEFFFormula,LeadingWhitespaceFormula,TabFormula,Quote,Multiline,Semicolon\r\n' +
        '\'=cmd|\' /C calc\'!A0,"\'  +SUM(1,2)","\'\t@HYPERLINK(""http://example.invalid"")","He said ""hello""","line1\r\nline2",a;b',
    );
    expect(CapturingBlob.instances[0].options?.type).toContain('text/csv;charset=utf-8');
  });

  it('normalizes spreadsheet filenames and strips unsafe filename characters', async () => {
    await exportRowsToXlsx([{ Name: 'TaskRite' }], 'Tasks', '..\\unsafe/report:name?.xlsx');

    const anchor = clickSpy.mock.instances[0] as HTMLAnchorElement;
    expect(anchor?.download).toBe('.._unsafe_report_name_.csv');
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:test-url');
    expect(clickSpy).toHaveBeenCalledTimes(1);
  });
});

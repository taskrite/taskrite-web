import {
  formatFileSize,
  formatLastMessagePreview,
  getReadableFileType,
  isImageMimeType,
  normalizeCodeLanguage,
  parseEmbedMessage,
} from '../messageFormatting';

describe('group chat message formatting', () => {
  it('parses supported embedded message payloads', () => {
    expect(parseEmbedMessage(JSON.stringify({ type: 'task', task: { taskId: 7, title: 'Fix login' } }))?.type).toBe(
      'task',
    );
    expect(parseEmbedMessage(JSON.stringify({ Type: 'cdn_file', File: { id: 4, mimeType: 'image/png' } }))?.type).toBe(
      'cdn_file',
    );
    expect(parseEmbedMessage('plain text')).toBeNull();
  });

  it('survives hand-typed embeds with fields of the wrong type', () => {
    const parse = (value: unknown) => parseEmbedMessage(JSON.stringify(value));
    const file = JSON.stringify({ type: 'cdn_file', file: { id: 4, originalName: [], fileSize: {} } });
    expect(formatLastMessagePreview(file, 'en')).toBe('Sent a document');
    expect(parseEmbedMessage(file)).toEqual({
      type: 'cdn_file',
      file: { id: 4, originalName: '', mimeType: '', fileSize: undefined },
    });
    expect(parse({ type: 'cdn_file', file: { id: 4, mimeType: {} } })).toBeNull();
    expect(parse({ type: 'cdn_file', file: 'photo.png' })).toBeNull();
    expect(parse({ type: 'code', code: { title: { a: 1 }, content: 'x' } })).toEqual({
      type: 'code',
      code: { language: 'text', title: undefined, content: 'x' },
    });
    expect(parse({ type: 'gif', gif: { mediaUrl: 'https://x.test/a.gif', alt: {}, width: 'wide' } })).toMatchObject({
      gif: { alt: undefined, width: undefined },
    });
    expect(parse({ type: 'task', task: { taskId: 7, title: { a: 1 }, tags: ['x'] } })).toEqual({
      type: 'task',
      task: { taskId: 7 },
    });
    expect(parse({ type: 'task', task: 'TASK-7' })).toBeNull();
    expect(parse({ type: 'support_ticket', ticket: [1] })).toBeNull();
  });

  it('formats localized previews for embedded messages and plain text', () => {
    const imageMessage = JSON.stringify({ type: 'cdn_file', file: { id: 1, mimeType: 'image/png' } });
    expect(formatLastMessagePreview(imageMessage, 'en')).toBe('Sent a photo');
    expect(formatLastMessagePreview(JSON.stringify({ type: 'task', task: { taskId: 1 } }), 'tr')).toBe(
      'Bir görev paylaştı',
    );
    expect(formatLastMessagePreview('abcdefghijklmnopqrstuvwxyz123456', 'en')).toBe('abcdefghijklmnopqrstuvwxyz12...');
  });

  it('formats file metadata consistently', () => {
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(1536)).toBe('2 KB');
    expect(isImageMimeType('image/webp')).toBe(true);
    expect(getReadableFileType('application/pdf', 'report.pdf')).toBe('PDF Document');
    expect(getReadableFileType('application/octet-stream', 'notes.md')).toBe('Text File');
  });

  it('normalizes code language aliases', () => {
    expect(normalizeCodeLanguage('JavaScript')).toBe('js');
    expect(normalizeCodeLanguage('typescript')).toBe('ts');
    expect(normalizeCodeLanguage('C#')).toBe('cs');
    expect(normalizeCodeLanguage('plain text')).toBe('text');
  });
});

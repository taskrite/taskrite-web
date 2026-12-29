import { safeMarkdownUrlTransform } from '../markdownSecurity';

describe('safeMarkdownUrlTransform', () => {
  it('allows safe absolute and relative urls', () => {
    expect(safeMarkdownUrlTransform('https://example.com')).toBe('https://example.com');
    expect(safeMarkdownUrlTransform('mailto:support@example.com')).toBe('mailto:support@example.com');
    expect(safeMarkdownUrlTransform('/docs/start')).toBe('/docs/start');
    expect(safeMarkdownUrlTransform('#section')).toBe('#section');
  });

  it('blocks executable or malformed urls', () => {
    expect(safeMarkdownUrlTransform('javascript:alert(1)')).toBe('');
    expect(safeMarkdownUrlTransform('data:text/html,<script>alert(1)</script>')).toBe('');
    expect(safeMarkdownUrlTransform('not a valid url')).toBe('');
  });
});

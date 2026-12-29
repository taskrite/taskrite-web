import { isAllowedGifUrl, normalizeGifResults } from '../gifSearch';

describe('group chat GIF search helpers', () => {
  it('allows only HTTPS GIF CDN URLs from known providers', () => {
    expect(isAllowedGifUrl('https://media.giphy.com/media/example/giphy.gif')).toBe(true);
    expect(isAllowedGifUrl('https://media.tenor.com/example.gif')).toBe(true);
    expect(isAllowedGifUrl('http://media.giphy.com/media/example/giphy.gif')).toBe(false);
    expect(isAllowedGifUrl('https://example.com/gif.gif')).toBe(false);
  });

  it('normalizes Giphy payloads', () => {
    const results = normalizeGifResults({
      data: [
        {
          id: 'abc',
          title: 'Wave',
          images: {
            fixed_height: { url: 'https://media1.giphy.com/media/abc/giphy.gif', width: '200', height: '120' },
            fixed_height_small: { url: 'https://media1.giphy.com/media/abc/preview.gif' },
          },
        },
      ],
    });

    expect(results).toEqual([
      {
        id: 'abc',
        provider: 'configured',
        previewUrl: 'https://media1.giphy.com/media/abc/preview.gif',
        mediaUrl: 'https://media1.giphy.com/media/abc/giphy.gif',
        width: 200,
        height: 120,
        alt: 'Wave',
      },
    ]);
  });

  it('normalizes Tenor-style payloads and filters unsafe URLs', () => {
    const results = normalizeGifResults({
      results: [
        {
          id: 'safe',
          content_description: 'Safe',
          media_formats: {
            gif: { url: 'https://media.tenor.com/safe.gif' },
            tinygif: { url: 'https://media.tenor.com/safe-preview.gif' },
          },
        },
        {
          id: 'unsafe',
          media_formats: {
            gif: { url: 'https://evil.example/unsafe.gif' },
          },
        },
      ],
    });

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ id: 'safe', alt: 'Safe' });
  });
});

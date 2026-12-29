export type GifSearchResult = {
  id: string;
  provider: string;
  previewUrl: string;
  mediaUrl: string;
  width?: number;
  height?: number;
  alt: string;
};

const ALLOWED_GIF_HOSTS = [
  'media.tenor.com',
  'c.tenor.com',
  'media.giphy.com',
  'i.giphy.com',
  'media0.giphy.com',
  'media1.giphy.com',
  'media2.giphy.com',
  'media3.giphy.com',
  'media4.giphy.com',
];

export function isAllowedGifUrl(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:') return false;
    return ALLOWED_GIF_HOSTS.some(host => url.hostname === host || url.hostname.endsWith(`.${host}`));
  } catch {
    return false;
  }
}

export function normalizeGifResults(payload: unknown, limit = 24): GifSearchResult[] {
  const list = Array.isArray(payload)
    ? payload
    : isRecord(payload) && Array.isArray(payload.results)
      ? payload.results
      : isRecord(payload) && Array.isArray(payload.data)
        ? payload.data
        : [];

  return list
    .map(item => normalizeGifResultItem(item))
    .filter(isSafeGifResult)
    .slice(0, limit);
}

function normalizeGifResultItem(item: unknown): GifSearchResult | null {
  if (!isRecord(item)) return null;

  const media = isRecord(item.media) ? item.media : undefined;
  const gifMedia = isRecord(media?.gif) ? media?.gif : undefined;
  const tinyGifMedia = isRecord(media?.tinygif) ? media?.tinygif : undefined;
  const images = isRecord(item.images) ? item.images : undefined;
  const fixedHeight = isRecord(images?.fixed_height) ? images?.fixed_height : undefined;
  const fixedHeightSmall = isRecord(images?.fixed_height_small) ? images?.fixed_height_small : undefined;
  const mediaFormats = isRecord(item.media_formats) ? item.media_formats : undefined;
  const gifFormat = isRecord(mediaFormats?.gif) ? mediaFormats?.gif : undefined;
  const tinyGifFormat = isRecord(mediaFormats?.tinygif) ? mediaFormats?.tinygif : undefined;

  const mediaUrl = item.mediaUrl ?? item.url ?? gifMedia?.url ?? fixedHeight?.url ?? gifFormat?.url;
  const previewUrl =
    item.previewUrl ?? item.preview ?? tinyGifMedia?.url ?? fixedHeightSmall?.url ?? tinyGifFormat?.url ?? mediaUrl;

  return {
    id: String(item.gifId ?? item.id ?? mediaUrl ?? ''),
    provider: String(item.provider ?? 'configured'),
    previewUrl: String(previewUrl || ''),
    mediaUrl: String(mediaUrl || ''),
    width: toOptionalNumber(item.width ?? getDimension(gifMedia?.dims, 0) ?? fixedHeight?.width),
    height: toOptionalNumber(item.height ?? getDimension(gifMedia?.dims, 1) ?? fixedHeight?.height),
    alt: String(item.alt ?? item.title ?? item.content_description ?? 'GIF'),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object';
}

function isSafeGifResult(value: GifSearchResult | null): value is GifSearchResult {
  if (!value) return false;
  return isAllowedGifUrl(value.previewUrl) && isAllowedGifUrl(value.mediaUrl);
}

function getDimension(value: unknown, index: number): unknown {
  return Array.isArray(value) ? value[index] : undefined;
}

function toOptionalNumber(value: unknown): number | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : undefined;
}

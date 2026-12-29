interface ResponseSnapshot {
  body: ArrayBuffer;
  headers: Array<[string, string]>;
  status: number;
  statusText: string;
}

const BODYLESS_STATUS_CODES = new Set([101, 204, 205, 304]);

const inFlightRequests = new Map<string, Promise<ResponseSnapshot>>();

async function snapshotResponse(response: Response): Promise<ResponseSnapshot> {
  return {
    body: await response.arrayBuffer(),
    headers: Array.from(response.headers.entries()),
    status: response.status,
    statusText: response.statusText,
  };
}

function restoreResponse({ body, headers, status, statusText }: ResponseSnapshot): Response {
  return new Response(BODYLESS_STATUS_CODES.has(status) ? null : body.slice(0), { headers, status, statusText });
}

function serializeHeaders(headers: Headers): string {
  return Array.from(headers.entries())
    .sort(([leftKey], [rightKey]) => leftKey.localeCompare(rightKey))
    .map(([key, value]) => `${key}:${value}`)
    .join('|');
}

/** Identical reads share one request. `scope` keeps the answers of different sessions apart. */
export function readRequestKey(scope: number, url: string, headers: HeadersInit | undefined): string {
  return `${scope}:GET:${url}:${serializeHeaders(new Headers(headers))}`;
}

/** Sends the request unless the same one is under way. A body can be read once, so every caller gets its own copy. */
export async function shareInFlightResponse(key: string, send: () => Promise<Response>): Promise<Response> {
  let request = inFlightRequests.get(key);
  if (!request) {
    request = send()
      .then(snapshotResponse)
      .finally(() => {
        inFlightRequests.delete(key);
      });
    inFlightRequests.set(key, request);
  }
  return restoreResponse(await request);
}

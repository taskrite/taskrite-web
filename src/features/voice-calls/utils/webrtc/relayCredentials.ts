import type { CallTransport, TurnCredentials } from '../../types';

const RELAY_URL = /^turns?:turn\.cloudflare\.com(?::\d{1,5})?(?:\?transport=(?:udp|tcp))?$/i;
/** Credentials that expire sooner than this are useless: the connection would not survive its own setup. */
const MIN_REMAINING_MS = 10_000;
/** Renew this long before expiry so that both peers can restart ICE on the new credentials. */
const RENEW_BEFORE_EXPIRY_MS = 45_000;
const MIN_RENEWAL_DELAY_MS = 1_000;

interface RelayCredentials {
  iceServers: RTCIceServer[];
  /** Epoch milliseconds. */
  expiresAt: number;
}

/** Keeps only authenticated TURN servers of the expected provider; calls never fall back to a direct path. */
export function relayServers(servers: RTCIceServer[]): RTCIceServer[] {
  const result = servers.flatMap(server => {
    const urls = (Array.isArray(server.urls) ? server.urls : [server.urls]).filter(url => RELAY_URL.test(url));
    return urls.length && server.username && server.credential ? [{ ...server, urls }] : [];
  });
  if (!result.length) throw new Error('Güvenli TURN sunucusu bulunamadı.');
  return result;
}

export async function fetchRelayCredentials(hub: CallTransport, callId: string): Promise<RelayCredentials> {
  const data = await hub.invoke<TurnCredentials>('CallCredentials', callId);
  const iceServers = relayServers(data.iceServers);
  const expiresAt = Date.parse(data.expiresAt);
  if (!Number.isFinite(expiresAt) || expiresAt <= Date.now() + MIN_REMAINING_MS)
    throw new Error('Expired TURN credentials');
  return { iceServers, expiresAt };
}

export const renewalDelay = (expiresAt: number) =>
  Math.max(MIN_RENEWAL_DELAY_MS, expiresAt - Date.now() - RENEW_BEFORE_EXPIRY_MS);

export const relayOnlyConfiguration = (iceServers: RTCIceServer[]): RTCConfiguration => ({
  iceServers,
  iceTransportPolicy: 'relay',
});

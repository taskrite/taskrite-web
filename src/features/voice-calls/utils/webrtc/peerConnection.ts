import type { CallSignal } from '../../types';

export const HEARTBEAT_MS = 10_000;
/** How long an ongoing call waits for the hub connection to come back before it is given up. */
export const OFFLINE_GRACE_MS = 25_000;
export const ROUND_TRIP_POLL_MS = 5_000;
/** Bound on signals or ICE candidates that are held back until the peer connection can take them. */
export const MAX_PENDING_SIGNALS = 256;

/** Round trip of the selected relay candidate pair in ms, or null when the browser has no figure yet. */
export async function readRoundTrip(peer: RTCPeerConnection): Promise<number | null> {
  if (typeof peer.getStats !== 'function') return null;
  try {
    let rtt: number | null = null;
    (await peer.getStats()).forEach(report => {
      if (
        report.type === 'candidate-pair' &&
        report.nominated &&
        report.state === 'succeeded' &&
        typeof report.currentRoundTripTime === 'number'
      )
        rtt = Math.round(report.currentRoundTripTime * 1000);
    });
    return rtt;
  } catch {
    return null; /* Stats are optional. */
  }
}

/** Caps an outgoing video track. Best effort: a browser that rejects the limits keeps sending as it did. */
export async function limitVideoSender(sender: RTCRtpSender, limits: Partial<RTCRtpEncodingParameters>) {
  const parameters = sender.getParameters();
  if (!parameters.encodings?.length) return;
  parameters.encodings.forEach(encoding => Object.assign(encoding, limits));
  await sender.setParameters(parameters).catch(() => {});
}

export const localCandidateSignal = (candidate: RTCIceCandidate) =>
  ({ kind: 'ice', ...candidate.toJSON(), candidate: candidate.candidate }) as const;

/** The candidate a peer announced, or null when it would bypass the relay. */
export function readRelayCandidate(signal: CallSignal): RTCIceCandidateInit | null {
  if (!signal.candidate?.includes(' typ relay')) return null;
  return { candidate: signal.candidate, sdpMid: signal.sdpMid, sdpMLineIndex: signal.sdpMLineIndex };
}

/** Detaches every handler, stops the received tracks and closes the connection. */
export function closePeerConnection(peer: RTCPeerConnection) {
  peer.onicecandidate = null;
  peer.ontrack = null;
  peer.onconnectionstatechange = null;
  peer.onnegotiationneeded = null;
  peer.getReceivers().forEach(receiver => {
    if (!receiver.track) return;
    receiver.track.onended = null;
    receiver.track.stop();
  });
  peer.close();
}

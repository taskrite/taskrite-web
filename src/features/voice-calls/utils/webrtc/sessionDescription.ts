export interface OfferedVideo {
  /** `mid` of every video section in offer order: the shared screen first, then the camera. */
  mids: string[];
  /** Media direction of every video section, in the same order. */
  directions: string[];
}

const DIRECTION_LINE = /^a=(sendrecv|sendonly|recvonly|inactive)$/;

export function readOfferedVideo(sdp: string): OfferedVideo {
  const mids: string[] = [];
  const directions: string[] = [];
  let inVideoSection = false;
  for (const line of sdp.split(/\r?\n/)) {
    if (line.startsWith('m=')) {
      inVideoSection = line.startsWith('m=video ');
      if (inVideoSection) directions.push('sendrecv'); // The default when a section names no direction (RFC 8866).
    }
    if (!inVideoSection) continue;
    if (line.startsWith('a=mid:')) mids.push(line.slice('a=mid:'.length).trim());
    const direction = DIRECTION_LINE.exec(line.trim())?.[1];
    if (direction) directions[directions.length - 1] = direction;
  }
  return { mids, directions };
}

export const findTransceiver = (transceivers: RTCRtpTransceiver[], mid: string | undefined) =>
  transceivers.find(transceiver => transceiver.mid != null && transceiver.mid === mid);

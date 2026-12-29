export type CallState =
  'Ringing' | 'Connecting' | 'Connected' | 'Rejected' | 'Missed' | 'Cancelled' | 'Failed' | 'Ended';
export interface CallAvailability {
  enabled: boolean;
  status: 'Available' | 'Warning' | 'Blocked' | 'TelemetryUnavailable' | 'ManuallyDisabled';
  reason: string;
  version: number;
}
export interface CallMember {
  userId: number;
  name: string;
  avatarUrl?: string | null;
}
export interface CallView {
  id: string;
  groupId: number;
  productId: number;
  accountId: number;
  callerId: number;
  members: CallMember[];
  state: CallState;
  createdAt: string;
  connectedAt: string | null;
  owned: boolean;
  version: number;
  endReason?: string | null;
  isGroup?: boolean;
  participants?: { userId: number; joinId: string }[];
  invitationDismissed?: boolean;
  invitationExpiresAt?: string | null;
}
export interface CallSignal {
  callId: string;
  sequence: number;
  kind: 'offer' | 'answer' | 'ice' | 'screen' | 'camera' | 'microphone' | 'restart' | 'hand';
  sdp?: string;
  candidate?: string;
  sdpMid?: string | null;
  sdpMLineIndex?: number | null;
  sharing?: boolean;
  targetUserId?: number;
  targetJoinId?: string;
  fromUserId?: number;
  fromJoinId?: string;
  muted?: boolean;
}
export interface TurnCredentials {
  iceServers: RTCIceServer[];
  expiresAt: string;
}
export interface CallTransport {
  invoke<T = void>(method: string, ...args: unknown[]): Promise<T>;
  on<Args extends unknown[]>(method: string, handler: (...args: Args) => void): void;
  off<Args extends unknown[]>(method: string, handler: (...args: Args) => void): void;
}
export interface CallSnapshot {
  enabled: boolean;
  online: boolean;
  busy: boolean;
  call: CallView | null;
  availability: CallAvailability | null;
  muted: boolean;
  sharing: boolean;
  remoteSharing: boolean;
  screenStopped: boolean;
  remoteMuted?: boolean | null;
  connection: 'idle' | 'connecting' | 'connected' | 'recovering' | 'failed';
  remoteAudio: MediaStream | null;
  remoteVideo: MediaStream | null;
  localScreen: MediaStream | null;
  error: string | null;
  cameraEnabled: boolean;
  cameraSupported: boolean;
  remoteCameraEnabled: boolean;
  cameraBusy: boolean;
  microphoneBusy: boolean;
  localCamera: MediaStream | null;
  remoteCamera: MediaStream | null;
  devices: CallDevice[];
  cameraDeviceId: string;
  microphoneDeviceId: string;
  videoQuality: 'auto' | 'low';
  /** Latest round-trip time of the connected peer, in ms; null when unknown. */
  roundTripMs?: number | null;
}
export interface CallDevice {
  deviceId: string;
  kind: 'videoinput' | 'audioinput';
  label: string;
}
export interface GroupCallSnapshot {
  calls: Record<number, CallView>;
  call: CallView | null;
  incoming: CallView | null;
  busy: boolean;
  muted: boolean;
  online: boolean;
  cleanupPending: boolean;
  error: string | null;
  audio: { userId: number; stream: MediaStream }[];
  connected: number[];
  localCamera: MediaStream | null;
  localScreen: MediaStream | null;
  cameraBusy: boolean;
  screenBusy: boolean;
  video: GroupParticipantVideo[];
  /** View-only handle to the outgoing microphone (speaking indicator). The manager owns its lifetime. */
  localMicrophone?: MediaStream | null;
  devices?: CallDevice[];
  cameraDeviceId?: string;
  microphoneDeviceId?: string;
  /** Latest round trip per connected participant, in ms. */
  roundTrip?: Record<number, number>;
  /** Own raised hand, announced to every participant. */
  handRaised?: boolean;
}

export interface GroupParticipantVideo {
  userId: number;
  camera: MediaStream | null;
  screen: MediaStream | null;
  cameraEnabled: boolean;
  sharing: boolean;
  muted?: boolean;
  handRaised?: boolean;
}

/** The two outgoing video slots every peer connection reserves. */
export type VideoKind = 'camera' | 'screen';

export const activeCall = (call: CallView | null) =>
  Boolean(call && ['Ringing', 'Connecting', 'Connected'].includes(call.state));

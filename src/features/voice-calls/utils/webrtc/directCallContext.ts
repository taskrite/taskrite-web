import { activeCall, type CallSignal, type CallSnapshot, type CallTransport, type CallView } from '../../types';
import type { CallSession } from './callSession';
import { SerialQueue } from './serialQueue';

/** What the media and connection parts of a direct call need from the manager that owns the call. */
export interface DirectCallContext {
  hub: CallTransport;
  session: CallSession<CallSnapshot>;
  signals: DirectSignalChannel;
  /** Only the caller makes offers, which rules out most negotiation collisions. */
  isCaller(): boolean;
  receiveState(view: CallView): void;
  fail(message: string): void;
  /** A signal could not be delivered. Not fatal while offline: the connection recovers on its own then. */
  signalFailed(): void;
}

/** Sends this side's signals in order, numbered so that the other side can drop replays. */
export class DirectSignalChannel {
  private sequence = 0;
  private outgoing = new SerialQueue();

  constructor(
    private hub: CallTransport,
    private session: CallSession<CallSnapshot>,
  ) {}

  startCall() {
    this.sequence = 0;
  }

  send(payload: Omit<CallSignal, 'callId' | 'sequence'>): Promise<void> {
    const { call } = this.session.state;
    if (!call || !activeCall(call)) return Promise.resolve();
    const signal: CallSignal = { ...payload, callId: call.id, sequence: ++this.sequence };
    return this.outgoing.run(async () => {
      const { call: current } = this.session.state;
      if (this.session.disposed || current?.id !== signal.callId || !activeCall(current)) return;
      await this.hub.invoke('CallSignal', signal);
    });
  }
}

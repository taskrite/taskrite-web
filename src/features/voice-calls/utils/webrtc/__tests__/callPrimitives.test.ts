import { CallSession } from '../callSession';
import { SerialQueue } from '../serialQueue';
import { findTransceiver, readOfferedVideo } from '../sessionDescription';

test('a guard expires with its generation and with the session', () => {
  const session = new CallSession({ busy: false });
  const first = session.guard();
  const second = session.startGeneration();
  expect([first(), second()]).toEqual([false, true]);
  session.dispose();
  expect(second()).toBe(false);
});

test('a disposed session keeps its last state and notifies nobody', () => {
  const session = new CallSession({ busy: false });
  const listener = jest.fn();
  const unsubscribe = session.subscribe(listener);
  session.update({ busy: true });
  expect(listener).toHaveBeenCalledTimes(1);
  unsubscribe();
  session.subscribe(listener);
  session.dispose();
  session.update({ busy: false });
  expect(session.getSnapshot()).toEqual({ busy: true });
  expect(listener).toHaveBeenCalledTimes(1);
});

test('queued operations keep their order and survive a failure', async () => {
  const queue = new SerialQueue();
  const order: string[] = [];
  let finishFirst!: () => void;
  const first = queue.run(async () => {
    await new Promise<void>(resolve => {
      finishFirst = resolve;
    });
    order.push('first');
    throw new Error('lost');
  });
  const second = queue.run(() => {
    order.push('second');
    return 2;
  });
  await Promise.resolve();
  await Promise.resolve();
  expect(order).toEqual([]);
  finishFirst();
  await expect(first).rejects.toThrow('lost');
  await expect(second).resolves.toBe(2);
  expect(order).toEqual(['first', 'second']);
});

test('video sections of an offer are read in order, with sendrecv as the default direction', () => {
  const sdp = [
    'v=0',
    'm=audio 9 UDP/TLS/RTP/SAVPF 111',
    'a=mid:0',
    'a=recvonly',
    'm=video 9 UDP/TLS/RTP/SAVPF 96',
    'a=mid:1',
    'm=video 9 UDP/TLS/RTP/SAVPF 96',
    'a=mid:2',
    'a=inactive',
    'm=application 9 UDP/DTLS/SCTP webrtc-datachannel',
    'a=mid:3',
  ].join('\r\n');
  expect(readOfferedVideo(sdp)).toEqual({ mids: ['1', '2'], directions: ['sendrecv', 'inactive'] });
});

test('a transceiver without a negotiated section never matches a missing mid', () => {
  const slots = [{ mid: null }, { mid: '2' }] as RTCRtpTransceiver[];
  expect(findTransceiver(slots, undefined)).toBeUndefined();
  expect(findTransceiver(slots, '2')).toBe(slots[1]);
});

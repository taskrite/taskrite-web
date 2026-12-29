import React from 'react';
import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import { getSessionScopeVersion } from '@/lib/auth/sessionScope';
import type { ChatGroup } from '@/features/group-chat/types';

/** Conversation names per session scope. The list request is shared with the chat page (authFetch dedupes). */
const conversationNames = new Map<string, string>();

function conversationTitle(group: ChatGroup, selfId: number | undefined): string {
  if (group.isGroup !== false) return typeof group.name === 'string' ? group.name.trim() : '';
  const other = group.users?.find(user => Number(user.userId ?? user.id) !== selfId);
  const fullName = [other?.name, other?.surname].filter(Boolean).join(' ').trim();
  return fullName || other?.username || (typeof group.name === 'string' ? group.name.trim() : '');
}

/** Name of the conversation a call belongs to ("Backend Ekibi"); empty until known, so callers keep a generic title. */
export function useCallConversationName(
  productId: number | undefined,
  groupId: number | undefined,
  selfId?: number,
): string {
  const key = `${getSessionScopeVersion()}:${productId}:${groupId}`;
  const [name, setName] = React.useState(() => conversationNames.get(key) ?? '');
  React.useEffect(() => {
    if (!productId || !groupId) {
      setName('');
      return;
    }
    const cached = conversationNames.get(key);
    if (cached !== undefined) {
      setName(cached);
      return;
    }
    let cancelled = false;
    authFetch(API_URLS.chatGroups(productId))
      .then(response => (response.ok ? response.json() : []))
      .then((list: unknown) => {
        const group = (Array.isArray(list) ? (list as ChatGroup[]) : []).find(item => Number(item?.id) === groupId);
        const title = group ? conversationTitle(group, selfId) : '';
        conversationNames.set(key, title);
        if (!cancelled) setName(title);
      })
      .catch(() => {
        /* Keep the generic title. */
      });
    return () => {
      cancelled = true;
    };
  }, [key, productId, groupId, selfId]);
  return name;
}

type AudioContextConstructor = typeof AudioContext;
const audioContextType = (): AudioContextConstructor | undefined =>
  typeof window === 'undefined'
    ? undefined
    : (window.AudioContext ??
      (window as unknown as { webkitAudioContext?: AudioContextConstructor }).webkitAudioContext);

const SPEAKING_LEVEL = 0.035;

function rms(analyser: AnalyserNode, buffer: Uint8Array<ArrayBuffer>) {
  analyser.getByteTimeDomainData(buffer);
  let sum = 0;
  for (let index = 0; index < buffer.length; index++) {
    const value = (buffer[index] - 128) / 128;
    sum += value * value;
  }
  return Math.sqrt(sum / buffer.length);
}

/**
 * Who is talking, from the audio already playing. Read-only taps (AnalyserNode) on the existing streams:
 * nothing is sent, no track is created or stopped. Without Web Audio it simply reports nobody.
 */
export function useSpeakingParticipants(
  sources: { id: number; stream: MediaStream | null | undefined }[],
): ReadonlySet<number> {
  const [speaking, setSpeaking] = React.useState<ReadonlySet<number>>(() => new Set());
  const signature = sources.map(source => `${source.id}:${source.stream?.id ?? ''}`).join('|');
  const latest = React.useRef(sources);
  latest.current = sources;
  React.useEffect(() => {
    const Context = audioContextType();
    const active = latest.current.filter(source => source.stream && source.stream.getAudioTracks().length > 0);
    if (!Context || active.length === 0) {
      setSpeaking(previous => (previous.size ? new Set() : previous));
      return;
    }
    let context: AudioContext;
    try {
      context = new Context();
    } catch {
      return;
    }
    void context.resume?.().catch(() => {});
    const taps = active.map(source => {
      const node = context.createMediaStreamSource(source.stream!);
      const analyser = context.createAnalyser();
      analyser.fftSize = 512;
      node.connect(analyser);
      return { id: source.id, node, analyser, buffer: new Uint8Array(analyser.fftSize), quietSince: 0 };
    });
    const timer = window.setInterval(() => {
      const now = Date.now();
      const next = new Set<number>();
      for (const tap of taps) {
        if (rms(tap.analyser, tap.buffer) > SPEAKING_LEVEL) {
          tap.quietSince = 0;
          next.add(tap.id);
        } else if (tap.quietSince === 0) tap.quietSince = now;
        else if (now - tap.quietSince < 600) next.add(tap.id); // hold briefly so the ring does not flicker between words
      }
      setSpeaking(previous =>
        previous.size === next.size && [...next].every(id => previous.has(id)) ? previous : next,
      );
    }, 200);
    return () => {
      window.clearInterval(timer);
      taps.forEach(tap => {
        try {
          tap.node.disconnect();
        } catch {
          /* already gone */
        }
      });
      void context.close().catch(() => {});
    };
  }, [signature]);
  return speaking;
}

/** 0..1 input level of one stream, for the pre-join microphone meter. */
export function useInputLevel(stream: MediaStream | null): number {
  const [level, setLevel] = React.useState(0);
  React.useEffect(() => {
    const Context = audioContextType();
    if (!Context || !stream || stream.getAudioTracks().length === 0) {
      setLevel(0);
      return;
    }
    let context: AudioContext;
    try {
      context = new Context();
    } catch {
      return;
    }
    void context.resume?.().catch(() => {});
    const node = context.createMediaStreamSource(stream);
    const analyser = context.createAnalyser();
    analyser.fftSize = 512;
    node.connect(analyser);
    const buffer = new Uint8Array(analyser.fftSize);
    const timer = window.setInterval(() => setLevel(Math.min(1, rms(analyser, buffer) * 6)), 120);
    return () => {
      window.clearInterval(timer);
      try {
        node.disconnect();
      } catch {
        /* already gone */
      }
      void context.close().catch(() => {});
    };
  }, [stream]);
  return level;
}

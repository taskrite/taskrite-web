import { useLayoutEffect, useRef } from 'react';
import { getSessionScopeVersion } from '@/lib/auth/sessionScope';

/** Fields the public auth endpoints may answer with. Every one is checked before use. */
export type AuthAnswer = {
  success?: unknown;
  message?: unknown;
  tempToken?: unknown;
  accessToken?: unknown;
  resetToken?: unknown;
  name?: string;
  email?: string;
  userId?: unknown;
  productId?: unknown;
  verificationDeliveryStatus?: unknown;
};

type AuthPost = {
  url: string;
  body: unknown;
  /** Send and accept the session cookie. */
  withCredentials?: boolean;
  setLoading: (loading: boolean) => void;
  onAnswer: (response: Response, data: AuthAnswer) => void;
  /** No usable answer arrived. */
  onConnectionError: () => void;
};

/** Serializes form actions and invalidates work when its screen or session changes. */
export function useAuthAttempt(scope: string) {
  const active = useRef<AbortController | null>(null);

  function cancel() {
    const controller = active.current;
    active.current = null;
    controller?.abort();
  }

  useLayoutEffect(() => cancel, [scope]);

  function start() {
    if (active.current) return null;
    const controller = new AbortController();
    const session = getSessionScopeVersion();
    active.current = controller;
    const ownsAttempt = () => active.current === controller && getSessionScopeVersion() === session;
    return {
      signal: controller.signal,
      ownsAttempt,
      finish() {
        if (active.current !== controller) return false;
        active.current = null;
        return getSessionScopeVersion() === session;
      },
    };
  }

  /** Posts a form unless another attempt is running. Callbacks run only while this attempt is still the current one. */
  async function post({ url, body, withCredentials = false, setLoading, onAnswer, onConnectionError }: AuthPost) {
    const request = start();
    if (!request) return;
    setLoading(true);
    try {
      const response = await fetch(url, {
        method: 'POST',
        signal: request.signal,
        ...(withCredentials ? { credentials: 'include' as const } : {}),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data: AuthAnswer = await response.json().catch(() => ({}));
      if (request.ownsAttempt()) onAnswer(response, data);
    } catch {
      if (request.ownsAttempt()) onConnectionError();
    } finally {
      if (request.finish()) setLoading(false);
    }
  }

  return { post, cancel };
}

export type AuthAttempt = ReturnType<typeof useAuthAttempt>;

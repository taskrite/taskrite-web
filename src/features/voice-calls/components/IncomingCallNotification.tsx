import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import PhoneOutlined from '@/components/icons/material/PhoneOutlined';
import VideocamOutlined from '@/components/icons/material/VideocamOutlined';
import CallEndRounded from '@/components/icons/material/CallEndRounded';
import ReplyOutlined from '@/components/icons/material/ReplyOutlined';
import UserAvatar from '@/components/ui/UserAvatar';
import { useTheme } from '@/context/ThemeContext';
import { useCallCopy } from '../hooks/useCallCopy';

export function useRingtone(ringing: boolean) {
  useEffect(() => {
    if (!ringing || typeof AudioContext === 'undefined') return;
    let context: AudioContext;
    try {
      context = new AudioContext();
    } catch {
      return;
    }
    const ring = () => {
      if (context.state !== 'running') return;
      const gain = context.createGain();
      gain.gain.setValueAtTime(0, context.currentTime);
      gain.gain.linearRampToValueAtTime(0.045, context.currentTime + 0.04);
      gain.gain.linearRampToValueAtTime(0, context.currentTime + 0.6);
      gain.connect(context.destination);
      const tone = context.createOscillator();
      tone.frequency.value = 440;
      tone.connect(gain);
      tone.start();
      tone.stop(context.currentTime + 0.65);
      tone.onended = () => {
        tone.disconnect();
        gain.disconnect();
      };
    };
    void context
      .resume()
      .then(ring)
      .catch(() => {});
    const timer = setInterval(ring, 2200);
    return () => {
      clearInterval(timer);
      void context.close().catch(() => {});
    };
  }, [ringing]);
}

/** Declines the call with a short message posted to the conversation: presets or a custom text. */
function QuickReply({ onReply, onClose }: { onReply: (text: string) => Promise<void>; onClose: () => void }) {
  const copy = useCallCopy();
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const presets = [
    copy('Şu an konuşamıyorum, birazdan döneceğim.', "Can't talk right now, I'll get back to you shortly."),
    copy('Toplantıdayım, yazışabilir miyiz?', "I'm in a meeting, can we chat instead?"),
    copy('5 dakika içinde seni arıyorum.', "I'll call you back in 5 minutes."),
  ];
  const send = async (text: string) => {
    if (!text.trim() || sending) return;
    setSending(true);
    setFailed(false);
    try {
      await onReply(text);
    } catch {
      setFailed(true);
      setSending(false);
    }
  };
  return (
    <div className="tr-call-quick-reply" role="group" aria-label={copy('Mesajla yanıtla', 'Reply with a message')}>
      {presets.map(text => (
        <button key={text} type="button" disabled={sending} onClick={() => void send(text)}>
          {text}
        </button>
      ))}
      <form
        onSubmit={event => {
          event.preventDefault();
          void send(draft);
        }}
      >
        <label className="tr-call-sr-only" htmlFor="call-quick-reply">
          {copy('Kendi mesajınız', 'Your own message')}
        </label>
        <input
          id="call-quick-reply"
          value={draft}
          maxLength={500}
          onChange={event => setDraft(event.target.value)}
          placeholder={copy('Kendi mesajını yaz…', 'Write your own…')}
          disabled={sending}
        />
        <button type="submit" disabled={sending || !draft.trim()}>
          {copy('Gönder', 'Send')}
        </button>
      </form>
      <button type="button" className="tr-call-quick-reply-back" onClick={onClose} disabled={sending}>
        {copy('Vazgeç', 'Back')}
      </button>
      {failed && (
        <p role="alert">{copy('Mesaj gönderilemedi. Tekrar deneyin.', 'Message could not be sent. Try again.')}</p>
      )}
    </div>
  );
}

export function IncomingCallNotification({
  label,
  eyebrow,
  title,
  avatarUrl,
  description,
  busy,
  disabled,
  onAccept,
  onDecline,
  error,
  acceptLabel,
  onAcceptVideo,
  onReply,
}: {
  label: string;
  eyebrow: string;
  title?: string;
  avatarUrl?: string | null;
  description: string;
  busy: boolean;
  disabled: boolean;
  onAccept: () => void;
  onDecline: () => void;
  error?: string | null;
  acceptLabel?: string;
  onAcceptVideo?: () => void;
  /** Posts the text to the conversation and then declines the call. */
  onReply?: (text: string) => Promise<void>;
}) {
  const { theme } = useTheme();
  const copy = useCallCopy();
  const [replying, setReplying] = useState(false);
  return createPortal(
    <div className={`tr-calls tr-call-incoming-notification ${theme === 'dark' ? 'tr-calls-dark' : ''}`}>
      <section className="tr-call-incoming" aria-label={label}>
        <div className="tr-call-incoming-heading" role="status" aria-atomic="true">
          <UserAvatar displayName={title} profileImageUrl={avatarUrl} size="md" isDark={theme === 'dark'} />
          <div>
            <p className="tr-call-eyebrow">{eyebrow}</p>
            <h2>{title}</h2>
            <p>{description}</p>
          </div>
        </div>
        {replying && onReply ? (
          <QuickReply onReply={onReply} onClose={() => setReplying(false)} />
        ) : (
          <>
            <div className="tr-call-answer-actions">
              <button type="button" className="tr-call-decline" onClick={onDecline}>
                <CallEndRounded />
                {copy('Reddet', 'Decline')}
              </button>
              {onAcceptVideo && (
                <button
                  type="button"
                  className="tr-call-accept tr-call-accept-video"
                  disabled={disabled || busy}
                  onClick={onAcceptVideo}
                >
                  <VideocamOutlined />
                  {copy('Görüntülü', 'Video')}
                </button>
              )}
              <button type="button" className="tr-call-accept" disabled={disabled || busy} onClick={onAccept}>
                <PhoneOutlined />
                {busy ? copy('Hazırlanıyor…', 'Preparing…') : (acceptLabel ?? copy('Kabul et', 'Accept'))}
              </button>
            </div>
            {onReply && (
              <button type="button" className="tr-call-reply-toggle" onClick={() => setReplying(true)}>
                <ReplyOutlined fontSize="small" />
                {copy('Mesajla yanıtla', 'Reply with a message')}
              </button>
            )}
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </section>
    </div>,
    document.body,
  );
}

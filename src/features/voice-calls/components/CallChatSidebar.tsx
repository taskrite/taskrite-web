import React from 'react';
import { Link } from 'react-router-dom';
import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import { useChatHub } from '@/context/ChatHubContext';
import { useI18n } from '@/context/LanguageContext';
import { normalizeChatMessage } from '@/features/group-chat/api/messageNormalization';
import { formatLastMessagePreview, parseEmbedMessage } from '@/features/group-chat/utils/messages/messageFormatting';
import { createClientMessageId } from '@/features/group-chat/utils/chatUserUtils';
import type { ChatMessage, RawChatMessage } from '@/features/group-chat/types';
import { useCallCopy } from '../hooks/useCallCopy';

/** Compact text view of the existing conversation. No second Hub, Join/Leave or message pipeline. */
export function CallChatSidebar({ groupId }: { groupId: number }) {
  const { connection, isConnected } = useChatHub();
  const copy = useCallCopy();
  const { locale } = useI18n();
  const [messages, setMessages] = React.useState<ChatMessage[]>([]),
    [draft, setDraft] = React.useState(''),
    [error, setError] = React.useState(false),
    [sending, setSending] = React.useState(false),
    [loading, setLoading] = React.useState(true);
  const scope = React.useRef(0),
    locked = React.useRef(false),
    pending = React.useRef<{ text: string; id: string } | null>(null);
  const [refresh, setRefresh] = React.useState(0);
  const sendAbort = React.useRef<AbortController | null>(null);
  React.useEffect(
    () => () => {
      scope.current++;
      sendAbort.current?.abort();
    },
    [],
  );
  React.useEffect(() => {
    let cancelled = false,
      running = false,
      queued = false;
    const generation = ++scope.current;
    const abort = new AbortController();
    sendAbort.current?.abort();
    locked.current = false;
    setSending(false);
    setMessages([]);
    setError(false);
    setLoading(true);
    const load = async () => {
      if (running) {
        queued = true;
        return;
      }
      running = true;
      try {
        do {
          queued = false;
          const response = await authFetch(API_URLS.chatMessages(groupId, undefined, 30), { signal: abort.signal });
          if (!response.ok) throw new Error('Chat unavailable');
          const data: { items?: RawChatMessage[] } = await response.json();
          if (cancelled || scope.current !== generation) return;
          setMessages(
            (data.items ?? []).map(item => normalizeChatMessage(item)).filter(item => item.groupId === groupId),
          );
          setError(false);
        } while (queued && !cancelled);
      } catch {
        if (!cancelled) {
          setError(true);
          setMessages([]);
        }
      } finally {
        running = false;
        if (!cancelled) setLoading(false);
      }
    };
    const receive = (raw: RawChatMessage) => {
      if (normalizeChatMessage(raw).groupId === groupId) void load();
    };
    connection?.on('ReceiveMessage', receive);
    void load();
    return () => {
      cancelled = true;
      abort.abort();
      connection?.off('ReceiveMessage', receive);
    };
  }, [connection, isConnected, groupId, refresh]);
  async function send(event: React.FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || locked.current || !isConnected || error || loading) return;
    locked.current = true;
    setSending(true);
    setError(false);
    const generation = scope.current;
    if (pending.current?.text !== text) pending.current = { text, id: createClientMessageId() };
    const abort = new AbortController();
    sendAbort.current = abort;
    try {
      const response = await authFetch(API_URLS.chatSendMessage, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ groupId, message: text, clientMessageId: pending.current!.id }),
        signal: abort.signal,
      });
      if (!response.ok) throw new Error('Chat send failed');
      if (generation !== scope.current) return;
      setDraft('');
      pending.current = null;
      setRefresh(n => n + 1);
    } catch {
      if (generation === scope.current) setError(true);
    } finally {
      if (generation === scope.current) {
        locked.current = false;
        setSending(false);
      }
    }
  }
  return (
    <aside className="tr-call-chat" aria-label={copy('Görüşme sohbeti', 'Call chat')}>
      <header>
        <h2>{copy('Sohbet', 'Chat')}</h2>
        <Link to={`/crm/chat?groupId=${groupId}`}>{copy('Tam sohbeti aç', 'Open full chat')}</Link>
      </header>
      <p className="tr-call-chat-hint">
        {copy('Bu görüşmenin mevcut sohbeti · son mesajlar', 'Existing conversation · recent messages')}
      </p>
      {error && (
        <div role="alert">
          {copy('Sohbet işlemi tamamlanamadı.', 'Chat request could not be completed.')}
          <button type="button" onClick={() => setRefresh(n => n + 1)}>
            {copy('Yenile', 'Refresh')}
          </button>
        </div>
      )}
      <div className="tr-call-chat-messages">
        {loading && <p role="status">{copy('Mesajlar yükleniyor…', 'Loading messages…')}</p>}
        {messages.map(message => (
          <div key={message.id}>
            <strong>{[message.name, message.surname].filter(Boolean).join(' ') || message.username}</strong>
            <p>
              {parseEmbedMessage(message.message)
                ? formatLastMessagePreview(message.message, locale === 'tr' ? 'tr' : 'en')
                : message.message}
            </p>
          </div>
        ))}
        {!messages.length && !error && !loading && <p>{copy('Henüz mesaj yok.', 'No messages yet.')}</p>}
      </div>
      <form onSubmit={event => void send(event)}>
        <label className="sr-only" htmlFor="call-chat-draft">
          {copy('Mesajınız', 'Your message')}
        </label>
        <textarea
          id="call-chat-draft"
          value={draft}
          onChange={e => setDraft(e.target.value)}
          maxLength={4000}
          placeholder={copy('Mesaj yazın…', 'Write a message…')}
          disabled={sending || !isConnected || error || loading}
        />
        <button type="submit" disabled={sending || !draft.trim() || !isConnected || error || loading}>
          {sending ? copy('Gönderiliyor…', 'Sending…') : copy('Gönder', 'Send')}
        </button>
      </form>
    </aside>
  );
}

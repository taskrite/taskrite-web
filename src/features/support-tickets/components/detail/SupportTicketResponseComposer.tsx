import { translate, translateFor } from '@/i18n';
import React from 'react';
import SendOutlinedIcon from '@/components/icons/material/SendOutlined';
import type { DepartmentUser, LinkedTask } from '../../types';
import { taskKey } from '@/features/task-management/utils/taskKey';
import { useReplyPresence } from '../../hooks/useReplyPresence';

type SupportTicketResponseComposerProps = {
  productId?: number;
  ticketId?: number;
  assigneeOptions: DepartmentUser[];
  handleAddResponse: () => void | Promise<void>;
  inputBase: string;
  linkedTasks: LinkedTask[];
  locale: string;
  responseText: string;
  replySending?: boolean;
  replyOutcomeUnknown?: boolean;
  responseTextareaRef: React.RefObject<HTMLTextAreaElement | null>;
  setDetailTab: React.Dispatch<React.SetStateAction<'details' | 'responses' | 'attachments' | 'history'>>;
  setResponseText: React.Dispatch<React.SetStateAction<string>>;
  t: (key: string) => string;
  user?: { name?: string | null } | null;
};

type PickerType = 'mention' | 'task' | null;

export default function SupportTicketResponseComposer({
  productId = 0,
  ticketId,
  assigneeOptions,
  handleAddResponse,
  inputBase,
  linkedTasks,
  locale,
  responseText,
  replySending,
  replyOutcomeUnknown = false,
  responseTextareaRef,
  setDetailTab,
  setResponseText,
  t,
  user,
}: SupportTicketResponseComposerProps) {
  const [activePicker, setActivePicker] = React.useState<PickerType>(null);
  const presence = useReplyPresence(productId, ticketId || null, productId > 0 && !!ticketId);
  const [sending, setSending] = React.useState(false);
  const busy = replySending ?? sending;
  const sendingRef = React.useRef(false);
  const textLength = responseText.trim().length;
  const textareaRows = responseText.length > 220 || responseText.includes('\n') ? 5 : 3;

  const sendResponse = () => {
    if (busy || sendingRef.current || !responseText.trim()) return;
    if (replySending !== undefined) {
      void handleAddResponse();
      return;
    }
    sendingRef.current = true;
    setSending(true);
    try {
      Promise.resolve(handleAddResponse())
        .catch(() => undefined)
        .finally(() => {
          sendingRef.current = false;
          setSending(false);
        });
    } catch (error) {
      sendingRef.current = false;
      setSending(false);
      throw error;
    }
  };

  const uniqueMentions = React.useMemo(() => {
    const seen = new Set<number>();
    return assigneeOptions.filter(item => {
      if (seen.has(item.userId)) return false;
      seen.add(item.userId);
      return true;
    });
  }, [assigneeOptions]);

  const insertText = (text: string) => {
    setDetailTab('responses');
    setResponseText(current => {
      const needsSpacer = current.length > 0 && !current.endsWith(' ') && !current.endsWith('\n');
      return `${current}${needsSpacer ? ' ' : ''}${text}`;
    });
    setActivePicker(null);
    window.setTimeout(() => responseTextareaRef.current?.focus(), 0);
  };

  const pickerShell =
    'border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200';

  return (
    <div
      aria-busy={busy}
      className="ticket-reply-composer shrink-0 sticky bottom-0 z-20 border-t px-3 py-2 sm:px-5 border-slate-200 bg-white/95 dark:border-slate-800 dark:bg-slate-950/95 backdrop-blur"
    >
      {busy && (
        <p className="sr-only" role="status">
          {translate(locale, 'supportWorkspace.responseLoading')}
        </p>
      )}
      {replyOutcomeUnknown && (
        <p role="status" className="mb-2 text-xs">
          {translateFor(locale.startsWith('tr'), 'ui.supportTicketResponseComposer.weCouldNotConfirm')}
        </p>
      )}
      {presence.other && (
        <p role="status" className="mb-2 rounded border border-amber-500/40 p-2 text-xs">
          {locale === 'tr'
            ? 'Başka bir ekip üyesi bu talep için yanıt hazırlıyor.'
            : 'Another team member is preparing a reply to this ticket.'}
        </p>
      )}
      <div className="mx-auto w-full max-w-5xl xl:max-w-none">
        <div className="overflow-hidden rounded-md border shadow-[0_18px_34px_-28px_rgba(15,23,42,0.45)] border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950/80">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-1.5 border-slate-100 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-900/60">
            <div className="flex min-w-0 items-center gap-2">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                {user?.name?.charAt(0).toUpperCase() || 'U'}
              </div>
              <div className="min-w-0">
                <div className="truncate text-[11px] font-semibold uppercase tracking-[0.16em] text-tr-text-tertiary">
                  {translate(locale, 'ui.supportTicketResponseComposer.replyWorkspace')}
                </div>
                <p className="mt-0.5 truncate text-xs text-tr-text-tertiary">
                  {translate(locale, 'ui.supportTicketResponseComposer.mentionsTaskReferencesInternal')}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActivePicker(current => (current === 'mention' ? null : 'mention'))}
                className="rounded-md border px-2.5 py-1 text-[11px] font-semibold transition border-tr-border bg-tr-surface text-tr-text-secondary hover:bg-tr-surface-hover"
              >
                @ {translate(locale, 'supportUx.mention')}
              </button>
              <button
                type="button"
                onClick={() => setActivePicker(current => (current === 'task' ? null : 'task'))}
                className="rounded-md border px-2.5 py-1 text-[11px] font-semibold transition border-tr-border bg-tr-surface text-tr-text-secondary hover:bg-tr-surface-hover"
              >
                # {translate(locale, 'supportUx.task')}
              </button>
              <span className="rounded-md bg-tr-surface-hover px-2 py-1 text-[11px] font-semibold text-tr-text-tertiary">
                {translate(locale, 'ui.supportTicketResponseComposer.customerReply')}
              </span>
            </div>
          </div>

          {activePicker && (
            <div className="border-b px-4 py-3 border-slate-100 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900/50">
              <div className={`overflow-hidden rounded-lg border ${pickerShell}`}>
                <div className="border-b px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] border-slate-100 text-slate-400 dark:border-slate-800 dark:text-slate-500">
                  {activePicker === 'mention' ? '@ Mention' : '# Task'}
                </div>
                <div className="max-h-48 overflow-y-auto">
                  {activePicker === 'mention' &&
                    (uniqueMentions.length > 0 ? (
                      uniqueMentions.map(person => (
                        <button
                          key={person.userId}
                          type="button"
                          onClick={() => insertText(`@${person.name}`)}
                          className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm transition hover:bg-slate-50 dark:hover:bg-slate-900"
                        >
                          <span className="truncate">{person.name}</span>
                          <span className="truncate text-xs text-tr-text-tertiary">{person.email || 'team'}</span>
                        </button>
                      ))
                    ) : (
                      <div className="px-3 py-3 text-sm text-tr-text-tertiary">
                        {translate(locale, 'ui.supportTicketResponseComposer.noPeopleAvailableMentions')}
                      </div>
                    ))}

                  {activePicker === 'task' &&
                    (linkedTasks.length > 0 ? (
                      linkedTasks.map(task => (
                        <button
                          key={task.id}
                          type="button"
                          onClick={() => insertText(`${taskKey(task.id, productId || null)} ${task.title}`)}
                          className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm transition hover:bg-slate-50 dark:hover:bg-slate-900"
                        >
                          <span className="truncate">
                            {taskKey(task.id, productId || null)} {task.title}
                          </span>
                          <span className="truncate text-xs text-tr-text-tertiary">{task.priority || 'task'}</span>
                        </button>
                      ))
                    ) : (
                      <button
                        type="button"
                        onClick={() => insertText('#')}
                        className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm transition hover:bg-slate-50 dark:hover:bg-slate-900"
                      >
                        <span>{translate(locale, 'ui.supportTicketResponseComposer.insertManualTaskReference')}</span>
                        <span className="text-xs text-tr-text-tertiary">#</span>
                      </button>
                    ))}
                </div>
              </div>
            </div>
          )}

          <div className="px-3 py-3">
            <textarea
              ref={responseTextareaRef}
              value={responseText}
              onChange={e => {
                setResponseText(e.target.value);
                if (e.target.value.trim()) presence.typing();
                else presence.stop();
              }}
              onBlur={presence.stop}
              onKeyDown={e => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && responseText.trim()) {
                  e.preventDefault();
                  sendResponse();
                }
              }}
              className={`max-h-56 min-h-[72px] w-full resize-y rounded-md border px-3 py-2 text-sm leading-6 transition focus:outline-none border-slate-200 bg-slate-50/70 text-slate-900 placeholder:text-slate-400 dark:border-slate-700/70 dark:bg-slate-900/80 dark:text-slate-100 dark:placeholder:text-slate-500 ${inputBase}`}
              placeholder={t('supportTickets.detail.responsePlaceholder')}
              rows={Math.max(2, textareaRows - 1)}
            />
            <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[11px] text-tr-text-tertiary">
                {translate(locale, 'supportDetail.audience')}
                <span className="support-composer-hint"> · {translate(locale, 'supportDetail.sendHint')}</span>
                {textLength > 0 ? <span className="support-composer-count"> · {textLength}</span> : null}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (busy || sendingRef.current) return;
                    setResponseText('');
                    setActivePicker(null);
                  }}
                  className="rounded-lg border px-3 py-2 text-xs font-semibold transition border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800"
                >
                  {translate(locale, 'ui.supportTicketResponseComposer.clear')}
                </button>
                <button
                  type="button"
                  onClick={sendResponse}
                  aria-busy={busy}
                  disabled={!responseText.trim() || busy}
                  className="support-composer-send"
                >
                  <SendOutlinedIcon aria-hidden="true" sx={{ fontSize: 15 }} />
                  {t('supportTickets.detail.send')}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

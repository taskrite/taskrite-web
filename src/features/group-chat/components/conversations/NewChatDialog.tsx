import React from 'react';
import clsx from 'clsx';
import { translate, type Locale } from '@/i18n';
import UserAvatar from '@/components/ui/UserAvatar';
import type { ChatGroup, ChatUserSummary } from '../../types';
import { displayNameOf } from '../../utils/chatUserUtils';
import type { PresenceStatus } from '../../utils/presence/presenceState';
import { matchesPerson } from '../../utils/search/peopleSearch';
import { PersonOption, personOptionId, SelectedPersonChip } from './NewChatPeople';

export type NewChatMode = 'direct' | 'channel';

type NewChatDialogProps = {
  dialogRef: React.RefObject<HTMLDivElement | null>;
  nameRef: React.RefObject<HTMLInputElement | null>;
  queryRef: React.RefObject<HTMLInputElement | null>;
  mode: NewChatMode;
  people: ChatUserSummary[];
  groups: ChatGroup[];
  currentUsername: string;
  query: string;
  selectedIds: number[];
  channelName: string;
  invalid: 'name' | 'members' | null;
  error: string;
  pending: boolean;
  locale: Locale;
  isDark: boolean;
  getPresence: (username?: string) => PresenceStatus;
  onModeChange: (mode: NewChatMode) => void;
  onQueryChange: (value: string) => void;
  onSelectedChange: (ids: number[]) => void;
  onChannelNameChange: (value: string) => void;
  onOpenConversation: (group: ChatGroup) => void;
  onSubmit: () => void;
  onClose: () => void;
};

const MODES: { mode: NewChatMode; labelKey: string }[] = [
  { mode: 'direct', labelKey: 'tabDirect' },
  { mode: 'channel', labelKey: 'tabChannel' },
];
const MAX_CANDIDATES = 50;

/** The conversation that already has exactly these people (and you), if there is one. */
export function findConversationWith(
  groups: ChatGroup[],
  currentUsername: string,
  people: Array<{ username: string }>,
): ChatGroup | null {
  if (!people.length) return null;
  const wanted = new Set([currentUsername, ...people.map(person => person.username)]);
  return (
    groups.find(group => {
      if (!group.users || group.users.length !== wanted.size) return false;
      if (people.length === 1 && group.isGroup) return false;
      return group.users.every(user => wanted.has(user.username));
    }) ?? null
  );
}

/**
 * One dialog for every way of starting a conversation: a direct message (two or more people make a
 * group conversation) or a named channel.
 */
export function NewChatDialog(props: NewChatDialogProps) {
  const { mode, people, query, selectedIds, locale, isDark, pending } = props;
  const [active, setActive] = React.useState(0);
  const selected = selectedIds
    .map(id => people.find(person => person.id === id))
    .filter((person): person is ChatUserSummary => !!person);
  const needle = query.trim().toLocaleLowerCase(locale);
  const candidates = people
    .filter(person => !selectedIds.includes(person.id) && matchesPerson(person, needle, locale))
    .slice(0, MAX_CANDIDATES);
  const existing = mode === 'direct' ? findConversationWith(props.groups, props.currentUsername, selected) : null;
  const t = (key: string, params?: Record<string, string | number>) => translate(locale, `chatNewChat.${key}`, params);

  React.useEffect(() => {
    setActive(0);
  }, [needle, mode]);

  const add = (person: ChatUserSummary) => {
    props.onSelectedChange([...selectedIds, person.id]);
    props.onQueryChange('');
    props.queryRef.current?.focus();
  };
  const onQueryKey = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive(index => Math.min(index + 1, candidates.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive(index => Math.max(index - 1, 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (needle && candidates[active]) add(candidates[active]);
      else if (selected.length) props.onSubmit();
    } else if (event.key === 'Backspace' && !query && selected.length) {
      props.onSelectedChange(selectedIds.slice(0, -1));
    }
  };

  const submitKey = () => {
    if (mode === 'channel') return 'createChannel';
    return existing ? 'open' : 'start';
  };
  const tabClass = (on: boolean) =>
    clsx(
      'h-8 flex-1 rounded-lg text-[13px] transition',
      on
        ? 'bg-white font-medium text-slate-900 shadow-sm dark:bg-slate-800 dark:text-slate-100'
        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200',
    );
  const errorText =
    props.error ||
    (props.invalid
      ? translate(locale, props.invalid === 'name' ? 'chatNavigation.nameRequired' : 'chatNavigation.membersRequired')
      : '');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget && !pending) props.onClose();
      }}
    >
      <div
        ref={props.dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="chat-new-chat-title"
        aria-busy={pending}
        className="chat-new-chat flex max-h-[min(640px,calc(100vh-32px))] w-full max-w-[520px] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-slate-950"
      >
        <div className="flex items-center pl-5 pr-4 pt-4">
          <h2 id="chat-new-chat-title" className="text-[17px] font-semibold text-tr-text-primary">
            {t('title')}
          </h2>
          <button
            type="button"
            onClick={props.onClose}
            disabled={pending}
            aria-label={t('cancel')}
            className="ml-auto inline-flex h-9 w-9 items-center justify-center rounded-lg text-tr-text-secondary transition hover:bg-tr-surface-hover"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <div
          role="tablist"
          aria-label={t('title')}
          className="mx-5 mt-3 flex gap-1 rounded-xl bg-slate-100 p-[3px] dark:bg-slate-900"
        >
          {MODES.map(tab => (
            <button
              key={tab.mode}
              type="button"
              role="tab"
              aria-selected={mode === tab.mode}
              className={tabClass(mode === tab.mode)}
              onClick={() => props.onModeChange(tab.mode)}
            >
              {t(tab.labelKey)}
            </button>
          ))}
        </div>

        {mode === 'channel' && (
          <div className="px-5 pt-3.5">
            <label htmlFor="chat-new-channel-name" className="mb-1.5 block text-[12px] text-tr-text-secondary">
              {t('channelName')}
            </label>
            <input
              id="chat-new-channel-name"
              ref={props.nameRef}
              value={props.channelName}
              disabled={pending}
              aria-invalid={props.invalid === 'name'}
              placeholder={t('channelNamePlaceholder')}
              onChange={event => props.onChannelNameChange(event.target.value)}
              onKeyDown={event => {
                if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  props.queryRef.current?.focus();
                }
              }}
              className="h-[42px] w-full rounded-[10px] border border-slate-300 bg-transparent px-3 text-[14px] text-tr-text-primary outline-none focus:border-blue-600 focus:ring-[3px] focus:ring-blue-100 dark:border-slate-700 dark:focus:ring-blue-900/40"
            />
          </div>
        )}

        <div className="px-5 pt-3.5">
          <label htmlFor="chat-new-chat-to" className="mb-1.5 block text-[12px] text-tr-text-secondary">
            {t(mode === 'direct' ? 'to' : 'members')}
          </label>
          <div
            className={clsx(
              'flex min-h-[42px] flex-wrap items-center gap-1.5 rounded-[10px] border px-2 py-[5px]',
              'border-slate-300 focus-within:border-blue-600 focus-within:ring-[3px] focus-within:ring-blue-100 dark:border-slate-700 dark:focus-within:ring-blue-900/40',
              props.invalid === 'members' && 'border-red-500',
            )}
          >
            {selected.map(person => (
              <SelectedPersonChip
                key={person.id}
                person={person}
                removeLabel={t('remove', { name: displayNameOf(person) })}
                disabled={pending}
                isDark={isDark}
                onRemove={() => props.onSelectedChange(selectedIds.filter(id => id !== person.id))}
              />
            ))}
            <input
              id="chat-new-chat-to"
              ref={props.queryRef}
              value={query}
              disabled={pending}
              autoComplete="off"
              role="combobox"
              aria-expanded={candidates.length > 0}
              aria-controls="chat-new-chat-people"
              aria-invalid={props.invalid === 'members'}
              aria-activedescendant={needle && candidates[active] ? personOptionId(candidates[active]) : undefined}
              placeholder={selected.length ? '' : t('toPlaceholder')}
              onChange={event => props.onQueryChange(event.target.value)}
              onKeyDown={onQueryKey}
              className="chat-new-chat-query min-w-[80px] flex-1 border-0 bg-transparent px-1 text-[14px] text-tr-text-primary shadow-none outline-none ring-0 placeholder:text-tr-text-tertiary focus:outline-none focus:ring-0 focus-visible:outline-none"
            />
          </div>
          {mode === 'direct' && <p className="mt-1.5 text-[12px] text-tr-text-tertiary">{t('groupHint')}</p>}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-1 pt-2.5">
          {existing && (
            <>
              <p className="px-3 py-1 text-[12px] text-tr-text-tertiary">{t('existing')}</p>
              <button
                type="button"
                onClick={() => props.onOpenConversation(existing)}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition hover:bg-slate-50 dark:hover:bg-slate-900"
              >
                <UserAvatar
                  displayName={existing.name}
                  username={existing.name}
                  profileImageUrl={existing.photoUrl ?? undefined}
                  size="sm"
                  isDark={isDark}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-tr-text-primary">
                    {selected.map(displayNameOf).join(', ')}
                  </span>
                  <span className="block truncate text-[12px] text-tr-text-tertiary">{t('existingHint')}</span>
                </span>
                <span className="text-[13px] text-blue-600 dark:text-blue-400">{t('open')}</span>
              </button>
            </>
          )}
          <p className="px-3 py-1 text-[12px] text-tr-text-tertiary">{t('people')}</p>
          <ul id="chat-new-chat-people" role="listbox" aria-label={t('people')}>
            {candidates.length === 0 && (
              <li className="px-3 py-3 text-[13px] text-tr-text-tertiary">{t('noPeople')}</li>
            )}
            {candidates.map((person, index) => (
              <PersonOption
                key={person.id}
                person={person}
                presence={props.getPresence(person.username)}
                onlineLabel={t('online')}
                highlighted={needle !== '' && index === active}
                disabled={pending}
                isDark={isDark}
                onChoose={() => add(person)}
                onHover={() => setActive(index)}
              />
            ))}
          </ul>
        </div>

        <div className="mt-2 border-t border-slate-200 px-5 pb-[18px] pt-3.5 dark:border-slate-800">
          {errorText && (
            <p className="mb-2 text-[12px] text-red-600 dark:text-red-400" role="alert">
              {errorText}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={props.onClose}
              disabled={pending}
              className="h-[38px] rounded-lg border border-slate-300 px-4 text-[14px] text-tr-text-primary transition hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-900"
            >
              {t('cancel')}
            </button>
            <button
              type="button"
              onClick={props.onSubmit}
              disabled={pending}
              className="h-[38px] rounded-lg bg-blue-600 px-4 text-[14px] font-medium text-white transition hover:bg-blue-700 disabled:opacity-50"
            >
              {pending ? translate(locale, 'chatNavigation.creating') : t(submitKey())}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

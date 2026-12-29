import React from 'react';
import { EnterpriseModal } from '@/components/layout/EnterpriseShell';
import { translate } from '@/i18n';
import { MAX_CHAT_MESSAGE_LENGTH } from '../../hooks/useChatMessageLifecycle';

/** Edits the text of the user's own chat message. Enter saves, Shift+Enter adds a line, Escape cancels. */
export function ChatMessageEditDialog({
  open,
  theme,
  locale,
  initialText,
  saving,
  error,
  onCancel,
  onSave,
}: {
  open: boolean;
  theme: 'light' | 'dark';
  locale: string;
  initialText: string;
  saving: boolean;
  error: string | null;
  onCancel: () => void;
  onSave: (text: string) => void;
}) {
  const [text, setText] = React.useState(initialText);
  React.useEffect(() => {
    if (open) setText(initialText);
  }, [initialText, open]);
  const trimmed = text.trim();
  const unchanged = trimmed === initialText.trim();
  const canSave = !saving && trimmed.length > 0 && trimmed.length <= MAX_CHAT_MESSAGE_LENGTH && !unchanged;

  return (
    <EnterpriseModal
      theme={theme}
      open={open}
      busy={saving}
      onClose={onCancel}
      ariaLabel={translate(locale, 'ui.chatMessageLifecycle.editTitle')}
      className="max-w-lg"
    >
      <form
        className="space-y-3 p-5"
        onSubmit={event => {
          event.preventDefault();
          if (canSave) onSave(trimmed);
        }}
      >
        <h2 className="text-base font-semibold text-tr-text-primary">
          {translate(locale, 'ui.chatMessageLifecycle.editTitle')}
        </h2>
        <label htmlFor="chat-message-edit" className="sr-only">
          {translate(locale, 'ui.chatMessageLifecycle.editTitle')}
        </label>
        <textarea
          id="chat-message-edit"
          data-autofocus
          value={text}
          maxLength={MAX_CHAT_MESSAGE_LENGTH}
          rows={4}
          disabled={saving}
          onChange={event => setText(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              if (canSave) onSave(trimmed);
            }
          }}
          aria-describedby="chat-message-edit-hint"
          className="w-full resize-y rounded-md border border-tr-border bg-tr-surface px-3 py-2 text-sm text-tr-text-primary outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15"
        />
        <div id="chat-message-edit-hint" className="flex justify-between text-xs text-tr-text-tertiary">
          <span>{translate(locale, 'ui.chatMessageLifecycle.editHint')}</span>
          <span>
            {trimmed.length}/{MAX_CHAT_MESSAGE_LENGTH}
          </span>
        </div>
        {error ? (
          <p role="alert" className="text-sm text-rose-600 dark:text-rose-300">
            {error}
          </p>
        ) : null}
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="rounded-md border border-tr-border px-4 py-2 text-sm font-semibold text-tr-text-secondary hover:bg-tr-surface-hover"
          >
            {translate(locale, 'ui.chatMessageLifecycle.cancel')}
          </button>
          <button
            type="submit"
            disabled={!canSave}
            className="tr-button-primary rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving
              ? translate(locale, 'ui.chatMessageLifecycle.saving')
              : translate(locale, 'ui.chatMessageLifecycle.save')}
          </button>
        </div>
      </form>
    </EnterpriseModal>
  );
}

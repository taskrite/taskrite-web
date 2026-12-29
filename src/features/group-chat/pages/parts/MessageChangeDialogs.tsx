import React from 'react';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { translate } from '@/i18n';
import { ChatMessageEditDialog } from '../../components/messages/ChatMessageEditDialog';
import type { MessageChanges } from '../../hooks/useMessageChanges';

/** The dialogs for editing and for deleting an own message. */
export const MessageChangeDialogs: React.FC<{ changes: MessageChanges }> = ({ changes }) => {
  const { locale } = useI18n();
  const { theme } = useTheme();
  const { edit, cancelEdit, saveEdit, deleting, cancelDelete, confirmDelete } = changes;
  return (
    <>
      <ChatMessageEditDialog
        open={Boolean(edit)}
        theme={theme}
        locale={locale}
        initialText={edit?.message.message ?? ''}
        saving={Boolean(edit?.saving)}
        error={edit?.error ?? null}
        onCancel={cancelEdit}
        onSave={text => void saveEdit(text)}
      />
      <ConfirmationDialog
        open={Boolean(deleting)}
        theme={theme}
        title={translate(locale, 'ui.chatMessageLifecycle.deleteTitle')}
        description={translate(locale, 'ui.chatMessageLifecycle.deleteDescription')}
        confirmLabel={translate(locale, 'ui.chatMessageLifecycle.delete')}
        onCancel={cancelDelete}
        onConfirm={confirmDelete}
      />
    </>
  );
};

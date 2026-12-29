import type React from 'react';
import FolderSharedOutlined from '@/components/icons/material/FolderSharedOutlined';
import PersonAddAlt1Outlined from '@/components/icons/material/PersonAddAlt1Outlined';
import SearchRounded from '@/components/icons/material/SearchRounded';
import { chatPanelText } from '../../../utils/chatPanelText';

function ActionButton({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick}>
      {icon}
      <span>{label}</span>
    </button>
  );
}

/** Shortcuts under the conversation's name; an action without a handler is not offered. */
export function DetailsQuickActions({
  locale,
  onSearch,
  onShared,
  onAddMember,
}: {
  locale: string;
  onSearch?: () => void;
  onShared?: () => void;
  onAddMember?: () => void;
}) {
  if (!onSearch && !onShared && !onAddMember) return null;
  return (
    <div className="chat-details-actions">
      {onSearch && (
        <ActionButton
          icon={<SearchRounded fontSize="small" />}
          label={chatPanelText(locale, 'actionSearch')}
          onClick={onSearch}
        />
      )}
      {onShared && (
        <ActionButton
          icon={<FolderSharedOutlined fontSize="small" />}
          label={chatPanelText(locale, 'actionShared')}
          onClick={onShared}
        />
      )}
      {onAddMember && (
        <ActionButton
          icon={<PersonAddAlt1Outlined fontSize="small" />}
          label={chatPanelText(locale, 'actionAddMember')}
          onClick={onAddMember}
        />
      )}
    </div>
  );
}

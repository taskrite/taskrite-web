import React from 'react';
import { useDialogFocus } from '@/hooks/useDialogFocus';
import { translate } from '@/i18n';
import { parseBusinessTimestamp } from '@/lib/format/businessTime';
import { getDateLocale } from '@/lib/format/localeFormatting';
import type {
  CdnFile,
  ChatGroup,
  ChatUserSummary,
  SharedConversationTask,
  SharedConversationTicket,
} from '../../types';
import { chatPanelText } from '../../utils/chatPanelText';
import { displayNameOf } from '../../utils/chatUserUtils';
import { isGroupCreator } from '../../utils/details/conversationMembers';
import type { CdnImageComponent } from '../media/CdnImage';
import { ConversationDetailsContent } from './ConversationDetails';
import { commonDetailsProps, type GroupInfoCommonProps } from './groupInfoProps';

type GroupInfoDrawerProps = GroupInfoCommonProps & {
  currentProduct?: string;
  isAdmin: boolean;
  conversationHasPresence: boolean;
  directTarget?: ChatUserSummary;
  sharedTasks: SharedConversationTask[];
  sharedTickets: SharedConversationTicket[];
  sharedLinks: string[];
  sharedDocs: CdnFile[];
  sharedPhotos: CdnFile[];
  loadingSharedConversationItems: boolean;
  sharedItemsError?: string;
  onRetrySharedItems?: () => void;
  CdnImage: CdnImageComponent;
  t: (key: string, values?: Record<string, string | number>) => string;
  onEditGroupName: () => void;
};

type InfoRow = { label: string; value: string };

/** Facts the side panel leaves out: the project, who owns the group and when it was created. */
function conversationFacts(
  group: ChatGroup,
  members: ChatUserSummary[],
  currentProduct: string | undefined,
  locale: string,
): InfoRow[] {
  const rows: InfoRow[] = [];
  if (currentProduct) rows.push({ label: translate(locale, 'ui.groupInfoDrawer.project'), value: currentProduct });
  const owner = members.find(member => isGroupCreator(group, member));
  if (owner && group.isGroup !== false)
    rows.push({ label: translate(locale, 'ui.groupInfoDrawer.owner'), value: displayNameOf(owner) });
  if (group.createdAt)
    rows.push({
      label: translate(locale, 'ui.groupInfoDrawer.created'),
      value: parseBusinessTimestamp(group.createdAt).toLocaleDateString(getDateLocale(locale), {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
    });
  return rows;
}

/** Conversation details as a drawer on narrower screens: same content as the wide-screen side panel. */
export function GroupInfoDrawer(props: GroupInfoDrawerProps) {
  const { group, locale, sharedTasks, sharedTickets, sharedDocs, sharedPhotos } = props;
  const panelRef = React.useRef<HTMLDivElement>(null);
  useDialogFocus(true, panelRef, props.onClose);
  const workUnavailable = props.loadingSharedConversationItems || Boolean(props.sharedItemsError);

  return (
    <div
      className="fixed inset-x-0 bottom-0 top-14 z-40 flex justify-end bg-slate-950/55 2xl:hidden"
      role="presentation"
      onClick={event => {
        if (event.target === event.currentTarget) props.onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={chatPanelText(locale, 'detailsTitle')}
        className="chat-detail-surface chat-side-panel flex h-full w-full max-w-[420px] flex-col overflow-hidden shadow-lg sm:w-[calc(100vw-1rem)] border-l border-tr-border"
      >
        <ConversationDetailsContent
          {...commonDetailsProps(props)}
          canManage={props.isAdmin}
          onStartEditName={props.onEditGroupName}
          workCount={workUnavailable ? '—' : sharedTasks.length + sharedTickets.length}
          fileCount={sharedDocs.length + sharedPhotos.length}
          extraInfo={conversationFacts(group, props.groupUsers, props.currentProduct, locale)}
          linkedTasks={sharedTasks}
          recentFiles={[...sharedPhotos, ...sharedDocs]}
        />
      </div>
    </div>
  );
}

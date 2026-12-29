import type { SharedConversationTask, SharedConversationTicket } from '../../types';
import { chatPanelText } from '../../utils/chatPanelText';
import type { ConnectedFileItem } from '../media/SharedItemsView';
import { ConversationDetailsContent } from './ConversationDetails';
import { commonDetailsProps, type GroupInfoCommonProps } from './groupInfoProps';

export type { GroupInfoTab } from './groupInfoProps';

type GroupInfoAsideProps = GroupInfoCommonProps & {
  active: boolean;
  canManageGroup: boolean;
  taskItems: SharedConversationTask[];
  ticketItems: SharedConversationTicket[];
  fileItems: ConnectedFileItem[];
  getReadableFileType: (mimeType?: string | null, fileName?: string | null) => string;
  onStartEditGroupName: () => void;
};

/** Conversation details as the wide-screen side panel. Content is shared with the narrow-screen drawer. */
export function GroupInfoAside(props: GroupInfoAsideProps) {
  const { active, taskItems, ticketItems, fileItems } = props;
  if (!active) return null;
  return (
    <aside
      aria-label={chatPanelText(props.locale, 'detailsTitle')}
      className="chat-detail-surface chat-side-panel hidden overflow-hidden 2xl:flex 2xl:w-[360px] 2xl:flex-shrink-0 2xl:flex-col 2xl:border-l 2xl:border-slate-200 dark:2xl:border-slate-800"
    >
      <ConversationDetailsContent
        {...commonDetailsProps(props)}
        canManage={props.canManageGroup}
        onStartEditName={props.onStartEditGroupName}
        workCount={taskItems.length + ticketItems.length}
        fileCount={fileItems.length}
        linkedTasks={taskItems}
        recentFiles={fileItems.map(item => item.file)}
      />
    </aside>
  );
}

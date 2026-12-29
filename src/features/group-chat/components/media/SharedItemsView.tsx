import React from 'react';
import SearchRounded from '@/components/icons/material/SearchRounded';
import type { CdnFile, SharedConversationTask, SharedConversationTicket } from '../../types';
import { chatPanelText } from '../../utils/chatPanelText';
import { createSharedItemMatcher } from '../../utils/media/sharedItems';
import type { CdnImageComponent } from './CdnImage';
import { SharedFileList } from './shared/SharedFileList';
import { SharedLinkList } from './shared/SharedLinkList';
import { SharedWorkList } from './shared/SharedWorkList';
import { SharedItemsFailure } from './SharedItemsFailure';

/** What the details panel shows from the conversation's shared items: work (tasks and requests), files or links. */
export type SharedKind = 'work' | 'files' | 'links';

export type ConnectedFileItem = {
  file: CdnFile | { id: number; originalName: string; mimeType: string; fileSize: number };
  messageId?: string;
  sentAt?: string;
  sharedBy?: string;
};
export type ConnectedLinkItem = { url: string; messageId: string; sentAt: string };

export type SharedItemsViewProps = {
  kind: SharedKind;
  taskItems: SharedConversationTask[];
  ticketItems: SharedConversationTicket[];
  fileItems: ConnectedFileItem[];
  linkItems: ConnectedLinkItem[];
  fileDownloadState: Record<number, 'idle' | 'loading' | 'error'>;
  isDark: boolean;
  locale: string;
  CdnImage: CdnImageComponent;
  isImageMimeType: (mimeType?: string | null) => boolean;
  getReadableFileType: (mimeType?: string | null, fileName?: string | null) => string;
  formatFileSize: (size: number | string | undefined) => string;
  onOpenTask: (taskId: number) => void;
  onOpenTicket: (ticketId: number) => void;
  onOpenLightbox: (fileId: number, fileName: string) => void;
  onDownloadFile: (fileId: number, fileName: string) => void | Promise<void>;
  onScrollToMessage: (messageId: string) => void;
  /** Task/request list could not be verified: say so instead of showing an empty state. */
  workError?: string;
  workLoading?: boolean;
  onRetryWork?: () => void;
};

const PAGE = 24;

/**
 * One kind of shared item, as a tab of the conversation details: a filter box and day groups, and every
 * item leads back to the message that shared it.
 */
export function SharedItemsView({
  kind,
  taskItems,
  ticketItems,
  fileItems,
  linkItems,
  fileDownloadState,
  isDark,
  locale,
  CdnImage,
  isImageMimeType,
  getReadableFileType,
  formatFileSize,
  onOpenTask,
  onOpenTicket,
  onOpenLightbox,
  onDownloadFile,
  onScrollToMessage,
  workError,
  workLoading = false,
  onRetryWork,
}: SharedItemsViewProps) {
  const t = (key: string) => chatPanelText(locale, key);
  const [limit, setLimit] = React.useState(PAGE);
  const [filter, setFilter] = React.useState('');
  React.useEffect(() => {
    setLimit(PAGE);
    setFilter('');
  }, [kind]);
  React.useEffect(() => {
    setLimit(PAGE);
  }, [filter]);

  const sourceCount = {
    work: taskItems.length + ticketItems.length,
    files: fileItems.length,
    links: linkItems.length,
  }[kind];
  const { isActive, matches } = createSharedItemMatcher(filter);
  const empty = (key: string) => (
    <p className="chat-details-empty">{isActive && sourceCount ? t('noFilterMatch') : t(key)}</p>
  );
  const listProps = { limit, onMore: () => setLimit(current => current + PAGE), locale, onScrollToMessage };

  const renderWork = () => {
    if (workError) return <SharedItemsFailure message={workError} locale={locale} onRetry={onRetryWork} />;
    if (workLoading && sourceCount === 0)
      return (
        <p className="chat-details-empty" role="status">
          {t('loadingShared')}
        </p>
      );
    const tasks = taskItems.filter(task => matches(task.title, String(task.taskId)));
    const tickets = ticketItems.filter(ticket => matches(ticket.title, String(ticket.id)));
    if (!tasks.length && !tickets.length) return empty('emptyTasks');
    return (
      <SharedWorkList
        {...listProps}
        tasks={tasks}
        tickets={tickets}
        isDark={isDark}
        onOpenTask={onOpenTask}
        onOpenTicket={onOpenTicket}
      />
    );
  };
  const renderFiles = () => {
    const files = fileItems.filter(item => matches(item.file.originalName, item.sharedBy));
    if (!files.length) return empty('emptyFiles');
    return (
      <SharedFileList
        {...listProps}
        files={files}
        fileDownloadState={fileDownloadState}
        isDark={isDark}
        CdnImage={CdnImage}
        isImageMimeType={isImageMimeType}
        getReadableFileType={getReadableFileType}
        formatFileSize={formatFileSize}
        onOpenLightbox={onOpenLightbox}
        onDownloadFile={onDownloadFile}
      />
    );
  };
  const renderLinks = () => {
    const links = linkItems.filter(link => matches(link.url));
    return links.length ? <SharedLinkList {...listProps} links={links} /> : empty('emptyLinks');
  };

  return (
    <div className="chat-shared-view">
      {(sourceCount > 0 || filter) && (
        <label className="chat-panel-search">
          <SearchRounded fontSize="small" aria-hidden="true" />
          <input
            value={filter}
            onChange={event => setFilter(event.target.value)}
            placeholder={t('sharedFilter')}
            aria-label={t('sharedFilter')}
          />
        </label>
      )}
      {kind === 'work' && renderWork()}
      {kind === 'files' && renderFiles()}
      {kind === 'links' && renderLinks()}
    </div>
  );
}

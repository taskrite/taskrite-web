import clsx from 'clsx';
import FileDownloadOutlined from '@/components/icons/material/FileDownloadOutlined';
import ForumOutlined from '@/components/icons/material/ForumOutlined';
import { compactStamp } from '../../../utils/chatDates';
import { chatPanelText } from '../../../utils/chatPanelText';
import { fileBadge } from '../../../utils/media/sharedItems';
import { ChatListWindow } from '../../ChatListWindow';
import type { CdnImageComponent } from '../CdnImage';
import type { ConnectedFileItem } from '../SharedItemsView';

type DownloadState = 'idle' | 'loading' | 'error';

type DocumentRowProps = {
  item: ConnectedFileItem;
  downloadState: DownloadState | undefined;
  locale: string;
  getReadableFileType: (mimeType?: string | null, fileName?: string | null) => string;
  formatFileSize: (size: number | string | undefined) => string;
  onDownloadFile: (fileId: number, fileName: string) => void | Promise<void>;
  onScrollToMessage: (messageId: string) => void;
};

function DocumentRow({
  item,
  downloadState,
  locale,
  getReadableFileType,
  formatFileSize,
  onDownloadFile,
  onScrollToMessage,
}: DocumentRowProps) {
  const t = (key: string) => chatPanelText(locale, key);
  const { file, messageId } = item;
  const badge = fileBadge(file.mimeType, file.originalName);
  const details = () => {
    if (downloadState === 'error') return t('downloadFailed');
    if (downloadState === 'loading') return t('downloading');
    return [formatFileSize(file.fileSize), compactStamp(item.sentAt, locale), item.sharedBy]
      .filter(Boolean)
      .join(' · ');
  };
  return (
    <div className="chat-shared-row">
      <span
        className="chat-file-badge"
        data-type={badge.type}
        title={getReadableFileType(file.mimeType, file.originalName)}
      >
        {badge.label}
      </span>
      <div className="chat-shared-text">
        <strong title={file.originalName}>{file.originalName}</strong>
        <small className={clsx(downloadState === 'error' && 'is-error')}>{details()}</small>
      </div>
      <div className="chat-shared-actions">
        <button
          type="button"
          disabled={downloadState === 'loading'}
          aria-busy={downloadState === 'loading'}
          aria-label={`${t('download')}: ${file.originalName}`}
          title={t('download')}
          onClick={() => void onDownloadFile(file.id, file.originalName)}
        >
          <FileDownloadOutlined fontSize="inherit" />
        </button>
        {messageId && (
          <button
            type="button"
            aria-label={`${t('goToMessage')}: ${file.originalName}`}
            title={t('goToMessage')}
            onClick={() => onScrollToMessage(messageId)}
          >
            <ForumOutlined fontSize="inherit" />
          </button>
        )}
      </div>
    </div>
  );
}

type Props = Omit<DocumentRowProps, 'item' | 'downloadState'> & {
  files: ConnectedFileItem[];
  limit: number;
  onMore: () => void;
  fileDownloadState: Record<number, DownloadState>;
  isDark: boolean;
  CdnImage: CdnImageComponent;
  isImageMimeType: (mimeType?: string | null) => boolean;
  onOpenLightbox: (fileId: number, fileName: string) => void;
};

/** Shared photos as a grid of thumbnails, then every other file as a row. */
export function SharedFileList({
  files,
  limit,
  onMore,
  fileDownloadState,
  isDark,
  CdnImage,
  isImageMimeType,
  onOpenLightbox,
  ...rowProps
}: Props) {
  const { locale } = rowProps;
  const t = (key: string) => chatPanelText(locale, key);
  const images = files.filter(item => isImageMimeType(item.file.mimeType));
  const documents = files.filter(item => !isImageMimeType(item.file.mimeType));
  return (
    <div>
      {images.length > 0 && (
        <section className="chat-shared-group">
          <h5>
            {t('images')} · {images.length}
          </h5>
          <div className="chat-shared-images">
            {images.slice(0, limit).map(({ file }) => (
              <div key={file.id} title={file.originalName}>
                <CdnImage
                  square
                  fileId={file.id}
                  fileName={file.originalName}
                  onOpen={() => onOpenLightbox(file.id, file.originalName)}
                  isDark={isDark}
                />
              </div>
            ))}
          </div>
        </section>
      )}
      {documents.length > 0 && (
        <section className="chat-shared-group">
          <h5>
            {t('documents')} · {documents.length}
          </h5>
          <div className="chat-shared-list">
            {documents.slice(0, limit).map(item => (
              <DocumentRow
                key={item.file.id}
                item={item}
                downloadState={fileDownloadState[item.file.id]}
                {...rowProps}
              />
            ))}
          </div>
        </section>
      )}
      <ChatListWindow count={Math.max(images.length, documents.length)} limit={limit} onMore={onMore} locale={locale} />
    </div>
  );
}

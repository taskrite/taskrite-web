import ForumOutlined from '@/components/icons/material/ForumOutlined';
import OpenInNewRounded from '@/components/icons/material/OpenInNewRounded';
import { compactStamp } from '../../../utils/chatDates';
import { chatPanelText } from '../../../utils/chatPanelText';
import { linkParts } from '../../../utils/media/sharedItems';
import { ChatListWindow } from '../../ChatListWindow';
import type { ConnectedLinkItem } from '../SharedItemsView';
import { DayGroups } from './DayGroups';

type Props = {
  links: ConnectedLinkItem[];
  limit: number;
  onMore: () => void;
  locale: string;
  onScrollToMessage: (messageId: string) => void;
};

function LinkRow({
  link,
  locale,
  onScrollToMessage,
}: { link: ConnectedLinkItem } & Pick<Props, 'locale' | 'onScrollToMessage'>) {
  const t = (key: string) => chatPanelText(locale, key);
  const { host, path } = linkParts(link.url);
  return (
    <div className="chat-shared-row">
      <span className="chat-link-badge" aria-hidden="true">
        {host.slice(0, 1).toUpperCase()}
      </span>
      <div className="chat-shared-text">
        <a href={link.url} target="_blank" rel="noreferrer noopener" title={link.url}>
          {host}
        </a>
        <small>{[path, compactStamp(link.sentAt, locale)].filter(Boolean).join(' · ')}</small>
      </div>
      <div className="chat-shared-actions">
        <a
          href={link.url}
          target="_blank"
          rel="noreferrer noopener"
          aria-label={`${t('openLink')}: ${host}`}
          title={t('openLink')}
        >
          <OpenInNewRounded fontSize="inherit" />
        </a>
        <button
          type="button"
          aria-label={`${t('goToMessage')}: ${host}`}
          title={t('goToMessage')}
          onClick={() => onScrollToMessage(link.messageId)}
        >
          <ForumOutlined fontSize="inherit" />
        </button>
      </div>
    </div>
  );
}

export function SharedLinkList({ links, limit, onMore, locale, onScrollToMessage }: Props) {
  return (
    <div>
      <DayGroups items={links.slice(0, limit)} dateOf={link => link.sentAt} locale={locale}>
        {link => (
          <LinkRow
            key={`${link.url}-${link.messageId}`}
            link={link}
            locale={locale}
            onScrollToMessage={onScrollToMessage}
          />
        )}
      </DayGroups>
      <ChatListWindow count={links.length} limit={limit} onMore={onMore} locale={locale} />
    </div>
  );
}

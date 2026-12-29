import React from 'react';
import { Link } from 'react-router-dom';
import NotificationsActiveOutlinedIcon from '@/components/icons/material/NotificationsActiveOutlined';
import NotificationsNoneOutlinedIcon from '@/components/icons/material/NotificationsNoneOutlined';
import { translate } from '@/i18n';
import UserAvatar from '@/components/ui/UserAvatar';
import {
  fetchRequesterHistory,
  fetchTicketFollowers,
  setTicketFollowing,
  type RequesterHistory,
  type TicketFollowers,
} from '../../api/supportTicketApi';

type Props = {
  productId: number;
  ticketId: number;
  locale: string;
  statusLabel: (status: string) => string;
  refreshKey?: unknown;
};

/** Sidebar blocks: the requester's other requests, and who follows this request. Both are read-access scoped by the API. */
export default function SupportTicketPeopleInsights({ productId, ticketId, locale, statusLabel, refreshKey }: Props) {
  const tx = (key: string, params?: Record<string, string | number>) =>
    translate(locale, `supportPeople.${key}`, params);
  const [history, setHistory] = React.useState<{ status: 'loading' | 'ready' | 'error'; value?: RequesterHistory }>({
    status: 'loading',
  });
  const [followers, setFollowers] = React.useState<{ status: 'loading' | 'ready' | 'error'; value?: TicketFollowers }>({
    status: 'loading',
  });
  const [saving, setSaving] = React.useState(false);
  const [followError, setFollowError] = React.useState(false);

  React.useEffect(() => {
    if (!productId || !ticketId) return;
    const controller = new AbortController();
    setHistory({ status: 'loading' });
    fetchRequesterHistory(productId, ticketId, controller.signal)
      .then(value => {
        if (!controller.signal.aborted) setHistory({ status: 'ready', value });
      })
      .catch(() => {
        if (!controller.signal.aborted) setHistory({ status: 'error' });
      });
    return () => controller.abort();
  }, [productId, ticketId]);

  React.useEffect(() => {
    if (!productId || !ticketId) return;
    const controller = new AbortController();
    fetchTicketFollowers(productId, ticketId, controller.signal)
      .then(value => {
        if (!controller.signal.aborted) setFollowers({ status: 'ready', value });
      })
      .catch(() => {
        if (!controller.signal.aborted) setFollowers({ status: 'error' });
      });
    return () => controller.abort();
  }, [productId, ticketId, refreshKey]);

  const toggleFollow = async () => {
    const current = followers.value;
    if (!current || saving) return;
    setSaving(true);
    setFollowError(false);
    try {
      setFollowers({ status: 'ready', value: await setTicketFollowing(productId, ticketId, !current.isFollowing) });
    } catch {
      setFollowError(true);
    } finally {
      setSaving(false);
    }
  };

  const followersValue = followers.value;
  const showFollowers = followers.status !== 'ready' || followersValue?.available !== false;

  return (
    <>
      <section className="support-people-section" aria-labelledby={`support-requester-history-${ticketId}`}>
        <h3 id={`support-requester-history-${ticketId}`}>{tx('requesterHistory')}</h3>
        {history.status === 'loading' ? (
          <div className="support-people-skeleton" aria-hidden="true" />
        ) : history.status === 'error' || !history.value ? (
          <p className="support-people-muted">{tx('historyUnavailable')}</p>
        ) : history.value.totalCount === 0 ? (
          <p className="support-people-muted">{tx('noOtherRequests')}</p>
        ) : (
          <>
            <p className="support-people-summary">
              {tx('historySummary', { total: history.value.totalCount, open: history.value.openCount })}
            </p>
            <ul className="support-people-list">
              {history.value.recent.map(item => (
                <li key={item.id}>
                  <Link to={`/crm/support-tickets/${item.id}`}>
                    <span className="ticket-id">SUP-{item.id}</span>
                    <span className="support-people-title" title={item.title}>
                      {item.title}
                    </span>
                    <span className="support-ticket-status-badge" data-status={item.status}>
                      {statusLabel(item.status)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {showFollowers && (
        <section className="support-people-section" aria-labelledby={`support-followers-${ticketId}`}>
          <div className="support-people-heading">
            <h3 id={`support-followers-${ticketId}`}>
              {tx('followers')}
              {followersValue?.followers.length ? (
                <span className="support-people-count">{followersValue.followers.length}</span>
              ) : null}
            </h3>
            {followersValue && (
              <button
                type="button"
                className="support-follow-button"
                aria-pressed={followersValue.isFollowing}
                disabled={saving}
                onClick={() => void toggleFollow()}
              >
                {followersValue.isFollowing ? (
                  <NotificationsActiveOutlinedIcon aria-hidden="true" fontSize="small" />
                ) : (
                  <NotificationsNoneOutlinedIcon aria-hidden="true" fontSize="small" />
                )}
                {followersValue.isFollowing ? tx('unfollow') : tx('follow')}
              </button>
            )}
          </div>
          {followers.status === 'loading' ? (
            <div className="support-people-skeleton" aria-hidden="true" />
          ) : followers.status === 'error' ? (
            <p className="support-people-muted">{tx('followersUnavailable')}</p>
          ) : (
            <>
              {followersValue!.followers.length ? (
                <ul className="support-follower-list">
                  {followersValue!.followers.map(person => (
                    <li key={person.userId}>
                      <UserAvatar displayName={person.name} profileImageUrl={null} size="xs" className="h-6 w-6" />
                      <span>{person.name}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="support-people-muted">{tx('noFollowers')}</p>
              )}
              <p className="support-people-hint">{tx('followHint')}</p>
            </>
          )}
          {followError && (
            <p className="support-people-error" role="alert">
              {tx('followFailed')}
            </p>
          )}
        </section>
      )}
    </>
  );
}

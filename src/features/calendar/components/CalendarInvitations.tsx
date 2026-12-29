import EnterpriseState from '@/components/feedback/EnterpriseState';
import type { CalendarInvitation, InvitationStatus, ThemeMode } from '../types';
import type { CalendarCopy } from '../utils/copy';
import { isAccessDenied, type CalendarRequestError } from '../utils/requestErrors';
import InvitationInbox from './InvitationInbox';

/** The invitations tab: the inbox with its loading and error states. */
export default function CalendarInvitations({
  theme,
  copy,
  items,
  loading,
  error,
  busyEventId,
  onRetry,
  onRespond,
  onOpenDetails,
}: {
  theme: ThemeMode;
  copy: CalendarCopy;
  items: CalendarInvitation[];
  loading: boolean;
  error: CalendarRequestError | null;
  busyEventId: number | null;
  onRetry: () => void;
  onRespond: (invitation: CalendarInvitation, status: InvitationStatus) => void;
  onOpenDetails: (invitation: CalendarInvitation) => void;
}) {
  const renderContent = () => {
    if (loading) return <EnterpriseState variant="loading" compact title={copy.loading} />;
    if (error) {
      return (
        <EnterpriseState
          variant="error"
          compact
          title={copy.invitationLoadFailed}
          description={isAccessDenied(error.status) ? copy.eventAccessDenied : undefined}
          actions={
            <button type="button" className="calendar-button" onClick={onRetry}>
              {copy.retry}
            </button>
          }
        />
      );
    }
    return (
      <InvitationInbox
        theme={theme}
        copy={copy}
        items={items}
        busyEventId={busyEventId}
        onRespond={onRespond}
        onOpenDetails={onOpenDetails}
      />
    );
  };

  return <div className="p-4">{renderContent()}</div>;
}

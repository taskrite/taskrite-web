import { activeCall, type CallView } from '../../types';

/** How long an invitation rings when the server did not say. */
const DEFAULT_RING_MS = 45_000;
const MAX_RING_MS = 90_000;

const invitationExpiry = (view: CallView) =>
  view.invitationExpiresAt ? Date.parse(view.invitationExpiresAt) : Date.parse(view.createdAt) + DEFAULT_RING_MS;

/** Keyed per ring, so that being rung again shows a dismissed invitation anew. */
const invitationKey = (view: CallView) => `${view.id}|${view.invitationExpiresAt ?? ''}`;

/** Decides which running group call invites this member, and forgets invitations that were answered or timed out. */
export class GroupInvitations {
  private dismissed = new Set<string>();
  private expiryTimer?: ReturnType<typeof setTimeout>;

  constructor(private userId: number) {}

  dismiss(view: CallView) {
    this.dismissed.add(invitationKey(view));
  }

  /** The invitation to show. The one already ringing stays until it is no longer open. */
  pick(calls: CallView[], ringing: CallView | null): CallView | null {
    const open = calls.filter(view => this.isOpen(view));
    return open.find(view => view.id === ringing?.id) ?? open[0] ?? null;
  }

  dismissAtExpiry(view: CallView, onExpired: () => void) {
    this.expiryTimer = setTimeout(
      () => {
        this.dismiss(view);
        onExpired();
      },
      Math.min(MAX_RING_MS, Math.max(1, invitationExpiry(view) - Date.now())),
    );
  }
  cancelExpiry() {
    clearTimeout(this.expiryTimer);
  }

  private isOpen(view: CallView) {
    return (
      activeCall(view) &&
      view.callerId !== this.userId &&
      !view.owned &&
      !view.invitationDismissed &&
      !this.dismissed.has(invitationKey(view)) &&
      !view.participants?.some(p => p.userId === this.userId) &&
      invitationExpiry(view) > Date.now()
    );
  }
}

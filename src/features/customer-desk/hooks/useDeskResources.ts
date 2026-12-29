import React from 'react';
import { fetchProductTeamResponse } from '@/features/product-management';
import { fetchDeskAttachmentPolicy } from '../api/customerTicketing';
import type { CustomerTicketAttachmentPolicy } from '../types';
import { extractTeamMembers, type TeamMemberOption } from '../utils/deskModel';
import type { DeskContext } from './useDeskNotices';

/** Team members and file rules of the product. Both are optional: the desk works without them. */
export function useDeskResources({ productId, scope }: DeskContext) {
  const [members, setMembers] = React.useState<TeamMemberOption[]>([]);
  const [attachmentPolicy, setAttachmentPolicy] = React.useState<CustomerTicketAttachmentPolicy | null>(null);

  React.useLayoutEffect(() => {
    setMembers([]);
  }, [scope.key, scope.enabled]);

  React.useEffect(() => {
    if (!productId || !scope.enabled) return;
    const ownsScope = scope.capture();
    fetchProductTeamResponse(productId)
      .then(async response => (response.ok ? response.json().catch(() => null) : null))
      .then(payload => {
        if (ownsScope()) setMembers(extractTeamMembers(payload));
      })
      .catch(() => undefined);
    setAttachmentPolicy(null);
    fetchDeskAttachmentPolicy(productId)
      .then(policy => {
        if (ownsScope()) setAttachmentPolicy(policy);
      })
      .catch(() => undefined);
  }, [productId, scope]);

  const memberMap = React.useMemo(() => new Map(members.map(option => [option.userId, option])), [members]);
  const member = React.useCallback(
    (userId?: number | null) => (userId ? memberMap.get(userId) : undefined),
    [memberMap],
  );
  return { members, member, attachmentPolicy };
}

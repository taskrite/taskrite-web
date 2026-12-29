export const conversationPath = (groupId: number) => `/crm/chat?groupId=${groupId}`;

export const isConversationOpen = (location: { pathname: string; search: string }, groupId: number | undefined) =>
  location.pathname === '/crm/chat' && Number(new URLSearchParams(location.search).get('groupId')) === groupId;

/**
 * Where minimizing the call page leads: the page the call was opened from, or its conversation.
 * Router state survives reloads, so only paths inside the app are accepted.
 */
export function callReturnPath(routerState: unknown, groupId: number): string {
  const returnTo = (routerState as { returnTo?: unknown } | null)?.returnTo;
  const isAppPath =
    typeof returnTo === 'string' &&
    returnTo.startsWith('/') &&
    !returnTo.startsWith('//') &&
    !returnTo.includes('\\') &&
    !returnTo.startsWith('/calls/');
  return isAppPath ? returnTo : conversationPath(groupId);
}

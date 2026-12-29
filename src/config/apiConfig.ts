const DEVELOPMENT_API_BASE_URL = 'https://localhost:7248';
// Set when a proxy serves the API at the address of this app. Also accepted by release/config.cjs.
const SAME_ORIGIN = 'same-origin';

type QueryParamValue = string | number | boolean | null | undefined;
type CdnModule = 'tasks' | 'tickets' | 'chat' | 'general';

function resolveApiBaseUrl(): string {
  // Dev server proxies /api, /generalHub and /uploads (vite.config.ts) so auth cookies stay first-party.
  if (!import.meta.env.PROD && import.meta.env.VITE_DEV_API_PROXY === '1' && typeof window !== 'undefined') {
    return window.location.origin;
  }
  const configuredBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
  if (configuredBaseUrl === SAME_ORIGIN) {
    return window.location.origin;
  }
  if (configuredBaseUrl && configuredBaseUrl.length > 0) {
    return validateApiBaseUrl(configuredBaseUrl).replace(/\/+$/, '');
  }

  if (import.meta.env.PROD) {
    throw new Error('VITE_API_BASE_URL is required for production builds.');
  }

  return DEVELOPMENT_API_BASE_URL;
}

function validateApiBaseUrl(value: string): string {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error('VITE_API_BASE_URL must be an absolute URL.');
  }

  if (import.meta.env.PROD) {
    if (parsed.protocol !== 'https:') {
      throw new Error('VITE_API_BASE_URL must use HTTPS in production.');
    }

    if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
      throw new Error('VITE_API_BASE_URL cannot point to localhost in production.');
    }
  }

  return value;
}

function buildApiQuery(path: string, params: Record<string, QueryParamValue>): string {
  const searchParams = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value == null) return;
    searchParams.set(key, String(value));
  });

  const queryString = searchParams.toString();
  return queryString ? `${API_BASE_URL}${path}?${queryString}` : `${API_BASE_URL}${path}`;
}

export const API_BASE_URL = resolveApiBaseUrl();

const API = `${API_BASE_URL}/api`;

const authUrls = {
  authLogin: `${API}/auth/login`,
  authRegister: `${API}/auth/register`,
  authRefreshToken: `${API}/auth/refresh`,
  authLogout: `${API}/auth/logout`,
  verifyEmail: `${API}/auth/verify-email`,
  resendVerification: `${API}/auth/resend-verification`,
};

const billingUrls = {
  billingCurrent: `${API}/billing/current`,
  accountEntitlementsCurrent: `${API}/account-entitlements/current`,
  billingChangePlan: `${API}/billing/change-plan`,
  billingProfiles: `${API}/billing/profiles`,
  billingProfile: (id: string | number) => `${API}/billing/profiles/${id}`,
  billingProfileDefault: (id: string | number) => `${API}/billing/profiles/${id}/default`,
  billingPaymentProviders: `${API}/billing/payment-providers`,
  checkoutCart: `${API}/checkout/cart`,
  checkoutCartItems: `${API}/checkout/cart/items`,
  checkoutCartItem: (id: string | number) => `${API}/checkout/cart/items/${id}`,
  checkoutQuote: `${API}/checkout/quote`,
  checkoutOrders: `${API}/checkout/orders`,
};

const productUrls = {
  products: `${API}/products`,
  productRoles: `${API}/products/roles`,
  productCreate: `${API}/products`,
  productTeam: (id: number) => `${API}/products/${id}/team`,
  productUsers: (id: number) => `${API}/products/${id}/users`,
  productUserRole: (productId: number) => `${API}/products/user/role/${productId}`,
  productUpdate: (id: number) => `${API}/products/${id}`,
  productRemoveTeamMember: (productId: number, userId: number) => `${API}/products/${productId}/team/${userId}`,
  productInvitations: (id: number) => `${API}/products/${id}/invitations`,
  invitationCreate: `${API}/products/invitations`,
  invitationLookup: (token: string) => `${API}/products/invitations/lookup?token=${encodeURIComponent(token)}`,
  invitationAcceptByToken: `${API}/products/invitations/accept-by-token`,
  invitationMyInvitations: `${API}/products/invitations/my`,
  invitationAccept: (id: number) => `${API}/products/invitations/${id}/accept`,
  invitationReject: (id: number) => `${API}/products/invitations/${id}/reject`,
  invitationCancel: (id: number) => `${API}/products/invitations/${id}`,
  productAuditLogs: (productId: number, params: Record<string, QueryParamValue>) =>
    buildApiQuery(`/api/products/${productId}/audit-logs`, params),
  productAuditLogDetail: (productId: number, auditLogId: number) =>
    `${API}/products/${productId}/audit-logs/${auditLogId}`,
};

const userUrls = {
  productUserManagementUpdate: `${API}/ProductUserManagement`, // PUT update user
  userManagementUsers: `${API}/user-management/users`,
  userManagementCreate: `${API}/user-management/users`,
  userManagementUpdate: (userId: number) => `${API}/user-management/users/${userId}`,
  userManagementResetPassword: (userId: number) => `${API}/user-management/users/${userId}/reset-password`,
  userProfile: (productId: number) => buildApiQuery('/api/userprofiles', { productId }),
  userProfileAvatarBase64: (productId: number) => buildApiQuery('/api/userprofiles/avatar-base64', { productId }),
};

const departments = (productId: number) => `${API}/products/${productId}/departments`;

const departmentUrls = {
  productDepartments: departments, // GET all, POST create
  productDepartmentCategories: (productId: number) => `${API}/products/${productId}/department-categories`,
  productDepartment: (productId: number, departmentId: number) => `${departments(productId)}/${departmentId}`, // GET, PUT, DELETE
  productDepartmentUsers: (productId: number, departmentId: number) =>
    `${departments(productId)}/${departmentId}/users`, // GET, POST add user
  productDepartmentUser: (productId: number, departmentId: number, userId: number) =>
    `${departments(productId)}/${departmentId}/users/${userId}`, // DELETE remove user
  productDepartmentUserRole: (productId: number, departmentId: number, userId: number) =>
    `${departments(productId)}/${departmentId}/users/${userId}/role`, // PUT { role: 'member' | 'manager' }
  departmentAuditLogs: (productId: number, departmentId: number, params: Record<string, QueryParamValue>) =>
    buildApiQuery(`/api/products/${productId}/departments/${departmentId}/audit-logs`, params),
  departmentAuditLogDetail: (productId: number, departmentId: number, auditLogId: number) =>
    `${departments(productId)}/${departmentId}/audit-logs/${auditLogId}`,
};

const messageUrls = {
  messages: (userId: number) => `${API}/messages/user/${userId}`,
  messagesUnreadCount: (userId: number) => `${API}/messages/unread-count/${userId}`,
  messageMarkRead: (id: number) => `${API}/messages/${id}/mark-read`,
  messageMarkAllRead: (userId: number) => `${API}/messages/mark-all-read/${userId}`,
  messageDelete: (id: number) => `${API}/messages/${id}`,
};

const fileUrls = {
  cdnFiles: (productId: number, module?: CdnModule, entityId?: number) =>
    buildApiQuery('/api/cdn', { productId, module, entityId }),
  cdnUpload: (productId: number, module: CdnModule, entityId?: number) =>
    buildApiQuery('/api/cdn/upload', { productId, module, entityId }),
  cdnUploadBase64: (productId: number, module: CdnModule, entityId?: number) =>
    buildApiQuery('/api/cdn/upload-base64', { productId, module, entityId }),
  cdnFileServe: (id: number) => `${API}/cdn/file/${id}`,
  cdnFileDelete: (id: number, productId: number) => `${API}/cdn/${id}?productId=${productId}`,
};

const taskUrls = {
  tasks: `${API}/tasks`, // GET all (with query params), POST create
  task: (id: number) => `${API}/tasks/${id}`, // GET, PUT, DELETE
  taskOrder: `${API}/tasks/order`, // PUT manual order of a board column or planner section
  taskColumn: (id: number) => `${API}/tasks/${id}/column`, // PUT update column
  taskAssignee: (id: number) => `${API}/tasks/${id}/assignee`, // PUT update assignee
  taskNote: (id: number) => `${API}/tasks/${id}/note`, // GET, PUT
  taskComments: (id: number) => `${API}/tasks/${id}/comments`, // POST add comment
  taskComment: (taskId: number, commentId: number) => `${API}/tasks/${taskId}/comments/${commentId}`, // DELETE
  taskAttachments: (id: number) => `${API}/tasks/${id}/attachments`, // POST add attachment
  taskAttachment: (taskId: number, attachmentId: number) => `${API}/tasks/${taskId}/attachments/${attachmentId}`, // DELETE
  taskSubTasks: (taskId: number) => `${API}/tasks/${taskId}/subtasks`, // GET all, POST create
  taskSubTask: (taskId: number, subtaskId: number) => `${API}/tasks/${taskId}/subtasks/${subtaskId}`, // PUT, DELETE
  taskGitCommits: (taskId: number) => `${API}/tasks/${taskId}/git/commits`, // GET branch-linked commits
  taskBranch: () => `${API}/tasks/branch`, // POST create/link branch
  taskSprints: (productId: number) => buildApiQuery('/api/tasks/sprints', { productId }), // GET all, POST create
  // Effective task permissions for the caller (owner/manager included), not the editable per-member grant.
  taskProductPermissions: (productId: number) => buildApiQuery('/api/tasks/permissions', { productId }),
  taskSprint: (id: number) => `${API}/tasks/sprints/${id}`, // GET, PUT, DELETE
  taskCompleteSprint: (id: number) => `${API}/tasks/sprints/${id}/complete`,
  taskAssignSprint: (taskId: number) => `${API}/tasks/${taskId}/sprint`, // PUT assign/remove sprint
  taskAssignSprints: (taskId: number) => `${API}/tasks/${taskId}/sprints`, // PUT assign multiple sprints
  taskBySprint: (productId: number, sprintId: number, page?: number, pageSize?: number) =>
    buildApiQuery('/api/tasks/by-sprint', { productId, sprintId, page, pageSize }),
  taskAssignableAssignees: (productId: number) => buildApiQuery('/api/tasks/assignees', { productId }),
  productColumns: `${API}/productcolumns`, // GET all for product, POST create
  productColumnsReorder: `${API}/productcolumns/reorder`, // POST reorder
};

const planningUrls = {
  timeEntries: `${API}/timeentries`, // GET all (with query params), POST create
  timeEntry: (id: number) => `${API}/timeentries/${id}`, // GET, PUT, DELETE
  calendarEvents: `${API}/calendar/events`,
  calendarEvent: (id: number) => `${API}/calendar/events/${id}`,
  calendarInvitations: `${API}/calendar/invitations`,
  calendarInvitationStatus: (eventId: number) => `${API}/calendar/invitations/${eventId}/status`,
  calendarAgenda: `${API}/calendar/agenda`,
  calendarTasks: `${API}/calendar/tasks`,
  calendarEventNotes: (eventId: number) => `${API}/calendar/events/${eventId}/notes`,
  calendarEventNote: (eventId: number, noteId: number) => `${API}/calendar/events/${eventId}/notes/${noteId}`,
  todos: `${API}/todos`, // GET all, POST create
  todo: (id: number) => `${API}/todos/${id}`, // PUT update, DELETE
};

const dashboardUrls = {
  dashboard: `${API}/dashboard`, // GET ?productId=
  dashboardContext: (productId: number) => `${API}/dashboard/context?productId=${productId}`,
  dashboardPreferences: (productId: number) => `${API}/dashboard/preferences?productId=${productId}`,
  deliveryControl: (productId: number, params: Record<string, QueryParamValue>) =>
    buildApiQuery(`/api/products/${productId}/delivery-control`, params),
};

const gitLab = (productId: number) => `${API}/products/${productId}/gitlab`;
const mergeRequest = (productId: number, configId: number, mergeRequestIid: number) =>
  `${gitLab(productId)}/merge-requests/${configId}/${mergeRequestIid}`;

const gitLabUrls = {
  productGitLabConfig: (productId: number) => `${gitLab(productId)}/config`,
  productGitLabMergeRequests: (productId: number, state?: string) =>
    buildApiQuery(`/api/products/${productId}/gitlab/merge-requests`, { state }),
  productGitLabBranches: (productId: number, configId: number) => `${gitLab(productId)}/branches/${configId}`,
  productGitLabMergeRequestDetail: mergeRequest,
  productGitLabCreateMergeRequest: (productId: number) => `${gitLab(productId)}/merge-requests`,
  productGitLabApproveMergeRequest: (productId: number, configId: number, mergeRequestIid: number) =>
    `${mergeRequest(productId, configId, mergeRequestIid)}/approve`,
  productGitLabRejectMergeRequest: (productId: number, configId: number, mergeRequestIid: number) =>
    `${mergeRequest(productId, configId, mergeRequestIid)}/reject`,
  productGitLabMergeMergeRequest: (productId: number, configId: number, mergeRequestIid: number) =>
    `${mergeRequest(productId, configId, mergeRequestIid)}/merge`,
  productGitLabPipelines: (productId: number, params: Record<string, QueryParamValue>) =>
    buildApiQuery(`/api/products/${productId}/gitlab/pipelines`, params),
  productGitLabPipelineJobs: (productId: number, configId: number, pipelineId: number) =>
    `${gitLab(productId)}/pipelines/${configId}/${pipelineId}/jobs`,
  productGitLabJobTrace: (productId: number, configId: number, jobId: number, maxBytes = 200000) =>
    buildApiQuery(`/api/products/${productId}/gitlab/jobs/${configId}/${jobId}/trace`, { maxBytes }),
  productGitLabRetryJob: (productId: number, configId: number, jobId: number) =>
    `${gitLab(productId)}/jobs/${configId}/${jobId}/retry`,
  productGitLabPlayJob: (productId: number, configId: number, jobId: number) =>
    `${gitLab(productId)}/jobs/${configId}/${jobId}/play`,
  productGitLabCancelPipeline: (productId: number, configId: number, pipelineId: number) =>
    `${gitLab(productId)}/pipelines/${configId}/${pipelineId}/cancel`,
  productGitLabMergeRequestDiscussions: (productId: number, configId: number, mergeRequestIid: number) =>
    `${mergeRequest(productId, configId, mergeRequestIid)}/discussions`,
  productGitLabDiscussionNotes: (productId: number, configId: number, mergeRequestIid: number, discussionId: string) =>
    `${mergeRequest(productId, configId, mergeRequestIid)}/discussions/${encodeURIComponent(discussionId)}/notes`,
  productGitLabDiscussionResolve: (
    productId: number,
    configId: number,
    mergeRequestIid: number,
    discussionId: string,
    noteId: number,
  ) =>
    `${mergeRequest(productId, configId, mergeRequestIid)}/discussions/${encodeURIComponent(discussionId)}/notes/${noteId}/resolve`,
  productGitLabEffectivePermissions: (productId: number, configId?: number | null) =>
    buildApiQuery(`/api/products/${productId}/gitlab/permissions/effective`, { configId }),
  productUserGitLabPermissions: (productId: number, userId: number, configId?: number | null) =>
    buildApiQuery(`/api/ProductUserManagement/${productId}/users/${userId}/gitlab-permissions`, { configId }),
  commitDiff: (productId: number, branchName: string, sha: string) =>
    buildApiQuery(`/api/products/${productId}/gitlab/commit-diff`, { branchName, sha }),
};

const supportTickets = (productId: number) => `${API}/products/${productId}/tickets`;

const supportTicketUrls = {
  supportTickets, // GET all, POST create
  // Combined support ticket queue for "all" scope (preferred when backend supports unified pagination)
  supportTicketsAll: (productId: number) => `${supportTickets(productId)}/all`, // GET
  supportTicketUserDepartment: (productId: number) => `${supportTickets(productId)}/user-department`, // GET user's department
  supportTicket: (productId: number, ticketId: number) => `${supportTickets(productId)}/${ticketId}`, // GET, PUT, DELETE
  supportTicketConvertToTask: (productId: number, ticketId: number) =>
    `${supportTickets(productId)}/${ticketId}/convert-to-task`, // POST convert ticket to task
  supportTicketResponses: (productId: number, ticketId: number) => `${supportTickets(productId)}/${ticketId}/responses`, // POST add response
  supportTicketHistory: (productId: number, ticketId: number) => `${supportTickets(productId)}/${ticketId}/history`, // GET ticket history
};

// Customer requests as the team sees them.
const customerTicketing = (productId: number) => `${API}/products/${productId}/customer-ticketing`;

const customerDeskUrls = {
  customerTicketCustomers: (productId: number) => `${customerTicketing(productId)}/customers`,
  customerTicketCustomer: (productId: number, customerId: number) =>
    `${customerTicketing(productId)}/customers/${customerId}`,
  customerTicketPortalLink: (productId: number, customerId: number) =>
    `${customerTicketing(productId)}/customers/${customerId}/portal-link`,
  customerTicketPortalLinkEmail: (productId: number, customerId: number) =>
    `${customerTicketing(productId)}/customers/${customerId}/portal-link/email`,
  customerTicketReport: (productId: number) => `${customerTicketing(productId)}/report`,
  customerTicketTicket: (productId: number, ticketId: number) => `${customerTicketing(productId)}/tickets/${ticketId}`,
  customerTicketMessages: (productId: number, ticketId: number) =>
    `${customerTicketing(productId)}/tickets/${ticketId}/messages`,
  customerDeskSummary: (productId: number) => `${customerTicketing(productId)}/desk/summary`,
  customerDeskTickets: (productId: number) => `${customerTicketing(productId)}/desk/tickets`,
  customerDeskTicket: (productId: number, ticketId: number) =>
    `${customerTicketing(productId)}/desk/tickets/${ticketId}`,
  customerDeskTicketByKey: (productId: number, ticketKey: string) =>
    `${customerTicketing(productId)}/desk/tickets/by-key/${encodeURIComponent(ticketKey)}`,
  customerDeskCustomers: (productId: number) => `${customerTicketing(productId)}/desk/customers`,
  customerTicketAssignee: (productId: number, ticketId: number) =>
    `${customerTicketing(productId)}/tickets/${ticketId}/assignee`,
  customerTicketNotes: (productId: number, ticketId: number) =>
    `${customerTicketing(productId)}/tickets/${ticketId}/notes`,
  customerTicketRead: (productId: number, ticketId: number) =>
    `${customerTicketing(productId)}/tickets/${ticketId}/read`,
  customerDeskAttachmentPolicy: (productId: number) => `${customerTicketing(productId)}/attachments/policy`,
  customerDeskTicketAttachments: (productId: number, ticketId: number) =>
    `${customerTicketing(productId)}/tickets/${ticketId}/attachments`,
  customerDeskAttachment: (productId: number, key: string) =>
    `${customerTicketing(productId)}/attachments/${encodeURIComponent(key)}`,
  customerTicketSettings: (productId: number) => `${customerTicketing(productId)}/settings`,
  customerTicketCustomerStatus: (productId: number, customerId: number) =>
    `${customerTicketing(productId)}/customers/${customerId}/status`,
};

// The public portal, opened with the access key of a customer instead of a session.
const customerPortal = (accessKey: string) => `${API}/customer-ticket-portal/${accessKey}`;
const portalTicket = (accessKey: string, ticketKey: string) =>
  `${customerPortal(accessKey)}/tickets/${encodeURIComponent(ticketKey)}`;

const customerPortalUrls = {
  customerTicketPortalSession: customerPortal,
  customerTicketPortalTickets: (accessKey: string) => `${customerPortal(accessKey)}/tickets`,
  // Portal tickets are addressed by their opaque reference key, never by the sequential database id.
  customerTicketPortalTicket: portalTicket,
  customerTicketPortalMessages: (accessKey: string, ticketKey: string) =>
    `${portalTicket(accessKey, ticketKey)}/messages`,
  customerTicketPortalResolve: (accessKey: string, ticketKey: string) =>
    `${portalTicket(accessKey, ticketKey)}/resolve`,
  customerTicketPortalReopen: (accessKey: string, ticketKey: string) => `${portalTicket(accessKey, ticketKey)}/reopen`,
  customerPortalAttachmentPolicy: (accessKey: string) => `${customerPortal(accessKey)}/attachments/policy`,
  customerPortalAttachments: (accessKey: string, ticketKey?: string) =>
    `${customerPortal(accessKey)}/attachments${ticketKey ? `?ticket=${encodeURIComponent(ticketKey)}` : ''}`,
  customerPortalAttachment: (accessKey: string, key: string) =>
    `${customerPortal(accessKey)}/attachments/${encodeURIComponent(key)}`,
};

const chatUrls = {
  chatAllUsers: (productId: number) => `${API}/chat/all-users/${productId}`, // GET all users for product
  chatGroups: (productId: number) => `${API}/chat/groups/${productId}`, // GET all groups for user
  chatPinnedConversations: (productId: number) => `${API}/chat/conversations/pinned/${productId}`,
  chatConversationSharedItems: (groupId: number) => `${API}/chat/conversations/${groupId}/shared-items`,
  chatPinConversation: (conversationId: number) => `${API}/chat/conversations/${conversationId}/pin`,
  chatUnpinConversation: (conversationId: number) => `${API}/chat/conversations/${conversationId}/pin`,
  chatGroupMembers: (groupId: number) => `${API}/chat/group-members/${groupId}`, // GET group members
  chatMarkConversationRead: (groupId: number) => `${API}/chat/groups/${groupId}/mark-read`,
  chatMessages: (groupId: number, beforeMessageId?: number | null, pageSize?: number) =>
    buildApiQuery(`/api/chat/messages/${groupId}`, { beforeMessageId, pageSize }), // GET paged messages for group
  chatSendMessage: `${API}/chat/send-message`, // POST send message
  chatCreateDirectGroup: `${API}/chat/create-direct-group`, // POST create direct message group
  chatCreateGroup: `${API}/chat/create-group`, // POST create multi-user group
  chatAddMember: `${API}/chat/add-member`, // POST add member to group
  chatUpdateGroupName: `${API}/chat/update-group-name`, // POST update group name
  chatUpdateGroupPhoto: `${API}/chat/update-group-photo`, // POST update group photo url
  chatRemoveMember: `${API}/chat/remove-member`, // POST remove member from group
  chatToggleReaction: `${API}/chat/toggle-reaction`, // POST toggle emoji reaction on message
  chatTasks: (productId: number) => `${API}/chat/tasks/${productId}`, // GET tasks for product (with optional ?search= param)
  chatTask: (taskId: number) => `${API}/chat/task/${taskId}`, // GET task by id
  chatSendTaskMessage: `${API}/chat/send-task-message`, // POST send task message
  chatSupportTickets: (productId: number) => `${API}/chat/chat-support-tickets/${productId}`, // GET support tickets for product (with optional ?search= param)
  chatSendSupportTicketMessage: `${API}/chat/chat-send-support-ticket-message`, // POST send support ticket message
  chatPolls: (groupId: number) => `${API}/chat/polls/${groupId}`, // GET recent polls for group
};

const API_URLS = {
  baseurl: API_BASE_URL,
  ...authUrls,
  ...billingUrls,
  ...productUrls,
  ...userUrls,
  ...departmentUrls,
  ...messageUrls,
  ...fileUrls,
  ...taskUrls,
  ...planningUrls,
  ...dashboardUrls,
  ...gitLabUrls,
  ...supportTicketUrls,
  ...customerDeskUrls,
  ...customerPortalUrls,
  ...chatUrls,
};

export default API_URLS;

export type ThemeMode = 'light' | 'dark';

export type CalendarVisibility = 'Private' | 'Team' | 'Department' | 'Company';
export type CalendarEventType = 'Meeting' | 'Focus' | 'Deadline' | 'Reminder' | 'Task' | 'Support';
export type InvitationStatus = 'Pending' | 'Accepted' | 'Declined' | 'Tentative';
export type CalendarViewMode = 'month' | 'week' | 'day' | 'agenda';
export type CalendarTab = 'calendar' | 'invitations';

export interface CalendarFilter {
  productId: number;
  startDate?: string;
  endDate?: string;
  includeMyEvents?: boolean;
  includeAssignedTasks?: boolean;
  includeDepartmentEvents?: boolean;
  priorities?: string[];
  statuses?: string[];
  eventTypes?: string[];
  search?: string;
  view?: CalendarViewMode;
}

export interface CalendarParticipant {
  id: number;
  userId: number;
  displayName: string;
  email?: string | null;
  invitationStatus: InvitationStatus;
  isOrganizer: boolean;
  respondedAt?: string | null;
}

export interface CalendarEventNote {
  id: number;
  authorUserId: number;
  authorName: string;
  note: string;
  createdAt: string;
  updatedAt: string;
}

export interface CalendarReminder {
  id: number;
  reminderMinutes: number;
}

export interface CalendarEventSummary {
  id: number;
  productId: number;
  ownerUserId: number;
  departmentId?: number | null;
  relatedTaskId?: number | null;
  title: string;
  description?: string | null;
  startDateTime: string;
  endDateTime: string;
  allDay: boolean;
  eventType: CalendarEventType | string;
  visibility: CalendarVisibility | string;
  location?: string | null;
  meetingUrl?: string | null;
  reminderMinutes?: number | null;
  color?: string | null;
  priority?: string | null;
  status?: string | null;
  ownerName?: string | null;
  relatedTaskTitle?: string | null;
  isOwner: boolean;
  isInvited: boolean;
  invitationStatus?: InvitationStatus | string | null;
  participantCount: number;
  isTaskBacked: boolean;
}

export interface CalendarEventDetail extends CalendarEventSummary {
  participants: CalendarParticipant[];
  notes: CalendarEventNote[];
  reminders: CalendarReminder[];
  meetingNotesSummary?: string | null;
  canEdit: boolean;
  canDelete: boolean;
}

export interface CalendarTaskItem {
  id: number;
  productId: number;
  title: string;
  description?: string | null;
  dueDate?: string | null;
  priority?: string | null;
  status?: string | null;
  columnLabel?: string | null;
  assigneeId?: number | null;
  assigneeName?: string | null;
}

export interface CalendarAgendaItem {
  source: 'event' | 'task';
  id: number;
  relatedTaskId?: number | null;
  title: string;
  description?: string | null;
  startDateTime: string;
  endDateTime?: string | null;
  allDay: boolean;
  type: string;
  priority?: string | null;
  status?: string | null;
  color?: string | null;
  isTaskBacked: boolean;
}

export interface CalendarInvitation {
  eventId: number;
  participantId: number;
  invitationStatus: InvitationStatus;
  title: string;
  description?: string | null;
  startDateTime: string;
  endDateTime: string;
  allDay: boolean;
  eventType: CalendarEventType | string;
  visibility: CalendarVisibility | string;
  senderName?: string | null;
  location?: string | null;
  meetingUrl?: string | null;
  relatedTaskId?: number | null;
  relatedTaskTitle?: string | null;
  priority?: string | null;
}

export interface CalendarEventPayload {
  productId: number;
  departmentId?: number | null;
  title: string;
  description?: string | null;
  startDateTime: string;
  endDateTime: string;
  allDay: boolean;
  eventType: CalendarEventType | string;
  visibility: CalendarVisibility | string;
  relatedTaskId?: number | null;
  location?: string | null;
  meetingUrl?: string | null;
  participantUserIds: number[];
  reminderMinutes?: number | null;
  color?: string | null;
  priority?: string | null;
  status?: string | null;
  recurrenceRule?: string | null;
}

export interface CalendarNotePayload {
  note: string;
}

export interface ProductUserOption {
  userId: number;
  name: string;
  email?: string;
}

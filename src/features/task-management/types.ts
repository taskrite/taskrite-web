export interface SubTask {
  id: number;
  taskId: number;
  title: string;
  isCompleted: boolean;
  assignee?: string;
  assigneeId?: number;
  createdAt: string;
  completedAt?: string;
}

export interface Task {
  summaryOnly?: boolean;
  commentCount?: number;
  attachmentCount?: number;
  subtaskCount?: number;
  completedSubtaskCount?: number;
  revision?: string;
  id: number;
  productId?: number;
  title: string;
  description: string;
  status: 'todo' | 'in-progress' | 'review' | 'ready-to-deploy' | 'production';
  /** Name of the task's board column, as the API resolved it; older API versions do not send it. */
  statusLabel?: string | null;
  productColumnId?: number;
  priority: 'low' | 'medium' | 'high' | 'critical';
  assignee: string;
  assigneeId?: number;
  assigneePrincipalId?: number | null;
  assigneeType?: string | null;
  assigneeUserId?: number | null;
  assigneeAvatarUrl?: string | null;
  assigneeProfileImageUrl?: string | null;
  dueDate: string;
  createdAt: string;
  tags: string;
  comments: {
    id: number;
    author: string;
    authorId: number | null;
    authorType?: string | null;
    authorUserId?: number | null;
    avatarUrl?: string | null;
    profileImageUrl?: string | null;
    text: string;
    createdAt: string;
  }[];
  attachments: { id: number; name: string; url: string; size: string; uploadedAt: string }[];
  subtasks?: SubTask[];
  sprintId?: number | null;
  sprintName?: string | null;
  sprintIds?: number[];
  sprintRevision?: number;
  sprints?: Array<{ id: number; name: string; isCurrent?: boolean; addedAt?: string | null }>;
  storyPoints?: number | null;
  backlogOrder?: number | null;
  /** Manual position inside its board column. */
  boardRank?: number | null;
  /** Manual position inside its planner section (scope "backlog"); falls back to backlogOrder. */
  backlogRank?: number | null;
  branchName?: string | null;
  updatedAt?: string | null;
  /** Business-analysis planning fields. Undefined when the payload did not carry them. */
  taskType?: import('./utils/planning/taskPlanning').TaskType;
  parentTaskId?: number | null;
  parentTaskTitle?: string | null;
  acceptanceCriteria?: string | null;
  originalEstimateMinutes?: number | null;
  remainingEstimateMinutes?: number | null;
  /** Blocking tasks that are not done yet. */
  openBlockerCount?: number;
}

export interface TaskGitCommit {
  sha: string;
  shortSha: string;
  title: string;
  message?: string;
  authorName: string;
  committedDate: string;
  webUrl?: string;
  additions?: number | null;
  deletions?: number | null;
  totalChanges?: number | null;
  pipelineStatus?: string | null;
}

export interface CommitDiffLine {
  type: 'meta' | 'context' | 'addition' | 'deletion';
  content: string;
}

export interface CommitDiffHunk {
  header: string;
  lines: CommitDiffLine[];
}

export interface CommitDiffFile {
  id: string;
  oldPath: string;
  newPath: string;
  displayPath: string;
  status: 'added' | 'deleted' | 'renamed' | 'modified';
  hunks: CommitDiffHunk[];
  additions: number;
  deletions: number;
}

export interface CommitDiffModalState {
  sha: string;
  diff?: string | null;
  rawDiff?: string | null;
  files?: CommitDiffFile[];
  selectedFileId?: string | null;
  loading: boolean;
  error?: string | null;
}

export interface GitLabIntegrationConfig {
  id?: number;
  productId: number;
  provider?: string;
  baseUrl: string;
  projectName?: string | null;
  projectId: string;
  defaultBranch?: string | null;
  isActive: boolean;
  hasToken?: boolean;
}

export interface TimeEntry {
  id: number;
  productId: number;
  project: string;
  task: string;
  category: 'development' | 'design' | 'testing' | 'documentation' | 'meeting';
  hours: number;
  date: string;
  notes: string;
  developer: string;
  developerId: number;
  startTime: string;
  endTime: string;
  taskId?: number;
}

export interface TaskHistoryEntry {
  id?: number;
  taskId?: number;
  actionType: string;
  fieldChanged?: string | null;
  oldValue?: string | null;
  newValue?: string | null;
  actorUserId?: number | null;
  actorName?: string | null;
  actorDepartment?: string | null;
  notes?: string | null;
  createdAt: string;
}

export interface TaskNote {
  id?: number;
  taskId: number;
  note: string;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface Filter {
  priority: string;
  assignee: string;
  search: string;
  status?: ProductColumn['status'] | '';
  columnId?: number | '';
  due?: '' | 'overdue' | 'today' | 'week' | 'none';
  myTasks?: boolean;
  /** An epic id, 'none' for tasks without an epic, or '' for all. */
  epic?: number | 'none' | '';
  /** Only work that waits on an open blocker. */
  blocked?: boolean;
}

export type TaskBoardDensity = 'compact' | 'comfortable';

export type TaskCardMetadataKey =
  'description' | 'priority' | 'dueDate' | 'storyPoints' | 'assignee' | 'subtasks' | 'comments';

export type TaskCardDisplaySettings = Record<TaskCardMetadataKey, boolean>;

export interface CdnFile {
  id: number;
  originalName: string;
  mimeType: string;
  fileSize: number;
  uploadDate: string;
  uploaderName: string;
  uploadedBy: number;
  module: string;
  entityId: number | null;
  url: string;
}

export interface ProductColumn {
  id: number;
  productId: number;
  columnName: string;
  columnLabel: string;
  columnOrder: number;
  icon: string;
  color: string;
  status: 'todo' | 'inprogress' | 'review' | 'done';
  isDefault: boolean;
  /** Maximum tasks the team wants in this column at once; null/undefined for no limit. */
  wipLimit?: number | null;
}

export interface TeamWorkloadInsight {
  userId: number;
  name: string;
  avatarUrl?: string | null;
  profileImageUrl?: string | null;
  openTasks: number;
  storyPoints: number;
  urgentTasks: number;
  dueSoonTasks: number;
  score: number;
}

export type ProjectUserOption = {
  userId: number;
  principalId: number;
  name: string;
  username?: string;
  avatarUrl?: string | null;
  profileImageUrl?: string | null;
  type: 'USER';
};

export type AssigneeOption = ProjectUserOption;

export interface TaskManagementProps {
  embeddedMode?: boolean;
  embeddedTaskId?: number | null;
  detailVariant?: 'modal' | 'page';
  onEmbeddedClose?: () => void;
}

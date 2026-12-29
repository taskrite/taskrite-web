// Shapes of the GitLab integration payloads and view state used by the GitLab workspace page.
import type { TaskItem } from '../task-management';

export type GitLabConfig = {
  id: number;
  projectId: string;
  projectName?: string | null;
  projectPath?: string | null;
  baseUrl: string;
  defaultBranch?: string | null;
  isActive: boolean;
};

export type GitLabBranch = {
  name: string;
  isDefault: boolean;
  isProtected: boolean;
  commitSha?: string | null;
};

export type MergeRequestItem = {
  configId: number;
  projectId: string;
  projectName?: string | null;
  projectPath?: string | null;
  baseUrl: string;
  id: number;
  iid: number;
  sha?: string | null;
  title: string;
  description?: string | null;
  state: string;
  sourceBranch?: string | null;
  targetBranch?: string | null;
  authorName?: string | null;
  authorUsername?: string | null;
  authorAvatarUrl?: string | null;
  assigneeName?: string | null;
  assigneeUsername?: string | null;
  assigneeAvatarUrl?: string | null;
  webUrl?: string | null;
  mergeStatus?: string | null;
  draft: boolean;
  createdAt?: string | null;
  updatedAt?: string | null;
  detailedMergeStatus?: string | null;
  hasConflicts?: boolean | null;
  blockingDiscussionsResolved?: boolean | null;
  shouldRemoveSourceBranch?: boolean | null;
  mergeWhenPipelineSucceeds?: string | null;
  mergedAt?: string | null;
  closedAt?: string | null;
  sourceProjectId?: string | null;
  targetProjectId?: string | null;
  changesCount?: string | null;
  userNotesCount?: number | null;
  upvotes?: number | null;
  downvotes?: number | null;
  pipelineStatus?: string | null;
  pipelineWebUrl?: string | null;
  pipelineSha?: string | null;
  approvalsLeft?: number | null;
  approvedByCurrentUser?: boolean;
  approvalCount?: number;
  labels?: string[] | null;
  changes?: Array<{
    oldPath: string;
    newPath: string;
    displayPath: string;
    status: 'added' | 'deleted' | 'renamed' | 'modified' | string;
    diff: string;
    isNew?: boolean;
    isDeleted?: boolean;
    isRenamed?: boolean;
  }>;
  commits?: Array<{
    sha: string;
    shortSha?: string | null;
    title: string;
    message?: string | null;
    authorName: string;
    committedDate: string;
    webUrl?: string | null;
  }>;
};

export type GitLabPipelineItem = {
  configId: number;
  projectId: string;
  projectName?: string | null;
  baseUrl: string;
  id: number;
  iid?: number;
  status: string;
  ref?: string | null;
  sha?: string | null;
  source?: string | null;
  webUrl?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  startedAt?: string | null;
  finishedAt?: string | null;
  duration?: number | null;
  userName?: string | null;
  userUsername?: string | null;
  userAvatarUrl?: string | null;
};

export type GitLabPipelineJob = {
  configId: number;
  projectId: string;
  projectName?: string | null;
  id: number;
  name: string;
  stage: string;
  status: string;
  ref?: string | null;
  manual?: boolean;
  allowFailure?: boolean;
  createdAt?: string | null;
  startedAt?: string | null;
  finishedAt?: string | null;
  duration?: number | null;
  webUrl?: string | null;
  runnerDescription?: string | null;
  commitSha?: string | null;
  userName?: string | null;
  userUsername?: string | null;
};

export type GitLabJobTrace = {
  configId: number;
  jobId: number;
  trace: string;
  truncated: boolean;
  size: number;
};

export type GitLabDiscussionNote = {
  id: number;
  body: string;
  resolvable?: boolean;
  resolved?: boolean;
  system?: boolean;
  createdAt?: string | null;
  authorName?: string | null;
  authorUsername?: string | null;
  filePath?: string | null;
  oldLine?: number | null;
  newLine?: number | null;
};

export type GitLabDiscussion = {
  id: string;
  individualNote?: boolean;
  notes: GitLabDiscussionNote[];
};

export type StatusTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info';

export type MergeRequestTab = 'list' | 'new';
export type DeveloperSection = 'overview' | 'merge-requests' | 'reviews' | 'pipelines' | 'repositories';
export type MergeRequestFilter = 'opened' | 'merged' | 'closed' | 'all';
export type MergeRequestDetailTab = 'overview' | 'commits' | 'pipelines' | 'changes';
export type SortMode = 'updated-desc' | 'updated-asc' | 'title-asc';
export type ViewPreset = 'all-open' | 'failed-pipelines' | 'recently-merged';

export type MergeRequestDiffLine = {
  type: 'meta' | 'context' | 'addition' | 'deletion';
  content: string;
  oldNumber: number | null;
  newNumber: number | null;
};

export type MergeRequestDiffHunk = {
  header: string;
  lines: MergeRequestDiffLine[];
};

export type MergeRequestDiffFile = {
  id: string;
  oldPath: string;
  newPath: string;
  displayPath: string;
  status: 'added' | 'deleted' | 'renamed' | 'modified';
  hunks: MergeRequestDiffHunk[];
  additions: number;
  deletions: number;
  extension: string;
};

export type RelatedTaskMatch = {
  task: TaskItem | null;
  confidence: 'high' | 'medium' | 'low' | 'none';
};

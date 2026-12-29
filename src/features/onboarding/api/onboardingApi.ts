import API_URLS from '@/config/apiConfig';
import { fetchTaskSummariesForProduct } from '@/features/task-management/api/taskApi';
import { authFetch } from '@/lib/api/apiClient';
import { field } from '@/lib/api/payload';
import { onboardingFacts, type OnboardingFacts } from '../utils/onboardingFacts';

export type SprintSetup = { active: boolean; planned: boolean; canManage: boolean };

async function readJson(response: Response, name: string): Promise<unknown> {
  if (!response.ok) throw new Error(`${name} unavailable`);
  return response.json();
}

/** Endpoints answer with a plain list or with a list inside an object. */
function asList<T>(body: unknown, key: string, name: string): T[] {
  const list = Array.isArray(body) ? body : field(body, key);
  if (!Array.isArray(list)) throw new Error(`Invalid ${name}`);
  return list;
}

async function fetchMemberIds(productId: number) {
  const team = await readJson(await authFetch(API_URLS.productTeam(productId)), 'Team');
  return asList<{ userId: number }>(team, 'members', 'team').map(member => member.userId);
}

async function fetchDoneColumnIds(productId: number) {
  const columns = await readJson(await authFetch(`${API_URLS.productColumns}?productId=${productId}`), 'Columns');
  if (!Array.isArray(columns)) throw new Error('Invalid columns');
  return (columns as Array<{ id: number; status: string }>)
    .filter(column => column.status === 'done')
    .map(column => column.id);
}

async function fetchSprintSetup(productId: number): Promise<SprintSetup> {
  const [sprintResponse, permissionResponse] = await Promise.all([
    authFetch(API_URLS.taskSprints(productId)),
    authFetch(API_URLS.taskProductPermissions(productId)),
  ]);
  const sprints = asList<unknown>(await readJson(sprintResponse, 'Sprints'), 'items', 'sprints');
  const permissions = await readJson(permissionResponse, 'Permissions');
  const hasSprint = (status: string) => sprints.some(sprint => field(sprint, 'status', 'Status') === status);
  return {
    active: hasSprint('active'),
    planned: hasSprint('planned'),
    canManage: Boolean(field(permissions, 'canManageSprints', 'CanManageSprints')),
  };
}

/** Everything the checklist needs. Fails as a whole, so that a missing part never looks like an open step. */
export async function fetchOnboardingProgress(
  productId: number,
  userId: number,
): Promise<{ facts: OnboardingFacts; sprintSetup: SprintSetup }> {
  const [tasks, memberIds] = await Promise.all([
    // Summary projection: assignee and column are all the checklist needs, not descriptions or comments.
    fetchTaskSummariesForProduct(productId),
    fetchMemberIds(productId),
  ]);
  const doneColumnIds = await fetchDoneColumnIds(productId);
  const sprintSetup = await fetchSprintSetup(productId);
  return { facts: onboardingFacts(tasks, memberIds, userId, doneColumnIds), sprintSetup };
}

/** "Share in chat" from a task: the chat page carries the task id until it is sent or dismissed. */
const SHARE_TASK_PARAM = 'shareTaskId';

export function readShareTaskId(search: string): number | null {
  const value = new URLSearchParams(search).get(SHARE_TASK_PARAM);
  return value && /^[1-9]\d{0,9}$/.test(value) ? Number(value) : null;
}

export function chatShareTaskHref(taskId: number): string {
  return `/crm/chat?${SHARE_TASK_PARAM}=${taskId}`;
}

export function withoutShareTask(search: string): string {
  const params = new URLSearchParams(search);
  params.delete(SHARE_TASK_PARAM);
  const next = params.toString();
  return next ? `?${next}` : '';
}

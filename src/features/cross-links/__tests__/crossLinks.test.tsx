import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import {
  chatMessageHref,
  findInternalReferences,
  readTaskDraft,
  taskDraftFromChatMessage,
  TASK_TITLE_MAX,
  type TaskDraft,
} from '../crossLinks';
import { useTaskCreateIntent } from '@/features/task-management/hooks/useTaskCreateIntent';
import { createTaskHref } from '@/features/task-management/utils/editor/createTaskIntent';

jest.mock('react-router-dom', () => {
  const util = jest.requireActual('util');
  Object.assign(global, { TextEncoder: util.TextEncoder, TextDecoder: util.TextDecoder });
  return jest.requireActual('react-router');
});

const ORIGIN = 'https://app.taskrite.test';
const message = (text: string) => ({
  id: '42',
  groupId: 9,
  message: text,
  name: 'Ayşe',
  surname: 'Yılmaz',
  username: 'ayse',
});

describe('task draft from a chat message', () => {
  test('first line becomes the title and the whole message is quoted with a link back', () => {
    const draft = taskDraftFromChatMessage(message('Login redirect is broken\nSteps: open /login twice'), {
      groupName: 'Mobile team',
      origin: ORIGIN,
      tr: true,
    });
    expect(draft.title).toBe('Login redirect is broken');
    expect(draft.description).toBe(
      `> Login redirect is broken\n> Steps: open /login twice\n\nKaynak: Ayşe Yılmaz · Mobile team — [sohbette aç](${ORIGIN}${chatMessageHref(9, '42')})`,
    );
  });

  test('long titles are cut on a word boundary within the task title limit', () => {
    const draft = taskDraftFromChatMessage(message(`${'word '.repeat(60)}end`), { tr: false });
    expect(draft.title.length).toBeLessThanOrEqual(TASK_TITLE_MAX);
    expect(draft.title.endsWith('word…')).toBe(true);
    expect(draft.description).toContain('Source: Ayşe Yılmaz — [open in chat](/crm/chat?groupId=9&messageId=42)');
  });

  test('router state is validated before use', () => {
    expect(readTaskDraft({ taskDraft: { title: 'x', description: 'y' } })).toEqual({ title: 'x', description: 'y' });
    expect(readTaskDraft({ taskDraft: { title: 1 } })).toBeNull();
    expect(readTaskDraft(null)).toBeNull();
  });
});

describe('internal link references', () => {
  test('recognises task, backlog, product task and ticket links of this origin only', () => {
    const text = [
      `see ${ORIGIN}/crm/task-management?taskId=12,`,
      `${ORIGIN}/crm/products/3/tasks/77 and /crm/support-tickets/5.`,
      `${ORIGIN}/crm/task-backlog?backlogTaskId=12`,
      'https://evil.example/crm/task-management?taskId=99',
      `${ORIGIN}/crm/support-tickets?ticketId=abc`,
    ].join(' ');
    expect(findInternalReferences(text, ORIGIN)).toEqual([
      { kind: 'task', id: 12, href: '/crm/task-management?taskId=12' },
      { kind: 'task', id: 77, productId: 3, href: '/crm/products/3/tasks/77' },
      { kind: 'ticket', id: 5, href: '/crm/support-tickets/5' },
    ]);
  });

  test('plain text, partial paths and overflow ids are ignored', () => {
    expect(findInternalReferences(`${ORIGIN}/crm/task/%zz`, ORIGIN)).toEqual([]);
    expect(findInternalReferences('no links here', ORIGIN)).toEqual([]);
    expect(findInternalReferences('docs/crm/task-management?taskId=1', ORIGIN)).toEqual([]);
    expect(findInternalReferences(`${ORIGIN}/crm/task-management?taskId=99999999999`, ORIGIN)).toEqual([]);
  });
});

function IntentFixture({ onOpen }: { onOpen: (draft: TaskDraft | null) => void }) {
  const location = useLocation();
  const navigate = useNavigate();
  useTaskCreateIntent({
    search: location.search,
    pathname: location.pathname,
    state: location.state,
    ready: true,
    productId: 7,
    formOpen: false,
    hasSprint: true,
    navigate,
    onOpen: (_backlog, draft) => onOpen(draft),
    onNoSprint: () => undefined,
  });
  return <output>{location.state ? 'state kept' : 'state cleared'}</output>;
}

test('create-task intent passes the chat draft once and drops it from history state', () => {
  const onOpen = jest.fn();
  const [pathname, search] = createTaskHref(7).split('?');
  render(
    <MemoryRouter
      initialEntries={[
        { pathname, search: `?${search}`, state: { taskDraft: { title: 'From chat', description: '> hi' } } },
      ]}
    >
      <IntentFixture onOpen={onOpen} />
    </MemoryRouter>,
  );
  expect(onOpen).toHaveBeenCalledTimes(1);
  expect(onOpen).toHaveBeenCalledWith({ title: 'From chat', description: '> hi' });
  expect(screen.getByRole('status')).toHaveTextContent('state cleared');
});

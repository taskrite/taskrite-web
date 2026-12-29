import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import TaskCommentsPanel, { CommentTimestamp } from '../TaskCommentsPanel';
import TaskActivityFeed from '../../activity/TaskActivityFeed';
import { taskDetailFixture } from '../../detail/__fixtures__/taskDetailFixture';
import { normalizeTask } from '@/features/task-management/api/taskData';

// Inspect the avatar source without making authenticated image/network requests in jsdom.
jest.mock('@/components/ui/AuthenticatedImage', () => ({
  __esModule: true,
  default: ({ ...props }: any) => <img alt="" {...props} />,
}));

it('preserves a comment timestamp, resolved profile name and avatar on initial task hydration', () => {
  const createdAt = '2026-10-27T09:42:18Z';
  const task = normalizeTask({
    Id: 1,
    Comments: [
      {
        Id: 3,
        Author: 'Ada Lovelace',
        AuthorType: 'USER',
        AuthorUserId: 7,
        AvatarUrl: '/uploads/avatars/ada.png',
        CreatedAt: createdAt,
        Text: 'Reviewed',
      },
    ],
  });
  expect(task.comments[0]).toEqual(
    expect.objectContaining({ author: 'Ada Lovelace', avatarUrl: '/uploads/avatars/ada.png', createdAt }),
  );
});

it('renders profile avatars for both persisted comments and the composer, with a readable full timestamp', () => {
  const props = taskDetailFixture({
    commentComposerName: 'Ada Lovelace',
    commentComposerAvatarUrl: '/uploads/avatars/ada.png',
  });
  const { container } = render(
    <TaskCommentsPanel
      {...props}
      taskId={1}
      currentUserId={7}
      comments={[
        {
          id: 3,
          authorId: 50,
          authorUserId: 7,
          authorType: 'USER',
          author: 'Grace Hopper',
          avatarUrl: '/uploads/avatars/grace.png',
          text: 'Reviewed',
          createdAt: '2026-10-27T09:42:18Z',
        },
      ]}
    />,
  );
  expect(screen.getByRole('img', { name: 'Grace Hopper' })).toHaveAttribute(
    'src',
    expect.stringContaining('/uploads/avatars/grace.png'),
  );
  expect(screen.getByRole('img', { name: 'Ada Lovelace' })).toHaveAttribute(
    'src',
    expect.stringContaining('/uploads/avatars/ada.png'),
  );
  const time = container.querySelector('time')!;
  expect(time).toHaveAttribute('datetime', '2026-10-27T09:42:18Z');
  expect(time.textContent).toMatch(/Oct.*2026.*·.*\d{2}:\d{2}/);
  expect(time).toHaveAttribute('title');
});

it('does not invent a time for legacy date-only comments or show an invalid date', () => {
  const { rerender } = render(<CommentTimestamp value="2026-10-15" locale="tr" />);
  expect(screen.getByText('15 Eki 2026')).toBeInTheDocument();
  rerender(<CommentTimestamp value="invalid" locale="tr" />);
  expect(screen.getByText('—')).not.toHaveAttribute('datetime');
});

it('preserves drafts, prevents newline on shortcut submission and suppresses repeat sends while pending', async () => {
  let finish!: () => void;
  const onAddComment = jest.fn(
    () =>
      new Promise<void>(resolve => {
        finish = resolve;
      }),
  );
  const props = taskDetailFixture({ commentText: 'Draft stays here', onAddComment });
  const { rerender } = render(<TaskCommentsPanel {...props} taskId={1} comments={[]} />);
  const input = screen.getByRole('textbox');
  fireEvent.focus(input);
  rerender(<TaskCommentsPanel {...props} taskId={1} comments={[]} theme="dark" />);
  expect(input).toHaveValue('Draft stays here');
  expect(fireEvent.keyDown(input, { key: 'Enter', ctrlKey: true })).toBe(false);
  fireEvent.keyDown(input, { key: 'Enter', metaKey: true });
  expect(onAddComment).toHaveBeenCalledTimes(1);
  expect(input).toBeDisabled();
  await act(async () => finish());
  expect(input).toBeEnabled();
});

it.each([
  { canDeleteOthersComments: false, deletable: ['Own'] },
  { canDeleteOthersComments: true, deletable: ['Own', 'Foreign'] },
])(
  'offers deletion for own comments and, with the permission ($canDeleteOthersComments), for the others',
  ({ canDeleteOthersComments, deletable }) => {
    const comment = { authorId: null, authorType: 'USER' as const, createdAt: '2026-10-27T09:42:18Z' };
    const comments = [
      { ...comment, id: 1, authorUserId: 7, author: 'Ada', text: 'Own' },
      { ...comment, id: 2, authorUserId: 8, author: 'Grace', text: 'Foreign' },
    ];
    const props = taskDetailFixture({ locale: 'en', canDeleteOthersComments });
    const expectDeletable = () => {
      for (const { text } of comments) {
        const row = screen.getByText(text).closest<HTMLElement>('.group')!;
        const count = deletable.includes(text) ? 1 : 0;
        expect(within(row).queryAllByRole('button', { name: 'Delete comment' })).toHaveLength(count);
      }
    };

    const panel = render(<TaskCommentsPanel {...props} taskId={1} currentUserId={7} comments={comments} />);
    expectDeletable();
    panel.unmount();

    // The "All" view of the activity feed lists the comments between the history entries.
    const user = { ...props.user!, userId: 7 };
    render(<TaskActivityFeed {...props} user={user} selectedTask={{ ...props.selectedTask, comments }} />);
    expectDeletable();
  },
);

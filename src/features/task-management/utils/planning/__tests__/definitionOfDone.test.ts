import { confirmDefinitionOfDone, definitionOfDoneIssues } from '../definitionOfDone';

const columns = [
  { id: 1, status: 'todo' },
  { id: 2, status: 'inprogress' },
  { id: 3, status: 'review' },
  { id: 4, status: 'done' },
];

describe('definitionOfDoneIssues', () => {
  it('flags open sub-tasks and a skipped review step when moving into done', () => {
    const task = { productColumnId: 2, subtasks: [{ isCompleted: true }, { isCompleted: false }] };
    expect(definitionOfDoneIssues(task, 4, columns)).toEqual([
      { kind: 'openSubtasks', count: 1 },
      { kind: 'skippedReview' },
    ]);
  });

  it('uses sub-task counters when the list is not loaded', () => {
    expect(
      definitionOfDoneIssues({ productColumnId: 3, subtaskCount: 3, completedSubtaskCount: 1 }, 4, columns),
    ).toEqual([{ kind: 'openSubtasks', count: 2 }]);
  });

  it('has nothing to say for moves that do not close work or for workflows without review', () => {
    expect(definitionOfDoneIssues({ productColumnId: 1, subtaskCount: 2 }, 2, columns)).toEqual([]);
    expect(definitionOfDoneIssues({ productColumnId: 3, subtasks: [] }, 4, columns)).toEqual([]);
    expect(
      definitionOfDoneIssues(
        { productColumnId: 1 },
        4,
        columns.filter(column => column.status !== 'review'),
      ),
    ).toEqual([]);
  });
});

it('flags acceptance criteria that are not ticked yet', () => {
  const task = { productColumnId: 3, acceptanceCriteria: '- [x] Login works\n- [ ] Error message\n- Reset password' };
  expect(definitionOfDoneIssues(task, 4, columns)).toEqual([{ kind: 'openCriteria', count: 2 }]);
  expect(
    definitionOfDoneIssues({ productColumnId: 3, acceptanceCriteria: 'Free text without a list' }, 4, columns),
  ).toEqual([]);
});

describe('confirmDefinitionOfDone', () => {
  it('skips the dialog when the move meets the Definition of Done', async () => {
    const confirm = jest.fn();
    await expect(confirmDefinitionOfDone({ productColumnId: 3 }, 4, columns, 'tr', confirm)).resolves.toBe(true);
    expect(confirm).not.toHaveBeenCalled();
  });

  it('returns the user decision and lists every issue', async () => {
    const confirm = jest.fn().mockResolvedValue(false);
    await expect(
      confirmDefinitionOfDone({ productColumnId: 1, subtaskCount: 2 }, 4, columns, 'en', confirm),
    ).resolves.toBe(false);
    const { description, variant } = confirm.mock.calls[0][0];
    expect(variant).toBe('normal');
    expect(description).toContain('2 sub-tasks are still open.');
    expect(description).toContain('The review step was skipped.');
  });
});

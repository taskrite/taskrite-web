import type { ProductColumn, Task } from '../../../types';
import { confirmTaskMove } from '../confirmTaskMove';

const columns = [
  { id: 1, columnLabel: 'Doing', status: 'inprogress' },
  { id: 2, columnLabel: 'Full', status: 'review', wipLimit: 1 },
] as ProductColumn[];
const move = {
  task: { id: 5, productColumnId: 1 } as Task,
  targetColumnId: 2,
  columns,
  locale: 'en',
};

test('a move into a free column needs no question; the moved task itself does not count', async () => {
  const confirm = jest.fn();
  await expect(confirmTaskMove({ ...move, getColumnTasks: () => [{ id: 5 }], confirm })).resolves.toBe(true);
  expect(confirm).not.toHaveBeenCalled();
});

test.each([true, false])('a full column asks first and follows the answer (%s)', async answer => {
  const confirm = jest.fn(async () => answer);
  await expect(confirmTaskMove({ ...move, getColumnTasks: () => [{ id: 6 }], confirm })).resolves.toBe(answer);
  expect(confirm).toHaveBeenCalledTimes(1);
});

test('the move is dropped when the product changed while the question was open', async () => {
  let current = true;
  const confirm = jest.fn(async () => {
    current = false;
    return true;
  });
  await expect(
    confirmTaskMove({ ...move, getColumnTasks: () => [{ id: 6 }], confirm, isCurrent: () => current }),
  ).resolves.toBe(false);
});

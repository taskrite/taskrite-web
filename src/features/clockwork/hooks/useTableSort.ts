import React from 'react';

export type SortDirection = 1 | -1;
export type TableSort<Key extends string> = { key: Key; dir: SortDirection };

/** Sorting by one column. Choosing it again turns the order around; names start ascending, figures with the highest. */
export function useTableSort<Key extends string>(initialKey: Key | 'name', onSort: () => void) {
  const [sort, setSort] = React.useState<TableSort<Key | 'name'>>({ key: initialKey, dir: -1 });
  const sortBy = (key: Key | 'name') => {
    onSort();
    setSort(current =>
      current.key === key ? { key, dir: current.dir === 1 ? -1 : 1 } : { key, dir: key === 'name' ? 1 : -1 },
    );
  };
  return { sort, sortBy };
}

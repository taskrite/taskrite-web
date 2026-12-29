import React from 'react';

/**
 * State that belongs to one scope (person, product and permissions). In any other scope it reads as `empty` from the
 * very first render, so nothing of the previous product is shown while the new one loads. The setter always writes to
 * the scope it was created in. `empty` must be a stable value.
 */
export function useScopedState<T>(scope: string, empty: T) {
  const [snapshot, setSnapshot] = React.useState({ scope, value: empty });
  const setValue = React.useCallback((value: T) => setSnapshot({ scope, value }), [scope]);
  return [snapshot.scope === scope ? snapshot.value : empty, setValue] as const;
}

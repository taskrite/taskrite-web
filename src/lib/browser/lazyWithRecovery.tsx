import React from 'react';

const failedImports = new Set<() => void>();

// React.lazy caches rejected promises. Recreate only failed lazy identities on explicit retry.
export function retryFailedImports() {
  const reset = [...failedImports];
  failedImports.clear();
  reset.forEach(retry => retry());
}

// `any` props is the standard constraint for "any component": ComponentType<unknown> would reject every real one.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyWithRecovery<T extends React.ComponentType<any>>(
  loader: () => Promise<{ default: T }>,
): React.ComponentType<React.ComponentProps<T>> {
  const create = () =>
    React.lazy(async () => {
      try {
        return await loader();
      } catch (error) {
        failedImports.add(reset);
        throw error;
      }
    });
  let Component = create();
  const reset = () => {
    Component = create();
  };
  return function RecoverableLazy(props: React.ComponentProps<T>) {
    return React.createElement(Component as React.ComponentType<React.ComponentProps<T>>, props);
  };
}

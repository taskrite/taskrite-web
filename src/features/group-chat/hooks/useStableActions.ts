import { useRef, useState } from 'react';

type Actions = Record<string, (...args: never[]) => unknown>;

/**
 * An object whose methods keep their identity for the life of the component and call the handlers of the
 * latest render. Memoized children can take it as a prop without rendering again on every parent render.
 */
export function useStableActions<Handlers extends Actions>(handlers: Handlers): Handlers {
  const latest = useRef(handlers);
  latest.current = handlers;
  const [stable] = useState(
    () =>
      Object.fromEntries(
        Object.keys(handlers).map(name => [name, (...args: never[]) => latest.current[name](...args)]),
      ) as Handlers,
  );
  return stable;
}

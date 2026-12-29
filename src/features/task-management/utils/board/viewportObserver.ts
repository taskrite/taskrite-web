type Listener = { since: number; notify: (entry: IntersectionObserverEntry) => void };
type Group = { observer: IntersectionObserver; listeners: Map<Element, Listener> };
const groups = new WeakMap<object, Group>();

/** One native observer per board root. State remains local to each column. */
export function observeColumn(node: Element, notify: Listener['notify']) {
  const root = node.closest('[data-task-board-scroll]');
  const key = root ?? node.ownerDocument;
  let group = groups.get(key);
  if (!group) {
    const listeners = new Map<Element, Listener>();
    const observer = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          const listener = listeners.get(entry.target);
          if (listener && !(Number.isFinite(entry.time) && entry.time < listener.since)) listener.notify(entry);
        }
      },
      { root, rootMargin: '0px 600px', threshold: 0 },
    );
    group = { observer, listeners };
    groups.set(key, group);
  }
  const owner = group;
  const listener = { since: performance.now(), notify };
  owner.listeners.set(node, listener);
  owner.observer.observe(node);
  return () => {
    if (owner.listeners.get(node) !== listener) return;
    owner.listeners.delete(node);
    owner.observer.unobserve(node);
    if (!owner.listeners.size) {
      owner.observer.disconnect();
      groups.delete(key);
    }
  };
}

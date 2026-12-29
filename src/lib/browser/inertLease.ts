// Shared ownership prevents a closing dialog and authorization check from
// releasing each other's interaction lock (or leaving an obsolete lock behind).
const leases = new WeakMap<HTMLElement, { count: number; original: string | null }>();
export function acquireInert(element: HTMLElement) {
  const lease = leases.get(element) ?? { count: 0, original: element.getAttribute('inert') };
  lease.count++;
  leases.set(element, lease);
  element.setAttribute('inert', '');
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--lease.count > 0) return;
    if (lease.original === null) element.removeAttribute('inert');
    else element.setAttribute('inert', lease.original);
    leases.delete(element);
  };
}

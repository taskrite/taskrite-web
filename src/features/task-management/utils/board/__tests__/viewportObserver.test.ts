import { observeColumn } from '../viewportObserver';
const original = globalThis.IntersectionObserver;
const instances: FakeObserver[] = [];
class FakeObserver {
  nodes = new Set<Element>();
  disconnected = false;
  constructor(
    public callback: IntersectionObserverCallback,
    public options: IntersectionObserverInit,
  ) {
    instances.push(this);
  }
  observe(node: Element) {
    this.nodes.add(node);
  }
  unobserve(node: Element) {
    this.nodes.delete(node);
  }
  disconnect() {
    this.disconnected = true;
    this.nodes.clear();
  }
  emit(target: Element, time = performance.now() + 1) {
    this.callback([{ target, time, isIntersecting: true }] as IntersectionObserverEntry[], this as any);
  }
}
beforeEach(() => {
  instances.length = 0;
  globalThis.IntersectionObserver = FakeObserver as any;
});
afterEach(() => {
  globalThis.IntersectionObserver = original;
  document.body.replaceChildren();
});
test('one board observer routes all targets, isolates roots and releases its final subscription', () => {
  const root = document.createElement('div');
  root.dataset.taskBoardScroll = '';
  document.body.appendChild(root);
  const nodes = Array.from({ length: 100 }, () => root.appendChild(document.createElement('div'))),
    listeners = nodes.map(() => jest.fn());
  const releases = nodes.map((node, i) => observeColumn(node, listeners[i]));
  expect(instances).toHaveLength(1);
  expect(instances[0].nodes.size).toBe(100);
  expect(instances[0].options.root).toBe(root);
  expect(instances[0].options.rootMargin).toBe('0px 600px');
  instances[0].emit(nodes[42]);
  expect(listeners[42]).toHaveBeenCalledTimes(1);
  expect(listeners[0]).not.toHaveBeenCalled();
  releases[42]();
  instances[0].emit(nodes[42]);
  expect(listeners[42]).toHaveBeenCalledTimes(1);
  expect(instances[0].disconnected).toBe(false);
  const other = document.createElement('div');
  other.dataset.taskBoardScroll = '';
  document.body.appendChild(other);
  const releaseOther = observeColumn(other.appendChild(document.createElement('div')), jest.fn());
  expect(instances).toHaveLength(2);
  releases.forEach(release => release());
  expect(instances[0].disconnected).toBe(true);
  expect(instances[1].disconnected).toBe(false);
  releaseOther();
  expect(instances[1].disconnected).toBe(true);
  const again = observeColumn(nodes[0], listeners[0]);
  expect(instances).toHaveLength(3);
  again();
});
test('queued entries from an old subscription cannot update a newly observed target', () => {
  const root = document.createElement('div');
  root.dataset.taskBoardScroll = '';
  const node = root.appendChild(document.createElement('div')),
    keep = root.appendChild(document.createElement('div'));
  document.body.appendChild(root);
  const first = jest.fn(),
    next = jest.fn(),
    keepRelease = observeColumn(keep, jest.fn()),
    release = observeColumn(node, first);
  release();
  const again = observeColumn(node, next);
  instances[0].emit(node, -1);
  expect(next).not.toHaveBeenCalled();
  instances[0].emit(node);
  expect(next).toHaveBeenCalledTimes(1);
  expect(first).not.toHaveBeenCalled();
  again();
  keepRelease();
  instances[0].emit(node);
  expect(next).toHaveBeenCalledTimes(1);
});

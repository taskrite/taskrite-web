import { emojiPickerPosition, menuPosition, pointRect } from '../overlayPosition';

const originalSize = { width: window.innerWidth, height: window.innerHeight };
const resize = ({ width, height }: { width: number; height: number }) => {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: height });
};

beforeEach(() => resize({ width: 1000, height: 800 }));
afterAll(() => resize(originalSize));

test('the message menu stays inside the window', () => {
  expect(menuPosition({ x: 100, y: 100 })).toEqual({ x: 100, y: 100 });
  expect(menuPosition({ x: 2, y: 2 })).toEqual({ x: 12, y: 12 });
  expect(menuPosition({ x: 990, y: 790 })).toEqual({ x: 778, y: 620 });
});

test('the emoji picker opens below its anchor, or above it near the bottom', () => {
  expect(emojiPickerPosition(pointRect({ x: 50, y: 100 }))).toMatchObject({ top: 108, left: 50, maxHeight: 390 });
  expect(emojiPickerPosition(pointRect({ x: 990, y: 700 }))).toMatchObject({ top: 302, left: 668 });
});

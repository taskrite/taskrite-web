import { fitBoardColumnWidth } from '../boardColumnWidth';

test.each([
  // No measurement or no columns yet.
  [0, 4, 300],
  [1200, 0, 300],
  // Phones: the column follows the screen between the readable minimum and the phone maximum.
  [390, 4, 288],
  [320, 4, 268],
  [280, 4, 248],
  // Wider screens: columns share what is left beside the "add column" rail.
  [1440, 4, 320],
  [1300, 4, 289],
  [1000, 6, 248],
])('a %i px board with %i columns uses %i px columns', (viewportWidth, columnCount, expected) => {
  expect(fitBoardColumnWidth(viewportWidth, columnCount)).toBe(expected);
});

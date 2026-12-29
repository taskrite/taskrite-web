import { waitFor } from '@testing-library/react';
afterEach(() => {
  jest.resetModules();
  jest.dontMock('web-vitals');
});

test('bootstrap registers its callback for the five supported Web Vitals', async () => {
  const callback = jest.fn();
  expect(typeof callback).toBe('function');
  const names = ['getCLS', 'getFID', 'getFCP', 'getLCP', 'getTTFB'];
  const registrations = Object.fromEntries(names.map(name => [name, jest.fn()]));
  jest.doMock('web-vitals', () => registrations);
  const report = require('../reportWebVitals').default;
  report(callback);
  await waitFor(() => {
    for (const name of names) expect(registrations[name]).toHaveBeenCalledWith(callback);
  });
});

test('optional vitals import rejection is contained and does not create an unhandled rejection', async () => {
  jest.resetModules();
  jest.doMock('web-vitals', () => {
    throw new Error('optional chunk unavailable');
  });
  const report = require('../reportWebVitals').default;
  expect(() => report(jest.fn())).not.toThrow();
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
});

test('no callback avoids loading the measurement library', async () => {
  jest.resetModules();
  const factory = jest.fn(() => ({}));
  jest.doMock('web-vitals', factory);
  require('../reportWebVitals').default();
  await Promise.resolve();
  expect(factory).not.toHaveBeenCalled();
});

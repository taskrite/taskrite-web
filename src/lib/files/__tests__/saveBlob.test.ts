import { saveBlob } from '../saveBlob';

const { createObjectURL, revokeObjectURL } = URL;

afterEach(() => {
  Object.assign(URL, { createObjectURL, revokeObjectURL });
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test('downloads the file under its name and releases it only after the browser had time to read it', () => {
  jest.useFakeTimers();
  URL.createObjectURL = jest.fn(() => 'blob:file');
  URL.revokeObjectURL = jest.fn();
  const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

  saveBlob(new Blob(['content']), 'report.pdf');

  const link = click.mock.instances[0] as unknown as HTMLAnchorElement;
  expect(link.download).toBe('report.pdf');
  expect(link.getAttribute('href')).toBe('blob:file');
  expect(document.querySelector('a')).toBeNull();
  jest.advanceTimersByTime(30_000);
  expect(URL.revokeObjectURL).not.toHaveBeenCalled();
  jest.advanceTimersByTime(30_000);
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:file');
});

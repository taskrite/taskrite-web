import type { TimeEntry } from '../../types';
import {
  addMinutes,
  defaultFormData,
  duplicateFormData,
  formDataFrom,
  parseDurationInput,
  validateWorklogForm,
  worklogPayload,
} from '../worklogForm';

const t = (key: string) => key;
const entry: TimeEntry = {
  id: 5,
  project: 'Old project',
  task: 'Review',
  taskId: 9,
  category: 'testing',
  hours: 2,
  date: '2026-11-10T00:00:00',
  notes: 'Second round',
  developer: 'Ada',
  startTime: '13:00',
  endTime: '15:00',
};

it.each([
  ['1:30', 90],
  ['1.5', 90],
  ['1,5', 90],
  [' 2 ', 120],
  ['1:75', null],
  ['0:00', null],
  ['-1', null],
  ['abc', null],
  ['', null],
])('reads the duration %p as %p minutes', (text, minutes) => {
  expect(parseDurationInput(text)).toBe(minutes);
});

it('keeps the end of a worklog on the same day', () => {
  expect(addMinutes('09:15', 50)).toBe('10:05');
  expect(addMinutes('23:30', 90)).toBe('23:59');
});

it('names every problem of a form', () => {
  expect(validateWorklogForm({ ...defaultFormData(), task: ' ', date: '', endTime: '09:00' }, false, t)).toEqual({
    task: 'clockworkWave.taskRequired',
    product: 'clockworkWave.selectProduct',
    date: 'clockworkWave.dateRequired',
    duration: 'clockworkWave.endAfterStart',
  });
  expect(validateWorklogForm({ ...defaultFormData(), task: 'Review' }, true, t)).toEqual({});
});

it('duplicates the work for today at the default time', () => {
  const { date, startTime, endTime } = defaultFormData();
  expect(duplicateFormData(entry)).toEqual({ ...formDataFrom(entry), date, startTime, endTime });
});

it('keeps project and linked task of a changed worklog', () => {
  const product = { id: 1, name: 'Product 1' };
  const form = { ...formDataFrom(entry), taskId: null, task: ' Review ' };
  expect(worklogPayload(form, product, entry)).toMatchObject({
    productId: 1,
    project: 'Old project',
    taskId: 9,
    task: 'Review',
    hours: 2,
    date: '2026-11-10',
  });
  expect(worklogPayload(form, product, null)).toMatchObject({ project: 'Product 1', taskId: undefined });
});

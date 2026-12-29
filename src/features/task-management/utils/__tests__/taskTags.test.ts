import { normalizeTaskTags } from '../taskTags';

describe('normalizeTaskTags', () => {
  it('keeps string arrays', () => {
    expect(normalizeTaskTags(['qa', ' test '])).toEqual(['qa', 'test']);
  });

  it('parses the JSON array stored by the API', () => {
    expect(normalizeTaskTags('["qa","test"]')).toEqual(['qa', 'test']);
  });

  it('splits legacy comma-separated values', () => {
    expect(normalizeTaskTags('payments, mobile,')).toEqual(['payments', 'mobile']);
  });

  it('drops empty and duplicate tags', () => {
    expect(normalizeTaskTags(['QA', 'qa', '', null])).toEqual(['QA']);
  });

  it('returns an empty list for missing values', () => {
    expect(normalizeTaskTags(undefined)).toEqual([]);
    expect(normalizeTaskTags('')).toEqual([]);
    expect(normalizeTaskTags('[]')).toEqual([]);
  });
});

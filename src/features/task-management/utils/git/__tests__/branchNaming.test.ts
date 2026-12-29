import { buildDefaultBranchName, sanitizeBranchSegment, suggestTaskBranchName } from '../branchNaming';
import { registerProductKeys } from '@/lib/format/productKeys';

describe('branchNaming helpers', () => {
  it('sanitizes sprint names for branch segments', () => {
    expect(sanitizeBranchSegment('Sprint 42: Login Fix')).toBe('sprint-42-login-fix');
    expect(sanitizeBranchSegment('Çözüm & İyileştirme')).toBe('cozum-iyilestirme');
    expect(sanitizeBranchSegment('___')).toBe('');
  });

  it('builds default branch names from task sprint data', () => {
    expect(buildDefaultBranchName({ id: 12, sprintName: 'Sprint Alpha' })).toBe('sprint-alpha-12');
    expect(buildDefaultBranchName({ id: 13, sprints: [{ id: 1, name: 'Review Lane' }] })).toBe('review-lane-13');
  });

  it('falls back to current sprint and backlog', () => {
    expect(buildDefaultBranchName({ id: 14 }, 'Current Sprint')).toBe('current-sprint-14');
    expect(buildDefaultBranchName({ id: 15 })).toBe('backlog-15');
  });
});

describe('suggestTaskBranchName', () => {
  beforeEach(() => registerProductKeys([{ id: 3, name: 'Mobil' }], 3));

  it('starts with the visible task key and adds a slug of the title', () => {
    expect(suggestTaskBranchName({ id: 345, productId: 3, title: 'Fix login timeout' })).toBe(
      'mob-345-fix-login-timeout',
    );
  });

  it('transliterates Turkish letters including the dotless i', () => {
    expect(suggestTaskBranchName({ id: 7, productId: 3, title: 'Işık ayarı çalışmıyor' })).toBe(
      'mob-7-isik-ayari-calismiyor',
    );
  });

  it('cuts long titles on a word boundary', () => {
    const name = suggestTaskBranchName({
      id: 9,
      productId: 3,
      title: 'Add a much longer description of the work that should be shortened nicely',
    });
    expect(name.startsWith('mob-9-')).toBe(true);
    const slug = name.slice('mob-9-'.length);
    expect(slug.length).toBeLessThanOrEqual(48);
    expect(slug.endsWith('-')).toBe(false);
    expect('add-a-much-longer-description-of-the-work-that-should-be-shortened-nicely'.startsWith(slug)).toBe(true);
    expect('add-a-much-longer-description-of-the-work-that-should-be-shortened-nicely'.charAt(slug.length)).toBe('-');
  });

  it('falls back to the key alone when the title has no usable letters', () => {
    expect(suggestTaskBranchName({ id: 11, productId: 3, title: '!!!' })).toBe('mob-11');
  });
});

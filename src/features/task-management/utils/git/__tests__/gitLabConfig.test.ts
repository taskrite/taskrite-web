import {
  branchGitLabConfigs,
  shouldPromptForTaskBranch,
  getGitLabConfigKey,
  normalizeGitLabConfigs,
  selectGitLabConfigKey,
} from '../gitLabConfig';

describe('task branch admission', () => {
  const connected = {
    id: 7,
    productId: 42,
    baseUrl: 'https://gitlab.example.test',
    projectId: '42',
    isActive: true,
    hasToken: true,
  };
  it('requires a current-product active GitLab mapping with credentials', () => {
    expect(branchGitLabConfigs([connected], 42)).toEqual([connected]);
    for (const config of [
      { ...connected, productId: 99 },
      { ...connected, isActive: false },
      { ...connected, hasToken: false },
      { ...connected, hasToken: undefined },
      { ...connected, projectId: '' },
      { ...connected, provider: 'github' },
    ])
      expect(branchGitLabConfigs([config], 42)).toEqual([]);
    expect(branchGitLabConfigs([connected], null)).toEqual([]);
    expect(branchGitLabConfigs([], 42)).toEqual([]);
  });
  it.each(['inprogress', 'review'])(
    'never prompts for %s without a usable integration, regardless of preference',
    status => {
      for (const preference of [null, 'true', 'false'])
        expect(shouldPromptForTaskBranch(false, status, null, preference)).toBe(false);
    },
  );
  it('preserves connected branch prompts, cookie opt-out and existing branches', () => {
    expect(shouldPromptForTaskBranch(true, 'inprogress', null, null)).toBe(true);
    expect(shouldPromptForTaskBranch(true, 'review', '', 'true')).toBe(true);
    expect(shouldPromptForTaskBranch(true, 'inprogress', null, 'false')).toBe(false);
    expect(shouldPromptForTaskBranch(true, 'inprogress', 'existing-branch', null)).toBe(false);
    expect(shouldPromptForTaskBranch(true, 'todo', null, null)).toBe(false);
  });
});

describe('gitLabConfig helpers', () => {
  it('normalizes wrapped and pascal-case backend payloads', () => {
    const configs = normalizeGitLabConfigs(
      {
        configs: [
          {
            Id: 7,
            ProductId: 42,
            BaseUrl: ' https://gitlab.example.com ',
            ProjectName: ' CRM ',
            ProjectId: ' group/crm ',
            DefaultBranch: 'main',
            IsActive: true,
            HasToken: true,
          },
        ],
      },
      99,
    );

    expect(configs).toEqual([
      {
        id: 7,
        productId: 42,
        provider: undefined,
        baseUrl: 'https://gitlab.example.com',
        projectName: 'CRM',
        projectId: 'group/crm',
        defaultBranch: 'main',
        isActive: true,
        hasToken: true,
      },
    ]);
  });

  it('filters incomplete configs and falls back to current product id', () => {
    const configs = normalizeGitLabConfigs(
      [
        { baseUrl: 'https://gitlab.example.com', projectId: 'group/app' },
        { baseUrl: '', projectId: 'missing/base' },
        { baseUrl: 'https://gitlab.example.com', projectId: '' },
      ],
      55,
    );

    expect(configs).toHaveLength(1);
    expect(configs[0].productId).toBe(55);
  });

  it('builds stable keys and selects active fallbacks', () => {
    const configs = normalizeGitLabConfigs([
      { id: 1, baseUrl: 'https://gitlab.example.com', projectId: 'first', isActive: false },
      { baseUrl: 'https://gitlab.example.com', projectId: 'second', isActive: true },
    ]);

    expect(getGitLabConfigKey(configs[0])).toBe('1');
    expect(getGitLabConfigKey(configs[1])).toBe('https://gitlab.example.com::second');
    expect(selectGitLabConfigKey(configs, '1')).toBe('1');
    expect(selectGitLabConfigKey(configs, 'missing')).toBe('https://gitlab.example.com::second');
  });
});

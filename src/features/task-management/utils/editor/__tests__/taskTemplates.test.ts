import {
  applyTaskType,
  cleanAcceptanceCriteria,
  cleanTemplateDescription,
  TASK_TYPE_OUTLINES,
  taskTypeOutline,
} from '../taskTemplates';

describe('applyTaskType', () => {
  it('sets the type, starts a bug at high priority and fills the outline into an empty description', () => {
    const next = applyTaskType({ title: 'Login fails', productColumnId: 3, priority: 'low' }, 'bug', 'tr');
    expect(next).toMatchObject({ title: 'Login fails', productColumnId: 3, taskType: 'bug', priority: 'high' });
    expect(next.description).toBe(TASK_TYPE_OUTLINES.bug.tr);
    expect(next).not.toHaveProperty('acceptanceCriteria');
  });

  it('swaps an untouched outline when the type changes and keeps the priority for other types', () => {
    const bug = applyTaskType({ priority: 'low' }, 'bug', 'en');
    const story = applyTaskType(bug, 'story', 'en');
    expect(story.description).toBe(taskTypeOutline('story', 'en'));
    expect(applyTaskType({ priority: 'low' }, 'epic', 'en').priority).toBe('low');
  });

  it('keeps text the person wrote', () =>
    expect(applyTaskType({ description: 'Customer call notes' }, 'task', 'en').description).toBe(
      'Customer call notes',
    ));
});

describe('cleanAcceptanceCriteria', () => {
  it('drops unfilled checklist lines', () =>
    expect(cleanAcceptanceCriteria('- [ ] Works\n- [ ] \n- [x] Tested\n- [ ]')).toBe('- [ ] Works\n- [x] Tested'));
  it('returns null when there is nothing', () => expect(cleanAcceptanceCriteria(undefined)).toBeNull());
});

describe('cleanTemplateDescription', () => {
  it('leaves nothing of an outline nobody filled in', () => {
    for (const outline of Object.values(TASK_TYPE_OUTLINES)) {
      expect(cleanTemplateDescription(outline.en)).toBe('');
      expect(cleanTemplateDescription(outline.tr)).toBe('');
    }
  });

  it('keeps filled sections and drops empty steps, prompts and headings', () => {
    const filled = TASK_TYPE_OUTLINES.bug.en
      .replace('1. \n2. ', '1. Open login\n2. Submit')
      .replace('## Actual behaviour\n\n', '## Actual behaviour\nA 500 page\n');
    expect(cleanTemplateDescription(filled)).toBe(
      '## Steps to reproduce\n1. Open login\n2. Submit\n\n## Actual behaviour\nA 500 page',
    );
  });

  it("keeps the person's own text and headings", () =>
    expect(cleanTemplateDescription('## My notes\n\nPlain text\n1. ')).toBe('## My notes\n\nPlain text'));
});

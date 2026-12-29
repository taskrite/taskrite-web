import { localeFor } from '@/i18n';
import type { Task } from '../../types';
import type { TaskType } from '../planning/taskPlanning';

/**
 * Each work type starts the new-task description from an outline (headings with nothing under them yet).
 * Picking a type in the create form swaps the outline; text the person wrote is kept. Acceptance criteria are
 * added on the task itself after it is created.
 */
export const TASK_TYPE_CHOICES = ['bug', 'story', 'task', 'epic'] as const satisfies readonly TaskType[];

type Outline = { tr: string; en: string };

export const TASK_TYPE_OUTLINES: Record<TaskType, Outline> = {
  bug: {
    tr: '## Özet\n\n\n## Tekrar üretme adımları\n1. \n2. \n3. \n\n## Beklenen davranış\n\n\n## Gerçekleşen davranış\n\n\n## Ortam\n- Tarayıcı / cihaz: \n- Sürüm: \n\n## Etki\n',
    en: '## Summary\n\n\n## Steps to reproduce\n1. \n2. \n3. \n\n## Expected behaviour\n\n\n## Actual behaviour\n\n\n## Environment\n- Browser / device: \n- Version: \n\n## Impact\n',
  },
  story: {
    tr: '## Amaç\n\n\n## Kapsam\n- \n\n## Kapsam dışı\n- \n\n## Teknik notlar\n',
    en: '## Goal\n\n\n## Scope\n- \n\n## Out of scope\n- \n\n## Technical notes\n',
  },
  task: {
    tr: '## Ne yapılacak\n\n\n## Neden\n\n\n## Notlar\n',
    en: '## What to do\n\n\n## Why\n\n\n## Notes\n',
  },
  epic: {
    tr: '## Hedef\n\n\n## Kapsam\n\n\n## Başarı ölçütü\n',
    en: '## Goal\n\n\n## Scope\n\n\n## Success measure\n',
  },
};

const lang = (locale: string) => localeFor(locale.toLowerCase().startsWith('tr'));
const allOutlines = () => Object.values(TASK_TYPE_OUTLINES).flatMap(outline => [outline.tr, outline.en]);

/** The outline a new task of this type starts with. */
export const taskTypeOutline = (type: TaskType, locale: string) => TASK_TYPE_OUTLINES[type][lang(locale)];

/** Text the person has not written themself: empty, or exactly an outline (switching types). */
const replaceable = (value: string | null | undefined) => {
  const trimmed = (value ?? '').trim();
  return trimmed === '' || allOutlines().some(text => text.trim() === trimmed);
};

/**
 * Picks the work type in the create form. An untouched outline is swapped for the new type's; text the person
 * wrote is kept as it is. A bug starts at high priority. Title, column, sprint and assignee are never touched.
 */
export function applyTaskType(formData: Partial<Task>, type: TaskType, locale: string): Partial<Task> {
  return {
    ...formData,
    taskType: type,
    ...(type === 'bug' ? { priority: 'high' as const } : {}),
    description: replaceable(formData.description) ? taskTypeOutline(type, locale) : formData.description,
  };
}

const outlineLines = () => allOutlines().flatMap(text => text.split('\n'));
const outlineHeadings = new Set(
  outlineLines()
    .filter(line => line.startsWith('## '))
    .map(line => line.trim()),
);
// Outline lines that only hold a prompt: "- Browser / device: " and empty "- " bullets.
const isPromptLine = (line: string) =>
  /^\s*[-*]\s*$/.test(line) ||
  outlineLines().some(prompt => /^[-*]\s+.+:\s*$/.test(prompt) && prompt.trim() === line.trim());

/**
 * Drops what an unfilled outline leaves behind before a new task is saved: empty numbered steps ("3. "),
 * empty bullets, prompt lines nobody filled in, and outline headings with nothing under them. Text the person
 * wrote, including their own headings, is kept as it is.
 */
export function cleanTemplateDescription(value: string | null | undefined): string {
  const lines = (value ?? '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .filter(line => !/^\s*\d+\.\s*$/.test(line) && !isPromptLine(line));
  const kept: string[] = [];
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (outlineHeadings.has(line.trim())) {
      let next = index + 1;
      while (next < lines.length && lines[next].trim() === '') next += 1;
      if (next >= lines.length || lines[next].trimStart().startsWith('## ')) continue;
    }
    kept.push(line);
  }
  return kept
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Unfilled checklist lines ("- [ ] " with nothing after it) are dropped before saving. */
export function cleanAcceptanceCriteria(value: string | null | undefined): string | null {
  const lines = (value ?? '').split('\n').filter(line => !/^\s*[-*]\s*\[[ xX]?\]\s*$/.test(line));
  const cleaned = lines.join('\n').trim();
  return cleaned === '' ? null : cleaned;
}

import { useI18n } from '@/context/LanguageContext';
import type { Todo } from '../types';
import { deadlineDays } from '../utils/productivityModel';
import { formatDueDate, formatRelativeDate } from '../utils/todoPresentation';
import { CalendarIcon } from './TodoIcons';

function deadlineTone(todo: Todo, days: number | null) {
  if (todo.status === 'done' || days === null) return undefined;
  if (days < 0) return 'late';
  return days === 0 ? 'today' : undefined;
}

export function TodoDeadline({ todo, todayKey }: { todo: Todo; todayKey: string }) {
  const { t, locale } = useI18n();
  const days = deadlineDays(todo.dueDate, todayKey);
  const tone = deadlineTone(todo, days);
  const showsExactDate = todo.status === 'done' && days !== null;
  return (
    <span
      title={formatDueDate(todo.dueDate, locale)}
      className="todos-deadline"
      data-tone={tone}
      data-late={tone === 'late' || undefined}
    >
      <CalendarIcon />
      {showsExactDate ? formatDueDate(todo.dueDate, locale) : formatRelativeDate(todo.dueDate, t, todayKey)}
    </span>
  );
}

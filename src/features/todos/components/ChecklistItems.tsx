import { useI18n } from '@/context/LanguageContext';
import type { SubTodo } from '../types';
import { CheckIcon } from './TodoIcons';

export function ChecklistItems({
  items,
  busy,
  onToggle,
  onDelete,
}: {
  items: SubTodo[];
  busy: boolean;
  onToggle: (itemId: number, isCompleted: boolean) => void;
  onDelete: (itemId: number) => void;
}) {
  const { t } = useI18n();
  return (
    <ul className="todos-checklist">
      {items.map(item => (
        <li key={item.id}>
          <button
            type="button"
            disabled={busy}
            role="checkbox"
            aria-checked={item.isCompleted}
            aria-label={item.title}
            onClick={() => onToggle(item.id, !item.isCompleted)}
            className="todos-check"
          >
            {item.isCompleted && <CheckIcon />}
          </button>
          <span data-done={item.isCompleted || undefined}>{item.title}</span>
          <button
            type="button"
            className="todos-icon-ghost"
            disabled={busy}
            aria-label={t('todos.productivity.deleteItem')}
            onClick={() => onDelete(item.id)}
          >
            ×
          </button>
        </li>
      ))}
    </ul>
  );
}

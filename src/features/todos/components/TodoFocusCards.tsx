import { useI18n } from '@/context/LanguageContext';
import type { FocusCounts, FocusFilter } from '../utils/productivityModel';

const FOCUS_CARDS: Array<keyof FocusCounts> = ['all', 'today', 'overdue', 'upcoming', 'inProgress', 'completedToday'];

export function TodoFocusCards({
  counts,
  active,
  isLoading,
  hasError,
  onSelect,
}: {
  counts: FocusCounts;
  active: FocusFilter;
  isLoading: boolean;
  hasError: boolean;
  onSelect: (focus: FocusFilter) => void;
}) {
  const { t, locale } = useI18n();
  const countText = (count: number) => {
    if (isLoading) return '…';
    return hasError ? '—' : count.toLocaleString(locale);
  };
  return (
    <section className="todos-focus" aria-label={t('todos.productivity.focus')} aria-busy={isLoading}>
      {FOCUS_CARDS.map(focus => (
        <button
          key={focus}
          type="button"
          disabled={isLoading || hasError}
          aria-pressed={active === focus}
          onClick={() => onSelect(focus)}
          className="todos-focus-card"
          data-tone={focus}
          data-empty={!isLoading && !hasError && counts[focus] === 0 ? '' : undefined}
        >
          <span className="todos-focus-label">
            <span className="todos-focus-dot" aria-hidden="true" />
            {t(`todosRedesign.focus.${focus}`)}
          </span>
          <strong>{countText(counts[focus])}</strong>
          <span className="todos-focus-hint">{t(`todosRedesign.focusHint.${focus}`)}</span>
        </button>
      ))}
    </section>
  );
}

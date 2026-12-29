import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import type { BoardDrag } from '../hooks/useBoardDrag';
import type { Status, Todo } from '../types';
import type { MoveDirection } from '../utils/boardOrder';
import { priorityLabel, statusLabel, type ChecklistCounts } from '../utils/todoPresentation';
import { ChecklistProgress } from './ChecklistProgress';
import { TodoDeadline } from './TodoDeadline';

const VISIBLE_TAGS = 2;
const MOVE_KEYS: Partial<Record<string, MoveDirection>> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
};

export type TodoCardProps = {
  todo: Todo;
  todayKey: string;
  checklist: ChecklistCounts;
  drag: BoardDrag;
  isSelected: boolean;
  isPending: boolean;
  onSelect: (todoId: number) => void;
  onKeyboardMove: (todo: Todo, direction: MoveDirection) => void;
  onStatusChange: (todoId: number, status: Status) => void;
};

export function TodoCard({
  todo,
  todayKey,
  checklist,
  drag,
  isSelected,
  isPending,
  onSelect,
  onKeyboardMove,
  onStatusChange,
}: TodoCardProps) {
  const { t } = useI18n();
  const tags = todo.tags || [];
  const select = () => {
    if (!drag.isClickAfterDrag()) onSelect(todo.id);
  };
  const handleTitleKeyDown = (event: React.KeyboardEvent) => {
    const direction = event.altKey ? MOVE_KEYS[event.key] : undefined;
    if (!direction) return;
    event.preventDefault();
    onKeyboardMove(todo, direction);
  };

  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- pointer drag-and-drop between columns; the card's own controls change status from the keyboard.
    <article
      draggable
      aria-busy={isPending}
      onDragStart={event => {
        drag.start(todo.id);
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', String(todo.id));
      }}
      onDragOver={event => {
        event.preventDefault();
        event.stopPropagation();
        event.dataTransfer.dropEffect = 'move';
        drag.overCard(todo.status, todo.id);
      }}
      onDrop={event => {
        event.preventDefault();
        event.stopPropagation();
        drag.drop(todo.status, todo.id);
      }}
      onDragEnd={drag.end}
      onClick={select}
      className="todos-card group"
      data-selected={isSelected || undefined}
      data-dragging={drag.draggedId === todo.id || undefined}
      data-drop-before={(drag.overTodoId === todo.id && drag.draggedId !== todo.id) || undefined}
      data-done={todo.status === 'done' || undefined}
    >
      <div className="todos-card-top">
        <span
          className="todos-priority-mark"
          data-priority={todo.priority}
          title={priorityLabel(todo.priority, t)}
          aria-hidden="true"
        />
        <h4>
          <button
            type="button"
            className="todos-card-title"
            data-todo-detail-trigger={todo.id}
            title={todo.title}
            aria-label={`${todo.title}. ${statusLabel(todo.status, t)}`}
            onClick={event => {
              event.stopPropagation();
              select();
            }}
            onKeyDown={handleTitleKeyDown}
          >
            {todo.title}
          </button>
        </h4>
      </div>
      {todo.description ? <p className="todos-card-desc">{todo.description}</p> : null}
      <ChecklistProgress counts={checklist} />
      <div className="todos-card-meta">
        {todo.dueDate ? <TodoDeadline todo={todo} todayKey={todayKey} /> : null}
        {tags.slice(0, VISIBLE_TAGS).map(tag => (
          <span key={tag} className="todos-tag">
            #{tag}
          </span>
        ))}
        {tags.length > VISIBLE_TAGS ? <span className="todos-tag">+{tags.length - VISIBLE_TAGS}</span> : null}
        {todo.status !== 'done' ? (
          <button
            type="button"
            className="todos-card-action"
            disabled={isPending}
            onClick={event => {
              event.stopPropagation();
              onStatusChange(todo.id, todo.status === 'todo' ? 'in-progress' : 'done');
            }}
          >
            {todo.status === 'todo' ? t('todos.enterprise.start') : t('todos.enterprise.complete')}
          </button>
        ) : null}
      </div>
    </article>
  );
}

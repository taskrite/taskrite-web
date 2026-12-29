import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import type { BoardDrag } from '../hooks/useBoardDrag';
import type { QuickCreate } from '../hooks/useTodoCreation';
import type { Status, SubTodo, Todo } from '../types';
import { keyboardMoveTarget, type MoveDirection, type TodosByStatus } from '../utils/boardOrder';
import { deadlineDays } from '../utils/productivityModel';
import { countChecklist, STATUS_ORDER, statusLabel } from '../utils/todoPresentation';
import { QuickCreateForm } from './QuickCreateForm';
import { TodoCard } from './TodoCard';
import { PlusIcon } from './TodoIcons';

const DUE_SOON_DAYS = 3;
const SKELETON_CARDS = 4;

type TodoBoardProps = {
  columns: TodosByStatus;
  limits: Record<Status, number>;
  isLoading: boolean;
  todayKey: string;
  selectedId: number | null;
  pendingIds: Set<number>;
  itemsByTodo: Record<number, SubTodo[]>;
  drag: BoardDrag;
  quickCreate: QuickCreate;
  onSelect: (todoId: number) => void;
  onMove: (todoId: number, status: Status, beforeTodoId: number | null) => void;
  onStatusChange: (todoId: number, status: Status) => void;
  onShowMore: (status: Status) => void;
};

export function TodoBoard(props: TodoBoardProps) {
  const { t } = useI18n();
  return (
    <div className="todos-board-scroll" tabIndex={0} role="region" aria-label={t('todos.headerMode')}>
      <div className="todos-board">
        {STATUS_ORDER.map(status => (
          <BoardColumn key={status} {...props} status={status} />
        ))}
      </div>
    </div>
  );
}

function BoardColumn({
  status,
  columns,
  limits,
  isLoading,
  todayKey,
  selectedId,
  pendingIds,
  itemsByTodo,
  drag,
  quickCreate,
  onSelect,
  onMove,
  onStatusChange,
  onShowMore,
}: TodoBoardProps & { status: Status }) {
  const { t, locale } = useI18n();
  const todos = columns[status];
  const limit = limits[status];
  const dueSoon = todos.filter(todo => {
    const days = deadlineDays(todo.dueDate, todayKey);
    return todo.status !== 'done' && days !== null && days >= 0 && days <= DUE_SOON_DAYS;
  }).length;
  const moveWithKeyboard = (todo: Todo, direction: MoveDirection) => {
    const target = keyboardMoveTarget(columns, todo, direction);
    if (target) onMove(todo.id, target.status, target.beforeTodoId);
  };

  const renderCards = () => {
    if (isLoading) {
      return Array.from({ length: SKELETON_CARDS }, (_, index) => (
        <div key={index} className="todos-card todos-card-skeleton animate-pulse" aria-hidden="true" />
      ));
    }
    if (!todos.length) return <p className="todos-column-empty">{t('todosWave.emptyColumn')}</p>;
    return todos
      .slice(0, limit)
      .map(todo => (
        <TodoCard
          key={todo.id}
          todo={todo}
          todayKey={todayKey}
          checklist={countChecklist(todo, itemsByTodo[todo.id])}
          drag={drag}
          isSelected={selectedId === todo.id}
          isPending={pendingIds.has(todo.id)}
          onSelect={onSelect}
          onKeyboardMove={moveWithKeyboard}
          onStatusChange={onStatusChange}
        />
      ));
  };

  return (
    <div
      onDragOver={event => {
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
        drag.overColumn(status);
      }}
      onDragLeave={event => {
        if (!event.currentTarget.contains(event.relatedTarget as Node)) drag.leaveColumn();
      }}
      onDrop={event => {
        event.preventDefault();
        drag.drop(status, null);
      }}
      className="todos-column rounded-md"
      data-drop-target={drag.overStatus === status || undefined}
    >
      <div className="todos-column-head">
        <span className="todos-status-dot" data-status={status} aria-hidden="true" />
        <h3>{statusLabel(status, t)}</h3>
        <span className="todos-column-count">{todos.length.toLocaleString(locale)}</span>
        {dueSoon > 0 && <span className="todos-column-note">{`${dueSoon} ${t('todos.enterprise.dueSoon')}`}</span>}
        <button
          type="button"
          className="todos-icon-ghost todos-column-add"
          aria-label={t('todosRedesign.board.addTo', { status: statusLabel(status, t) })}
          onClick={() => quickCreate.start(status)}
        >
          <PlusIcon />
        </button>
      </div>

      <div className="todos-column-list">
        {renderCards()}
        {todos.length > limit && (
          <button type="button" className="todos-show-more" onClick={() => onShowMore(status)}>
            {t('todosWave.showMore', { shown: limit, total: todos.length })}
          </button>
        )}
      </div>
      <div className="todos-column-create">
        <QuickCreateForm status={status} quickCreate={quickCreate} />
      </div>
    </div>
  );
}

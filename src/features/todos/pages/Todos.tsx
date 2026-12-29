import React from 'react';
import EnterpriseState from '@/components/feedback/EnterpriseState';
import { PageHeader } from '@/components/layout/EnterpriseShell';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { WorkspaceButton } from '@/components/ui/WorkspaceUI';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/context/LanguageContext';
import { useProduct } from '@/context/ProductContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { deleteTodoById, removeTodo } from '@/features/todos';
import { useWorkspaceAsyncScope } from '@/hooks/useAsyncScope';
import { useScopeTrail } from '@/hooks/useScopeTrail';
import { WORKSPACE_AUTHORIZATION_CHANGED_EVENT } from '@/lib/auth/workspaceAuthorizationEvents';
import { IncompleteChecklistDialog } from '../components/IncompleteChecklistDialog';
import { TodoBoard } from '../components/TodoBoard';
import { TodoDetailPanel } from '../components/TodoDetailPanel';
import { TodoEditorDialog } from '../components/TodoEditorDialog';
import { TodoFilterPanel } from '../components/TodoFilterPanel';
import { TodoFocusCards } from '../components/TodoFocusCards';
import { LockIcon } from '../components/TodoIcons';
import { TodoTable } from '../components/TodoTable';
import { TodoToolbar } from '../components/TodoToolbar';
import { useBoardDrag } from '../hooks/useBoardDrag';
import { useBoardOrder } from '../hooks/useBoardOrder';
import { useChecklistPrefetch } from '../hooks/useChecklistPrefetch';
import { useOpenSurfaces } from '../hooks/useOpenSurfaces';
import { useTodayKey } from '../hooks/useTodayKey';
import { useTodoAccess } from '../hooks/useTodoAccess';
import { useTodoChecklists } from '../hooks/useTodoChecklists';
import { useQuickCreate, useTodoCreation } from '../hooks/useTodoCreation';
import { useTodoDeepLink } from '../hooks/useTodoDeepLink';
import { useTodoEditor } from '../hooks/useTodoEditor';
import { useTodoFilters } from '../hooks/useTodoFilters';
import { useTodoList } from '../hooks/useTodoList';
import { useTodoRealtime } from '../hooks/useTodoRealtime';
import { useTodoSelection } from '../hooks/useTodoSelection';
import { useTodoStatus } from '../hooks/useTodoStatus';
import { useTodoViewMode } from '../hooks/useTodoViewMode';
import { useVisibleTodos } from '../hooks/useVisibleTodos';
import { countByFocus, type FocusCounts, type TodoSort } from '../utils/productivityModel';
import { formatAbsoluteDate } from '../utils/todoPresentation';
import './Todos.css';
import '@/styles/EnterpriseWorkspace.css';

function TodosWorkspace({ identity }: { identity: string }) {
  const { theme } = useTheme();
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const workspaceRef = React.useRef<HTMLDivElement>(null);
  const todayKey = useTodayKey();
  const [viewMode, setViewMode] = useTodoViewMode();

  const access = useTodoAccess(identity);
  const surfaces = useOpenSurfaces();
  const { open, show, deselect, closeAll } = surfaces;
  const checklists = useTodoChecklists(access);
  const { reset: resetChecklists } = checklists;
  const clearPrivateData = React.useCallback(() => {
    resetChecklists();
    closeAll();
  }, [resetChecklists, closeAll]);
  const list = useTodoList({ access, userId: user?.userId, onAccessDenied: clearPrivateData });
  const { todos, isLoading, loadError, loadDenied, loadTodos } = list;

  const view = useTodoFilters(todos, todayKey, locale);
  const { filters, filteredTodos, changeFilters } = view;
  const { columns, placeTodo, resetOrder } = useBoardOrder(todos, filteredTodos);
  const visible = useVisibleTodos({ viewMode, filteredTodos, columns, filters: view.applied });

  const selection = useTodoSelection({ todos, access, surfaces, checklists, workspaceRef });
  const { selectedTodo } = selection;
  const selectTodo = React.useCallback((todoId: number) => show({ selectedId: todoId }), [show]);
  useTodoDeepLink({ todos, isReady: !isLoading && !loadError, onOpen: selectTodo });
  useChecklistPrefetch({ access, checklists, displayedTodos: visible.displayedTodos, isLoading });
  useTodoRealtime({ access, userId: user?.userId, list, checklists, onDeleted: deselect });

  const { pendingIds, changeStatus, moveTodo, undoLastMove } = useTodoStatus({
    access,
    list,
    checklists,
    surfaces,
    placeTodo,
  });
  const drag = useBoardDrag(moveTodo);
  const creation = { access, list, surfaces, isHidden: view.isHidden };
  const quickCreate = useQuickCreate(creation);
  const create = useTodoCreation({ ...creation, setItems: checklists.setItems });
  const editor = useTodoEditor({ access, list, surfaces, create });

  const allTags = React.useMemo(
    () => Array.from(new Set(todos.flatMap(todo => todo.tags || []))).sort((a, b) => a.localeCompare(b)),
    [todos],
  );
  const focusCounts = React.useMemo(() => countByFocus(todos, todayKey), [todos, todayKey]);
  const pendingDelete = todos.find(todo => todo.id === open.pendingDeleteId);

  const changeSort = (sortBy: TodoSort) => {
    resetOrder();
    changeFilters({ sortBy });
  };

  /** Errors reach the confirmation dialog, which stays open and shows them. */
  const deleteTodo = async (todoId: number) => {
    if (!list.beginWrite(todoId)) throw new Error('Todo update in progress');
    const isCurrent = access.capture();
    try {
      await deleteTodoById(todoId);
      if (!isCurrent()) return;
      list.noteChange();
      list.setTodos(prev => removeTodo(prev, todoId));
      show({ pendingDeleteId: null, editor: null });
      deselect(todoId);
      requestAnimationFrame(() => {
        if (isCurrent()) workspaceRef.current?.querySelector<HTMLInputElement>('input[type="search"]')?.focus();
      });
    } finally {
      list.endWrite(todoId);
    }
  };

  const renderDetailPanel = () => {
    if (!selectedTodo) return null;
    const { id } = selectedTodo;
    const addDraftItem = async () => {
      if (await checklists.addItem(id, selection.itemDraft)) selection.setItemDraft('');
    };
    return (
      <TodoDetailPanel
        todo={selectedTodo}
        todayKey={todayKey}
        titleRef={selection.titleRef}
        activeTab={selection.activeTab}
        items={checklists.itemsByTodo[id]}
        checklist={{
          loading: checklists.loading,
          busy: checklists.saving,
          failed: checklists.failed,
          draft: selection.itemDraft,
          onDraftChange: selection.setItemDraft,
          onAdd: () => void addDraftItem(),
          onToggle: (itemId, isCompleted) => void checklists.toggleItem(id, itemId, isCompleted),
          onDelete: itemId => void checklists.deleteItem(id, itemId),
          onRetry: () => void checklists.load(id, true),
        }}
        isPending={pendingIds.has(id)}
        closesOnEscape={!open.editor}
        onTabChange={selection.setActiveTab}
        onStatusChange={status => void changeStatus(id, status)}
        onClose={() => selection.close(id)}
        onEdit={() => editor.openEdit(id)}
        onDelete={() => show({ pendingDeleteId: id })}
      />
    );
  };

  const renderEditor = () => {
    const { target, editedTodo } = editor;
    if (!target) return null;
    const editedId = target.mode === 'edit' ? target.id : null;
    // Checklist state is only kept for the task that is open in the detail panel.
    const editsSelection = editedId !== null && selectedTodo?.id === editedId;
    return (
      <TodoEditorDialog
        key={editedId === null ? 'create' : `edit-${editedId}`}
        mode={target.mode}
        open
        theme={theme}
        t={t}
        initial={editor.initialValues}
        knownTags={allTags}
        busy={editor.busy}
        error={editor.error}
        meta={
          editedTodo && t('todosRedesign.editor.meta', { created: formatAbsoluteDate(editedTodo.createdAt, locale) })
        }
        checklist={
          editsSelection
            ? {
                items: checklists.itemsByTodo[editedId] ?? [],
                loading: checklists.loading,
                busy: checklists.saving,
                failed: checklists.failed,
                onToggle: (itemId, isCompleted) => void checklists.toggleItem(editedId, itemId, isCompleted),
                onDelete: itemId => void checklists.deleteItem(editedId, itemId),
                onAdd: title => checklists.addItem(editedId, title),
                onRetry: () => void checklists.load(editedId, true),
              }
            : undefined
        }
        onClose={() => show({ editor: null })}
        onSubmit={(values, itemTitles) => {
          if (editedId === null) void editor.submitCreate(values, itemTitles);
          else void editor.submitEdit(values);
        }}
        onDelete={editedId === null ? undefined : () => show({ editor: null, pendingDeleteId: editedId })}
      />
    );
  };

  return (
    <div ref={workspaceRef} className={`todos-workspace h-full overflow-y-auto ${getWorkspaceStyles(theme).pageBg}`}>
      <div className="w-full px-4 py-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4">
          <TodosHeader
            counts={isLoading || loadError ? null : focusCounts}
            canCreate={!loadDenied}
            onCreate={editor.openCreate}
          />
          <TodoFocusCards
            counts={focusCounts}
            active={filters.focus}
            isLoading={isLoading}
            hasError={loadError}
            onSelect={focus => changeFilters({ focus, status: 'all' })}
          />
          {open.undoMove ? (
            <UndoNotice onUndo={() => void undoLastMove()} onDismiss={() => show({ undoMove: null })} />
          ) : null}
          {loadError && (
            <EnterpriseState
              compact
              variant="error"
              title={t(loadDenied ? 'todosWave.accessDenied' : 'todos.productivity.loadError')}
              actions={
                <WorkspaceButton type="button" theme={theme} onClick={() => void loadTodos()}>
                  {t('todos.productivity.retry')}
                </WorkspaceButton>
              }
            />
          )}

          {isLoading && (
            <p className="sr-only" role="status">
              {t('todosWave.loading')}
            </p>
          )}
          {!loadError && (
            <div className="todos-layout">
              <section className="todos-surface" aria-busy={isLoading}>
                <TodoToolbar
                  viewMode={viewMode}
                  search={filters.search}
                  sortBy={filters.sortBy}
                  filtersOpen={open.filtersOpen}
                  activeFilterCount={view.panelFilterCount}
                  onViewModeChange={setViewMode}
                  onSearchChange={search => changeFilters({ search })}
                  onSortChange={changeSort}
                  onToggleFilters={surfaces.toggleFilters}
                />
                {open.filtersOpen && <TodoFilterPanel filters={filters} allTags={allTags} onChange={changeFilters} />}
                <div className="todos-result-row">
                  <span role="status">
                    {!isLoading &&
                      t('todosRedesign.results', {
                        visible: filteredTodos.length.toLocaleString(locale),
                        total: todos.length.toLocaleString(locale),
                      })}
                  </span>
                  {view.isCustomized && (
                    <button
                      type="button"
                      className="todos-link"
                      onClick={() => {
                        view.clearFilters();
                        resetOrder();
                      }}
                    >
                      {t('todos.clearFilters')}
                    </button>
                  )}
                </div>
                {!isLoading && filteredTodos.length === 0 ? (
                  <p className="todos-empty">
                    {t(view.isCustomized ? 'todos.productivity.noResults' : 'todosWave.emptyWorkspace')}
                  </p>
                ) : null}
                {viewMode === 'board' ? (
                  <TodoBoard
                    columns={columns}
                    limits={visible.boardLimits}
                    isLoading={isLoading}
                    todayKey={todayKey}
                    selectedId={selectedTodo?.id ?? null}
                    pendingIds={pendingIds}
                    itemsByTodo={checklists.itemsByTodo}
                    drag={drag}
                    quickCreate={quickCreate}
                    onSelect={selectTodo}
                    onMove={moveTodo}
                    onStatusChange={changeStatus}
                    onShowMore={visible.showMoreCards}
                  />
                ) : (
                  <TodoTable
                    todos={filteredTodos}
                    limit={visible.listLimit}
                    isLoading={isLoading}
                    sortBy={filters.sortBy}
                    todayKey={todayKey}
                    selectedId={selectedTodo?.id ?? null}
                    itemsByTodo={checklists.itemsByTodo}
                    onSort={changeSort}
                    onSelect={selectTodo}
                    onShowMore={visible.showMoreRows}
                  />
                )}
              </section>
              {renderDetailPanel()}
            </div>
          )}

          {renderEditor()}
          {pendingDelete && (
            <ConfirmationDialog
              open
              theme={theme}
              title={t('todos.productivity.deleteTask')}
              description={t('todosWave.deleteDescription')}
              objectName={pendingDelete.title}
              confirmLabel={t('todos.detail.delete')}
              onCancel={() => show({ pendingDeleteId: null })}
              onConfirm={() => deleteTodo(pendingDelete.id)}
            />
          )}
          {open.pendingCompletion ? (
            <IncompleteChecklistDialog
              completion={open.pendingCompletion}
              onCancel={() => show({ pendingCompletion: null })}
              onConfirm={() => {
                const { todoId } = open.pendingCompletion!;
                show({ pendingCompletion: null });
                void changeStatus(todoId, 'done', { confirmed: true });
              }}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}

function TodosHeader({
  counts,
  canCreate,
  onCreate,
}: {
  /** Null while the counts are not known. */
  counts: FocusCounts | null;
  canCreate: boolean;
  onCreate: () => void;
}) {
  const { theme } = useTheme();
  const { t } = useI18n();
  const scopeCrumbs = useScopeTrail(t('todos.breadcrumbWorkspace'), false);
  const summary = () => {
    if (!counts) return '';
    return counts.overdue || counts.today
      ? t('todosRedesign.summary', { overdue: counts.overdue, today: counts.today })
      : t('todosRedesign.summaryClear');
  };
  return (
    <PageHeader
      theme={theme}
      flush
      title={t('todos.header')}
      description={[summary(), t('todosRedesign.summaryScope')].filter(Boolean).join(' ')}
      breadcrumb={[...scopeCrumbs, t('todos.header')]}
      meta={
        <span className="todos-private-pill">
          <LockIcon />
          {t('todosRedesign.privateBadge')}
        </span>
      }
      actions={
        <WorkspaceButton type="button" theme={theme} variant="primary" disabled={!canCreate} onClick={onCreate}>
          <span aria-hidden="true">+</span>
          {t('todos.enterprise.newTask')}
        </WorkspaceButton>
      }
    />
  );
}

function UndoNotice({ onUndo, onDismiss }: { onUndo: () => void; onDismiss: () => void }) {
  const { t } = useI18n();
  return (
    <div role="status" className="todos-undo">
      {t('todos.productivity.moveSuccess')}
      <div className="flex gap-3">
        <button type="button" className="todos-link" onClick={onUndo}>
          {t('todos.productivity.undo')}
        </button>
        <button type="button" className="todos-icon-ghost" aria-label={t('todos.detail.close')} onClick={onDismiss}>
          ×
        </button>
      </div>
    </div>
  );
}

export default function Todos() {
  const { currentProductId } = useProduct();
  const workspace = useWorkspaceAsyncScope();
  const [authorizationRevision, setAuthorizationRevision] = React.useState(0);
  React.useEffect(() => {
    const invalidate = (event: Event) => {
      const productId = (event as CustomEvent<{ productId?: number }>).detail?.productId;
      if (productId === undefined || productId === currentProductId) setAuthorizationRevision(value => value + 1);
    };
    window.addEventListener(WORKSPACE_AUTHORIZATION_CHANGED_EVENT, invalidate);
    return () => window.removeEventListener(WORKSPACE_AUTHORIZATION_CHANGED_EVENT, invalidate);
  }, [currentProductId]);
  // A new identity remounts the workspace, so nothing from the previous user, product or permission set survives.
  const identity = `${workspace.key}:${authorizationRevision}`;
  return <TodosWorkspace key={identity} identity={identity} />;
}

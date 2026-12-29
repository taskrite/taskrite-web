import React from 'react';
import clsx from 'clsx';
import { useLocation, useNavigate } from 'react-router-dom';
import RequestErrorNotice from '@/components/feedback/RequestErrorNotice';
import { PageHeader, PageTabs } from '@/components/layout/EnterpriseShell';
import { WorkspaceButton } from '@/components/ui/WorkspaceUI';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import { useProduct } from '@/context/ProductContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { useDebounce } from '@/hooks/useDebounce';
import { getDateLocale } from '@/lib/format/localeFormatting';
import { ClockworkExportMenu } from '../components/ClockworkExportMenu';
import { ClockworkFilterToolbar } from '../components/ClockworkFilters';
import { CellDetailModal } from '../components/CellDetailModal';
import { DeleteWorklogDialog } from '../components/DeleteWorklogDialog';
import { EntryDetailModal } from '../components/EntryDetailModal';
import { MyTimeWorkspace } from '../components/MyTimeWorkspace';
import { TeamInsightsWorkspace } from '../components/TeamInsightsWorkspace';
import { TimeEntryModal } from '../components/TimeEntryModal';
import { TimesheetsWorkspace } from '../components/TimesheetsWorkspace';
import { useClockworkExport } from '../hooks/useClockworkExport';
import { useClockworkFilters } from '../hooks/useClockworkFilters';
import { useClockworkScope } from '../hooks/useClockworkScope';
import { useClockworkTab } from '../hooks/useClockworkTab';
import { useClockworkTasks } from '../hooks/useClockworkTasks';
import { useClockworkTimer } from '../hooks/useClockworkTimer';
import { usePeriodComparison } from '../hooks/usePeriodComparison';
import { useProductMembers } from '../hooks/useProductMembers';
import { useTimeEntries } from '../hooks/useTimeEntries';
import { useTimesheet } from '../hooks/useTimesheet';
import { useWorklogDialogs } from '../hooks/useWorklogDialogs';
import { useWorklogMutations } from '../hooks/useWorklogMutations';
import type { ClockworkTab, FormatDate, WorkCategory } from '../types';
import { formatElapsedTimer, formatPickerDate, formatWorkDate, getTodayLocalDate } from '../utils/dateTime';
import {
  buildContinuousTrend,
  buildDailyWorklogGroups,
  buildTeamAnalytics,
  filterClockworkEntries,
  isTimesheetMember,
} from '../utils/model';
import { buildClockworkCategories } from '../utils/presentation';
import {
  entriesOn,
  limitDayGroups,
  periodTotals,
  recentTaskChoices,
  recentTaskTitles,
  sumBillableHours,
  sumHours,
} from '../utils/summary';
import { defaultFormData } from '../utils/worklogForm';
import './Clockwork.css';
import '@/styles/EnterpriseWorkspace.css';

/** Worklogs shown at first, and added by each "show more". */
const WORKLOG_BATCH = 40;

const Clockwork: React.FC = () => {
  const { theme } = useTheme();
  const workspace = React.useMemo(() => getWorkspaceStyles(theme), [theme]);
  const { t, locale } = useI18n();
  const { addNotification } = useNotification();
  const { currentProduct, currentProductId, currentAccountId } = useProduct();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const productId = currentProductId ? Number(currentProductId) : null;
  const categories = React.useMemo(() => buildClockworkCategories(t), [t]);

  const { activeTab, switchTab } = useClockworkTab();
  const { scope, guard } = useClockworkScope(user?.userId, currentAccountId, currentProductId);
  const dialogs = useWorklogDialogs(scope, user?.userId);
  const { closeAll } = dialogs;
  const [exportMenuOpen, setExportMenuOpen] = React.useState(false);
  const timer = useClockworkTimer(user?.userId, t);

  const { filters, setFilter, selectedUserId, period, week, weekDays, ...filterActions } = useClockworkFilters(
    locale,
    currentProductId,
  );
  const debouncedSearch = useDebounce(filters.search, 200);
  const fetchPeriod = activeTab === 'timesheets' ? week : period;

  const closeOnDenial = React.useCallback(() => {
    closeAll();
    setExportMenuOpen(false);
  }, [closeAll]);
  const {
    entries,
    loading,
    failure: entriesFailure,
    refresh,
  } = useTimeEntries({
    scope,
    guard,
    productId: currentProductId,
    period: fetchPeriod,
    userId: selectedUserId,
    onDenied: closeOnDenial,
  });
  const entryFilter = React.useMemo(
    () => ({
      search: debouncedSearch,
      category: filters.category,
      userId: selectedUserId,
      project: filters.project,
    }),
    [debouncedSearch, filters.category, filters.project, selectedUserId],
  );
  const previous = usePeriodComparison(
    {
      scope,
      productId: currentProductId,
      period: fetchPeriod,
      userId: selectedUserId,
      enabled: activeTab !== 'timesheets',
    },
    entryFilter,
  );
  const { members, failure: memberFailure, retry: retryMembers } = useProductMembers(scope, currentProductId);

  const visibleEntries = React.useMemo(
    () =>
      filterClockworkEntries(entries, { ...entryFilter, members: activeTab === 'timesheets' ? members : undefined }),
    [activeTab, entries, entryFilter, members],
  );
  const visibleTotals = React.useMemo(() => periodTotals(visibleEntries), [visibleEntries]);
  const todayKey = getTodayLocalDate();

  const [worklogLimit, setWorklogLimit] = React.useState(WORKLOG_BATCH);
  React.useLayoutEffect(
    () => setWorklogLimit(WORKLOG_BATCH),
    [activeTab, debouncedSearch, fetchPeriod, filters.category, filters.project, filters.userId, scope],
  );
  const displayedGroups = React.useMemo(
    () => (activeTab === 'my-time' ? limitDayGroups(buildDailyWorklogGroups(visibleEntries), worklogLimit) : []),
    [activeTab, visibleEntries, worklogLimit],
  );

  const timesheet = useTimesheet({
    enabled: activeTab === 'timesheets',
    entries: visibleEntries,
    weekDays,
    members,
    userId: selectedUserId,
    search: debouncedSearch,
  });
  const analytics = React.useMemo(
    () => (activeTab === 'team' ? buildTeamAnalytics(visibleEntries) : null),
    [activeTab, visibleEntries],
  );
  const trendPoints = React.useMemo(
    () => (activeTab === 'team' ? buildContinuousTrend(visibleEntries, fetchPeriod.start, fetchPeriod.end) : []),
    [activeTab, fetchPeriod, visibleEntries],
  );

  // Task details are only loaded for the worklogs that show them.
  const { detailEntry, selectedCell } = dialogs;
  const shownEntries = [
    ...displayedGroups.flatMap(group => group.entries),
    ...(detailEntry ? [detailEntry] : []),
    ...(selectedCell?.entries ?? []),
  ];
  const tasks = useClockworkTasks(
    shownEntries.map(entry => entry.taskId ?? 0),
    currentProductId,
    scope,
  );

  const projectOptions = React.useMemo(
    () => Array.from(new Set(entries.map(entry => entry.project).filter(Boolean))).sort(),
    [entries],
  );
  const recentTasks = React.useMemo(() => recentTaskTitles(entries), [entries]);
  const recentChoices = React.useMemo(() => recentTaskChoices(entries, user?.userId), [entries, user?.userId]);

  const getCategoryLabel = (category: WorkCategory) =>
    categories.find(item => item.value === category)?.label || category;
  const formatDate: FormatDate = (value, options) => formatWorkDate(value, getDateLocale(locale), options);
  const rangeLabel = `${formatDate(fetchPeriod.start)} - ${formatDate(fetchPeriod.end, { month: 'short', day: 'numeric', year: 'numeric' })}`;

  const { saving, deleting, submitForm, confirmDelete } = useWorklogMutations({
    scope,
    guard,
    dialogs,
    product: { id: currentProductId, name: currentProduct },
    blocked: Boolean(entriesFailure),
    refresh,
    notifySuccess: message => addNotification(message, 'success'),
    t,
  });
  const exportEntries = activeTab === 'timesheets' ? timesheet.entries : visibleEntries;
  const { exporting, exportExcelCsv, exportCsv } = useClockworkExport({
    exportEntries,
    entriesFailure,
    getCategoryLabel,
    onError: () => addNotification(t('clockworkWave.exportError'), 'error'),
  });

  const openTask = (taskId?: number) => {
    if (!taskId) return;
    const params = new URLSearchParams(location.search);
    params.set('taskId', String(taskId));
    params.set('taskDrawer', '1');
    navigate({ pathname: location.pathname, search: `?${params.toString()}` });
  };

  const resetFilters = () => {
    filterActions.clearFilters();
    if (activeTab === 'timesheets') filterActions.showCurrentWeek();
    else filterActions.resetPeriod();
  };

  const startTimer = () => {
    timer.start(null, productId);
    addNotification(t('clockworkWave.timerStarted'), 'success');
  };
  const stopTimer = () => {
    const seed = timer.stop();
    if (!seed) return;
    // A timer started on a task fills the task in; one started here leaves it for the person to pick.
    dialogs.openForm({
      ...defaultFormData(),
      task: seed.task,
      ...(seed.taskId ? { taskId: seed.taskId } : {}),
      date: seed.date,
      startTime: seed.startTime,
      endTime: seed.endTime,
    });
  };

  const { formData, formOpen, editingEntry } = dialogs;
  // The day total in the log-time dialog only when that day's worklogs are loaded, so it never under-reports.
  const formDayLoaded =
    formOpen &&
    formData.date >= formatPickerDate(fetchPeriod.start) &&
    formData.date <= formatPickerDate(fetchPeriod.end);
  const formDayHours =
    formDayLoaded && user?.userId
      ? sumHours(
          entriesOn(entries, formData.date).filter(
            entry => entry.developerId === user.userId && entry.id !== editingEntry?.id,
          ),
        )
      : undefined;
  const selectedRow =
    selectedCell &&
    timesheet.rows.find(
      row => row.developer === selectedCell.developer && row.developerId === selectedCell.developerId,
    );
  const isOwnCell = Boolean(selectedCell?.developerId && selectedCell.developerId === user?.userId);

  const showSelectedPersonOn = (date: string) => {
    const cell = selectedRow?.cells.find(item => item.date === date);
    if (selectedCell && cell) dialogs.setSelectedCell({ ...selectedCell, date, entries: cell.entries });
  };
  const addToSelectedCell = () => {
    if (!selectedCell || !isOwnCell) return;
    dialogs.openNewForm({ date: selectedCell.date });
    dialogs.setSelectedCell(null);
  };

  const ready = !loading && !entriesFailure;
  const canLogTime = Boolean(currentProductId) && ready;

  return (
    <div className={clsx('clockwork-workspace h-full overflow-y-auto', workspace.pageBg)}>
      <div className="px-4 py-4 sm:px-6 lg:px-8">
        <PageHeader
          theme={theme}
          flush
          title={t('sidebar.clockwork')}
          description={t('clockwork.ui.pageDescription')}
          breadcrumb={[currentProduct || t('todos.breadcrumbWorkspace'), t('sidebar.clockwork')]}
          actions={
            <>
              <WorkspaceButton
                theme={theme}
                disabled={!canLogTime}
                aria-label={timer.running ? t('clockwork.ui.stopAndLog') : undefined}
                variant={timer.running ? 'danger' : 'secondary'}
                onClick={timer.running ? stopTimer : startTimer}
              >
                {timer.running ? (
                  <>
                    <span className="h-2 w-2 rounded-full bg-current animate-pulse" />
                    {formatElapsedTimer(timer.running.startedAt, timer.now)}
                  </>
                ) : (
                  t('clockwork.ui.startTimer')
                )}
              </WorkspaceButton>
              <WorkspaceButton
                theme={theme}
                disabled={!canLogTime}
                variant="primary"
                className="cw-hide-mobile"
                onClick={() => dialogs.openNewForm()}
              >
                {t('clockwork.ui.logTime')}
              </WorkspaceButton>
              <ClockworkExportMenu
                theme={theme}
                open={exportMenuOpen}
                onOpenChange={setExportMenuOpen}
                ready={ready}
                hasEntries={exportEntries.length > 0}
                exporting={exporting}
                onExcel={() => void exportExcelCsv()}
                onCsv={exportCsv}
              />
            </>
          }
        />

        <PageTabs
          theme={theme}
          flush
          activeId={activeTab}
          onChange={id => switchTab(id as ClockworkTab)}
          tabs={[
            { id: 'my-time', label: t('clockwork.ui.myTime') },
            { id: 'timesheets', label: t('clockwork.ui.timesheets') },
            { id: 'team', label: t('clockwork.ui.teamInsights') },
          ]}
          className="mt-1"
        />

        <ClockworkFilterToolbar
          theme={theme}
          locale={locale}
          activeTab={activeTab}
          productId={productId}
          formatDate={formatDate}
          onRange={filterActions.showPeriod}
          startDate={period.start}
          endDate={period.end}
          weekStart={week.start}
          searchTerm={filters.search}
          filterProject={filters.project}
          filterCategory={filters.category}
          filterUserId={filters.userId}
          projectOptions={projectOptions}
          categories={categories}
          userOptions={activeTab === 'timesheets' ? members.filter(isTimesheetMember) : members}
          resultCount={activeTab !== 'my-time' && ready ? exportEntries.length : undefined}
          hasActiveFilters={filterActions.hasActiveFilters}
          onPreviousWeek={() => filterActions.shiftWeek(-1)}
          onCurrentWeek={filterActions.showCurrentWeek}
          onNextWeek={() => filterActions.shiftWeek(1)}
          onSearch={value => setFilter('search', value)}
          onProject={value => setFilter('project', value)}
          onCategory={value => setFilter('category', value)}
          onUser={value => setFilter('userId', value)}
          onReset={resetFilters}
        />

        {entriesFailure ? (
          <RequestErrorNotice source="clockwork" status={entriesFailure.status} onRetry={() => void refresh()} />
        ) : null}
        {!entriesFailure && activeTab === 'my-time' ? (
          <MyTimeWorkspace
            theme={theme}
            loading={loading}
            entries={visibleEntries}
            previousTotals={previous.totals}
            dailyGroups={displayedGroups}
            worklogLimit={worklogLimit}
            onShowMore={() => setWorklogLimit(limit => limit + WORKLOG_BATCH)}
            rangeLabel={rangeLabel}
            runningTimer={timer.running}
            timerNow={timer.now}
            todayHours={sumHours(entriesOn(entries, todayKey))}
            selectedPeriodHours={visibleTotals.hours}
            billableHours={visibleTotals.billableHours}
            todayInRange={formatPickerDate(period.start) <= todayKey && todayKey <= formatPickerDate(period.end)}
            startDate={period.start}
            endDate={period.end}
            tasks={tasks}
            canEdit={dialogs.canEdit}
            formatDate={formatDate}
            getCategoryLabel={getCategoryLabel}
            openTask={openTask}
            openNewForm={dialogs.openNewForm}
            stopTimer={stopTimer}
            openEditForm={dialogs.openEditForm}
            setDetailEntry={dialogs.setDetailEntry}
            duplicateEntry={dialogs.duplicate}
            removeEntry={dialogs.askToDelete}
          />
        ) : null}

        {!entriesFailure && activeTab === 'timesheets' && memberFailure ? (
          <RequestErrorNotice source="clockwork" status={memberFailure.status} onRetry={retryMembers} />
        ) : null}
        {!entriesFailure && !memberFailure && activeTab === 'timesheets' ? (
          <TimesheetsWorkspace
            theme={theme}
            locale={locale}
            rows={timesheet.rows}
            weekDays={weekDays}
            todayKey={todayKey}
            billableHours={sumBillableHours(timesheet.entries)}
            totalHours={timesheet.rows.reduce((sum, row) => sum + row.totalHours, 0)}
            formatDate={formatDate}
            setSelectedCell={dialogs.setSelectedCell}
            selectedCell={selectedCell}
            hiddenRoleWorklogs={timesheet.hiddenRoleWorklogs}
          />
        ) : null}

        {!entriesFailure && analytics ? (
          <TeamInsightsWorkspace
            theme={theme}
            analytics={analytics}
            trendPoints={trendPoints}
            categories={categories}
            getCategoryLabel={getCategoryLabel}
            members={members}
            startDate={fetchPeriod.start}
            endDate={fetchPeriod.end}
            previousTotals={previous.totals}
            previousMemberHours={previous.memberHours}
          />
        ) : null}
      </div>

      {/* Phones: one full-width "Log time" action pinned to the bottom, as in the mobile design. */}
      <div className="cw-mobile-cta">
        <WorkspaceButton
          theme={theme}
          variant="primary"
          size="large"
          disabled={!canLogTime}
          onClick={() => dialogs.openNewForm()}
        >
          {t('clockwork.ui.logTime')}
        </WorkspaceButton>
      </div>

      <TimeEntryModal
        theme={theme}
        open={formOpen}
        editing={Boolean(editingEntry)}
        formData={formData}
        errors={dialogs.formErrors}
        categories={categories}
        recentTasks={recentTasks}
        recentChoices={recentChoices}
        productId={productId}
        loading={saving}
        submissionError={dialogs.submissionError}
        dayHours={formDayHours}
        onClose={dialogs.closeForm}
        onChange={dialogs.changeForm}
        onSubmit={submitForm}
      />
      <EntryDetailModal
        theme={theme}
        entry={detailEntry}
        task={detailEntry?.taskId ? tasks.get(detailEntry.taskId) : undefined}
        canEdit={dialogs.canEdit(detailEntry)}
        getCategoryLabel={getCategoryLabel}
        formatDate={formatDate}
        onClose={() => dialogs.setDetailEntry(null)}
        onEdit={() => detailEntry && dialogs.openEditForm(detailEntry)}
        onDuplicate={() => detailEntry && dialogs.duplicate(detailEntry)}
        onDelete={() => detailEntry && dialogs.askToDelete(detailEntry)}
        openTask={openTask}
      />
      <CellDetailModal
        theme={theme}
        cell={selectedCell}
        tasks={tasks}
        roleName={selectedRow?.roleName}
        avatarUrl={selectedRow?.avatarUrl}
        weekCells={selectedRow?.cells}
        todayKey={todayKey}
        getCategoryLabel={getCategoryLabel}
        onSelectDate={showSelectedPersonOn}
        canAdd={isOwnCell}
        formatDate={formatDate}
        canEdit={dialogs.canEdit}
        onClose={() => dialogs.setSelectedCell(null)}
        onAdd={addToSelectedCell}
        onEntryClick={entry => {
          dialogs.setSelectedCell(null);
          dialogs.setDetailEntry(entry);
        }}
        onEntryEdit={dialogs.openEditForm}
      />
      <DeleteWorklogDialog
        theme={theme}
        entry={dialogs.pendingDelete}
        loading={deleting}
        submissionError={dialogs.submissionError}
        formatDate={formatDate}
        onCancel={dialogs.cancelDelete}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
};

export default Clockwork;

import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { EnterpriseButton } from '@/components/ui/EnterpriseButton';
import { useAuth } from '@/context/AuthContext';
import { useProduct } from '@/context/ProductContext';
import { useAsyncScope } from '@/hooks/useAsyncScope';
import { translate } from '@/i18n';
import { CreateMergeRequestForm } from '../components/CreateMergeRequestForm';
import { MergeRequestDetail } from '../components/MergeRequestDetail';
import { MergeRequestQueue } from '../components/MergeRequestQueue';
import { OverviewMetrics } from '../components/OverviewMetrics';
import { OverviewSection } from '../components/OverviewSection';
import { PipelinesSection } from '../components/PipelinesSection';
import { RepositoriesSection } from '../components/RepositoriesSection';
import { ReviewsSection } from '../components/ReviewsSection';
import { WorkspaceHeader } from '../components/WorkspaceHeader';
import { EmptyWorkspaceState } from '../components/WorkspacePrimitives';
import { WorkspaceTabs } from '../components/WorkspaceTabs';
import { useCreateMergeRequest } from '../hooks/useCreateMergeRequest';
import { useGitLabPermissions } from '../hooks/useGitLabPermissions';
import { useGitLabPipelines } from '../hooks/useGitLabPipelines';
import { useGitLabWorkspaceData, useWorkspaceBootstrap } from '../hooks/useGitLabWorkspaceData';
import { useMergeRequestDetail } from '../hooks/useMergeRequestDetail';
import { useMergeRequestDiscussions } from '../hooks/useMergeRequestDiscussions';
import { useMergeRequestDraft } from '../hooks/useMergeRequestDraft';
import { useMergeRequestFilters } from '../hooks/useMergeRequestFilters';
import { useMergeRequestRoute } from '../hooks/useMergeRequestRoute';
import { usePipelineMobileDetail } from '../hooks/usePipelineMobileDetail';
import { useRepositoryBranches } from '../hooks/useRepositoryBranches';
import { useRepositoryDirectory } from '../hooks/useRepositoryDirectory';
import { useWorkspaceRead } from '../hooks/useWorkspaceRead';
import { useWorkspaceView } from '../hooks/useWorkspaceView';
import { mergeRequestKey, selectQueue } from '../utils/mergeRequestQueue';
import { summarizeOverview } from '../utils/overviewSummary';
import { getConfigLabel, getDeveloperRoute, inferTaskMatch } from '../utils/workspaceHelpers';
import type {
  DeveloperSection,
  GitLabPipelineItem,
  MergeRequestDetailTab,
  MergeRequestItem,
  MergeRequestTab,
  RelatedTaskMatch,
  ViewPreset,
} from '../types';
import './GitLabWorkspace.css';

const NO_RELATED_TASK: RelatedTaskMatch = { task: null, confidence: 'none' };

/** Saved views that have their own section; every other view opens the merge request list. */
const PRESET_SECTIONS: Partial<Record<ViewPreset, DeveloperSection>> = {
  'failed-pipelines': 'pipelines',
};

function sectionPath(section: DeveloperSection) {
  return section === 'overview' ? '/crm/gitlab' : `/crm/gitlab/${section}`;
}

/**
 * Connects the GitLab hooks with the section components. The hooks are called in the order in which their
 * first requests must start: permissions, configuration and tasks, merge request, pipelines, branches.
 */
function GitLabWorkspacePage() {
  const { theme, locale, t, workspace } = useWorkspaceView();
  const { currentProductId, currentProduct } = useProduct();
  const navigate = useNavigate();
  const location = useLocation();
  const route = React.useMemo(() => getDeveloperRoute(location.pathname), [location.pathname]);
  const { section } = route;
  const showsPipelines = section === 'overview' || section === 'pipelines';

  const read = useWorkspaceRead();
  const filters = useMergeRequestFilters();
  const { criteria, viewPreset, queueSearch } = filters;
  const form = useMergeRequestDraft();
  const formConfigId = Number(form.draft.configId);
  const [activeTab, setActiveTab] = React.useState<MergeRequestTab>(route.mode);
  const [selectedMergeRequest, setSelectedMergeRequest] = React.useState<MergeRequestItem | null>(null);
  const [selectedPipeline, setSelectedPipeline] = React.useState<GitLabPipelineItem | null>(null);
  const data = useGitLabWorkspaceData({
    productId: currentProductId,
    locale,
    read,
    onConfigsLoaded: form.resetDraft,
    setSelectedMergeRequest,
  });
  const { configs, mergeRequests, listError, syncAt, loadMergeRequests } = data;

  // Permissions are granted per repository: ask for the one the user is currently working on.
  const visibleConfigId = section === 'pipelines' ? selectedPipeline?.configId : criteria.configId;
  const permissionConfigId =
    selectedMergeRequest?.configId || (activeTab === 'new' ? formConfigId : visibleConfigId) || configs[0]?.id || null;
  const { can } = useGitLabPermissions(currentProductId, permissionConfigId);
  const canCreate = can('gitlab.mr.create');
  const canReview = can('gitlab.mr.review');

  const routeScope = useAsyncScope(`${currentProductId}:${location.pathname}`);
  useWorkspaceBootstrap({ ...data, productId: currentProductId, locale, navigate });
  useMergeRequestRoute({ route, productId: currentProductId, mergeRequests, setActiveTab, setSelectedMergeRequest });
  const detail = useMergeRequestDetail({
    productId: currentProductId,
    read,
    routeScope,
    mergeRequest: selectedMergeRequest,
    setMergeRequest: setSelectedMergeRequest,
    canReview,
    canClose: can('gitlab.mr.close'),
    canMerge: can('gitlab.mr.merge'),
    reloadList: loadMergeRequests,
  });
  const discussions = useMergeRequestDiscussions({
    productId: currentProductId,
    routeScopeKey: routeScope.key,
    mergeRequest: selectedMergeRequest,
    canComment: can('gitlab.mr.comment'),
    canReview,
  });
  const pipelines = useGitLabPipelines({
    productId: currentProductId,
    section,
    configId: criteria.configId,
    viewPreset,
    selectedPipeline,
    setSelectedPipeline,
    permissions: {
      canViewLogs: can('gitlab.pipeline.logs.view'),
      canRetry: can('gitlab.pipeline.retry'),
      canPlay: can('gitlab.pipeline.play'),
      canCancel: can('gitlab.pipeline.cancel'),
    },
  });
  const mobileDetail = usePipelineMobileDetail(selectedPipeline?.id, criteria.configId, pipelines.page);
  const branches = useRepositoryBranches({
    productId: currentProductId,
    locale,
    read,
    configId: formConfigId,
    enabled: route.mode === 'new',
    setDraft: form.setDraft,
  });
  const directory = useRepositoryDirectory(configs, mergeRequests, locale);
  const creation = useCreateMergeRequest({
    productId: currentProductId,
    canCreate,
    routeScope,
    onCreated: async created => {
      form.resetDraft(configs);
      navigate(`/crm/gitlab/merge-requests/${mergeRequestKey(created)}`);
      await loadMergeRequests({ configId: created.configId, iid: created.iid });
    },
  });

  const relatedTasks = React.useMemo(
    () => new Map(mergeRequests.map(item => [mergeRequestKey(item), inferTaskMatch(item, data.tasks)])),
    [mergeRequests, data.tasks],
  );
  const queue = React.useMemo(
    () => selectQueue(mergeRequests, criteria, relatedTasks),
    [mergeRequests, criteria, relatedTasks],
  );
  const failedPipelines = pipelines.items.filter(pipeline => pipeline.status === 'failed');
  const summary = summarizeOverview({
    mergeRequests,
    listAvailable: !listError && syncAt !== null,
    failedPipelineCount: pipelines.loaded && !pipelines.error ? failedPipelines.length : null,
  });

  const openSection = (target: DeveloperSection) => navigate(sectionPath(target) + queueSearch);
  const applyPreset = (preset: ViewPreset) => {
    filters.applyPreset(preset);
    pipelines.setPage(1);
  };
  const openPreset = (preset: ViewPreset) => {
    applyPreset(preset);
    openSection(PRESET_SECTIONS[preset] ?? 'merge-requests');
  };
  const openMergeRequest = (item: MergeRequestItem, tab?: MergeRequestDetailTab) => {
    setSelectedMergeRequest(item);
    if (tab) detail.setTab(tab);
    navigate(`/crm/gitlab/merge-requests/${mergeRequestKey(item)}${queueSearch}`);
  };
  const closeMergeRequest = () => {
    setSelectedMergeRequest(null);
    openSection('merge-requests');
  };
  const openCreateForm = () => {
    setSelectedMergeRequest(null);
    navigate(`/crm/gitlab/merge-requests/new${queueSearch}`);
  };

  // With no repository connected the counts, filters and "New Merge Request" have nothing to act on: the page
  // shows only the connect step.
  const notConnected = Boolean(currentProductId) && !data.loading && configs.length === 0;
  const syncing = data.loading || pipelines.loading;
  const scopedRepository = configs.find(config => config.id === criteria.configId);

  const renderSection = () => {
    if (!currentProductId) {
      return (
        <EmptyWorkspaceState
          title={translate(locale, 'ui.gitLabWorkspace.noProductSelected')}
          description={translate(locale, 'ui.gitLabWorkspace.selectProductFirstUse')}
        />
      );
    }
    if (configs.length === 0 && data.configError) {
      return (
        <EmptyWorkspaceState title={t('gitlabWorkspace.degraded')} description={t('gitlabWorkspace.unavailable')} />
      );
    }
    if (configs.length === 0) {
      return (
        <EmptyWorkspaceState
          title={translate(locale, 'ui.gitLabWorkspace.noRepositoryConnected')}
          description={translate(locale, 'ui.gitLabWorkspace.noActiveGitlabConnection')}
          action={
            <EnterpriseButton
              theme={theme}
              variant="primary"
              className="whitespace-nowrap"
              onClick={() => navigate(`/crm/products/${currentProductId}`)}
            >
              {translate(locale, 'gitlabSetup.connect')}
            </EnterpriseButton>
          }
        />
      );
    }
    if (section === 'overview') {
      return (
        <OverviewSection
          mergeRequests={mergeRequests}
          mergeRequestsLoading={data.loading}
          failedPipelines={failedPipelines}
          pipelinesLoading={pipelines.loading}
          pipelinesFailed={pipelines.error !== null}
          listFailed={listError !== null}
          summary={summary}
          activePreset={viewPreset}
          onOpenPreset={openPreset}
          onOpenQueue={() => openSection('merge-requests')}
          onOpenMergeRequest={item => openMergeRequest(item)}
          onOpenPipeline={pipeline => {
            setSelectedPipeline(pipeline);
            openSection('pipelines');
          }}
        />
      );
    }
    if (section === 'reviews') {
      return <ReviewsSection onOpenQueue={() => openPreset('all-open')} />;
    }
    if (section === 'pipelines') {
      return (
        <PipelinesSection
          pipelines={pipelines}
          mobileDetail={mobileDetail}
          failedOnly={viewPreset === 'failed-pipelines'}
          onClearFailedFilter={() => {
            filters.setViewPreset('all-open');
            pipelines.setPage(1);
          }}
        />
      );
    }
    if (section === 'repositories') {
      return (
        <RepositoriesSection
          directory={directory}
          countsAvailable={summary.listAvailable}
          onOpenPipelines={configId => {
            filters.setConfigId(configId);
            pipelines.setPage(1);
            openSection('pipelines');
          }}
          onOpenMergeRequests={configId => {
            filters.setConfigId(configId);
            openSection('merge-requests');
          }}
        />
      );
    }
    if (activeTab === 'new') {
      return (
        <CreateMergeRequestForm
          configs={configs}
          form={form}
          branches={branches}
          saving={creation.saving}
          canCreate={canCreate}
          onSubmit={() => void creation.submit(form.draft)}
          onCancel={() => {
            form.resetDraft(configs);
            closeMergeRequest();
          }}
          onBack={closeMergeRequest}
        />
      );
    }
    const isDetailOpen =
      route.selected !== undefined &&
      selectedMergeRequest?.configId === route.selected.configId &&
      selectedMergeRequest.iid === route.selected.iid;
    if (isDetailOpen) {
      return (
        <MergeRequestDetail
          mergeRequest={selectedMergeRequest}
          detail={detail}
          discussions={discussions}
          relatedTask={relatedTasks.get(mergeRequestKey(selectedMergeRequest)) ?? NO_RELATED_TASK}
          isListEmpty={mergeRequests.length === 0}
          onOpenTask={href => navigate(href)}
          onClose={closeMergeRequest}
        />
      );
    }
    return (
      <MergeRequestQueue
        configs={configs}
        mergeRequests={mergeRequests}
        matches={queue}
        filters={filters}
        loading={data.loading}
        listFailed={listError !== null}
        countsAvailable={!listError || syncAt !== null}
        onResetFilters={() => applyPreset('all-open')}
        onOpen={openMergeRequest}
      />
    );
  };

  return (
    <div data-theme={theme} className={`gitlab-workspace min-h-full px-4 py-5 md:px-6 lg:px-7 ${workspace.pageBg}`}>
      <ConfirmationDialog
        open={pipelines.cancellation.isOpen}
        theme={theme}
        title={translate(locale, 'gitlabWorkspace.text37')}
        description={translate(locale, 'gitlabWorkspace.text199')}
        objectName={`Pipeline #${pipelines.cancellation.pending?.id}`}
        onCancel={pipelines.cancellation.dismiss}
        onConfirm={pipelines.cancellation.confirm}
      />
      <div className="gl-layout flex flex-col">
        <WorkspaceHeader
          productName={currentProduct}
          syncing={syncing}
          degraded={Boolean(listError || pipelines.error)}
          controls={
            notConnected
              ? undefined
              : {
                  configs,
                  selectedConfigId: criteria.configId,
                  onSelectConfig: configId => {
                    filters.setConfigId(configId);
                    pipelines.setPage(1);
                  },
                  mergeRequestsSyncAt: syncAt,
                  pipelinesSyncAt: showsPipelines ? pipelines.syncAt : undefined,
                  syncing,
                  onRefresh: () => {
                    void loadMergeRequests();
                    if (showsPipelines) void pipelines.load();
                  },
                  canCreate,
                  onCreate: openCreateForm,
                }
          }
        />
        {!notConnected && section === 'overview' && <OverviewMetrics summary={summary} onOpenPreset={openPreset} />}
        {!notConnected && <p className={`text-xs ${workspace.textSecondary}`}>{t('gitlabWorkspace.listScope')}</p>}
        {!notConnected && showsPipelines && (
          <p className={`text-xs ${workspace.textSecondary}`}>
            {t('gitlabWorkspace.pipelines')} ·{' '}
            {scopedRepository ? getConfigLabel(scopedRepository) : t('gitlabWorkspace.allRepositories')} ·{' '}
            {t('gitlabWorkspace.pipelinePageHint')}
          </p>
        )}
        {listError ? (
          <div role="alert" className="gl-notice">
            <span>
              {listError} {syncAt ? t('gitlabWorkspace.stale') : ''}
            </span>
            <button type="button" onClick={() => void loadMergeRequests()}>
              {t('gitlabWorkspace.retry')}
            </button>
          </div>
        ) : null}
        {!notConnected && <WorkspaceTabs current={section} onSelect={openSection} />}

        {renderSection()}
      </div>
    </div>
  );
}

export default function GitLabWorkspace() {
  const { currentProductId, validationRevision } = useProduct();
  const { user } = useAuth();
  return (
    <GitLabWorkspacePage
      key={`${user?.userId || 'anonymous'}:${currentProductId || 'none'}:${validationRevision ?? 0}`}
    />
  );
}

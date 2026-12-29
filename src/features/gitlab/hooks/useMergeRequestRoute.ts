import React from 'react';
import type { getDeveloperRoute } from '../utils/workspaceHelpers';
import type { MergeRequestItem, MergeRequestTab } from '../types';

type UseMergeRequestRouteOptions = {
  route: ReturnType<typeof getDeveloperRoute>;
  productId: number | null;
  mergeRequests: MergeRequestItem[];
  setActiveTab: (tab: MergeRequestTab) => void;
  setSelectedMergeRequest: (item: MergeRequestItem | null) => void;
};

/** Makes the opened tab and the selected merge request follow the URL. */
export function useMergeRequestRoute({
  route,
  productId,
  mergeRequests,
  setActiveTab,
  setSelectedMergeRequest,
}: UseMergeRequestRouteOptions) {
  React.useEffect(() => {
    setActiveTab(route.mode);
    if (route.mode === 'new') setSelectedMergeRequest(null);
  }, [setActiveTab, setSelectedMergeRequest, route.mode]);

  React.useEffect(() => {
    const target = route.selected;
    if (!target) {
      setSelectedMergeRequest(null);
      return;
    }
    const match = mergeRequests.find(item => item.configId === target.configId && item.iid === target.iid);
    if (match) {
      setSelectedMergeRequest(match);
      return;
    }
    // Not in the loaded list (yet): a placeholder with the ids is enough to request the detail.
    if (productId) {
      setSelectedMergeRequest({
        configId: target.configId,
        iid: target.iid,
        id: 0,
        projectId: '',
        baseUrl: '',
        state: '',
        title: '',
        draft: false,
      });
    }
  }, [setSelectedMergeRequest, productId, mergeRequests, route.selected]);
}

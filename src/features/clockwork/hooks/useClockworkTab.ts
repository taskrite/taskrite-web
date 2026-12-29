import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { ClockworkTab } from '../types';
import { tabFromSearch } from '../utils/urlState';

/** The open tab, kept in the URL so links and the back button work. */
export function useClockworkTab() {
  const location = useLocation();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = React.useState<ClockworkTab>(() => tabFromSearch(location.search));
  React.useEffect(() => setActiveTab(tabFromSearch(location.search)), [location.search]);

  const switchTab = (tab: ClockworkTab) => {
    setActiveTab(tab);
    const params = new URLSearchParams(location.search);
    params.set('clockworkTab', tab);
    navigate({ pathname: location.pathname, search: `?${params.toString()}` });
  };
  return { activeTab, switchTab };
}

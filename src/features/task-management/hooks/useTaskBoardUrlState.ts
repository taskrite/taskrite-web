import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  boardStateFromQuery,
  boardStateToQuery,
  EMPTY_BOARD_FILTER,
  type BoardFilter,
  type BoardViewMode,
} from '../utils/board/boardViews';
import { UNASSIGNED_FILTER_VALUE } from '../utils/taskAssignee';

/**
 * The board's filters and its board/list/timeline view. The standalone page reads them from the URL and writes them
 * back; the embedded detail keeps them local because the URL belongs to the page around it.
 */
export function useTaskBoardUrlState(embeddedMode: boolean) {
  const location = useLocation();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<BoardFilter>(() =>
    embeddedMode ? { ...EMPTY_BOARD_FILTER } : boardStateFromQuery(location.search).filter,
  );
  const [taskBoardView, setTaskBoardView] = useState<BoardViewMode>(() =>
    embeddedMode ? 'board' : boardStateFromQuery(location.search).mode,
  );
  const boardQuery = embeddedMode ? '' : boardStateToQuery(location.search, filter, taskBoardView, 'none');
  // Last query this page wrote itself, so its own navigation is not mistaken for a pasted link.
  const writtenBoardSearch = useRef(location.search);

  useEffect(() => {
    if (embeddedMode || location.search === writtenBoardSearch.current) return;
    // Back/forward or a pasted link changed the URL: adopt its view (search text and named assignees stay local).
    writtenBoardSearch.current = location.search;
    const fromUrl = boardStateFromQuery(location.search);
    setFilter(previous => ({
      ...fromUrl.filter,
      search: previous.search,
      assignee: previous.assignee,
      assignees: fromUrl.filter.assignees.length
        ? fromUrl.filter.assignees
        : previous.assignees.filter(value => value !== UNASSIGNED_FILTER_VALUE),
    }));
    setTaskBoardView(fromUrl.mode);
  }, [embeddedMode, location.search]);

  useEffect(() => {
    if (embeddedMode || boardQuery === location.search) return;
    writtenBoardSearch.current = boardQuery;
    navigate({ pathname: location.pathname, search: boardQuery }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- written when the view changes; a changed URL is adopted above
  }, [boardQuery, embeddedMode]);

  return { filter, setFilter, taskBoardView, setTaskBoardView };
}

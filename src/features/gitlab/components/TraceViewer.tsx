import { translate } from '@/i18n';
import React from 'react';
import { safeLog } from '../utils/workspaceModel';

const LINES_PER_PAGE = 200;

export function TraceViewer({ trace, truncated, locale }: { trace: string; truncated: boolean; locale: 'tr' | 'en' }) {
  const [wrap, setWrap] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const [page, setPage] = React.useState(0);
  const [match, setMatch] = React.useState(0);
  const [copyStatus, setCopyStatus] = React.useState('');
  const viewport = React.useRef<HTMLPreElement>(null);
  const text = React.useMemo(() => safeLog(trace), [trace]);
  const lines = React.useMemo(() => text.split('\n'), [text]);
  const matches = React.useMemo(() => {
    const search = query.trim().toLowerCase();
    return search ? lines.flatMap((line, index) => (line.toLowerCase().includes(search) ? [index] : [])) : [];
  }, [lines, query]);
  const totalPages = Math.ceil(lines.length / LINES_PER_PAGE);
  const currentPage = Math.min(page, totalPages - 1);
  const start = currentPage * LINES_PER_PAGE;
  const currentMatch = matches[match];
  const onPage = lines.slice(start, start + LINES_PER_PAGE);
  function moveMatch(index: number, candidates: number[]) {
    setMatch(index);
    const line = candidates[index];
    if (line != null) setPage(Math.floor(line / LINES_PER_PAGE));
  }
  React.useLayoutEffect(() => {
    const region = viewport.current;
    if (!region) return;
    const highlighted = region.querySelector('mark');
    const content = region.querySelector('.gl-trace-lines');
    region.scrollTop =
      highlighted && content ? highlighted.getBoundingClientRect().top - content.getBoundingClientRect().top : 0;
  }, [currentPage, currentMatch, wrap]);
  return (
    <div className="gl-trace">
      <div className="gl-trace-tools">
        <label>
          {translate(locale, 'ui.traceViewer.searchLoadedLog')}
          <input
            type="search"
            value={query}
            onChange={event => {
              const value = event.target.value;
              const search = value.trim().toLowerCase();
              const first = search ? lines.findIndex(line => line.toLowerCase().includes(search)) : -1;
              setQuery(value);
              setMatch(0);
              setPage(first < 0 ? 0 : Math.floor(first / LINES_PER_PAGE));
            }}
          />
        </label>
        <button type="button" aria-pressed={wrap} onClick={() => setWrap(!wrap)}>
          {translate(locale, 'ui.traceViewer.wrapLines')}
        </button>
        <button
          type="button"
          onClick={() => {
            const write = navigator.clipboard?.writeText(text);
            if (!write) {
              setCopyStatus(translate(locale, 'ui.traceViewer.couldNotCopyLog'));
              return;
            }
            void write.then(
              () => setCopyStatus(translate(locale, 'ui.traceViewer.loadedLogCopied')),
              () => setCopyStatus(translate(locale, 'ui.traceViewer.couldNotCopyLog')),
            );
          }}
        >
          {translate(locale, 'ui.traceViewer.copyLoadedLog')}
        </button>
      </div>
      {query.trim() && (
        <div className="gl-trace-tools">
          <span role="status">
            {matches.length ? `${match + 1} / ${matches.length}` : translate(locale, 'ui.traceViewer.noMatches')}{' '}
            {translate(locale, 'ui.traceViewer.matchingLines')}
          </span>
          <button
            type="button"
            disabled={!matches.length}
            onClick={() => moveMatch((match + matches.length - 1) % matches.length, matches)}
          >
            {translate(locale, 'ui.traceViewer.previousMatch')}
          </button>
          <button
            type="button"
            disabled={!matches.length}
            onClick={() => moveMatch((match + 1) % matches.length, matches)}
          >
            {translate(locale, 'ui.traceViewer.nextMatch')}
          </button>
          {currentMatch != null && currentPage !== Math.floor(currentMatch / LINES_PER_PAGE) && (
            <button type="button" onClick={() => moveMatch(match, matches)}>
              {translate(locale, 'ui.traceViewer.goMatch')}
            </button>
          )}
        </div>
      )}
      {copyStatus && (
        <p className="gl-trace-note" role="status">
          {copyStatus}
        </p>
      )}
      <p className="gl-trace-note">
        {translate(locale, 'ui.traceViewer.searchCoversLoadedLog')}
        {(truncated || trace.length > 200000) && translate(locale, 'ui.traceViewer.logWasTruncated')}
      </p>
      <pre
        ref={viewport}
        className="gl-log"
        data-wrap={wrap}
        tabIndex={0}
        aria-label={translate(locale, 'ui.traceViewer.jobLog')}
      >
        <code className="gl-trace-lines">
          {currentMatch != null && currentMatch >= start && currentMatch < start + onPage.length ? (
            <>
              {onPage.slice(0, currentMatch - start).join('\n')}
              {currentMatch > start && '\n'}
              <mark>{lines[currentMatch]}</mark>
              {currentMatch < start + onPage.length - 1 && '\n'}
              {onPage.slice(currentMatch - start + 1).join('\n')}
            </>
          ) : (
            onPage.join('\n')
          )}
        </code>
      </pre>
      {totalPages > 1 && (
        <div className="gl-trace-tools">
          <button type="button" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>
            {translate(locale, 'ui.traceViewer.previousLogPage')}
          </button>
          <span role="status">
            {start + 1}–{start + onPage.length} / {lines.length}
          </span>
          <button type="button" disabled={currentPage === totalPages - 1} onClick={() => setPage(currentPage + 1)}>
            {translate(locale, 'ui.traceViewer.nextLogPage')}
          </button>
        </div>
      )}
    </div>
  );
}

import { fireEvent, render, screen, within } from '@testing-library/react';
import { translate } from '@/i18n';
import { EMPTY_SEARCH_FILTERS, type ChatSearchResult } from '@/features/group-chat/utils/search/chatServerSearch';
import type { ChatServerSearch } from '@/features/group-chat/hooks/useChatServerSearch';
import { ChatSearchBar } from '../ChatSearchBar';
import { ChatSearchResultsPanel } from '../ChatSearchResultsPanel';
import { ChatQuickSwitcher } from '../ChatQuickSwitcher';

jest.mock('@/components/ui/UserAvatar', () => ({ __esModule: true, default: () => null }));

const t = (key: string, values?: Record<string, string | number>) => translate('en', `chatSearch.${key}`, values);
const result = (
  id: string,
  message: string,
  groupId = 7,
  kind: ChatSearchResult['kind'] = 'message',
): ChatSearchResult => ({
  id,
  groupId,
  groupName: groupId === 7 ? 'web-ekibi' : 'tasarim',
  isGroup: true,
  userId: 2,
  username: 'mert',
  name: 'Mert',
  surname: 'Tan',
  message,
  sentAt: new Date().toISOString(),
  kind,
});

function fakeSearch(overrides: Partial<ChatServerSearch> = {}): ChatServerSearch {
  const results = overrides.results ?? [];
  return {
    query: '',
    setQuery: jest.fn(),
    scope: 'conversation',
    setScope: jest.fn(),
    filters: EMPTY_SEARCH_FILTERS,
    setFilters: jest.fn(),
    updateFilters: jest.fn(),
    results,
    counts: { messages: results.length, files: 0, tasks: 0 },
    total: results.length,
    loading: false,
    failed: false,
    searched: results.length > 0,
    activeIndex: 0,
    setActiveIndex: jest.fn(),
    active: results[0] ?? null,
    reset: jest.fn(),
    ...overrides,
  };
}

describe('ChatSearchBar', () => {
  const people = [
    { id: 2, username: 'mert', name: 'Mert', surname: 'Tan' },
    { id: 3, username: 'elif', name: 'Elif', surname: 'Kaya' },
  ];

  it('steps through results from the keyboard and closes with Escape', () => {
    const onStep = jest.fn();
    const onClose = jest.fn();
    render(
      <ChatSearchBar
        search={fakeSearch({ query: 'plan', results: [result('1', 'plan'), result('2', 'plan b')] })}
        locale="en"
        conversationLabel="# web-ekibi"
        canSearchAll
        people={people}
        onStep={onStep}
        onClose={onClose}
      />,
    );
    const box = screen.getByRole('searchbox', { name: t('label') });
    expect(box).toHaveFocus();
    expect(screen.getByText('1 / 2')).toBeInTheDocument();
    fireEvent.keyDown(box, { key: 'Enter' });
    fireEvent.keyDown(box, { key: 'Enter', shiftKey: true });
    expect(onStep.mock.calls).toEqual([[1], [-1]]);
    fireEvent.keyDown(box, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });

  it('switches the scope to every channel', () => {
    const search = fakeSearch();
    render(
      <ChatSearchBar
        search={search}
        locale="en"
        conversationLabel="# web-ekibi"
        canSearchAll
        people={people}
        onStep={jest.fn()}
        onClose={jest.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: t('scopeIn', { name: '# web-ekibi' }) }));
    fireEvent.click(screen.getByRole('menuitemradio', { name: t('scopeAll') }));
    expect(search.setScope).toHaveBeenCalledWith('all');
  });

  it('filters by sender and shows the active filter with a remove button', () => {
    const search = fakeSearch();
    const { rerender } = render(
      <ChatSearchBar
        search={search}
        locale="en"
        conversationLabel="# web-ekibi"
        canSearchAll
        people={people}
        onStep={jest.fn()}
        onClose={jest.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: t('from') }));
    fireEvent.change(screen.getByRole('textbox', { name: t('fromPlaceholder') }), { target: { value: 'eli' } });
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Elif Kaya' }));
    expect(search.updateFilters).toHaveBeenCalledWith({ fromUserId: 3 });

    const filtered = fakeSearch({ filters: { ...EMPTY_SEARCH_FILTERS, fromUserId: 3 } });
    rerender(
      <ChatSearchBar
        search={filtered}
        locale="en"
        conversationLabel="# web-ekibi"
        canSearchAll
        people={people}
        onStep={jest.fn()}
        onClose={jest.fn()}
      />,
    );
    expect(screen.getByRole('button', { name: t('fromName', { name: 'Elif Kaya' }) })).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: t('clearFilter') })[0]);
    expect(filtered.updateFilters).toHaveBeenCalledWith({ fromUserId: null });
  });

  it('toggles the quick filters', () => {
    const search = fakeSearch();
    render(
      <ChatSearchBar
        search={search}
        locale="en"
        conversationLabel="# web-ekibi"
        canSearchAll={false}
        people={people}
        onStep={jest.fn()}
        onClose={jest.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: t('mentionsMe') }));
    expect(search.updateFilters).toHaveBeenCalledWith({ mentionsMe: true });
    expect(screen.getByRole('button', { name: t('scopeIn', { name: '# web-ekibi' }) })).toBeDisabled();
  });
});

describe('ChatSearchResultsPanel', () => {
  const renderPanel = (search: ChatServerSearch, onOpen = jest.fn()) => {
    render(
      <ChatSearchResultsPanel
        search={search}
        locale="en"
        isDark={false}
        currentGroupId={7}
        formatPreview={text => text}
        conversationName={(groupId, fallback) => `# ${fallback}`}
        onOpen={onOpen}
        onClose={jest.fn()}
      />,
    );
    return onOpen;
  };

  it('lists results with the match marked and opens the one clicked', () => {
    const search = fakeSearch({
      query: 'plan from:mert',
      results: [result('1', 'Sprint plan hazır'), result('2', 'Yeni plan', 9, 'file')],
    });
    const onOpen = renderPanel(search);
    expect(screen.getByRole('heading', { name: t('resultsFor', { count: 2, query: 'plan' }) })).toBeInTheDocument();
    const options = screen.getAllByRole('option');
    expect(options[0]).toHaveAttribute('aria-selected', 'true');
    expect(within(options[0]).getByText('plan', { selector: 'mark' })).toBeInTheDocument();
    // A result from another conversation names it.
    expect(within(options[1]).getByText('# tasarim')).toBeInTheDocument();
    expect(within(options[1]).getByText(translate('en', 'chatPanels.kindFile'))).toBeInTheDocument();
    fireEvent.click(options[1]);
    expect(onOpen).toHaveBeenCalledWith(1);
  });

  it('switches the result type from the tabs', () => {
    const search = fakeSearch({ query: 'plan', results: [result('1', 'plan')] });
    renderPanel(search);
    fireEvent.click(screen.getByRole('tab', { name: new RegExp(t('tabFiles')) }));
    expect(search.updateFilters).toHaveBeenCalledWith({ kind: 'files' });
  });

  it('explains an empty or failed search', () => {
    renderPanel(fakeSearch({ query: 'zzz', searched: true }));
    expect(screen.getByText(t('noResults'))).toBeInTheDocument();
  });

  it('offers every channel from the conversation scope', () => {
    const search = fakeSearch({ query: 'plan', results: [result('1', 'plan')] });
    renderPanel(search);
    fireEvent.click(screen.getByRole('button', { name: t('searchEverywhere') }));
    expect(search.setScope).toHaveBeenCalledWith('all');
  });
});

describe('ChatQuickSwitcher', () => {
  const conversations = [
    { group: { id: 1, name: 'web-ekibi', isGroup: true } as never, label: '# web-ekibi' },
    { group: { id: 2, name: 'tasarim', isGroup: true } as never, label: '# tasarim' },
  ];
  const people = [{ id: 3, username: 'elif', name: 'Elif', surname: 'Kaya' }];

  it('filters conversations and people and opens the highlighted one with Enter', () => {
    const onChoose = jest.fn();
    render(
      <ChatQuickSwitcher
        locale="en"
        productId={null}
        conversations={conversations}
        people={people}
        formatPreview={text => text}
        onChoose={onChoose}
        onClose={jest.fn()}
      />,
    );
    const box = screen.getByRole('combobox', { name: translate('en', 'chatSwitcher.placeholder') });
    fireEvent.change(box, { target: { value: 'tas' } });
    expect(screen.getAllByRole('option')).toHaveLength(1);
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(onChoose).toHaveBeenCalledWith(expect.objectContaining({ kind: 'conversation', label: '# tasarim' }));

    fireEvent.change(box, { target: { value: 'eli' } });
    const options = screen.getAllByRole('option');
    expect(options.map(option => option.textContent)).toEqual(['Elif Kaya@elif']);
  });

  it('closes with Escape', () => {
    const onClose = jest.fn();
    render(
      <ChatQuickSwitcher
        locale="en"
        productId={null}
        conversations={conversations}
        people={people}
        formatPreview={text => text}
        onChoose={jest.fn()}
        onClose={onClose}
      />,
    );
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });
});

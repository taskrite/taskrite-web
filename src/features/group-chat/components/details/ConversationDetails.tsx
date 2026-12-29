import type React from 'react';
import CloseRounded from '@/components/icons/material/CloseRounded';
import { chatPanelText } from '../../utils/chatPanelText';
import type { DetailsView } from '../../utils/details/detailsView';
import type { SharedKind } from '../media/SharedItemsView';
import { DetailsMembers, type DetailsMembersProps } from './DetailsMembers';
import { DetailsOverview, type DetailsOverviewProps } from './overview/DetailsOverview';

export type ConversationDetailsContentProps = DetailsOverviewProps &
  DetailsMembersProps & {
    view: DetailsView;
    onViewChange: (view: DetailsView) => void;
    onClose: () => void;
    /** Renders the conversation's shared work, files or links inside their tab. */
    renderShared?: (kind: SharedKind) => React.ReactNode;
  };

type DetailsTab = { view: DetailsView; label: string; count?: number | string };

function DetailsTabs({
  tabs,
  selected,
  label,
  onSelect,
}: {
  tabs: DetailsTab[];
  selected: DetailsView;
  label: string;
  onSelect: (view: DetailsView) => void;
}) {
  return (
    <div className="chat-panel-tabs" role="tablist" aria-label={label}>
      {tabs.map(tab => (
        <button
          key={tab.view}
          type="button"
          role="tab"
          aria-selected={selected === tab.view}
          onClick={() => onSelect(tab.view)}
        >
          {tab.label}
          {tab.count !== undefined && <span>{tab.count}</span>}
        </button>
      ))}
    </div>
  );
}

/** One details layout for every width: the wide-screen side panel and the narrow-screen drawer. */
export function ConversationDetailsContent({
  view,
  onViewChange,
  onClose,
  renderShared,
  ...details
}: ConversationDetailsContentProps) {
  const text = (key: string) => chatPanelText(details.locale, key);
  const tabs: DetailsTab[] = [
    { view: 'overview', label: text('tabOverview') },
    { view: 'members', label: text('tabMembers'), count: details.groupUsers.length },
  ];
  if (renderShared)
    tabs.push(
      { view: 'work', label: text('tabTasks'), count: details.workCount },
      { view: 'files', label: text('tabFiles'), count: details.fileCount },
      { view: 'links', label: text('tabLinks') },
    );
  return (
    <>
      <header className="chat-panel-head">
        <h2>{text('detailsTitle')}</h2>
        <button
          type="button"
          className="chat-panel-icon"
          onClick={onClose}
          aria-label={text('close')}
          title={text('close')}
        >
          <CloseRounded fontSize="small" />
        </button>
      </header>
      <DetailsTabs tabs={tabs} selected={view} label={text('detailsTitle')} onSelect={onViewChange} />
      <div className="chat-panel-body">
        {view === 'overview' && (
          <DetailsOverview
            {...details}
            onShowMembers={() => onViewChange('members')}
            onOpenShared={renderShared ? onViewChange : undefined}
          />
        )}
        {view === 'members' && <DetailsMembers {...details} />}
        {(view === 'work' || view === 'files' || view === 'links') && renderShared?.(view)}
      </div>
    </>
  );
}

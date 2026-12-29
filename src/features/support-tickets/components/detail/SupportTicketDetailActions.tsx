import React from 'react';
import CloseOutlinedIcon from '@/components/icons/material/CloseOutlined';
import MoreHorizOutlinedIcon from '@/components/icons/material/MoreHorizOutlined';
import ReplyOutlinedIcon from '@/components/icons/material/ReplyOutlined';
import TaskAltOutlinedIcon from '@/components/icons/material/TaskAltOutlined';
import TuneOutlinedIcon from '@/components/icons/material/TuneOutlined';
import ViewSidebarIcon from '@/components/icons/material/ViewSidebar';
import ViewSidebarOutlinedIcon from '@/components/icons/material/ViewSidebarOutlined';
import { translate } from '@/i18n';
import { SupportMenuButton, type SupportMenuItem } from '../SupportMenuButton';

type Props = {
  /** A finished ticket cannot be resolved again, and replying is no longer the main action. */
  done: boolean;
  locale: string;
  moreActions: SupportMenuItem[];
  inspectorCollapsed: boolean;
  onReply: () => void;
  onResolve: () => void;
  onOpenInspectorDrawer: () => void;
  onToggleInspector: () => void;
  /** Only a ticket shown beside the list can be closed. */
  onClose?: () => void;
  t: (key: string) => string;
};

export default function SupportTicketDetailActions({
  done,
  locale,
  moreActions,
  inspectorCollapsed,
  onReply,
  onResolve,
  onOpenInspectorDrawer,
  onToggleInspector,
  onClose,
  t,
}: Props) {
  const tx = (key: string) => translate(locale, `supportDetail.${key}`);
  const inspectorToggleLabel = inspectorCollapsed ? tx('showPanel') : tx('hidePanel');

  return (
    <div className="support-detail-actions">
      <button
        type="button"
        onClick={onReply}
        className="support-reply-action support-detail-button"
        data-primary={!done || undefined}
      >
        <ReplyOutlinedIcon aria-hidden="true" fontSize="small" />
        {translate(locale, 'ui.supportTicketDetailPanel.reply')}
      </button>
      {!done ? (
        <button type="button" onClick={onResolve} className="support-detail-button support-resolve-action">
          <TaskAltOutlinedIcon aria-hidden="true" fontSize="small" />
          {translate(locale, 'ui.supportTicketDetailPanel.resolve')}
        </button>
      ) : null}
      {moreActions.length ? (
        <SupportMenuButton
          ariaLabel={tx('moreActions')}
          align="end"
          showChevron={false}
          className="support-detail-icon-button"
          label={<MoreHorizOutlinedIcon aria-hidden="true" fontSize="small" />}
          items={moreActions}
        />
      ) : null}
      <button
        type="button"
        onClick={onOpenInspectorDrawer}
        aria-label={t('supportWorkspace.openInspector')}
        title={t('supportWorkspace.openInspector')}
        className="support-detail-icon-button xl:hidden"
      >
        <TuneOutlinedIcon aria-hidden="true" fontSize="small" />
      </button>
      <button
        type="button"
        onClick={onToggleInspector}
        aria-pressed={inspectorCollapsed}
        aria-label={inspectorToggleLabel}
        title={inspectorToggleLabel}
        className="support-detail-icon-button hidden xl:inline-flex"
      >
        {inspectorCollapsed ? (
          <ViewSidebarOutlinedIcon aria-hidden="true" fontSize="small" />
        ) : (
          <ViewSidebarIcon aria-hidden="true" fontSize="small" />
        )}
      </button>
      {onClose ? (
        <button
          type="button"
          onClick={onClose}
          aria-label={translate(locale, 'ui.supportTicketDetailPanel.closeTicket')}
          className="support-detail-icon-button hidden lg:inline-flex"
        >
          <CloseOutlinedIcon aria-hidden="true" fontSize="small" />
        </button>
      ) : null}
    </div>
  );
}

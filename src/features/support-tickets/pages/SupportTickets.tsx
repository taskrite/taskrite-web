import React from 'react';
import { useParams } from 'react-router-dom';
import { useWorkspaceExperience } from '@/context/WorkspaceExperienceContext';
import { useWorkspaceAsyncScope } from '@/hooks/useAsyncScope';
import { parseEntityId } from '@/hooks/useDirectoryNavigation';
import SupportTicketDetailView from '../components/SupportTicketDetailView';
import SupportTicketDirectoryView from '../components/SupportTicketDirectoryView';
import { useReplyDraft } from '../hooks/useReplyDraft';
import './SupportTickets.css';

/** Reply drafts live above the ticket page, so a reply that is still being sent survives moving to another ticket. */
function SupportWorkspace({ workspaceKey }: { workspaceKey: string }) {
  const { ticketId } = useParams();
  const routeTicketId = parseEntityId(ticketId);
  const reply = useReplyDraft(workspaceKey, routeTicketId ?? 0);

  if (ticketId === undefined) return <SupportTicketDirectoryView />;
  return <SupportTicketDetailView key={ticketId} routeTicketId={routeTicketId} reply={reply} />;
}

/** Another user or workspace, or losing access, starts over; a permission check in progress keeps the drafts. */
const SupportTickets: React.FC = () => {
  const workspace = useWorkspaceAsyncScope();
  const { authorizationStatus } = useWorkspaceExperience();
  const key = JSON.stringify([workspace.key, authorizationStatus === 'unauthorized']);
  return <SupportWorkspace key={key} workspaceKey={key} />;
};

export default SupportTickets;

jest.mock('@/features/delivery-control/components/DeliveryFollowups', () => () => null);
import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import SupportTicketAttachmentsTab from '../SupportTicketAttachmentsTab';
import SupportTicketDetailPanel from '../SupportTicketDetailPanel';
import SupportTicketResponseComposer from '../SupportTicketResponseComposer';
import SupportTicketResponsesTab, { conversationDayLabel } from '../SupportTicketResponsesTab';
import SupportTicketSlaPanel from '../SupportTicketSlaPanel';
import type { CdnFile, DepartmentUser, SupportTicket } from '@/features/support-tickets/types';

jest.mock('react-router-dom', () => ({
  Link: ({ to, children, ...props }: { to: string; children?: React.ReactNode }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
  useNavigate: () => jest.fn(),
}));
jest.mock('@/context/ChatHubContext', () => ({ useChatHub: () => ({ connection: null, isConnected: false }) }));

jest.mock('react-markdown', () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

jest.mock('remark-gfm', () => ({
  __esModule: true,
  default: () => null,
}));

const t = (key: string) => {
  const labels: Record<string, string> = {
    'supportTickets.modal.description': 'Description',
    'supportTickets.noDescription': 'No description',
    'supportTickets.detail.noResponses': 'No responses',
    'supportTickets.noResponsesYet': 'No responses yet',
    'supportTickets.detail.responsePlaceholder': 'Write a department reply',
    'supportTickets.detail.send': 'Send',
    'supportTickets.automationSystem': 'Automation',
  };
  return labels[key] || key;
};

const baseTicket: SupportTicket = {
  id: 42,
  title: 'Cannot access billing report',
  description: 'Original issue body should live in details.',
  status: 'open',
  priority: 'high',
  fromDepartmentId: 1,
  toDepartmentId: 2,
  fromDepartment: 'Finance',
  toDepartment: 'Support',
  createdBy: {
    id: 10,
    name: 'Ada Lovelace',
    department: 'Finance',
  },
  assignedTo: {
    id: 20,
    name: 'Grace Hopper',
  },
  createdAt: '2026-01-01T10:00:00Z',
  updatedAt: '2026-01-01T11:00:00Z',
  responses: [
    {
      id: 1,
      author: { id: 20, name: 'Grace Hopper', department: 'Support' },
      content: 'We are checking the report permissions.',
      createdAt: '2026-01-01T10:15:00Z',
      attachments: [{ id: 'r1', name: 'response-log.txt', size: '2 KB', url: '/response-log.txt' }],
      origin: 'human',
    },
  ],
  attachments: [],
};

const cdnFiles: CdnFile[] = [
  {
    id: 99,
    originalName: 'ticket-plan.pdf',
    mimeType: 'application/pdf',
    fileSize: 4096,
    uploadDate: '2026-01-01T10:05:00Z',
    uploaderName: 'Ada Lovelace',
    uploadedBy: 10,
    module: 'tickets',
    entityId: 42,
    url: '/ticket-plan.pdf',
  },
];

const assigneeOptions: DepartmentUser[] = [{ id: 1, userId: 20, name: 'Grace Hopper', email: 'grace@example.com' }];

function renderPanel(
  ticket: SupportTicket = baseTicket,
  canAccessTaskBoard = true,
  extra: Record<string, unknown> = {},
) {
  function PanelHarness() {
    const [detailTab, setDetailTab] = React.useState<'details' | 'responses' | 'attachments' | 'history'>('details');
    const [responseText, setResponseText] = React.useState('');
    const [dragOver, setDragOver] = React.useState(false);
    const [selectedTicket, setSelectedTicket] = React.useState<SupportTicket | null>(ticket);

    if (!selectedTicket) return null;

    return (
      <SupportTicketDetailPanel
        canAccessTaskBoard={canAccessTaskBoard}
        assigneeMenuRef={React.createRef<HTMLDivElement>()}
        assigneeOptions={assigneeOptions}
        cdnDragOver={dragOver}
        cdnFiles={cdnFiles}
        cdnUploading={false}
        detailPanelRef={React.createRef<HTMLDivElement>()}
        detailTab={detailTab}
        formatAbsoluteDateTime={date => date}
        formatDateTime={date => date}
        formatSlaMinutes={() => ''}
        getDepartmentIdFromValue={() => null}
        getHistoryIcon={() => ({ bubble: 'bg-slate-100', icon: null })}
        getHistoryLabel={entry => entry.actionType}
        getSlaLabel={sla => (sla ? 'On track' : 'No SLA')}
        getSlaTone={() => 'neutral'}
        handleAddResponse={() => undefined}
        handleAssigneeChange={async () => undefined}
        handleCdnDelete={() => undefined}
        handleCdnUpload={() => undefined}
        handleDownloadCdnFile={() => undefined}
        handleStatusChange={async () => undefined}
        inputBase=""
        canAssignSupportTickets
        isDark={false}
        loadingAssignees={false}
        loadingCdnFiles={false}
        loadingHistory={false}
        locale="en"
        nativeOptionStyle={{}}
        nativeSelectThemeStyle={{}}
        openConvertTaskModal={() => undefined}
        priorityChip={() => 'priority-chip'}
        priorityInfo={{
          low: { label: 'Low', color: '', icon: '' },
          medium: { label: 'Medium', color: '', icon: '' },
          high: { label: 'High', color: '', icon: '' },
          critical: { label: 'Critical', color: '', icon: '' },
        }}
        queueMetaChip={(_, label) => <span>{label}</span>}
        responseText={responseText}
        responseTextareaRef={React.createRef<HTMLTextAreaElement>()}
        responsesListRef={React.createRef<HTMLDivElement>()}
        selectedTicket={selectedTicket}
        setCdnDragOver={setDragOver}
        setDetailTab={setDetailTab}
        setResponseText={setResponseText}
        setSelectedTicket={setSelectedTicket}
        setShowAssigneeMenu={() => undefined}
        showAssigneeMenu={false}
        statusInfo={{
          open: { label: 'Open', color: '', bg: '' },
          'in-progress': { label: 'In progress', color: '', bg: '' },
          resolved: { label: 'Resolved', color: '', bg: '' },
          closed: { label: 'Closed', color: '', bg: '' },
        }}
        statusSelectStyle={() => ''}
        t={t}
        ticketHistory={[]}
        user={{ userId: 20, name: 'Grace Hopper' }}
        {...extra}
      />
    );
  }

  return render(<PanelHarness />);
}

describe('support ticket conversation tab separation', () => {
  it('hides task relations and conversion guidance without Task Board access while keeping SLA', () => {
    renderPanel({ ...baseTicket, linkedTasks: [{ id: 99, title: 'Restricted linked task' }] }, false);

    expect(screen.queryByText('Relations')).not.toBeInTheDocument();
    expect(screen.queryByText(/Restricted linked task/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Convert to Task/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/use Convert to Task/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'SLA' })).toBeInTheDocument();
  });

  it('shows linked tasks and conversion for users with Task Board access', () => {
    renderPanel({ ...baseTicket, linkedTasks: [{ id: 99, title: 'Accessible linked task' }] }, true);

    expect(screen.getByRole('button', { name: /Relations/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Accessible linked task/ })).toHaveAttribute(
      'href',
      '/crm/task-management?taskId=99',
    );
    expect(screen.getByRole('button', { name: /Convert to Task/i })).toBeInTheDocument();
    expect(screen.getByText(/use Convert to Task/)).toBeInTheDocument();
  });

  it('opens Conversation with the request description as its first card, separate from the replies', () => {
    renderPanel();

    expect(screen.getByText('Original issue body should live in details.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /^Conversation/ }));
    const description = screen.getByRole('region', { name: 'Request description' });
    expect(description).toHaveTextContent('Original issue body should live in details.');
    expect(
      screen.getByText('We are checking the report permissions.').closest('.support-request-description'),
    ).toBeNull();
    expect(screen.getByRole('separator', { name: /\w/ })).toBeInTheDocument();
  });

  it('keeps ticket-level CDN attachments in Assets only', () => {
    renderPanel();

    expect(screen.queryByText('ticket-plan.pdf')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /^Assets/ }));
    expect(screen.getByText('ticket-plan.pdf')).toBeInTheDocument();
  });

  it('lists Conversation first in a keyboard-operable tab list', () => {
    renderPanel();

    const tabs = within(screen.getByRole('tablist', { name: 'Request sections' })).getAllByRole('tab');
    expect(tabs.map(tab => tab.textContent?.replace(/\d+$/, ''))).toEqual([
      'Conversation',
      'Details',
      'Assets',
      'Timeline',
    ]);
    expect(screen.getByRole('tab', { name: 'Details' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Original issue body should live in details.');
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Details' }), { key: 'ArrowLeft' });
    expect(screen.getByRole('tab', { name: /^Conversation/ })).toHaveAttribute('aria-selected', 'true');
  });

  it('changes status and priority from the header and keeps actions in one menu', () => {
    const onStatus = jest.fn(async () => undefined);
    const onPriority = jest.fn(async () => undefined);
    renderPanel(undefined, true, { handleStatusChange: onStatus, handlePriorityChange: onPriority });
    fireEvent.click(screen.getByRole('button', { name: 'Change status: Open' }));
    expect(screen.getByRole('menuitemradio', { name: 'Open' })).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'In progress' }));
    expect(onStatus).toHaveBeenCalledWith('in-progress');
    fireEvent.click(screen.getByRole('button', { name: /^Change priority/ }));
    fireEvent.click(screen.getByRole('menuitemradio', { name: /Critical/ }));
    expect(onPriority).toHaveBeenCalledWith('critical');
    fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
    expect(screen.getAllByRole('menuitem').map(item => item.textContent)).toEqual(['Assign', 'Convert to task']);
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'More actions' })).toHaveFocus();
  });

  it('shows the actual department route and does not invent SLA progress', () => {
    renderPanel();
    expect(screen.getByRole('region', { name: 'Department routing' })).toHaveTextContent('Finance');
    expect(screen.getByRole('region', { name: 'Department routing' })).toHaveTextContent('Support');
    expect(screen.getAllByText('No SLA').length).toBeGreaterThan(0);
    expect(screen.queryByText('0%')).not.toBeInTheDocument();
  });

  it('renders response attachments with their response when the backend supplies them', () => {
    render(
      <SupportTicketResponsesTab
        formatDateTime={date => date}
        isDark={false}
        locale="en"
        responsesListRef={React.createRef<HTMLDivElement>()}
        selectedTicket={baseTicket}
        t={t}
        user={{ userId: 20 }}
      />,
    );

    expect(screen.getByText('We are checking the report permissions.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /response-log.txt/i })).toHaveAttribute('href', '/response-log.txt');
  });

  it('does not duplicate ticket-level assets in a response stream without response attachments', () => {
    const ticket = {
      ...baseTicket,
      responses: [{ ...baseTicket.responses[0], attachments: [] }],
    };

    render(
      <SupportTicketResponsesTab
        formatDateTime={date => date}
        isDark={false}
        locale="en"
        responsesListRef={React.createRef<HTMLDivElement>()}
        selectedTicket={ticket}
        t={t}
        user={{ userId: 20 }}
      />,
    );

    expect(screen.queryByText('ticket-plan.pdf')).not.toBeInTheDocument();
  });

  it('shows human author identity and department without system badges', () => {
    render(
      <SupportTicketResponsesTab
        formatDateTime={date => date}
        isDark={false}
        locale="en"
        responsesListRef={React.createRef<HTMLDivElement>()}
        selectedTicket={baseTicket}
        t={t}
        user={{ userId: 20 }}
      />,
    );

    expect(screen.getByText('Grace Hopper')).toBeInTheDocument();
    expect(screen.getByText('Support')).toBeInTheDocument();
    expect(screen.queryByText(/^System$/i)).not.toBeInTheDocument();
  });

  it('shows author avatars on consecutive messages from the same human author', () => {
    render(
      <SupportTicketResponsesTab
        formatDateTime={date => date}
        isDark={false}
        locale="en"
        responsesListRef={React.createRef<HTMLDivElement>()}
        selectedTicket={{
          ...baseTicket,
          responses: [1, 2, 3].map(id => ({
            id,
            author: { id: 20, name: 'Grace Hopper', department: 'Support', avatarUrl: '/avatars/grace.png' },
            content: `Message ${id}`,
            createdAt: `2026-01-01T10:${10 + id}:00Z`,
            attachments: [],
            origin: 'human' as const,
          })),
        }}
        t={t}
        user={{ userId: 20 }}
      />,
    );

    expect(screen.getAllByAltText('Grace Hopper')).toHaveLength(3);
    expect(screen.getAllByText('Grace Hopper')).toHaveLength(3);
    expect(screen.getAllByText('Support')).toHaveLength(3);
    for (const index of [2, 3]) {
      expect(screen.getByText(`Message ${index}`).closest('.support-message-row')).toHaveAttribute(
        'data-continuation',
        'true',
      );
    }
  });

  it('uses initials fallback for human authors without a profile image', () => {
    render(
      <SupportTicketResponsesTab
        formatDateTime={date => date}
        isDark={false}
        locale="en"
        responsesListRef={React.createRef<HTMLDivElement>()}
        selectedTicket={{
          ...baseTicket,
          responses: [
            {
              id: 6,
              author: { id: 21, name: 'Alan Turing', department: 'Research' },
              content: 'No avatar on this profile.',
              createdAt: '2026-01-01T10:22:00Z',
              attachments: [],
              origin: 'human',
            },
          ],
        }}
        t={t}
        user={{ userId: 20 }}
      />,
    );

    expect(screen.getByText('AT')).toBeInTheDocument();
    expect(screen.getByText('Research')).toBeInTheDocument();
  });

  it('shows machine badges only for explicit origins and keeps legacy responses neutral', () => {
    render(
      <SupportTicketResponsesTab
        formatDateTime={date => date}
        isDark={false}
        locale="en"
        responsesListRef={React.createRef<HTMLDivElement>()}
        selectedTicket={{
          ...baseTicket,
          responses: [
            {
              id: 3,
              author: { id: 0, name: 'Workflow', department: '' },
              content: 'Workflow sent a reminder.',
              createdAt: '2026-01-01T10:25:00Z',
              attachments: [],
              origin: 'automation',
            },
            {
              id: 4,
              author: { id: 0, name: 'Unknown', department: '' },
              content: 'Legacy response.',
              createdAt: '2026-01-01T10:30:00Z',
              attachments: [],
              isAutomated: true,
              origin: 'legacy',
            },
          ],
        }}
        t={t}
        user={{ userId: 20 }}
      />,
    );

    expect(screen.getAllByText('Automation')).toHaveLength(2);
    expect(screen.getByText('Legacy')).toBeInTheDocument();
  });

  it('keeps the reply composer functional without an internal note control', async () => {
    const handleAddResponse = jest.fn();
    const setResponseText = jest.fn();

    render(
      <SupportTicketResponseComposer
        assigneeOptions={assigneeOptions}
        handleAddResponse={handleAddResponse}
        inputBase=""
        linkedTasks={[]}
        locale="en"
        responseText="Ready to send"
        responseTextareaRef={React.createRef<HTMLTextAreaElement>()}
        setDetailTab={() => undefined}
        setResponseText={setResponseText}
        t={t}
        user={{ name: 'Grace Hopper' }}
      />,
    );

    fireEvent.keyDown(screen.getByPlaceholderText('Write a department reply'), { key: 'Enter', ctrlKey: true });
    expect(handleAddResponse).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: /Internal/i })).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Send' })).toBeEnabled());
  });

  it('does not send a second reply while the first is pending', async () => {
    let finishSend: (() => void) | undefined;
    const handleAddResponse = jest.fn(
      () =>
        new Promise<void>(resolve => {
          finishSend = resolve;
        }),
    );
    render(
      <SupportTicketResponseComposer
        assigneeOptions={assigneeOptions}
        handleAddResponse={handleAddResponse}
        inputBase=""
        linkedTasks={[]}
        locale="en"
        responseText="Ready to send"
        responseTextareaRef={React.createRef<HTMLTextAreaElement>()}
        setDetailTab={() => undefined}
        setResponseText={jest.fn()}
        t={t}
      />,
    );
    const input = screen.getByPlaceholderText('Write a department reply');
    fireEvent.keyDown(input, { key: 'Enter', ctrlKey: true });
    fireEvent.keyDown(input, { key: 'Enter', ctrlKey: true });
    expect(handleAddResponse).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
    await act(async () => {
      finishSend?.();
    });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Send' })).toBeEnabled());
  });

  it('renders an empty conversation state without a large placeholder list', () => {
    render(
      <SupportTicketResponsesTab
        formatDateTime={date => date}
        isDark={false}
        locale="en"
        responsesListRef={React.createRef<HTMLDivElement>()}
        selectedTicket={{ ...baseTicket, responses: [] }}
        t={t}
        user={{ userId: 20 }}
      />,
    );

    expect(screen.getByText('No responses')).toBeInTheDocument();
    expect(screen.getByText('No responses yet')).toBeInTheDocument();
  });

  it('preserves asset upload and download/delete controls in the Assets tab', () => {
    const handleDownload = jest.fn();
    const handleDelete = jest.fn();
    const handleUpload = jest.fn();

    const { container } = render(
      <SupportTicketAttachmentsTab
        cdnDragOver={false}
        cdnFiles={cdnFiles}
        cdnUploading={false}
        handleCdnDelete={handleDelete}
        handleCdnUpload={handleUpload}
        handleDownloadCdnFile={handleDownload}
        isDark={false}
        loadingCdnFiles={false}
        locale="en"
        setCdnDragOver={() => undefined}
      />,
    );

    fireEvent.click(screen.getByText(/Download/i));
    fireEvent.click(screen.getByText(/Delete/i));
    expect(screen.getByRole('button', { name: 'Browse files' })).toBeInTheDocument();
    const file = new File(['content'], 'notes.txt', { type: 'text/plain' });
    fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [file] } });

    expect(handleDownload).toHaveBeenCalledWith(99, 'ticket-plan.pdf');
    expect(handleDelete).toHaveBeenCalledWith(99);
    expect(handleUpload).toHaveBeenCalledWith(file);
  });
});

test('day dividers read Today, Yesterday or a date in the business time zone', () => {
  const now = new Date('2026-11-25T09:00:00Z');
  expect(conversationDayLabel('2026-11-25T06:00:00Z', 'en', now)).toBe('Today');
  expect(conversationDayLabel('2026-11-24T06:00:00Z', 'tr', now)).toBe('Dün');
  expect(conversationDayLabel('2026-11-20T06:00:00Z', 'en', now)).toBe('November 20');
  expect(conversationDayLabel('2025-03-02T06:00:00Z', 'tr', now)).toBe('2 Mart 2025');
  expect(conversationDayLabel('not a date', 'en', now)).toBe('');
});

test('detail shortcuts reply, resolve and assign, but never while typing', () => {
  const onStatus = jest.fn(async () => undefined);
  renderPanel(undefined, true, { handleStatusChange: onStatus });
  fireEvent.keyDown(document.body, { key: 'r' });
  expect(screen.getByRole('tab', { name: /^Conversation/ })).toHaveAttribute('aria-selected', 'true');
  const editor = screen.getByPlaceholderText('Write a department reply');
  fireEvent.keyDown(editor, { key: 'e' });
  expect(onStatus).not.toHaveBeenCalled();
  fireEvent.keyDown(document.body, { key: 'e', ctrlKey: true });
  expect(onStatus).not.toHaveBeenCalled();
  fireEvent.keyDown(document.body, { key: 'e' });
  expect(onStatus).toHaveBeenCalledWith('resolved');
  fireEvent.keyDown(document.body, { key: 'a' });
  expect(screen.getByRole('dialog', { name: 'Ticket inspector' })).toBeInTheDocument();
});

test('SLA bar shows used time only from server target and remaining minutes', () => {
  const sla = {
    status: 'on-track',
    riskLevel: 'low',
    firstResponseBreached: false,
    resolutionBreached: false,
    hasFirstResponse: true,
    firstResponseDueAt: '2026-11-16T11:00:00+03:00',
    resolutionDueAt: '2026-11-16T12:00:00+03:00',
    firstResponseTargetMinutes: 60,
    resolutionTargetMinutes: 120,
    remainingMinutes: 30,
    elapsedMinutes: 90,
    progressPercent: 75,
    reason: '',
    resolutionRemainingMinutes: 30,
    evaluatedAt: '2026-11-16T10:00:00+03:00',
  } as any;
  const { rerender } = render(<SupportTicketSlaPanel ticket={{ status: 'open', sla } as SupportTicket} locale="en" />);
  const bar = screen.getByRole('progressbar', { name: /75% of the time used/ });
  expect(bar).toHaveAttribute('aria-valuenow', '75');
  expect(bar).toHaveAttribute('data-tone', 'warning');
  rerender(
    <SupportTicketSlaPanel
      ticket={
        {
          status: 'open',
          sla: { ...sla, resolutionRemainingMinutes: null, resolutionTargetMinutes: 0 },
        } as SupportTicket
      }
      locale="en"
    />,
  );
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
});

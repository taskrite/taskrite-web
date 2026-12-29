import {
  fetchSupportTicketDetail,
  fetchSupportTicketQueue,
  uploadTicketCdnFile,
  normalizeDepartmentUser,
  normalizeSupportTicketDetail,
  normalizeSupportTicketListItem,
} from '../supportTicketApi';
import { authFetch } from '@/lib/api/apiClient';

jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));

describe('support ticket route data boundaries', () => {
  afterEach(() => jest.resetAllMocks());

  it('passes the per-file idempotency key and cancellation to the existing scoped CDN endpoint', async () => {
    (authFetch as jest.Mock).mockResolvedValue({ ok: true, json: async () => ({ id: 4 }) });
    const controller = new AbortController();
    await uploadTicketCdnFile(1, 9, new File(['data'], 'report.txt', { type: 'text/plain' }), {
      requestId: 'abc',
      signal: controller.signal,
    });
    expect(authFetch).toHaveBeenCalledWith(
      expect.stringContaining('entityId=9'),
      expect.objectContaining({ headers: { 'Idempotency-Key': 'abc' }, signal: controller.signal }),
    );
  });

  it.each([
    { id: 10, productId: 1 },
    { id: 9, productId: 2 },
  ])('rejects a detail response outside the requested entity/workspace: %j', async ticket => {
    (authFetch as jest.Mock).mockResolvedValue({ ok: true, json: async () => ({ ticket }) });
    await expect(fetchSupportTicketDetail(1, 9, Number, String)).rejects.toMatchObject({ status: 404 });
  });

  it('preserves permission denial for the full-page state', async () => {
    (authFetch as jest.Mock).mockResolvedValue({ ok: false, status: 403 });
    await expect(fetchSupportTicketDetail(1, 9, Number, String)).rejects.toMatchObject({ status: 403 });
  });

  it('distinguishes an omitted source total from a real zero', async () => {
    (authFetch as jest.Mock)
      .mockResolvedValueOnce({ ok: true, json: async () => ({ tickets: [] }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ tickets: [], totalCount: 0 }) });
    expect(await fetchSupportTicketQueue(1, 'page=1', String)).toMatchObject({ totalCountKnown: false });
    expect(await fetchSupportTicketQueue(1, 'page=1', String)).toMatchObject({ totalCount: 0, totalCountKnown: true });
  });

  it('keeps the backend aggregate independent of page size and forwards cancellation', async () => {
    const summary = {
      totalCount: 500,
      open: 300,
      awaitingResponse: 70,
      slaAtRisk: 11,
      resolvedToday: 4,
      assignedToMe: 40,
      unassigned: 30,
    };
    (authFetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => ({ tickets: [], totalCount: 37, summary }),
    });
    const controller = new AbortController();
    expect(await fetchSupportTicketQueue(1, 'scope=sla-at-risk&page=3', String, controller.signal)).toMatchObject({
      totalCount: 37,
      summary,
    });
    expect(authFetch).toHaveBeenCalledWith(expect.stringContaining('scope=sla-at-risk&page=3'), {
      signal: controller.signal,
    });
  });

  it('does not present missing or invalid aggregates as zero KPIs', async () => {
    (authFetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => ({ tickets: [], totalCount: 0, summary: { open: -1 } }),
    });
    expect((await fetchSupportTicketQueue(1, 'page=1', String)).summary).toBeNull();
  });
});

describe('support ticket API normalizers', () => {
  it('normalizes department users from backend casing variants', () => {
    expect(
      normalizeDepartmentUser({
        ID: 12,
        UserId: 34,
        Name: 'Ada',
        Surname: 'Lovelace',
        Email: 'ada@example.com',
        Role: 'lead',
        AvatarUrl: '/avatars/ada.png',
      }),
    ).toEqual({
      id: 12,
      userId: 34,
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      role: 'lead',
      avatarUrl: '/avatars/ada.png',
      profileImageUrl: null,
    });
  });

  it('normalizes queue ticket items with department fallback', () => {
    const ticket = normalizeSupportTicketListItem(
      {
        id: 7,
        title: 'Login issue',
        status: 'open',
        priority: 'high',
        fromDepartmentId: 1,
        toDepartmentId: 2,
        createdBy: { id: 5, name: 'User', avatarUrl: '/avatars/user.png' },
        createdAt: '2026-01-01T10:00:00Z',
        updatedAt: '2026-01-01T11:00:00Z',
      },
      99,
      id => (id === 1 ? 'Sales' : 'Support'),
    );

    expect(ticket.fromDepartment).toBe('Sales');
    expect(ticket.toDepartment).toBe('Support');
    expect(ticket.productId).toBe(99);
    expect(ticket.responses).toEqual([]);
    expect(ticket.responseCount).toBe(0);
    expect(ticket.createdBy.avatarUrl).toBe('/avatars/user.png');
  });

  it('normalizes detailed ticket response, attachments, and linked tasks', () => {
    const ticket = normalizeSupportTicketDetail(
      {
        ticket: {
          id: 9,
          title: 'Payment issue',
          description: null,
          status: 'in-progress',
          priority: 'critical',
          fromDepartmentId: 1,
          toDepartment: { id: 2 },
          createdBy: { id: 4, name: 'Creator', ProfileImageUrl: '/avatars/creator.png' },
          assignedTo: { id: 8, name: 'Agent', avatarUrl: '/avatars/agent.png' },
          createdAt: '2026-01-02T10:00:00Z',
          updatedAt: '2026-01-02T12:00:00Z',
          linkedTasks: [{ id: 44, priority: 'high' }],
        },
        responses: [
          {
            id: 1,
            content: 'First',
            author: { id: 2, name: 'Agent', department: 'Support', photoUrl: '/avatars/response-agent.png' },
            createdAt: '2026-01-02T11:00:00Z',
            origin: 'Human',
          },
          {
            id: 1,
            content: 'Duplicate',
            author: { id: 2, name: 'Agent', department: 'Support', photoUrl: '/avatars/response-agent.png' },
            createdAt: '2026-01-02T11:01:00Z',
          },
        ],
        attachments: [{ id: 'a1', name: 'file.txt', size: '1 KB' }],
      },
      99,
      value => Number(value && typeof value === 'object' ? (value as any).id : value),
      id => (id === 1 ? 'Finance' : 'Support'),
    );

    expect(ticket.description).toBe('');
    expect(ticket.fromDepartment).toBe('Finance');
    expect(ticket.toDepartment).toBe('Support');
    expect(ticket.responses).toHaveLength(1);
    expect(ticket.assignedTo?.avatarUrl).toBe('/avatars/agent.png');
    expect(ticket.responses[0].author.avatarUrl).toBe('/avatars/response-agent.png');
    expect(ticket.responses[0].author.department).toBe('Support');
    expect(ticket.responses[0].origin).toBe('human');
    expect(ticket.attachments[0].url).toBe('#');
    expect(ticket.linkedTasks?.[0].title).toBe('Task #44');
  });

  it('normalizes response department and profile image fields from backend response aliases', () => {
    const ticket = normalizeSupportTicketDetail(
      {
        ticket: {
          id: 9,
          title: 'Payment issue',
          status: 'in-progress',
          priority: 'critical',
          fromDepartmentId: 1,
          toDepartmentId: 2,
          createdBy: { id: 4, name: 'Creator' },
          createdAt: '2026-01-02T10:00:00Z',
          updatedAt: '2026-01-02T12:00:00Z',
        },
        responses: [
          {
            id: 5,
            content: 'Contextual department row',
            author: { id: 12, name: 'Deniz Kay', AvatarUrl: '/uploads/avatars/deniz.png' },
            authorDepartment: 'IT',
            createdAt: '2026-01-02T11:00:00Z',
            origin: 'human',
          },
        ],
      },
      99,
      value => Number(value),
      id => (id === 1 ? 'Finance' : 'Support'),
    );

    expect(ticket.responses[0].author.department).toBe('IT');
    expect(ticket.responses[0].author.avatarUrl).toBe('/uploads/avatars/deniz.png');
    expect(ticket.responses[0].origin).toBe('human');
  });

  it('does not classify legacy null-author responses as automation without explicit origin metadata', () => {
    const ticket = normalizeSupportTicketDetail(
      {
        ticket: {
          id: 9,
          title: 'Payment issue',
          status: 'in-progress',
          priority: 'critical',
          fromDepartmentId: 1,
          toDepartmentId: 2,
          createdBy: { id: 4, name: 'Creator' },
          createdAt: '2026-01-02T10:00:00Z',
          updatedAt: '2026-01-02T12:00:00Z',
        },
        responses: [
          {
            id: 2,
            content: 'Legacy row',
            author: { id: 0, name: 'Unknown' },
            isAutomated: true,
            createdAt: '2026-01-02T11:00:00Z',
          },
          {
            id: 3,
            content: 'Workflow row',
            author: { id: 0, name: 'Automation' },
            responseOrigin: 'Automation',
            createdAt: '2026-01-02T11:01:00Z',
          },
        ],
      },
      99,
      value => Number(value),
      id => (id === 1 ? 'Finance' : 'Support'),
    );

    expect(ticket.responses[0].origin).toBe('legacy');
    expect(ticket.responses[1].origin).toBe('automation');
  });
});

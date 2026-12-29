import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { SharedItemsView } from '../../media/SharedItemsView';
import { fileBadge } from '../../../utils/media/sharedItems';
import { ConversationDetailsContent } from '../ConversationDetails';
import { detailsViewForTab } from '../../../utils/details/detailsView';
import type { ChatGroup, ChatUserSummary } from '@/features/group-chat/types';

jest.mock('../../messages/MessageEmbeds', () => ({
  TaskEmbed: ({ task }: { task: { title: string } }) => <div>task:{task.title}</div>,
  SupportTicketEmbed: ({ ticket }: { ticket: { title: string } }) => <div>ticket:{ticket.title}</div>,
}));
jest.mock('../../media/AuthenticatedImage', () => ({ AuthenticatedImage: () => null }));

const now = new Date().toISOString();
const users: ChatUserSummary[] = [
  { id: 1, userId: 1, username: 'ayse', name: 'Ayşe', surname: 'Demir' },
  { id: 2, userId: 2, username: 'mert', name: 'Mert', surname: 'Kaya' },
  { id: 3, userId: 3, username: 'deniz', name: 'Deniz', surname: 'Kaya' },
];

describe('SharedItemsView', () => {
  const base = {
    taskItems: [],
    ticketItems: [],
    fileDownloadState: {},
    isDark: false,
    locale: 'tr',
    CdnImage: ({ fileName }: { fileName: string }) => <img alt={fileName} />,
    isImageMimeType: (mime?: string | null) => Boolean(mime?.startsWith('image/')),
    getReadableFileType: () => 'PDF',
    formatFileSize: () => '1 KB',
    onOpenTask: jest.fn(),
    onOpenTicket: jest.fn(),
    onOpenLightbox: jest.fn(),
    onDownloadFile: jest.fn(),
    onScrollToMessage: jest.fn(),
  };
  const fileItems = [
    {
      file: { id: 1, originalName: 'rapor.pdf', mimeType: 'application/pdf', fileSize: 1000 },
      messageId: '11',
      sentAt: now,
      sharedBy: 'Ayşe',
    },
    { file: { id: 2, originalName: 'ekran.png', mimeType: 'image/png', fileSize: 1000 }, messageId: '12', sentAt: now },
  ];
  const linkItems = [{ url: 'https://docs.example.test/guide', messageId: '21', sentAt: now }];

  test('files split into images and documents with type badges and actions; the filter narrows them', () => {
    const onDownloadFile = jest.fn(),
      onScrollToMessage = jest.fn();
    render(
      <SharedItemsView
        {...base}
        kind="files"
        fileItems={fileItems}
        linkItems={linkItems}
        onDownloadFile={onDownloadFile}
        onScrollToMessage={onScrollToMessage}
      />,
    );
    expect(screen.getByText('Görseller · 1')).toBeInTheDocument();
    expect(screen.getByText('Belgeler · 1')).toBeInTheDocument();
    expect(screen.getByText('PDF')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'İndir: rapor.pdf' }));
    expect(onDownloadFile).toHaveBeenCalledWith(1, 'rapor.pdf');
    fireEvent.click(screen.getByRole('button', { name: 'Mesaja git: rapor.pdf' }));
    expect(onScrollToMessage).toHaveBeenCalledWith('11');
    fireEvent.change(screen.getByRole('textbox', { name: 'Paylaşılanlarda filtrele' }), { target: { value: 'ekran' } });
    expect(screen.queryByText('rapor.pdf')).toBeNull();
    fireEvent.change(screen.getByRole('textbox', { name: 'Paylaşılanlarda filtrele' }), { target: { value: 'yok' } });
    expect(screen.getByText('Bu filtreye uyan öğe yok.')).toBeInTheDocument();
  });

  test('links show the host and path; work lists tasks and requests; a failed work list says so instead of looking empty', () => {
    const onRetryWork = jest.fn();
    const view = render(<SharedItemsView {...base} kind="links" fileItems={fileItems} linkItems={linkItems} />);
    expect(screen.getByRole('link', { name: 'docs.example.test' })).toHaveAttribute(
      'href',
      'https://docs.example.test/guide',
    );
    expect(screen.getByText(/\/guide/)).toBeInTheDocument();
    const task = { taskId: 7, title: 'Giriş hatası', sharedAt: now } as never;
    const ticket = { id: 9, title: 'Fatura sorusu', sharedAt: now } as never;
    view.rerender(
      <SharedItemsView {...base} kind="work" taskItems={[task]} ticketItems={[ticket]} fileItems={[]} linkItems={[]} />,
    );
    expect(screen.getByText('task:Giriş hatası')).toBeInTheDocument();
    expect(screen.getByText('ticket:Fatura sorusu')).toBeInTheDocument();
    view.rerender(
      <SharedItemsView
        {...base}
        kind="work"
        fileItems={[]}
        linkItems={[]}
        workError="Liste doğrulanamadı"
        onRetryWork={onRetryWork}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Liste doğrulanamadı');
    expect(screen.queryByText('Bu sohbette henüz görev paylaşılmadı.')).toBeNull();
  });

  test('file badges follow the document family', () => {
    expect(fileBadge('application/pdf', 'a.pdf')).toEqual({ type: 'pdf', label: 'PDF' });
    expect(fileBadge('', 'tablo.xlsx').type).toBe('sheet');
    expect(fileBadge('', 'notlar.docx').type).toBe('doc');
    expect(fileBadge('', 'arsiv.zip').type).toBe('archive');
    expect(fileBadge('', 'model.step')).toEqual({ type: 'file', label: 'STEP' });
  });
});

describe('ConversationDetailsContent', () => {
  const group: ChatGroup = { id: 1, name: 'Backend Ekibi', isGroup: true, createdBy: 1 };
  const props = (
    patch: Partial<React.ComponentProps<typeof ConversationDetailsContent>> = {},
  ): React.ComponentProps<typeof ConversationDetailsContent> => ({
    group,
    view: 'overview',
    locale: 'tr',
    isDark: false,
    canManage: true,
    currentUsername: 'ayse',
    groupUsers: users,
    onlineUsers: new Set(['mert']),
    presenceStatuses: new Map([['mert', 'online' as const]]),
    presenceHydrated: true,
    workCount: 4,
    fileCount: 2,
    pinnedMessages: [],
    isEditingName: false,
    editedName: '',
    memberSearch: '',
    formatPreview: text => text,
    onViewChange: jest.fn(),
    onClose: jest.fn(),
    onEditedNameChange: jest.fn(),
    onSaveName: jest.fn(),
    onMemberSearchChange: jest.fn(),
    onShowAddMember: jest.fn(),
    onRemoveMember: jest.fn(),
    ...patch,
  });

  test('overview shows identity, counts and quick actions that open search and the shared tabs', () => {
    const p = props({ onSearchMessages: jest.fn(), renderShared: kind => <p>shared:{kind}</p> });
    render(<ConversationDetailsContent {...p} />);
    expect(screen.getByRole('heading', { name: /Backend Ekibi/ })).toBeInTheDocument();
    expect(screen.getByText('Takım kanalı · 3 üye ·', { exact: false })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ara' }));
    expect(p.onSearchMessages).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Paylaşılanlar' }));
    expect(p.onViewChange).toHaveBeenLastCalledWith('work');
    fireEvent.click(screen.getByRole('button', { name: /^2\s*Dosya$/ }));
    expect(p.onViewChange).toHaveBeenLastCalledWith('files');
    fireEvent.click(screen.getByRole('button', { name: /^3\s*Üye$/ }));
    expect(p.onViewChange).toHaveBeenCalledWith('members');
  });

  test('the Files tab shows the shared files inside the details panel', () => {
    const onViewChange = jest.fn();
    const view = render(
      <ConversationDetailsContent {...props({ onViewChange, renderShared: kind => <p>shared:{kind}</p> })} />,
    );
    fireEvent.click(screen.getByRole('tab', { name: /Dosyalar/ }));
    expect(onViewChange).toHaveBeenCalledWith('files');
    view.rerender(
      <ConversationDetailsContent
        {...props({ view: 'files', onViewChange, renderShared: kind => <p>shared:{kind}</p> })}
      />,
    );
    expect(screen.getByRole('tab', { name: /Dosyalar/ })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('shared:files')).toBeInTheDocument();
    expect(detailsViewForTab('photos')).toBe('files');
    expect(detailsViewForTab('tickets')).toBe('work');
  });

  test('members are listed online first; managers can remove others but not themselves or the owner', () => {
    const p = props({ view: 'members', onStartDirectChat: jest.fn() });
    render(<ConversationDetailsContent {...p} />);
    const rows = screen.getAllByRole('listitem');
    expect(rows[0]).toHaveTextContent('Mert Kaya');
    expect(screen.queryByRole('button', { name: 'Gruptan çıkar: Ayşe Demir' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Gruptan çıkar: Deniz Kaya' }));
    expect(p.onRemoveMember).toHaveBeenCalledWith(3);
    fireEvent.click(screen.getByRole('button', { name: 'Mesaj gönder: Mert Kaya' }));
    expect(p.onStartDirectChat).toHaveBeenCalledWith({ id: 2, username: 'mert' });
    fireEvent.click(screen.getByRole('button', { name: 'Üye ekle' }));
    expect(p.onShowAddMember).toHaveBeenCalled();
  });
});

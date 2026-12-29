import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { DepartmentCard, DepartmentMemberAvatars, DepartmentDetailHeader } from '../DepartmentWorkspace';
jest.mock('react-router-dom', () => {
  const { TextEncoder, TextDecoder } = jest.requireActual('util');
  Object.assign(global, { TextEncoder, TextDecoder });
  return jest.requireActual('react-router');
});
jest.mock('@/components/ui/AuthenticatedImage', () => ({
  __esModule: true,
  default: (props: any) => <img src={props.src} alt={props.alt} data-private-avatar="true" />,
}));
const members = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    userId: i + 1,
    userName: `Ada Member${i + 1}`,
    role: 'Member',
    avatarUrl: i === 0 ? '/api/UserProfiles/avatar/1' : null,
  }));
test.each([0, 1, 3, 5, 6, 12])('shows at most five actual members for %s members with exact remainder', n => {
  const { container } = render(<DepartmentMemberAvatars members={members(n)} total={n} isDark={false} tr />);
  expect(container.querySelectorAll('[data-department-avatar]')).toHaveLength(Math.min(n, 5));
  if (n > 5) expect(screen.getByText(`+${n - 5}`)).toBeInTheDocument();
  if (n === 0) expect(screen.getByText('Henüz üye yok')).toBeInTheDocument();
  else expect(screen.getByText(`${n} takım üyesi`)).toBeInTheDocument();
});
test('uses private avatar component, real initials, and deduplicates user IDs', () => {
  const { container } = render(
    <DepartmentMemberAvatars members={[...members(3), ...members(3)]} total={3} isDark tr />,
  );
  expect(container.querySelectorAll('[data-department-avatar]')).toHaveLength(3);
  expect(screen.getAllByText('AM')).toHaveLength(2);
  expect(screen.getByAltText('Ada Member1')).toHaveAttribute('data-private-avatar', 'true');
});
test('does not render identities or avatar requests without authorized data access', () => {
  const { container } = render(
    <DepartmentMemberAvatars members={members(12)} total={12} authorized={false} isDark={false} tr />,
  );
  expect(container).toBeEmptyDOMElement();
});
test.each([false, true])(
  'full card preserves existing detail link and contains no invented status/progress (dark %s)',
  isDark => {
    const open = jest.fn();
    const { container } = render(
      <MemoryRouter>
        <DepartmentCard
          department={{
            id: 12,
            productId: 1,
            name: 'Operations',
            description: 'A real description',
            userCount: 12,
            memberPreview: members(5),
          }}
          href="/crm/products/1/departments/12"
          onOpen={open}
          isDark={isDark}
          tr
        />
      </MemoryRouter>,
    );
    const link = screen.getByRole('link', { name: /Operations/ });
    expect(link).toHaveAttribute('href', '/crm/products/1/departments/12');
    fireEvent.click(link);
    expect(open).toHaveBeenCalledTimes(1);
    expect(screen.getByText('+7')).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(container.querySelector('button')).toBeNull();
  },
);
test('detail edit remains permission-gated and failed reads must not claim zero members', () => {
  const department = { id: 12, productId: 1, name: 'Operations', description: '' };
  const { rerender } = render(
    <DepartmentDetailHeader
      department={department}
      members={[]}
      loading={false}
      unavailable
      isDark={false}
      tr
      canManage={false}
      onEdit={jest.fn()}
      editLabel="Düzenle"
    />,
  );
  expect(screen.queryByRole('button', { name: 'Düzenle' })).toBeNull();
  expect(screen.getByText('Üye bilgisi alınamadı')).toBeInTheDocument();
  expect(screen.queryByText('Henüz üye yok')).toBeNull();
  rerender(
    <DepartmentDetailHeader
      department={department}
      members={members(3)}
      loading={false}
      isDark={false}
      tr
      canManage
      onEdit={jest.fn()}
      editLabel="Düzenle"
    />,
  );
  expect(screen.getByRole('button', { name: 'Düzenle' })).toBeInTheDocument();
});
test('offers adding members to an empty department only to managers', () => {
  const department = { id: 1, productId: 1, name: 'Support', description: '' };
  const add = jest.fn();
  const { rerender } = render(
    <DepartmentDetailHeader
      department={department}
      members={[]}
      loading={false}
      isDark={false}
      tr
      canManage
      onEdit={jest.fn()}
      editLabel="Düzenle"
      onAddMembers={add}
      addMembersLabel="Üye ekle"
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Üye ekle' }));
  expect(add).toHaveBeenCalled();
  rerender(
    <DepartmentDetailHeader
      department={department}
      members={[]}
      loading={false}
      isDark={false}
      tr
      canManage={false}
      onEdit={jest.fn()}
      editLabel="Düzenle"
      onAddMembers={add}
      addMembersLabel="Üye ekle"
    />,
  );
  expect(screen.queryByRole('button', { name: 'Üye ekle' })).toBeNull();
  rerender(
    <DepartmentDetailHeader
      department={department}
      members={members(2)}
      loading={false}
      isDark={false}
      tr
      canManage
      onEdit={jest.fn()}
      editLabel="Düzenle"
      onAddMembers={add}
      addMembersLabel="Üye ekle"
    />,
  );
  expect(screen.queryByRole('button', { name: 'Üye ekle' })).toBeNull();
});

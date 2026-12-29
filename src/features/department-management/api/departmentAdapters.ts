import { field, type EitherCase } from '@/lib/api/payload';
import { getProfileImageValue } from '@/lib/images/profileImageUrl';
import type { Department, DepartmentCategory, DepartmentMember, DepartmentMemberPreview, ProductUser } from '../types';

type Wire<T> = EitherCase<T> & { ID?: unknown };

type WireDepartment = Wire<Omit<Department, 'memberPreview'>> & {
  memberCount?: number;
  MemberCount?: number;
  memberPreview?: unknown;
};

/** Lists arrive as `{ [key]: [...] }` or as the bare array. */
function rowsOf(data: unknown, key: string): unknown[] {
  const rows = field(data, key);
  if (Array.isArray(rows)) return rows;
  return Array.isArray(data) ? data : [];
}

export function parseDepartmentCategory(raw: unknown): DepartmentCategory {
  const item = (raw ?? {}) as Wire<DepartmentCategory>;
  return {
    id: (item.id ?? item.ID ?? item.Id ?? 0) as number,
    productId: item.productId ?? item.ProductId ?? null,
    code: item.code ?? item.Code ?? '',
    name: item.name ?? item.Name ?? '',
    description: item.description ?? item.Description ?? '',
    dashboardTemplateKey: item.dashboardTemplateKey ?? item.DashboardTemplateKey ?? null,
    isSystem: item.isSystem ?? item.IsSystem ?? false,
  };
}

/** Negative ids are the API's built-in categories, returned when the database has no category table. */
export const parseDepartmentCategories = (data: unknown): DepartmentCategory[] =>
  rowsOf(data, 'categories')
    .map(parseDepartmentCategory)
    .filter(category => category.id !== 0 && category.name);

export function parseDepartment(raw: unknown, productId: number): Department {
  const d = (raw ?? {}) as WireDepartment;
  return {
    id: Number(d.id ?? d.ID ?? d.Id ?? 0),
    productId: Number(d.productId ?? d.ProductId ?? productId),
    name: d.name ?? d.Name ?? '',
    categoryId: d.categoryId ?? d.CategoryId ?? null,
    categoryCode: d.categoryCode ?? d.CategoryCode ?? null,
    categoryName: d.categoryName ?? d.CategoryName ?? null,
    dashboardTemplateKey: d.dashboardTemplateKey ?? d.DashboardTemplateKey ?? null,
    description: d.description ?? d.Description ?? '',
    sortOrder: d.sortOrder ?? d.SortOrder ?? null,
    createdAt: d.createdAt ?? d.CreatedAt ?? '',
    updatedAt: d.updatedAt ?? d.UpdatedAt,
    userCount: d.memberCount ?? d.MemberCount ?? d.userCount ?? d.UserCount ?? 0,
    memberPreview: (Array.isArray(d.memberPreview) ? (d.memberPreview as unknown[]) : [])
      .filter(member => Number(field(member, 'departmentId')) === Number(d.id ?? d.Id ?? d.ID))
      .map(member => ({
        userId: Number(field(member, 'userId')),
        userName: String(field(member, 'userName') ?? ''),
        role: field(member, 'role') as DepartmentMemberPreview['role'],
        avatarUrl: getProfileImageValue(member),
      })),
  };
}

/** Departments of another product are dropped. */
export const parseDepartments = (data: unknown, productId: number): Department[] =>
  rowsOf(data, 'departments')
    .map(row => parseDepartment(row, productId))
    .filter(department => Number(department.productId) === Number(productId));

export const parseDepartmentMembers = (data: unknown, departmentId: number): DepartmentMember[] =>
  rowsOf(data, 'users').map(row => ({
    id: (field(row, 'id', 'ID', 'Id') ?? 0) as number,
    userId: (field(row, 'userId', 'UserId', 'User_ID') ?? 0) as number,
    departmentId: (field(row, 'departmentId', 'DepartmentId') ?? departmentId) as number,
    userName: (field(row, 'userName', 'Name', 'UserName') ?? '') as string,
    email: (field(row, 'email', 'Email') ?? '') as string,
    joinDate: (field(row, 'joinDate', 'JoinDate') ?? '') as string,
    role: (field(row, 'role', 'Role') ?? 'member') as string,
    avatarUrl: getProfileImageValue(row) ?? null,
    profileImageUrl: (field(row, 'profileImageUrl', 'ProfileImageUrl') ?? null) as string | null,
  }));

export const parseProductUser = (row: unknown): ProductUser => ({
  id: Number(field(row, 'id', 'ID', 'Id') ?? 0),
  userId: Number(field(row, 'userId', 'UserId', 'User_ID') ?? 0),
  name: String(field(row, 'userName', 'UserName', 'name', 'Name', 'username') ?? ''),
  email: String(field(row, 'email', 'Email') ?? ''),
  role: String(field(row, 'roleName', 'RoleName', 'role') ?? 'member'),
  avatarUrl: getProfileImageValue(row) ?? null,
  profileImageUrl: (field(row, 'profileImageUrl', 'ProfileImageUrl') ?? null) as string | null,
});

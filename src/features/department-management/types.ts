export type { RequestFailure } from '@/features/product-management/types';

export interface DepartmentMemberPreview {
  userId: number;
  userName: string;
  avatarUrl?: string | null;
  role?: string;
}

export interface Department {
  id: number;
  productId: number;
  name: string;
  categoryId?: number | null;
  categoryCode?: string | null;
  categoryName?: string | null;
  dashboardTemplateKey?: string | null;
  description: string;
  sortOrder?: number | null;
  createdAt: string;
  updatedAt?: string;
  userCount?: number;
  memberPreview?: DepartmentMemberPreview[];
}

export interface DepartmentCategory {
  id: number;
  productId?: number | null;
  code: string;
  name: string;
  description?: string | null;
  dashboardTemplateKey?: string | null;
  isSystem?: boolean;
}

export interface DepartmentMember {
  id: number;
  userId: number;
  departmentId: number;
  userName: string;
  email: string;
  joinDate: string;
  role?: string;
  avatarUrl?: string | null;
  profileImageUrl?: string | null;
}

/** Person of the product, who can be added to one of its departments. */
export interface ProductUser {
  id: number;
  userId: number;
  name: string;
  email: string;
  role: string;
  avatarUrl?: string | null;
  profileImageUrl?: string | null;
}

export interface DepartmentForm {
  name: string;
  /** Value of the category select; see utils/departmentCategoryChoices. */
  categoryId: string;
  description: string;
  sortOrder: string;
}

export type DepartmentSection = 'overview' | 'members' | 'settings' | 'audit';

export type DepartmentMemberRole = 'member' | 'manager';

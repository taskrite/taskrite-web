export type ProductRoleName = string;

export interface ProductRoleOption {
  value: ProductRoleName;
  label: ProductRoleName;
}

export interface ProductRoleCatalogItem extends ProductRoleOption {
  id?: number;
  key: string;
  name: string;
  description?: string;
  canManageMembers: boolean;
  canAccessDeliveryControl: boolean;
  canAccessBilling: boolean;
  sortOrder?: number;
  isActive?: boolean;
}

export const FALLBACK_PRODUCT_ROLES: ProductRoleCatalogItem[] = [
  {
    key: 'cto',
    value: 'CTO',
    label: 'CTO',
    name: 'CTO',
    canManageMembers: true,
    canAccessDeliveryControl: true,
    canAccessBilling: true,
  },
  {
    key: 'product-owner',
    value: 'Product Owner',
    label: 'Product Owner',
    name: 'Product Owner',
    canManageMembers: true,
    canAccessDeliveryControl: true,
    canAccessBilling: true,
  },
  {
    key: 'project-manager',
    value: 'Project Manager',
    label: 'Project Manager',
    name: 'Project Manager',
    canManageMembers: true,
    canAccessDeliveryControl: true,
    canAccessBilling: true,
  },
  {
    key: 'business-analyst',
    value: 'Business Analyst',
    label: 'Business Analyst',
    name: 'Business Analyst',
    canManageMembers: false,
    canAccessDeliveryControl: true,
    canAccessBilling: false,
  },
  {
    key: 'software-developer',
    value: 'Software Developer',
    label: 'Software Developer',
    name: 'Software Developer',
    canManageMembers: false,
    canAccessDeliveryControl: false,
    canAccessBilling: false,
  },
  {
    key: 'frontend-developer',
    value: 'Frontend Developer',
    label: 'Frontend Developer',
    name: 'Frontend Developer',
    canManageMembers: false,
    canAccessDeliveryControl: false,
    canAccessBilling: false,
  },
  {
    key: 'backend-developer',
    value: 'Backend Developer',
    label: 'Backend Developer',
    name: 'Backend Developer',
    canManageMembers: false,
    canAccessDeliveryControl: false,
    canAccessBilling: false,
  },
  {
    key: 'fullstack-developer',
    value: 'Fullstack Developer',
    label: 'Fullstack Developer',
    name: 'Fullstack Developer',
    canManageMembers: false,
    canAccessDeliveryControl: false,
    canAccessBilling: false,
  },
  {
    key: 'qa-engineer',
    value: 'QA Engineer',
    label: 'QA Engineer',
    name: 'QA Engineer',
    canManageMembers: false,
    canAccessDeliveryControl: false,
    canAccessBilling: false,
  },
  {
    key: 'ui-ux-designer',
    value: 'UI/UX Designer',
    label: 'UI/UX Designer',
    name: 'UI/UX Designer',
    canManageMembers: false,
    canAccessDeliveryControl: false,
    canAccessBilling: false,
  },
  {
    key: 'devops-engineer',
    value: 'DevOps Engineer',
    label: 'DevOps Engineer',
    name: 'DevOps Engineer',
    canManageMembers: false,
    canAccessDeliveryControl: false,
    canAccessBilling: false,
  },
  {
    key: 'scrum-master',
    value: 'Scrum Master',
    label: 'Scrum Master',
    name: 'Scrum Master',
    canManageMembers: false,
    canAccessDeliveryControl: true,
    canAccessBilling: false,
  },
  {
    key: 'mobile-developer',
    value: 'Mobile Developer',
    label: 'Mobile Developer',
    name: 'Mobile Developer',
    canManageMembers: false,
    canAccessDeliveryControl: false,
    canAccessBilling: false,
  },
  {
    key: 'data-scientist',
    value: 'Data Scientist',
    label: 'Data Scientist',
    name: 'Data Scientist',
    canManageMembers: false,
    canAccessDeliveryControl: false,
    canAccessBilling: false,
  },
  {
    key: 'other',
    value: 'Other',
    label: 'Other',
    name: 'Other',
    canManageMembers: false,
    canAccessDeliveryControl: false,
    canAccessBilling: false,
  },
];

const ROLE_ALIASES: Record<string, ProductRoleName> = {
  cto: 'CTO',
  admin: 'CTO',
  owner: 'CTO',
  'product owner': 'Product Owner',
  po: 'Product Owner',
  'project manager': 'Project Manager',
  'product manager': 'Project Manager',
  pm: 'Project Manager',
  'business analyst': 'Business Analyst',
  ba: 'Business Analyst',
  'software developer': 'Software Developer',
  developer: 'Software Developer',
  member: 'Software Developer',
  user: 'Software Developer',
  'frontend developer': 'Frontend Developer',
  'front end developer': 'Frontend Developer',
  'backend developer': 'Backend Developer',
  'back end developer': 'Backend Developer',
  'fullstack developer': 'Fullstack Developer',
  'full stack developer': 'Fullstack Developer',
  'qa engineer': 'QA Engineer',
  'ui/ux designer': 'UI/UX Designer',
  'ui ux designer': 'UI/UX Designer',
  'devops engineer': 'DevOps Engineer',
  devops: 'DevOps Engineer',
  'scrum master': 'Scrum Master',
  'mobile developer': 'Mobile Developer',
  'data scientist': 'Data Scientist',
  other: 'Other',
};

function normalizeProductRoleKey(role?: string | null) {
  return (role || '').trim().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').toLowerCase();
}

export function normalizeProductRole(
  role?: string | null,
  catalog: ProductRoleCatalogItem[] = FALLBACK_PRODUCT_ROLES,
): ProductRoleName {
  const key = (role || '').trim().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').toLowerCase();
  const catalogRole = findProductRole(role, catalog);
  return catalogRole?.name || ROLE_ALIASES[key] || 'Software Developer';
}

function findProductRole(role?: string | null, catalog: ProductRoleCatalogItem[] = FALLBACK_PRODUCT_ROLES) {
  const key = normalizeProductRoleKey(role);
  if (!key) return undefined;

  return catalog.find(item => {
    const values = [item.key, item.name, item.value, item.label].map(normalizeProductRoleKey);
    return values.includes(key);
  });
}

// Unlike display normalization, an unknown role must never become Software Developer.
export function findAuthorizedProductRole(role: string, catalog: ProductRoleCatalogItem[]) {
  return findProductRole(role, catalog) ?? findProductRole(ROLE_ALIASES[normalizeProductRoleKey(role)], catalog);
}

export function canManageMembersRole(role?: string | null, catalog: ProductRoleCatalogItem[] = FALLBACK_PRODUCT_ROLES) {
  const catalogRole = findProductRole(role, catalog);
  if (catalogRole) return catalogRole.canManageMembers;
  return ['CTO', 'Product Owner', 'Project Manager'].includes(normalizeProductRole(role, catalog));
}

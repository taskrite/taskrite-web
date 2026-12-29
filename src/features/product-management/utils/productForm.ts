import type { Product, ProductFormState, TeamMember } from '../types';

export const MAX_PRODUCT_IMAGE_BYTES = 1024 * 1024;

export const EMPTY_PRODUCT_FORM: ProductFormState = {
  name: '',
  manager: '',
  manager_user_id: 0,
  description: '',
  status: 'active',
  productImageUrl: '',
};

export const productToForm = (product: Product): ProductFormState => ({
  name: product.name,
  manager: product.manager,
  manager_user_id: product.managerUserId,
  description: product.description,
  status: product.status,
  productImageUrl: product.productImageUrl || '',
});

/** A new product always counts as changed; the manager's display name follows its id and is not compared. */
export function isProductFormChanged(form: ProductFormState, original: Product | null): boolean {
  if (!original) return true;
  const saved = productToForm(original);
  return (Object.keys(saved) as Array<keyof ProductFormState>).some(
    key => key !== 'manager' && form[key] !== saved[key],
  );
}

/** Fields shared by the create and update requests. The API stores the status as 1 (active) or 0. */
export const productFormPayload = (form: ProductFormState) => ({
  name: form.name,
  description: form.description,
  status: form.status === 'active' ? 1 : 0,
  productImageUrl: form.productImageUrl || null,
});

type Creator = { userId?: number; username: string; email?: string };

/** People who can be chosen as manager: the team of an existing product, or its creator for a new one. */
export function productManagerOptions({
  product,
  teamMembers,
  creator,
  managerRoleLabel,
}: {
  product: Product | null;
  teamMembers: TeamMember[];
  creator: Creator | null;
  managerRoleLabel: string;
}): TeamMember[] {
  if (product) {
    const members = teamMembers.filter(member => member.productId === product.id);
    if (members.some(member => member.userId === product.managerUserId)) return members;
    const currentManager: TeamMember = {
      id: 0,
      userId: product.managerUserId,
      productId: product.id,
      name: product.manager,
      email: '',
      role: managerRoleLabel,
      joinDate: '',
    };
    return [currentManager, ...members];
  }
  if (!creator) return [];
  return [
    {
      id: 1,
      userId: creator.userId || 0,
      productId: 0,
      name: creator.username,
      email: creator.email || '',
      role: 'Developer',
      joinDate: '',
    },
  ];
}

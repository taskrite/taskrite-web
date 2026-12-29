import type { ProductWorkspace } from './productAccount';

/** One row of the workspace and product picker. */
export type PickerOption = {
  id: number;
  name: string;
  /** Full name for assistive technology and the tooltip. */
  label: string;
  /** Second line: the product count of a workspace, or where a product belongs. */
  context: string;
  image?: string | null;
  description?: string;
};

export function groupByAccount(products: ProductWorkspace[]) {
  const groups = new Map<number | null, ProductWorkspace[]>();
  for (const product of products) {
    const group = groups.get(product.accountId);
    if (group) group.push(product);
    else groups.set(product.accountId, [product]);
  }
  return groups;
}

export function workspaceOption(account: { id: number; name: string }, context: string): PickerOption {
  return { id: account.id, name: account.name, label: account.name, context, image: null, description: '' };
}

/** Products of one workspace. Names that differ only in case get their id as well, so they can be told apart. */
export function productOptions(
  products: ProductWorkspace[],
  workspaceName: string | undefined,
  locale: string,
): PickerOption[] {
  const nameKey = (product: ProductWorkspace) => product.name.normalize('NFC').toLocaleLowerCase(locale);
  const nameCounts = new Map<string, number>();
  for (const product of products) nameCounts.set(nameKey(product), (nameCounts.get(nameKey(product)) ?? 0) + 1);

  return products.map(product => {
    const workspace = workspaceName || product.accountName;
    const reference = (nameCounts.get(nameKey(product)) ?? 0) > 1 ? `#${product.id}` : '';
    return {
      id: product.id,
      name: product.name,
      label: [product.name, workspace, reference].filter(Boolean).join(', '),
      context: [workspace, reference].filter(Boolean).join(' · '),
      image: product.productImageUrl,
      description: product.description,
    };
  });
}

/** Options whose name or description contains the text the person typed. */
export function filterOptions(options: PickerOption[], search: string, locale: string): PickerOption[] {
  const query = search.trim().toLocaleLowerCase(locale);
  return options.filter(option =>
    [option.name, option.description].some(value => value?.toLocaleLowerCase(locale).includes(query)),
  );
}

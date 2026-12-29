// Jira-style product keys ("MOB" in MOB-12), derived from the product name so no schema change is
// needed. Task numbers stay the global task id; the key only says which product the task belongs to.
// Keys are unique within the user's product list (a clash gets a numeric suffix: MOB, MOB2).

const DEFAULT_TASK_KEY_PREFIX = 'TR';
const KEY_PATTERN = /^[A-Z][A-Z0-9]{0,9}$/;

const TURKISH_FOLD: Record<string, string> = {
  ç: 'c',
  ğ: 'g',
  ı: 'i',
  İ: 'i',
  ö: 'o',
  ş: 's',
  ü: 'u',
  Ç: 'c',
  Ğ: 'g',
  Ö: 'o',
  Ş: 's',
  Ü: 'u',
};

function words(name: string): string[] {
  return name
    .replace(/[çğıİöşüÇĞÖŞÜ]/g, ch => TURKISH_FOLD[ch] ?? ch)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .split(/[^A-Z0-9]+/)
    .filter(Boolean);
}

/** "Mobil" -> MOB, "Acme Mobil" -> AM, "Customer Support Portal" -> CSP, "" -> TR. */
export function deriveProductKey(name: string): string {
  const parts = words(name).filter(part => /^[A-Z]/.test(part));
  if (parts.length === 0) return DEFAULT_TASK_KEY_PREFIX;
  const key =
    parts.length === 1
      ? parts[0].slice(0, 3)
      : parts
          .slice(0, 4)
          .map(part => part[0])
          .join('');
  return key.length >= 2 ? key : parts[0].slice(0, 3);
}

export function deriveProductKeys(products: readonly { id: number; name: string }[]): Map<number, string> {
  const keys = new Map<number, string>();
  const used = new Set<string>();
  for (const product of [...products].sort((a, b) => a.id - b.id)) {
    const base = deriveProductKey(product.name);
    let key = base;
    let suffix = 2;
    while (used.has(key)) key = `${base}${suffix++}`;
    used.add(key);
    keys.set(product.id, key);
  }
  return keys;
}

// Registry fed by the product context, so any component can format a key without extra props.
let byId = new Map<number, string>();
let currentProductId: number | null = null;

export function registerProductKeys(products: readonly { id: number; name: string }[], current: number | null): void {
  byId = deriveProductKeys(products);
  currentProductId = current;
}

export function productKeyFor(productId?: number | string | null): string {
  const id = productId == null || productId === '' ? currentProductId : Number(productId);
  return (id != null && byId.get(id)) || DEFAULT_TASK_KEY_PREFIX;
}

export function hasProductKey(productId: number | string | null | undefined): boolean {
  return productId != null && productId !== '' && byId.has(Number(productId));
}

export function productIdForKey(prefix: string): number | null {
  const wanted = prefix.toUpperCase();
  if (!KEY_PATTERN.test(wanted)) return null;
  for (const [id, key] of byId) if (key === wanted) return id;
  return null;
}

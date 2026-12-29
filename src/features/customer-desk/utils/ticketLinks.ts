/** Characters of a reference after its product prefix, e.g. 7KQ2M9XD of CT-7KQ2-M9XD. */
const REFERENCE_CODE_LENGTH = 8;

/** Display label for operations staff: the reference, or the internal number when a database has no codes yet. */
export function deskTicketLabel(ticket: { id: number; reference?: string | null }) {
  return ticket.reference || `#${ticket.id}`;
}

/** Shareable desk key: the compact reference code (e.g. 7KQ2M9XD); the numeric id only for un-migrated databases. */
export function deskTicketKey(ticket: { id: number; reference?: string | null }) {
  const code = (ticket.reference ?? '')
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase()
    .slice(-REFERENCE_CODE_LENGTH);
  return code.length === REFERENCE_CODE_LENGTH ? code : String(ticket.id);
}

export function buildCustomerPortalUrl(accessKey: string) {
  return `${window.location.origin}/customer-portal/${accessKey}`;
}

/** Normalizes a ?ticket= value ("CT-7KQ2-M9XD", "7kq2m9xd" or a legacy number) to the key the desk uses. */
export function normalizeTicketKey(value: string | null) {
  const compact = (value ?? '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  if (compact.length >= REFERENCE_CODE_LENGTH) return compact.slice(-REFERENCE_CODE_LENGTH);
  return /^\d+$/.test(compact) ? compact : null;
}

export function createTicketHref(productId: number) {
  return `/crm/support-tickets?newTicket=1&createProductId=${productId}`;
}

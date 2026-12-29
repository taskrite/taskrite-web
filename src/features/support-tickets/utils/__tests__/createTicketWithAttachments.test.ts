import {
  attachmentAllowed,
  attachmentRequestId,
  createTicketWithAttachments,
  type TicketCreateSession,
} from '../createTicketWithAttachments';
const file = new File(['report'], 'report.pdf', { type: 'application/pdf' });
beforeAll(() =>
  Object.defineProperty(globalThis, 'crypto', { configurable: true, value: jest.requireActual('crypto').webcrypto }),
);
const session = (): TicketCreateSession => ({
  ticketId: null,
  attachments: [{ file, requestId: 'same-upload-id', status: 'pending' }],
});

test('does not upload anything when ticket creation fails and preserves the input session', async () => {
  const input = session();
  const upload = jest.fn();
  await expect(
    createTicketWithAttachments(input, {
      create: async () => {
        throw new Error('Denied');
      },
      upload,
      isCurrent: () => true,
      update: jest.fn(),
    }),
  ).rejects.toThrow('Denied');
  expect(upload).not.toHaveBeenCalled();
  expect(input.ticketId).toBeNull();
  expect(input.attachments[0].status).toBe('pending');
});
test('retries failed uploads on the same confirmed ticket using the same request ID', async () => {
  const create = jest.fn(async () => ({ id: 77 })),
    upload = jest.fn().mockRejectedValueOnce(new Error('quota/network')).mockResolvedValueOnce({});
  const ops = { create, upload, isCurrent: () => true, update: jest.fn() };
  const partial = await createTicketWithAttachments(session(), ops);
  expect(partial.ticketId).toBe(77);
  expect(partial.attachments[0].status).toBe('error');
  const finished = await createTicketWithAttachments(partial, ops);
  expect(create).toHaveBeenCalledTimes(1);
  expect(finished.attachments[0].status).toBe('uploaded');
  expect(upload.mock.calls.map(([id, job]) => [id, job.requestId])).toEqual([
    [77, 'same-upload-id'],
    [77, 'same-upload-id'],
  ]);
});
test('does not reupload completed jobs and stops when workspace ownership changes', async () => {
  let current = true;
  const input = session();
  input.attachments.push({ file, requestId: 'second', status: 'pending' });
  const upload = jest.fn(async () => {
    current = false;
  });
  const update = jest.fn();
  await createTicketWithAttachments(input, {
    create: async () => ({ Id: 9 }),
    upload,
    isCurrent: () => current,
    update,
  });
  expect(upload).toHaveBeenCalledTimes(1);
  expect(update).toHaveBeenCalledTimes(1);
  const done = session();
  done.ticketId = 9;
  done.attachments[0].status = 'uploaded';
  const create = jest.fn();
  await createTicketWithAttachments(done, { create, upload, isCurrent: () => true, update });
  expect(create).not.toHaveBeenCalled();
  expect(upload).toHaveBeenCalledTimes(1);
});
test('requires a confirmed ticket ID before attaching files', async () => {
  const upload = jest.fn();
  await expect(
    createTicketWithAttachments(session(), {
      create: async () => ({}),
      upload,
      isCurrent: () => true,
      update: jest.fn(),
    }),
  ).rejects.toThrow('SUPPORT_CREATE_ID_UNAVAILABLE');
  expect(upload).not.toHaveBeenCalled();
});
test('applies current extension/size limits and generates GUID upload keys', () => {
  expect(attachmentAllowed(file)).toBe(true);
  expect(attachmentAllowed(new File(['x'], 'script.svg'))).toBe(false);
  expect(attachmentAllowed(new File([], 'empty.txt'))).toBe(false);
  const large = new File(['x'], 'large.pdf');
  Object.defineProperty(large, 'size', { value: 50 * 1024 * 1024 + 1 });
  expect(attachmentAllowed(large)).toBe(false);
  expect(attachmentRequestId()).toMatch(/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
});

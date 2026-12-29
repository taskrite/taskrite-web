import { apiErrorFromResponse } from '@/lib/api/apiErrors';

/** A rejected file share with a machine-readable reason (e.g. "attachment_file_too_large"). */
export class AttachmentRequestError extends Error {
  constructor(
    public readonly code: string,
    public readonly status: number,
  ) {
    super(code);
    this.name = 'AttachmentRequestError';
  }
}

/** Reads a ticket API answer. Shared by the staff API and the public portal, which send their requests differently. */
export async function readTicketResponse<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const code = (data as { message?: unknown } | null)?.message;
    if (typeof code === 'string' && /^attachment_[a-z_]+$/.test(code))
      throw new AttachmentRequestError(code, response.status);
    throw await apiErrorFromResponse(response, 'report.manage', data);
  }
  return data as T;
}

export async function readAttachmentFile(response: Response) {
  if (!response.ok) throw await apiErrorFromResponse(response, 'report.manage');
  return response.blob();
}

export function attachmentForm(file: File) {
  const body = new FormData();
  body.append('file', file, file.name);
  return body;
}

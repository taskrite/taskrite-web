export interface Base64UploadPayload {
  fileName: string;
  mimeType: string;
  base64Data: string;
}

function fileToBase64DataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
        return;
      }
      reject(new Error('File could not be converted to base64'));
    };
    reader.onerror = () => reject(reader.error ?? new Error('File could not be read'));
    reader.readAsDataURL(file);
  });
}

export async function buildBase64UploadPayload(file: File): Promise<Base64UploadPayload> {
  const base64Data = await fileToBase64DataUrl(file);
  return {
    fileName: file.name,
    mimeType: file.type || 'application/octet-stream',
    base64Data,
  };
}

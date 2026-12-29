import { useState } from 'react';
import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import { saveBlob } from '@/lib/files/saveBlob';

type DownloadState = 'idle' | 'loading' | 'error';

/** Downloads shared files, and the state of each download. */
export function useFileDownloads() {
  const [states, setStates] = useState<Record<number, DownloadState>>({});
  const setState = (fileId: number, state: DownloadState) => setStates(current => ({ ...current, [fileId]: state }));

  const download = async (fileId: number, fileName: string) => {
    setState(fileId, 'loading');
    try {
      const response = await authFetch(API_URLS.cdnFileServe(fileId), { cache: 'no-store' });
      if (!response.ok) {
        setState(fileId, 'error');
        return;
      }
      saveBlob(await response.blob(), fileName || 'file');
      setState(fileId, 'idle');
    } catch {
      setState(fileId, 'error');
    }
  };

  return { states, download };
}

export type FileDownloads = ReturnType<typeof useFileDownloads>;

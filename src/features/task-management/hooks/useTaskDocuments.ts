import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import API_URLS from '@/config/apiConfig';
import { translate, translateFor } from '@/i18n';
import { authFetch } from '@/lib/api/apiClient';
import { ensureApiSuccess } from '@/lib/api/apiErrors';
import { saveBlob } from '@/lib/files/saveBlob';
import type { CdnFile } from '../types';
import { upsertCdnFile } from '../utils/cdnFileState';
import { buildTaskDocumentsSummary } from '../utils/viewModels';
import { isScopeExpired } from './lib/taskScope';
import type { AppDialog, StateSetter } from './lib/workspaceTypes';
import type { TaskFeedback } from './useTaskFeedback';
import type { TaskMutations } from './useTaskMutations';
import type { TaskWorkspaceState } from './useTaskWorkspaceState';

const BYTES_PER_MB = 1024 * 1024;

const isPreviewable = (file: CdnFile) => file.mimeType.startsWith('image/') || file.mimeType === 'application/pdf';
const asFileList = (files: CdnFile[]) => (Array.isArray(files) ? files : []);

type TaskDocumentsOptions = {
  currentProductId: number | null;
  workspace: Pick<TaskWorkspaceState, 'selectedTask' | 'selectedTaskRef'>;
  documents: {
    cdnFiles: CdnFile[];
    setCdnFiles: StateSetter<CdnFile[]>;
    fetchCdnFiles: (taskId: number) => Promise<void>;
  };
  /** Previews are downloaded only while the documents are on screen. */
  visible: boolean;
  maxUploadFileMb: number | null | undefined;
  captureScope: TaskMutations['captureScope'];
  appDialog: AppDialog;
  feedback: TaskFeedback;
};

/** Files attached to the open task: upload, preview, download and delete. */
export function useTaskDocuments({
  currentProductId,
  workspace: { selectedTask, selectedTaskRef },
  documents: { cdnFiles, setCdnFiles, fetchCdnFiles },
  visible,
  maxUploadFileMb,
  captureScope,
  appDialog,
  feedback: { addNotification, locale, reportError },
}: TaskDocumentsOptions) {
  const [cdnUploading, setCdnUploading] = useState(false);
  const [cdnDragOver, setCdnDragOver] = useState(false);
  const [previewCdnFile, setPreviewCdnFile] = useState<CdnFile | null>(null);
  const [cdnImageObjectUrls, setCdnImageObjectUrls] = useState<Record<number, string>>({});
  const [cdnImageLoadingIds, setCdnImageLoadingIds] = useState<number[]>([]);
  const summary = useMemo(() => buildTaskDocumentsSummary(cdnFiles), [cdnFiles]);

  const ensureCdnImageObjectUrl = useCallback(
    async (file: CdnFile) => {
      if (!isPreviewable(file) || cdnImageObjectUrls[file.id] || cdnImageLoadingIds.includes(file.id)) return;

      setCdnImageLoadingIds(current => [...current, file.id]);
      try {
        const response = await authFetch(API_URLS.cdnFileServe(file.id));
        await ensureApiSuccess(response, 'task.update');
        const blobUrl = URL.createObjectURL(await response.blob());
        setCdnImageObjectUrls(current => {
          if (current[file.id]) {
            URL.revokeObjectURL(blobUrl);
            return current;
          }
          return { ...current, [file.id]: blobUrl };
        });
      } catch (error) {
        if (!isScopeExpired(error)) console.error('CDN preview load error:', error);
      } finally {
        setCdnImageLoadingIds(current => current.filter(id => id !== file.id));
      }
    },
    [cdnImageLoadingIds, cdnImageObjectUrls],
  );

  const objectUrlsRef = useRef<Record<number, string>>({});
  useEffect(() => {
    objectUrlsRef.current = cdnImageObjectUrls;
  }, [cdnImageObjectUrls]);

  useEffect(() => {
    if (!visible) return;
    cdnFiles.filter(isPreviewable).forEach(file => {
      if (!cdnImageObjectUrls[file.id]) void ensureCdnImageObjectUrl(file);
    });
  }, [cdnFiles, cdnImageObjectUrls, ensureCdnImageObjectUrl, visible]);

  // Previews of files that are no longer listed (another task, or deleted) are released.
  useEffect(() => {
    const listedIds = new Set(cdnFiles.map(file => file.id));
    setCdnImageObjectUrls(current => {
      const staleIds = Object.keys(current)
        .map(Number)
        .filter(id => !listedIds.has(id));
      if (staleIds.length === 0) return current;
      const next = { ...current };
      staleIds.forEach(id => {
        URL.revokeObjectURL(current[id]);
        delete next[id];
      });
      return next;
    });
  }, [cdnFiles]);

  useEffect(() => () => Object.values(objectUrlsRef.current).forEach(url => URL.revokeObjectURL(url)), []);

  const handleCdnUpload = async (file: File) => {
    if (!selectedTask || !currentProductId) return;
    const taskId = selectedTask.id;
    const { isCurrent } = captureScope();
    if (typeof maxUploadFileMb === 'number' && file.size > maxUploadFileMb * BYTES_PER_MB) {
      addNotification(
        translate(locale, 'common.fileTooLarge', { size: (file.size / BYTES_PER_MB).toFixed(1), max: maxUploadFileMb }),
        'error',
      );
      return;
    }
    setCdnUploading(true);
    try {
      const body = new FormData();
      body.append('file', file);
      const response = await authFetch(API_URLS.cdnUpload(currentProductId, 'tasks', taskId), {
        method: 'POST',
        body,
      });
      await ensureApiSuccess(response, 'task.update');
      const uploaded: CdnFile = await response.json();
      if (!isCurrent() || selectedTaskRef.current?.id !== taskId) return;
      setCdnFiles(current => upsertCdnFile(asFileList(current), uploaded));
    } catch (error: unknown) {
      reportError(error);
    } finally {
      setCdnUploading(false);
    }
  };

  const handleCdnDelete = async (fileId: number) =>
    appDialog.guard(async () => {
      if (!currentProductId) return;
      const confirmed = await appDialog.confirm({
        description: translateFor(locale.startsWith('tr'), 'ui.taskManagement.deleteDocument'),
        variant: 'danger',
      });
      if (!confirmed) return;
      setCdnFiles(current => asFileList(current).filter(file => file.id !== fileId));
      try {
        const response = await authFetch(API_URLS.cdnFileDelete(fileId, currentProductId), { method: 'DELETE' });
        await ensureApiSuccess(response, 'task.update');
      } catch {
        if (selectedTask) void fetchCdnFiles(selectedTask.id);
        addNotification(translate(locale, 'ui.taskManagement.documentNotDeleted'), 'error');
      }
    }, undefined);

  const handleDownloadCdnFile = async (fileId: number, fileName: string) => {
    try {
      const response = await authFetch(API_URLS.cdnFileServe(fileId));
      if (!response.ok) throw new Error(`Sunucu hatası: ${response.status} ${response.statusText}`);
      saveBlob(await response.blob(), fileName);
    } catch (error: unknown) {
      console.error('CDN file download error:', error);
      reportError(error);
    }
  };

  return {
    cdnFiles,
    cdnUploading,
    cdnDragOver,
    setCdnDragOver,
    cdnImageObjectUrls,
    cdnImageLoadingIds,
    totalCdnFileSizeLabel: summary.totalCdnFileSizeLabel,
    latestCdnFile: summary.latestCdnFile,
    imageCdnFileCount: summary.imageCdnFileCount,
    previewCdnFile,
    previewCdnFileUrl: previewCdnFile ? (cdnImageObjectUrls[previewCdnFile.id] ?? null) : null,
    setPreviewCdnFile,
    ensureCdnImageObjectUrl,
    handleCdnUpload,
    handleCdnDelete,
    handleDownloadCdnFile,
  };
}

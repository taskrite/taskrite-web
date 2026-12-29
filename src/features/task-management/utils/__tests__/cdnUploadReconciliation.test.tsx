import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { useTaskRealtimeSync } from '../../hooks/useTaskRealtimeSync';
import { upsertCdnFile } from '../cdnFileState';
import type { CdnFile, Task } from '../../types';

const file: CdnFile = {
  id: 61,
  originalName: 'document.pdf',
  mimeType: 'application/pdf',
  fileSize: 1024,
  uploadDate: '2026-10-27T10:00:00Z',
  uploaderName: 'Synthetic',
  uploadedBy: 7,
  module: 'tasks',
  entityId: 1,
  url: '/api/cdn/file/61',
};
function setup() {
  const listeners = new Map<string, Set<(payload: any) => void>>();
  const connection = {
    on: jest.fn((event: string, handler: any) => {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event)!.add(handler);
    }),
    off: jest.fn((event: string, handler: any) => listeners.get(event)?.delete(handler)),
    invoke: jest.fn(async () => {}),
    emit: (payload: any) => listeners.get('CdnFileUploaded')?.forEach(handler => handler(payload)),
  };
  const selectedTaskRef = { current: { id: 1, productId: 3, attachments: [] } as unknown as Task };
  const unused = jest.fn(),
    translate = (key: string) => key;
  const view = renderHook(() => {
    const [files, setFiles] = React.useState<CdnFile[]>([]);
    const [tasks, setTasks] = React.useState<Task[]>([selectedTaskRef.current]);
    const [selected, setSelected] = React.useState<Task | null>(selectedTaskRef.current);
    useTaskRealtimeSync({
      connection,
      currentProductId: 3,
      currentSprint: null,
      selectedTaskRef,
      setTasks,
      setSelectedTask: setSelected,
      setEditingTask: unused,
      setShowTaskDetail: unused,
      setSubtasks: unused,
      setCdnFiles: setFiles,
      setColumns: unused,
      addNotification: unused,
      t: translate,
    });
    return { files, setFiles, tasks, selected };
  });
  return { ...view, connection };
}
test('reproduces the previous SignalR-first then unconditional HTTP prepend duplicate, which a reload clears', () => {
  const view = setup();
  act(() => view.connection.emit(file));
  act(() => view.result.current.setFiles(previous => [file, ...previous]));
  expect(view.result.current.files.map(f => f.id)).toEqual([61, 61]);
  act(() => view.result.current.setFiles([file]));
  expect(view.result.current.files).toHaveLength(1);
});
test.each(['signal-first', 'http-first'])(
  '%s delivery produces one document without F5, even with replayed events',
  order => {
    const view = setup();
    const http = () => view.result.current.setFiles(previous => upsertCdnFile(previous, file));
    act(() => {
      if (order === 'signal-first') view.connection.emit(file);
      else http();
    });
    act(() => {
      if (order === 'signal-first') http();
      else view.connection.emit(file);
    });
    act(() => {
      for (let i = 0; i < 10; i++) view.connection.emit({ ...file, id: '61', uploaderName: 'Updated name' });
    });
    expect(view.result.current.files).toHaveLength(1);
    expect(view.result.current.files[0].id).toBe(61);
    expect(view.result.current.files[0].uploaderName).toBe('Updated name');
    expect(view.result.current.selected?.attachments).toHaveLength(1);
    expect(view.result.current.tasks[0].attachments).toHaveLength(1);
    console.log(
      'TR_TASK_CDN_RECONCILIATION',
      JSON.stringify({ order, afterRows: view.result.current.files.length, signalReplay: 10 }),
    );
  },
);
test('two distinct IDs with the same filename stay as two legitimate documents', () => {
  const view = setup();
  act(() => {
    view.connection.emit(file);
    view.connection.emit({ ...file, id: 62, url: '/api/cdn/file/62' });
  });
  act(() => view.result.current.setFiles(previous => upsertCdnFile(previous, file)));
  expect(view.result.current.files.map(f => f.id)).toEqual([62, 61]);
});
test('collapses existing duplicate IDs and rejects malformed events or events for another task', () => {
  const view = setup();
  act(() => view.result.current.setFiles([file, { ...file }]));
  act(() => view.connection.emit(file));
  expect(view.result.current.files).toHaveLength(1);
  act(() => {
    view.connection.emit({ ...file, id: 0 });
    view.connection.emit({ ...file, id: 99, entityId: 2 });
  });
  expect(view.result.current.files).toHaveLength(1);
  expect(view.result.current.selected?.attachments).toHaveLength(1);
});

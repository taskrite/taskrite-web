interface DevicePreferences {
  cameraDeviceId: string;
  microphoneDeviceId: string;
}

const STORAGE_KEY = 'taskrite.calls.devices';

/** The devices chosen last time; empty ids mean the system default. */
export function readDevicePreferences(): DevicePreferences {
  try {
    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '{}') as {
      camera?: unknown;
      microphone?: unknown;
    };
    return {
      cameraDeviceId: typeof stored.camera === 'string' ? stored.camera : '',
      microphoneDeviceId: typeof stored.microphone === 'string' ? stored.microphone : '',
    };
  } catch {
    return { cameraDeviceId: '', microphoneDeviceId: '' };
  }
}

export function saveDevicePreferences({ cameraDeviceId, microphoneDeviceId }: DevicePreferences) {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ camera: cameraDeviceId, microphone: microphoneDeviceId }),
    );
  } catch {
    /* Storage may be disabled. */
  }
}

// Retired UI-only lock state. Never read it or clear auth, scope or preferences.
const legacyKeys = ['app_locked', 'app_lock_token', 'app_last_activity', 'app_lock_tamper_count'] as const;

export function removeLegacyScreenLockState(): void {
  for (const storageName of ['localStorage', 'sessionStorage'] as const) {
    for (const key of legacyKeys) {
      try {
        window[storageName].removeItem(key);
      } catch {
        // Disabled/restricted storage must not prevent application startup.
      }
    }
  }
}

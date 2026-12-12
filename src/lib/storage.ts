import type { LedgerState } from '../types/ledger';

const STORAGE_KEY = 'hisaab_ledger_v1';
export const ONBOARDED_KEY = 'sable_onboarded';
export const LAST_BACKUP_KEY = 'sable_last_backup';

export function createEmptyLedger(): LedgerState {
  return {
    balances: { online: 0, cash: 0, groww: 0 },
    entries: [],
  };
}

export function isOnboarded(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(ONBOARDED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setOnboarded(value: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (value) {
      window.localStorage.setItem(ONBOARDED_KEY, 'true');
    } else {
      window.localStorage.removeItem(ONBOARDED_KEY);
    }
  } catch {
    // Ignore storage errors cleanly
  }
}

export function getLastBackupDate(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(LAST_BACKUP_KEY);
  } catch {
    return null;
  }
}

export function setLastBackupDate(isoString: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LAST_BACKUP_KEY, isoString);
  } catch {
    // Ignore storage errors cleanly
  }
}

/**
 * Isolated storage adapter.
 * Swapping localStorage for IndexedDB later requires updating only this file.
 */
export function loadLedger(): LedgerState {
  if (typeof window === 'undefined') {
    return createEmptyLedger();
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createEmptyLedger();
    }
    const parsed = JSON.parse(raw) as LedgerState;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !parsed.balances ||
      !Array.isArray(parsed.entries)
    ) {
      return createEmptyLedger();
    }
    return parsed;
  } catch {
    return createEmptyLedger();
  }
}

export function saveLedger(state: LedgerState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function clearAllStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(ONBOARDED_KEY);
    window.localStorage.removeItem(LAST_BACKUP_KEY);
  } catch {
    // Ignore storage errors cleanly
  }
}

export function requestPersistentStorage(): void {
  if (typeof navigator === 'undefined') return;
  try {
    navigator.storage?.persist?.().catch(() => {
      // Silently ignore if browser denies or does not support persistence
    });
  } catch {
    // Ignore cleanly
  }
}

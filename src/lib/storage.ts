import type { LedgerState } from '../types/ledger';

const STORAGE_KEY = 'hisaab_ledger_v1';
export const ONBOARDED_KEY = 'sable_onboarded';
export const LAST_BACKUP_KEY = 'sable_last_backup';
export const LEDGER_UPDATED_AT_KEY = 'sable_ledger_updated_at';

export function createEmptyLedger(): LedgerState {
  return {
    balances: { online: 0, cash: 0, groww: 0 },
    entries: [],
    pinnedItems: [],
    monthlyBudget: null,
    buyingGoals: [],
    recurringItems: [],
    ious: [],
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

export function getLedgerUpdatedAt(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(LEDGER_UPDATED_AT_KEY);
    if (!raw) return 0;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function setLedgerUpdatedAt(timestamp: number): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LEDGER_UPDATED_AT_KEY, String(timestamp));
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
    return {
      ...parsed,
      pinnedItems: Array.isArray(parsed.pinnedItems) ? parsed.pinnedItems : [],
      monthlyBudget:
        typeof parsed.monthlyBudget === 'number' &&
        Number.isFinite(parsed.monthlyBudget) &&
        parsed.monthlyBudget > 0
          ? Math.round(parsed.monthlyBudget * 100) / 100
          : null,
      buyingGoals: Array.isArray(parsed.buyingGoals) ? parsed.buyingGoals : [],
      recurringItems: Array.isArray(parsed.recurringItems) ? parsed.recurringItems : [],
      ious: Array.isArray(parsed.ious) ? parsed.ious : [],
    };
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

/**
 * Clears ONLY financial & onboarding keys; intentionally leaves `sable_appearance_prefs` untouched.
 */
export function clearAllStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(ONBOARDED_KEY);
    window.localStorage.removeItem(LAST_BACKUP_KEY);
    window.localStorage.removeItem(LEDGER_UPDATED_AT_KEY);
  } catch {
    // Ignore storage errors cleanly
  }
}

export const clearFinancialStorage = clearAllStorage;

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

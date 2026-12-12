import type { Balances, LedgerEntry, LedgerState } from '../types/ledger';
import { toDateKey } from './format';
import { isValidIconKey } from './itemIcon';

export const BACKUP_SCHEMA_VERSION = 1;

export interface SableBackupPayload {
  app: 'SABLE';
  version: number;
  exportedAt: string;
  balances: Balances;
  entries: LedgerEntry[];
}

export type BackupValidationResult =
  | { ok: true; state: LedgerState }
  | { ok: false; error: string };

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function createBackupPayload(
  state: LedgerState,
  now: Date = new Date()
): SableBackupPayload {
  return {
    app: 'SABLE',
    version: BACKUP_SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    balances: {
      online: state.balances.online,
      cash: state.balances.cash,
      groww: state.balances.groww,
    },
    entries: state.entries.map((entry) => ({ ...entry })),
  };
}

export function formatBackupFilename(now: Date = new Date()): string {
  return `sable-backup-${toDateKey(now)}.json`;
}

export function formatLastBackupDate(isoOrDate: string): string {
  const parsed = new Date(isoOrDate);
  if (Number.isNaN(parsed.getTime())) return isoOrDate;
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function isValidNonNegativeNumber(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val >= 0;
}

export function parseAndValidateBackup(rawJson: string): BackupValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'Invalid JSON file.' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Backup file structure is invalid.' };
  }

  const record = parsed as Record<string, unknown>;
  const rawBalances = record.balances;
  const rawEntries = record.entries;

  if (!rawBalances || typeof rawBalances !== 'object' || Array.isArray(rawBalances)) {
    return { ok: false, error: 'Missing balances in backup.' };
  }

  const bal = rawBalances as Record<string, unknown>;
  if (
    !isValidNonNegativeNumber(bal.online) ||
    !isValidNonNegativeNumber(bal.cash) ||
    !isValidNonNegativeNumber(bal.groww)
  ) {
    return { ok: false, error: 'Balances must be valid non-negative numbers.' };
  }

  if (!Array.isArray(rawEntries)) {
    return { ok: false, error: 'Missing entries list in backup.' };
  }

  const validatedEntries: LedgerEntry[] = [];
  for (let i = 0; i < rawEntries.length; i++) {
    const item = rawEntries[i];
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return { ok: false, error: 'Invalid entry found in backup.' };
    }

    const e = item as Record<string, unknown>;
    if (
      typeof e.id !== 'string' ||
      !e.id.trim() ||
      typeof e.item !== 'string' ||
      !e.item.trim() ||
      typeof e.amount !== 'number' ||
      !Number.isFinite(e.amount) ||
      e.amount <= 0 ||
      (e.source !== 'online' && e.source !== 'cash') ||
      (e.type !== 'spend' && e.type !== 'add') ||
      typeof e.date !== 'string' ||
      !DATE_KEY_PATTERN.test(e.date) ||
      typeof e.createdAt !== 'number' ||
      !Number.isFinite(e.createdAt)
    ) {
      return { ok: false, error: 'Backup contains malformed transaction data.' };
    }

    const cleanEntry: LedgerEntry = {
      id: e.id,
      item: e.item.trim(),
      amount: Math.round(e.amount * 100) / 100,
      source: e.source,
      type: e.type,
      date: e.date,
      createdAt: e.createdAt,
    };

    if (e.icon !== undefined && isValidIconKey(e.icon)) {
      cleanEntry.icon = e.icon;
    }

    if (typeof e.isOneOff === 'boolean') {
      cleanEntry.isOneOff = e.isOneOff;
    }

    validatedEntries.push(cleanEntry);
  }

  return {
    ok: true,
    state: {
      balances: {
        online: Math.round(bal.online * 100) / 100,
        cash: Math.round(bal.cash * 100) / 100,
        groww: Math.round(bal.groww * 100) / 100,
      },
      entries: validatedEntries,
    },
  };
}

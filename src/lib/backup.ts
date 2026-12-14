import type {
  Balances,
  BuyingGoal,
  LedgerEntry,
  LedgerState,
  PinnedItem,
  RecurringItem,
} from '../types/ledger';
import { toDateKey } from './format';
import { isValidIconKey } from './itemIcon';
import { clampDueDay } from './recurring';

export const BACKUP_SCHEMA_VERSION = 1;

export interface SableBackupPayload {
  app: 'SABLE';
  version: number;
  exportedAt: string;
  balances: Balances;
  entries: LedgerEntry[];
  pinnedItems?: PinnedItem[];
  monthlyBudget?: number | null;
  buyingGoals?: BuyingGoal[];
  recurringItems?: RecurringItem[];
}

export type BackupValidationResult =
  | { ok: true; state: LedgerState }
  | { ok: false; error: string };

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function createBackupPayload(
  state: LedgerState,
  now: Date = new Date()
): SableBackupPayload {
  const payload: SableBackupPayload = {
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
  if (state.pinnedItems && state.pinnedItems.length > 0) {
    payload.pinnedItems = state.pinnedItems.map((pinned) => ({ ...pinned }));
  }
  if (typeof state.monthlyBudget === 'number' && Number.isFinite(state.monthlyBudget) && state.monthlyBudget > 0) {
    payload.monthlyBudget = Math.round(state.monthlyBudget * 100) / 100;
  }
  if (state.buyingGoals && state.buyingGoals.length > 0) {
    payload.buyingGoals = state.buyingGoals.map((goal) => ({ ...goal }));
  }
  if (state.recurringItems && state.recurringItems.length > 0) {
    payload.recurringItems = state.recurringItems.map((item) => ({ ...item }));
  }
  return payload;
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

  let validatedPinnedItems: PinnedItem[] | undefined;
  if (record.pinnedItems !== undefined) {
    if (!Array.isArray(record.pinnedItems)) {
      return { ok: false, error: 'Invalid saved items list in backup.' };
    }
    validatedPinnedItems = [];
    for (let i = 0; i < record.pinnedItems.length; i++) {
      const rawPinned = record.pinnedItems[i];
      if (!rawPinned || typeof rawPinned !== 'object' || Array.isArray(rawPinned)) {
        return { ok: false, error: 'Invalid saved item found in backup.' };
      }
      const p = rawPinned as Record<string, unknown>;
      if (
        typeof p.id !== 'string' ||
        !p.id.trim() ||
        typeof p.item !== 'string' ||
        !p.item.trim() ||
        (p.source !== 'online' && p.source !== 'cash') ||
        (p.type !== 'spend' && p.type !== 'income') ||
        typeof p.createdAt !== 'number' ||
        !Number.isFinite(p.createdAt)
      ) {
        return { ok: false, error: 'Backup contains malformed saved item data.' };
      }

      const cleanPinned: PinnedItem = {
        id: p.id,
        item: p.item.trim(),
        source: p.source,
        type: p.type,
        createdAt: p.createdAt,
      };
      if (typeof p.amount === 'number' && Number.isFinite(p.amount) && p.amount > 0) {
        cleanPinned.amount = Math.round(p.amount * 100) / 100;
      } else if (p.amount === null) {
        cleanPinned.amount = null;
      }
      if (typeof p.category === 'string' && p.category.trim()) {
        cleanPinned.category = p.category.trim();
      }
      validatedPinnedItems.push(cleanPinned);
    }
  }

  let validatedMonthlyBudget: number | null | undefined;
  if (record.monthlyBudget !== undefined) {
    if (record.monthlyBudget === null) {
      validatedMonthlyBudget = null;
    } else if (
      typeof record.monthlyBudget === 'number' &&
      Number.isFinite(record.monthlyBudget) &&
      record.monthlyBudget > 0
    ) {
      validatedMonthlyBudget = Math.round(record.monthlyBudget * 100) / 100;
    } else {
      return { ok: false, error: 'Invalid monthly budget in backup.' };
    }
  }

  let validatedBuyingGoals: BuyingGoal[] | undefined;
  if (record.buyingGoals !== undefined) {
    if (!Array.isArray(record.buyingGoals)) {
      return { ok: false, error: 'Invalid buying goals list in backup.' };
    }
    validatedBuyingGoals = [];
    for (let i = 0; i < record.buyingGoals.length; i++) {
      const rawGoal = record.buyingGoals[i];
      if (!rawGoal || typeof rawGoal !== 'object' || Array.isArray(rawGoal)) {
        return { ok: false, error: 'Invalid buying goal found in backup.' };
      }
      const g = rawGoal as Record<string, unknown>;
      if (
        typeof g.id !== 'string' ||
        !g.id.trim() ||
        typeof g.title !== 'string' ||
        !g.title.trim() ||
        typeof g.targetAmount !== 'number' ||
        !Number.isFinite(g.targetAmount) ||
        g.targetAmount <= 0 ||
        typeof g.savedAmount !== 'number' ||
        !Number.isFinite(g.savedAmount) ||
        g.savedAmount < 0 ||
        (g.status !== 'active' && g.status !== 'bought') ||
        typeof g.createdAt !== 'number' ||
        !Number.isFinite(g.createdAt)
      ) {
        return { ok: false, error: 'Backup contains malformed buying goal data.' };
      }
      const cleanGoal: BuyingGoal = {
        id: g.id,
        title: g.title.trim(),
        targetAmount: Math.round(g.targetAmount * 100) / 100,
        savedAmount: Math.round(g.savedAmount * 100) / 100,
        status: g.status,
        createdAt: g.createdAt,
      };
      if (typeof g.note === 'string' && g.note.trim()) {
        cleanGoal.note = g.note.trim();
      }
      if (
        g.priority === 'essential' ||
        g.priority === 'planned' ||
        g.priority === 'wishlist'
      ) {
        cleanGoal.priority = g.priority;
      }
      if (typeof g.boughtAt === 'number' && Number.isFinite(g.boughtAt)) {
        cleanGoal.boughtAt = g.boughtAt;
      } else if (g.boughtAt === null) {
        cleanGoal.boughtAt = null;
      }
      validatedBuyingGoals.push(cleanGoal);
    }
  }

  let validatedRecurringItems: RecurringItem[] | undefined;
  if (record.recurringItems !== undefined) {
    if (!Array.isArray(record.recurringItems)) {
      return { ok: false, error: 'Invalid recurring items list in backup.' };
    }
    validatedRecurringItems = [];
    for (let i = 0; i < record.recurringItems.length; i++) {
      const rawRec = record.recurringItems[i];
      if (!rawRec || typeof rawRec !== 'object' || Array.isArray(rawRec)) {
        return { ok: false, error: 'Invalid recurring item found in backup.' };
      }
      const r = rawRec as Record<string, unknown>;
      if (
        typeof r.id !== 'string' ||
        !r.id.trim() ||
        typeof r.title !== 'string' ||
        !r.title.trim() ||
        typeof r.amount !== 'number' ||
        !Number.isFinite(r.amount) ||
        r.amount <= 0 ||
        (r.source !== 'online' && r.source !== 'cash') ||
        (r.cadence !== 'monthly' && r.cadence !== 'weekly') ||
        typeof r.dueDay !== 'number' ||
        !Number.isFinite(r.dueDay) ||
        (r.mode !== 'auto' && r.mode !== 'manual') ||
        typeof r.paused !== 'boolean' ||
        typeof r.createdAt !== 'number' ||
        !Number.isFinite(r.createdAt)
      ) {
        return { ok: false, error: 'Backup contains malformed recurring bill data.' };
      }
      const cleanRec: RecurringItem = {
        id: r.id,
        title: r.title.trim(),
        amount: Math.round(r.amount * 100) / 100,
        source: r.source,
        cadence: r.cadence,
        dueDay: clampDueDay(r.cadence, r.dueDay),
        mode: r.mode,
        paused: r.paused,
        createdAt: r.createdAt,
      };
      if (typeof r.lastDeductedCycle === 'string' && r.lastDeductedCycle.trim()) {
        cleanRec.lastDeductedCycle = r.lastDeductedCycle.trim();
      } else if (r.lastDeductedCycle === null) {
        cleanRec.lastDeductedCycle = null;
      }
      validatedRecurringItems.push(cleanRec);
    }
  }

  const state: LedgerState = {
    balances: {
      online: Math.round(bal.online * 100) / 100,
      cash: Math.round(bal.cash * 100) / 100,
      groww: Math.round(bal.groww * 100) / 100,
    },
    entries: validatedEntries,
  };
  if (validatedPinnedItems !== undefined) {
    state.pinnedItems = validatedPinnedItems;
  }
  if (validatedMonthlyBudget !== undefined) {
    state.monthlyBudget = validatedMonthlyBudget;
  }
  if (validatedBuyingGoals !== undefined) {
    state.buyingGoals = validatedBuyingGoals;
  }
  if (validatedRecurringItems !== undefined) {
    state.recurringItems = validatedRecurringItems;
  }

  return {
    ok: true,
    state,
  };
}

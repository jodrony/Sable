import type {
  Balances,
  BuyingGoal,
  IouItem,
  LedgerEntry,
  LedgerState,
  PinnedItem,
  RecurringItem,
} from '../types/ledger';
import { CATEGORY_META, categorizeEntry } from './categories';
import { toDateKey } from './format';
import { isValidIconKey } from './itemIcon';
import {
  clampDueDay,
  clampIntervalDays,
  isValidDateKey,
} from './recurring';

export const BACKUP_SCHEMA_VERSION = 2;
const APPEARANCE_STORAGE_KEY = 'sable_appearance_prefs';

export interface BackupAppearancePrefs {
  themeMode: 'dark' | 'light' | 'system';
  motionMode: 'fluid' | 'reduced' | 'off';
  hapticsEnabled: boolean;
  accentId: 'sand' | 'terracotta' | 'moss' | 'cobalt' | 'brass' | 'plum';
  surfaceStyle: 'solid' | 'atmosphere' | 'gradient';
  gradientId:
    | 'aurora-mineral'
    | 'solstice-clay'
    | 'nordic-dusk'
    | 'sage-ochre'
    | 'velvet-graphite';
}

export interface SableBackupPayload {
  app: 'SABLE';
  schemaVersion: 2;
  exportedAt: string;
  ledger: LedgerState;
  appearance?: BackupAppearancePrefs;
}

export interface ParsedBackupPreview {
  schemaVersion: 1 | 2;
  exportedAt: string | null;
  state: LedgerState;
  appearance?: BackupAppearancePrefs;
}

export type BackupValidationResult =
  | { ok: true; state: LedgerState; preview: ParsedBackupPreview }
  | { ok: false; error: string };

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const VALID_ACCENT_IDS = new Set([
  'sand',
  'terracotta',
  'moss',
  'cobalt',
  'brass',
  'plum',
]);
const VALID_GRADIENT_IDS = new Set([
  'aurora-mineral',
  'solstice-clay',
  'nordic-dusk',
  'sage-ochre',
  'velvet-graphite',
]);

export const DEFAULT_BACKUP_APPEARANCE: BackupAppearancePrefs = {
  themeMode: 'dark',
  motionMode: 'fluid',
  hapticsEnabled: true,
  accentId: 'sand',
  surfaceStyle: 'solid',
  gradientId: 'aurora-mineral',
};

function resolveBackupAppearanceFromStorage(): BackupAppearancePrefs {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_BACKUP_APPEARANCE };
  }
  try {
    const raw = window.localStorage.getItem(APPEARANCE_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_BACKUP_APPEARANCE };
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      themeMode:
        parsed.themeMode === 'dark' ||
        parsed.themeMode === 'light' ||
        parsed.themeMode === 'system'
          ? parsed.themeMode
          : DEFAULT_BACKUP_APPEARANCE.themeMode,
      motionMode:
        parsed.motionMode === 'fluid' ||
        parsed.motionMode === 'reduced' ||
        parsed.motionMode === 'off'
          ? parsed.motionMode
          : DEFAULT_BACKUP_APPEARANCE.motionMode,
      hapticsEnabled:
        typeof parsed.hapticsEnabled === 'boolean'
          ? parsed.hapticsEnabled
          : DEFAULT_BACKUP_APPEARANCE.hapticsEnabled,
      accentId:
        typeof parsed.accentId === 'string' && VALID_ACCENT_IDS.has(parsed.accentId)
          ? (parsed.accentId as BackupAppearancePrefs['accentId'])
          : DEFAULT_BACKUP_APPEARANCE.accentId,
      surfaceStyle:
        parsed.surfaceStyle === 'solid' ||
        parsed.surfaceStyle === 'atmosphere' ||
        parsed.surfaceStyle === 'gradient'
          ? parsed.surfaceStyle
          : DEFAULT_BACKUP_APPEARANCE.surfaceStyle,
      gradientId:
        typeof parsed.gradientId === 'string' && VALID_GRADIENT_IDS.has(parsed.gradientId)
          ? (parsed.gradientId as BackupAppearancePrefs['gradientId'])
          : DEFAULT_BACKUP_APPEARANCE.gradientId,
    };
  } catch {
    return { ...DEFAULT_BACKUP_APPEARANCE };
  }
}

function normalizeLedgerForBackup(state: LedgerState): LedgerState {
  const monthlyBudget =
    typeof state.monthlyBudget === 'number' &&
    Number.isFinite(state.monthlyBudget) &&
    state.monthlyBudget > 0
      ? Math.round(state.monthlyBudget * 100) / 100
      : null;

  return {
    balances: {
      online: Math.round(state.balances.online * 100) / 100,
      cash: Math.round(state.balances.cash * 100) / 100,
      groww: Math.round(state.balances.groww * 100) / 100,
    },
    entries: state.entries.map((entry) => ({ ...entry })),
    pinnedItems: (state.pinnedItems ?? []).map((pinned) => ({ ...pinned })),
    monthlyBudget,
    buyingGoals: (state.buyingGoals ?? []).map((goal) => ({ ...goal })),
    recurringItems: (state.recurringItems ?? []).map((item) => ({ ...item })),
    ious: (state.ious ?? []).map((iou) => ({ ...iou })),
  };
}

export function createBackupPayload(
  state: LedgerState,
  now: Date = new Date(),
  appearance?: BackupAppearancePrefs
): SableBackupPayload {
  return {
    app: 'SABLE',
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    ledger: normalizeLedgerForBackup(state),
    appearance: appearance ? { ...appearance } : resolveBackupAppearanceFromStorage(),
  };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatBackupFilename(now: Date = new Date()): string {
  return `SABLE-Full-Backup-${toDateKey(now)}_${pad2(now.getHours())}-${pad2(now.getMinutes())}.json`;
}

export function formatCsvFilename(now: Date = new Date()): string {
  return `SABLE-Transactions-${toDateKey(now)}.csv`;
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

function isValidFiniteNumber(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val);
}

function parseAppearanceBlock(
  raw: unknown
): { ok: true; appearance: BackupAppearancePrefs } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Invalid appearance preferences in backup.' };
  }
  const a = raw as Record<string, unknown>;
  if (
    (a.themeMode !== 'dark' && a.themeMode !== 'light' && a.themeMode !== 'system') ||
    (a.motionMode !== 'fluid' && a.motionMode !== 'reduced' && a.motionMode !== 'off') ||
    typeof a.hapticsEnabled !== 'boolean' ||
    typeof a.accentId !== 'string' ||
    !VALID_ACCENT_IDS.has(a.accentId) ||
    (a.surfaceStyle !== 'solid' &&
      a.surfaceStyle !== 'atmosphere' &&
      a.surfaceStyle !== 'gradient') ||
    typeof a.gradientId !== 'string' ||
    !VALID_GRADIENT_IDS.has(a.gradientId)
  ) {
    return { ok: false, error: 'Backup contains invalid appearance settings.' };
  }
  return {
    ok: true,
    appearance: {
      themeMode: a.themeMode,
      motionMode: a.motionMode,
      hapticsEnabled: a.hapticsEnabled,
      accentId: a.accentId as BackupAppearancePrefs['accentId'],
      surfaceStyle: a.surfaceStyle,
      gradientId: a.gradientId as BackupAppearancePrefs['gradientId'],
    },
  };
}

function validateLedgerRecord(
  record: Record<string, unknown>
): { ok: true; state: LedgerState } | { ok: false; error: string } {
  const rawBalances = record.balances;
  const rawEntries = record.entries;

  if (!rawBalances || typeof rawBalances !== 'object' || Array.isArray(rawBalances)) {
    return { ok: false, error: 'Missing balances in backup.' };
  }

  const bal = rawBalances as Record<string, unknown>;
  if (
    !isValidFiniteNumber(bal.online) ||
    !isValidFiniteNumber(bal.cash) ||
    !isValidFiniteNumber(bal.groww)
  ) {
    return { ok: false, error: 'Balances must be valid finite numbers.' };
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
        (r.cadence !== 'monthly' &&
          r.cadence !== 'weekly' &&
          r.cadence !== 'interval') ||
        typeof r.dueDay !== 'number' ||
        !Number.isFinite(r.dueDay) ||
        (r.mode !== 'auto' && r.mode !== 'manual') ||
        typeof r.paused !== 'boolean' ||
        typeof r.createdAt !== 'number' ||
        !Number.isFinite(r.createdAt)
      ) {
        return { ok: false, error: 'Backup contains malformed recurring bill data.' };
      }
      if (
        r.cadence === 'interval' &&
        (!isValidDateKey(r.nextDueDate) ||
          typeof r.intervalDays !== 'number' ||
          !Number.isFinite(r.intervalDays) ||
          r.intervalDays <= 0)
      ) {
        return { ok: false, error: 'Backup contains malformed interval bill data.' };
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
      if (r.cadence === 'interval') {
        cleanRec.intervalDays = clampIntervalDays(r.intervalDays);
        cleanRec.nextDueDate = r.nextDueDate as string;
      }
      if (typeof r.lastDeductedCycle === 'string' && r.lastDeductedCycle.trim()) {
        cleanRec.lastDeductedCycle = r.lastDeductedCycle.trim();
      } else if (r.lastDeductedCycle === null) {
        cleanRec.lastDeductedCycle = null;
      }
      validatedRecurringItems.push(cleanRec);
    }
  }

  let validatedIous: IouItem[] | undefined;
  if (record.ious !== undefined) {
    if (!Array.isArray(record.ious)) {
      return { ok: false, error: 'Invalid IOU list in backup.' };
    }
    validatedIous = [];
    for (let i = 0; i < record.ious.length; i++) {
      const rawIou = record.ious[i];
      if (!rawIou || typeof rawIou !== 'object' || Array.isArray(rawIou)) {
        return { ok: false, error: 'Invalid IOU entry found in backup.' };
      }
      const x = rawIou as Record<string, unknown>;
      if (
        typeof x.id !== 'string' ||
        !x.id.trim() ||
        typeof x.person !== 'string' ||
        !x.person.trim() ||
        typeof x.amount !== 'number' ||
        !Number.isFinite(x.amount) ||
        x.amount <= 0 ||
        (x.direction !== 'lent' && x.direction !== 'borrowed') ||
        (x.source !== 'online' && x.source !== 'cash') ||
        typeof x.createdAt !== 'number' ||
        !Number.isFinite(x.createdAt) ||
        typeof x.settled !== 'boolean'
      ) {
        return { ok: false, error: 'Backup contains malformed IOU data.' };
      }
      const cleanIou: IouItem = {
        id: x.id,
        person: x.person.trim(),
        amount: Math.round(x.amount * 100) / 100,
        direction: x.direction,
        source: x.source,
        createdAt: x.createdAt,
        settled: x.settled,
      };
      if (typeof x.note === 'string' && x.note.trim()) {
        cleanIou.note = x.note.trim();
      }
      if (typeof x.settledAt === 'number' && Number.isFinite(x.settledAt)) {
        cleanIou.settledAt = x.settledAt;
      } else if (x.settledAt === null) {
        cleanIou.settledAt = null;
      }
      validatedIous.push(cleanIou);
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
  if (validatedIous !== undefined) {
    state.ious = validatedIous;
  }

  return { ok: true, state };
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
  const isV2Shape = record.schemaVersion !== undefined || record.ledger !== undefined;

  if (isV2Shape) {
    if (record.app !== 'SABLE') {
      return { ok: false, error: 'Incompatible backup: not a SABLE export file.' };
    }
    if (record.schemaVersion !== 2) {
      return {
        ok: false,
        error:
          typeof record.schemaVersion === 'number'
            ? `Unsupported backup schema version (v${record.schemaVersion}).`
            : 'Invalid backup schema version.',
      };
    }
    if (!record.ledger || typeof record.ledger !== 'object' || Array.isArray(record.ledger)) {
      return { ok: false, error: 'Missing ledger data in backup.' };
    }
    const ledgerResult = validateLedgerRecord(record.ledger as Record<string, unknown>);
    if (!ledgerResult.ok) return ledgerResult;

    let validatedAppearance: BackupAppearancePrefs | undefined;
    if (record.appearance !== undefined) {
      const appResult = parseAppearanceBlock(record.appearance);
      if (!appResult.ok) return appResult;
      validatedAppearance = appResult.appearance;
    }

    const exportedAt =
      typeof record.exportedAt === 'string' && record.exportedAt.trim()
        ? record.exportedAt
        : null;

    return {
      ok: true,
      state: ledgerResult.state,
      preview: {
        schemaVersion: 2,
        exportedAt,
        state: ledgerResult.state,
        ...(validatedAppearance ? { appearance: validatedAppearance } : {}),
      },
    };
  }

  // Backward-compatible v1 backup support
  if (record.app !== undefined && record.app !== 'SABLE') {
    return { ok: false, error: 'Incompatible backup: not a SABLE export file.' };
  }
  if (record.version !== undefined && record.version !== 1) {
    return { ok: false, error: 'Unsupported backup version.' };
  }

  const v1Result = validateLedgerRecord(record);
  if (!v1Result.ok) return v1Result;

  const exportedAt =
    typeof record.exportedAt === 'string' && record.exportedAt.trim()
      ? record.exportedAt
      : null;

  return {
    ok: true,
    state: v1Result.state,
    preview: {
      schemaVersion: 1,
      exportedAt,
      state: v1Result.state,
    },
  };
}

function mergeById<T extends { id: string; createdAt: number }>(
  current: T[] | undefined,
  incoming: T[] | undefined
): T[] {
  const byId = new Map<string, T>();
  for (const item of current ?? []) {
    byId.set(item.id, { ...item });
  }
  for (const item of incoming ?? []) {
    byId.set(item.id, { ...item });
  }
  return Array.from(byId.values()).sort((a, b) => b.createdAt - a.createdAt);
}

export function mergeLedgerById(
  current: LedgerState,
  incoming: LedgerState
): LedgerState {
  const currentHasAnyBalance =
    current.balances.online !== 0 ||
    current.balances.cash !== 0 ||
    current.balances.groww !== 0;
  const useIncomingBalances = !currentHasAnyBalance && current.entries.length === 0;

  return {
    balances: useIncomingBalances ? { ...incoming.balances } : { ...current.balances },
    entries: mergeById(current.entries, incoming.entries),
    pinnedItems: mergeById(current.pinnedItems, incoming.pinnedItems),
    monthlyBudget:
      typeof incoming.monthlyBudget === 'number' && incoming.monthlyBudget > 0
        ? incoming.monthlyBudget
        : current.monthlyBudget ?? null,
    buyingGoals: mergeById(current.buyingGoals, incoming.buyingGoals),
    recurringItems: mergeById(current.recurringItems, incoming.recurringItems),
    ious: mergeById(current.ious, incoming.ious),
  };
}

export function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildTransactionsCsv(entries: LedgerEntry[]): string {
  const header = [
    'Date',
    'Time',
    'Type',
    'Item/Merchant',
    'Category',
    'Amount',
    'Payment Method',
    'Notes',
  ].join(',');

  const sorted = [...entries].sort((a, b) => b.createdAt - a.createdAt);
  const rows = sorted.map((entry) => {
    const timeStr = new Date(entry.createdAt).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    const typeStr = entry.type === 'add' ? 'Income' : 'Expense';
    const categoryLabel = CATEGORY_META[categorizeEntry(entry)].label;
    const methodLabel = entry.source === 'online' ? 'Online' : 'Cash';
    const notesStr = entry.isOneOff ? 'One-off' : '';

    return [
      escapeCsvCell(entry.date),
      escapeCsvCell(timeStr),
      escapeCsvCell(typeStr),
      escapeCsvCell(entry.item),
      escapeCsvCell(categoryLabel),
      escapeCsvCell(entry.amount),
      escapeCsvCell(methodLabel),
      escapeCsvCell(notesStr),
    ].join(',');
  });

  return `\uFEFF${[header, ...rows].join('\r\n')}`;
}

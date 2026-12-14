import type {
  AccountKey,
  BalanceAdjustMode,
  Balances,
  EntryType,
  IouDirection,
  IouItem,
  ItemIconKey,
  LedgerEntry,
  LedgerState,
  PaymentSource,
  SpendBySource,
  TopItemSummary,
} from '../types/ledger';

export function computeSpendable(balances: Balances): number {
  return balances.online + balances.cash;
}

export function computeNetWorth(balances: Balances): number {
  return balances.online + balances.cash + balances.groww;
}

export function computeSourceSplit(balances: Balances): {
  onlinePct: number;
  cashPct: number;
} {
  const online = Math.max(0, balances.online);
  const cash = Math.max(0, balances.cash);
  const total = online + cash;
  if (total <= 0) {
    return { onlinePct: 50, cashPct: 50 };
  }
  const onlinePct = Math.round((online / total) * 1000) / 10;
  const cashPct = Math.round((100 - onlinePct) * 10) / 10;
  return { onlinePct, cashPct };
}

export function getEntriesForDate(entries: LedgerEntry[], dateKey: string): LedgerEntry[] {
  return entries
    .filter((e) => e.date === dateKey && e.type === 'spend')
    .sort((a, b) => b.createdAt - a.createdAt);
}

export function computeDaySpent(entries: LedgerEntry[], dateKey: string): number {
  return entries
    .filter((e) => e.date === dateKey && e.type === 'spend')
    .reduce((sum, e) => sum + e.amount, 0);
}

export function computeDaySpendBySource(
  entries: LedgerEntry[],
  dateKey: string
): SpendBySource {
  let online = 0;
  let cash = 0;
  for (const e of entries) {
    if (e.type !== 'spend' || e.date !== dateKey) continue;
    if (e.source === 'online') online += e.amount;
    else cash += e.amount;
  }
  return {
    online: Math.round(online * 100) / 100,
    cash: Math.round(cash * 100) / 100,
  };
}

export function getMonthPrefix(year: number, monthIndex: number): string {
  const mm = String(monthIndex + 1).padStart(2, '0');
  return `${year}-${mm}-`;
}

export function computeMonthSpent(
  entries: LedgerEntry[],
  year: number,
  monthIndex: number
): number {
  const prefix = getMonthPrefix(year, monthIndex);
  return entries
    .filter((e) => e.type === 'spend' && e.date.startsWith(prefix))
    .reduce((sum, e) => sum + e.amount, 0);
}

export function computeMonthSpendBySource(
  entries: LedgerEntry[],
  year: number,
  monthIndex: number
): SpendBySource {
  const prefix = getMonthPrefix(year, monthIndex);
  let online = 0;
  let cash = 0;
  for (const e of entries) {
    if (e.type !== 'spend' || !e.date.startsWith(prefix)) continue;
    if (e.source === 'online') online += e.amount;
    else cash += e.amount;
  }
  return {
    online: Math.round(online * 100) / 100,
    cash: Math.round(cash * 100) / 100,
  };
}

export function computeDailySpendMap(
  entries: LedgerEntry[],
  year: number,
  monthIndex: number
): Record<string, number> {
  const prefix = getMonthPrefix(year, monthIndex);
  const map: Record<string, number> = {};
  for (const e of entries) {
    if (e.type !== 'spend' || !e.date.startsWith(prefix)) continue;
    map[e.date] = (map[e.date] ?? 0) + e.amount;
  }
  return map;
}

export interface MonthStats {
  dailyAvg: number;
  peakAmount: number;
  peakDateKey: string | null;
}

export function computeMonthStats(
  entries: LedgerEntry[],
  year: number,
  monthIndex: number,
  todayKey: string
): MonthStats {
  const dailyMap = computeDailySpendMap(entries, year, monthIndex);
  let total = 0;
  let peakAmount = 0;
  let peakDateKey: string | null = null;

  for (const [dateKey, amt] of Object.entries(dailyMap)) {
    total += amt;
    if (amt > peakAmount) {
      peakAmount = amt;
      peakDateKey = dateKey;
    }
  }

  if (total <= 0) {
    return { dailyAvg: 0, peakAmount: 0, peakDateKey: null };
  }

  const [todayYear, todayMonth, todayDay] = todayKey.split('-').map(Number);
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  let divisor = daysInMonth;
  if (year === todayYear && monthIndex === todayMonth - 1) {
    divisor = Math.max(1, todayDay);
  } else if (year > todayYear || (year === todayYear && monthIndex > todayMonth - 1)) {
    divisor = Math.max(1, Object.keys(dailyMap).length);
  }

  return {
    dailyAvg: Math.round(total / divisor),
    peakAmount: Math.round(peakAmount),
    peakDateKey,
  };
}

/**
 * Returns 0 (no spend) through 4 (highest spend intensity in the month).
 */
export function computeIntensityLevel(amount: number, maxDayAmount: number): 0 | 1 | 2 | 3 | 4 {
  if (amount <= 0) return 0;
  const baseline = Math.max(maxDayAmount, 400);
  const ratio = amount / baseline;
  if (ratio >= 0.72) return 4;
  if (ratio >= 0.42) return 3;
  if (ratio >= 0.18) return 2;
  return 1;
}

export interface FrequentChip {
  key: string;
  item: string;
  amount: number;
  source: PaymentSource;
  icon?: ItemIconKey;
  isOneOff?: boolean;
  count: number;
  latestCreatedAt: number;
}

export function computeFrequentSpendChips(
  entries: LedgerEntry[],
  limit = 4
): FrequentChip[] {
  const groups = new Map<string, FrequentChip>();

  for (const entry of entries) {
    if (entry.type !== 'spend') continue;
    const cleanItem = entry.item.trim();
    if (!cleanItem || !Number.isFinite(entry.amount) || entry.amount <= 0) continue;

    const key = `${cleanItem.toLowerCase()}|${entry.amount}|${entry.source}`;
    const existing = groups.get(key);
    if (existing) {
      existing.count += 1;
      if (entry.createdAt > existing.latestCreatedAt) {
        existing.latestCreatedAt = entry.createdAt;
        existing.item = cleanItem;
        if (entry.icon) existing.icon = entry.icon;
        if (entry.isOneOff !== undefined) existing.isOneOff = entry.isOneOff;
      }
    } else {
      const chip: FrequentChip = {
        key,
        item: cleanItem,
        amount: entry.amount,
        source: entry.source,
        count: 1,
        latestCreatedAt: entry.createdAt,
      };
      if (entry.icon) chip.icon = entry.icon;
      if (entry.isOneOff) chip.isOneOff = true;
      groups.set(key, chip);
    }
  }

  return Array.from(groups.values())
    .filter((chip) => chip.count >= 2)
    .sort((a, b) => b.count - a.count || b.latestCreatedAt - a.latestCreatedAt)
    .slice(0, limit);
}

export function computeTopItems(entries: LedgerEntry[], limit = 6): TopItemSummary[] {
  const buckets = new Map<
    string,
    { displayName: string; total: number; icon?: ItemIconKey }
  >();

  for (const entry of entries) {
    if (entry.type !== 'spend' || entry.isOneOff) continue;
    const trimmed = entry.item.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    const existing = buckets.get(key);
    if (existing) {
      existing.total += entry.amount;
      if (!existing.icon && entry.icon) {
        existing.icon = entry.icon;
      }
    } else {
      buckets.set(key, {
        displayName: trimmed,
        total: entry.amount,
        icon: entry.icon,
      });
    }
  }

  return Array.from(buckets.values())
    .sort((a, b) => b.total - a.total)
    .slice(0, limit)
    .map(({ displayName, total, icon }) =>
      icon ? { name: displayName, total, icon } : { name: displayName, total }
    );
}

export interface NewEntryInput {
  item: string;
  amount: number;
  source: PaymentSource;
  type: EntryType;
  date: string;
  icon?: ItemIconKey;
  isOneOff?: boolean;
}

export function applyEntriesToState(
  state: LedgerState,
  inputs: NewEntryInput[],
  idFactory: () => string,
  now = Date.now()
): LedgerState {
  const nextBalances: Balances = { ...state.balances };
  const addedEntries: LedgerEntry[] = [];

  inputs.forEach((input, idx) => {
    const cleanAmount = Math.round(Math.abs(input.amount) * 100) / 100;
    if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) return;

    const delta = input.type === 'spend' ? -cleanAmount : cleanAmount;
    nextBalances[input.source] = Math.round((nextBalances[input.source] + delta) * 100) / 100;

    if (input.type === 'spend') {
      const nextEntry: LedgerEntry = {
        id: idFactory(),
        item: input.item.trim() || 'Expense',
        amount: cleanAmount,
        source: input.source,
        type: 'spend',
        date: input.date,
        createdAt: now + idx,
      };
      if (input.icon) nextEntry.icon = input.icon;
      if (input.isOneOff) nextEntry.isOneOff = true;
      addedEntries.push(nextEntry);
    }
  });

  return {
    ...state,
    balances: nextBalances,
    entries: [...addedEntries, ...state.entries],
  };
}

export interface UpdateEntryPatch {
  item: string;
  amount: number;
  source: PaymentSource;
  icon?: ItemIconKey;
  isOneOff?: boolean;
}

export function updateEntryInState(
  state: LedgerState,
  entryId: string,
  patch: UpdateEntryPatch
): LedgerState {
  const existing = state.entries.find((e) => e.id === entryId);
  if (!existing) return state;

  const cleanAmount = Math.round(Math.abs(patch.amount) * 100) / 100;
  if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) return state;

  const nextBalances: Balances = { ...state.balances };
  // Revert previous balance impact
  const oldSign = existing.type === 'spend' ? 1 : -1;
  nextBalances[existing.source] += oldSign * existing.amount;
  // Apply updated balance impact
  const newSign = existing.type === 'spend' ? -1 : 1;
  nextBalances[patch.source] += newSign * cleanAmount;

  nextBalances.online = Math.round(nextBalances.online * 100) / 100;
  nextBalances.cash = Math.round(nextBalances.cash * 100) / 100;

  return {
    ...state,
    balances: nextBalances,
    entries: state.entries.map((e) => {
      if (e.id !== entryId) return e;
      const updated: LedgerEntry = {
        ...e,
        item: patch.item.trim() || 'Expense',
        amount: cleanAmount,
        source: patch.source,
      };
      if ('icon' in patch) {
        if (patch.icon) updated.icon = patch.icon;
        else delete updated.icon;
      }
      if ('isOneOff' in patch) {
        if (patch.isOneOff) updated.isOneOff = true;
        else delete updated.isOneOff;
      }
      return updated;
    }),
  };
}

export function deleteEntryFromState(state: LedgerState, entryId: string): LedgerState {
  const existing = state.entries.find((e) => e.id === entryId);
  if (!existing) return state;

  const nextBalances: Balances = { ...state.balances };
  const revertSign = existing.type === 'spend' ? 1 : -1;
  nextBalances[existing.source] =
    Math.round((nextBalances[existing.source] + revertSign * existing.amount) * 100) / 100;

  return {
    ...state,
    balances: nextBalances,
    entries: state.entries.filter((e) => e.id !== entryId),
  };
}

export function adjustBalanceInState(
  state: LedgerState,
  account: AccountKey,
  mode: BalanceAdjustMode,
  amount: number
): LedgerState {
  const cleanAmount = Math.round(Math.abs(amount) * 100) / 100;
  if (!Number.isFinite(cleanAmount)) return state;
  if (mode !== 'set' && cleanAmount <= 0) return state;

  const current = state.balances[account];
  let nextVal = current;
  if (mode === 'add') nextVal = current + cleanAmount;
  else if (mode === 'deduct') nextVal = current - cleanAmount;
  else nextVal = cleanAmount;

  return {
    ...state,
    balances: {
      ...state.balances,
      [account]: Math.round(nextVal * 100) / 100,
    },
  };
}

export function restoreEntryInState(state: LedgerState, entry: LedgerEntry): LedgerState {
  if (state.entries.some((e) => e.id === entry.id)) return state;

  const nextBalances: Balances = { ...state.balances };
  const applySign = entry.type === 'spend' ? -1 : 1;
  nextBalances[entry.source] =
    Math.round((nextBalances[entry.source] + applySign * entry.amount) * 100) / 100;

  return {
    ...state,
    balances: nextBalances,
    entries: [entry, ...state.entries].sort((a, b) => b.createdAt - a.createdAt),
  };
}

export function computeProjectedBalance(
  balances: Balances,
  source: PaymentSource,
  type: EntryType,
  amount: number
): { current: number; next: number } {
  const current = balances[source];
  if (!Number.isFinite(amount) || amount <= 0) {
    return { current, next: current };
  }
  const delta = type === 'spend' ? -amount : amount;
  return {
    current,
    next: Math.round((current + delta) * 100) / 100,
  };
}

export function transferBetweenSourcesInState(
  state: LedgerState,
  from: PaymentSource,
  to: PaymentSource,
  amount: number
): LedgerState {
  if (from === to) return state;
  const cleanAmount = Math.round(amount * 100) / 100;
  if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) return state;

  return {
    ...state,
    balances: {
      ...state.balances,
      [from]: Math.round((state.balances[from] - cleanAmount) * 100) / 100,
      [to]: Math.round((state.balances[to] + cleanAmount) * 100) / 100,
    },
  };
}

export interface NewIouInput {
  person: string;
  amount: number;
  direction: IouDirection;
  source: PaymentSource;
  note?: string;
  updateBalanceNow: boolean;
}

export function addIouInState(
  state: LedgerState,
  input: NewIouInput,
  idFactory: () => string,
  now = Date.now()
): LedgerState {
  const cleanPerson = input.person.trim();
  const cleanAmount = Math.round(input.amount * 100) / 100;
  if (!cleanPerson || !Number.isFinite(cleanAmount) || cleanAmount <= 0) {
    return state;
  }

  const newItem: IouItem = {
    id: idFactory(),
    person: cleanPerson,
    amount: cleanAmount,
    direction: input.direction,
    source: input.source,
    createdAt: now,
    settled: false,
    settledAt: null,
  };
  if (input.note?.trim()) {
    newItem.note = input.note.trim();
  }

  const nextBalances = { ...state.balances };
  if (input.updateBalanceNow) {
    const delta = input.direction === 'lent' ? -cleanAmount : cleanAmount;
    nextBalances[input.source] = Math.round((nextBalances[input.source] + delta) * 100) / 100;
  }

  return {
    ...state,
    balances: nextBalances,
    ious: [newItem, ...(state.ious ?? [])],
  };
}

export function settleIouInState(
  state: LedgerState,
  iouId: string,
  settleSource: PaymentSource,
  now = Date.now()
): { nextState: LedgerState; settledItem: IouItem | null } {
  const list = state.ious ?? [];
  const target = list.find((item) => item.id === iouId && !item.settled);
  if (!target) {
    return { nextState: state, settledItem: null };
  }

  const delta = target.direction === 'lent' ? target.amount : -target.amount;
  const nextBalances: Balances = {
    ...state.balances,
    [settleSource]: Math.round((state.balances[settleSource] + delta) * 100) / 100,
  };

  const nextIous = list.map((item) =>
    item.id === iouId ? { ...item, settled: true, settledAt: now } : item
  );

  return {
    nextState: {
      ...state,
      balances: nextBalances,
      ious: nextIous,
    },
    settledItem: target,
  };
}

export function deleteIouInState(state: LedgerState, iouId: string): LedgerState {
  const list = state.ious ?? [];
  if (!list.some((item) => item.id === iouId)) return state;
  return {
    ...state,
    ious: list.filter((item) => item.id !== iouId),
  };
}

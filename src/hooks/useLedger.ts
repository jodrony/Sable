import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  AccountKey,
  BalanceAdjustMode,
  Balances,
  LedgerEntry,
  LedgerState,
  ParsedNoteItem,
} from '../types/ledger';
import { toDateKey } from '../lib/format';
import {
  adjustBalanceInState,
  applyEntriesToState,
  computeDaySpendBySource,
  computeDaySpent,
  computeFrequentSpendChips,
  computeNetWorth,
  computeSpendable,
  computeTopItems,
  deleteEntryFromState,
  getEntriesForDate,
  restoreEntryInState,
  updateEntryInState,
  type FrequentChip,
  type NewEntryInput,
  type UpdateEntryPatch,
} from '../lib/ledgerMath';
import { computeCategoryBreakdown } from '../lib/categories';
import {
  clearAllStorage,
  createEmptyLedger,
  getLedgerUpdatedAt,
  loadLedger,
  saveLedger,
  setLedgerUpdatedAt,
} from '../lib/storage';

function makeEntryId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `entry-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function useLedger(persistEnabled: boolean) {
  const [state, setState] = useState<LedgerState>(() => loadLedger());
  const [ledgerUpdatedAt, setLedgerUpdatedAtState] = useState<number>(() => getLedgerUpdatedAt());
  const todayKey = useMemo(() => toDateKey(new Date()), []);

  useEffect(() => {
    if (!persistEnabled) return;
    saveLedger(state);
  }, [state, persistEnabled]);

  const touchUpdatedAt = useCallback((ts = Date.now()) => {
    setLedgerUpdatedAt(ts);
    setLedgerUpdatedAtState(ts);
    return ts;
  }, []);

  const spendable = useMemo(() => computeSpendable(state.balances), [state.balances]);
  const netWorth = useMemo(() => computeNetWorth(state.balances), [state.balances]);

  const todayEntries = useMemo(
    () => getEntriesForDate(state.entries, todayKey),
    [state.entries, todayKey]
  );

  const spentToday = useMemo(
    () => computeDaySpent(state.entries, todayKey),
    [state.entries, todayKey]
  );

  const spentTodayBySource = useMemo(
    () => computeDaySpendBySource(state.entries, todayKey),
    [state.entries, todayKey]
  );

  const topItems = useMemo(() => computeTopItems(state.entries, 6), [state.entries]);
  const frequentChips = useMemo<FrequentChip[]>(
    () => computeFrequentSpendChips(state.entries, 4),
    [state.entries]
  );
  const categoryBreakdown = useMemo(
    () => computeCategoryBreakdown(state.entries),
    [state.entries]
  );

  const addEntry = useCallback(
    (input: Omit<NewEntryInput, 'date'> & { date?: string }) => {
      const targetDate = input.date ?? todayKey;
      touchUpdatedAt();
      setState((prev) =>
        applyEntriesToState(prev, [{ ...input, date: targetDate }], makeEntryId)
      );
    },
    [todayKey, touchUpdatedAt]
  );

  const repeatEntry = useCallback(
    (entry: LedgerEntry) => {
      touchUpdatedAt();
      setState((prev) =>
        applyEntriesToState(
          prev,
          [
            {
              item: entry.item,
              amount: entry.amount,
              source: entry.source,
              type: entry.type,
              date: todayKey,
              icon: entry.icon,
              isOneOff: entry.isOneOff,
            },
          ],
          makeEntryId
        )
      );
    },
    [todayKey, touchUpdatedAt]
  );

  const addParsedEntries = useCallback(
    (items: ParsedNoteItem[], date?: string) => {
      const targetDate = date ?? todayKey;
      touchUpdatedAt();
      setState((prev) =>
        applyEntriesToState(
          prev,
          items.map((item) => ({ ...item, date: targetDate })),
          makeEntryId
        )
      );
    },
    [todayKey, touchUpdatedAt]
  );

  const updateEntry = useCallback(
    (entryId: string, patch: UpdateEntryPatch) => {
      touchUpdatedAt();
      setState((prev) => updateEntryInState(prev, entryId, patch));
    },
    [touchUpdatedAt]
  );

  const deleteEntry = useCallback(
    (entryId: string) => {
      touchUpdatedAt();
      setState((prev) => deleteEntryFromState(prev, entryId));
    },
    [touchUpdatedAt]
  );

  const restoreEntry = useCallback(
    (entry: LedgerEntry) => {
      touchUpdatedAt();
      setState((prev) => restoreEntryInState(prev, entry));
    },
    [touchUpdatedAt]
  );

  const adjustBalance = useCallback(
    (account: AccountKey, mode: BalanceAdjustMode, amount: number) => {
      touchUpdatedAt();
      setState((prev) => adjustBalanceInState(prev, account, mode, amount));
    },
    [touchUpdatedAt]
  );

  const initializeStartingBalances = useCallback(
    (balances: Balances) => {
      const cleanState: LedgerState = {
        balances: {
          online: Math.max(0, Math.round(balances.online * 100) / 100),
          cash: Math.max(0, Math.round(balances.cash * 100) / 100),
          groww: Math.max(0, Math.round(balances.groww * 100) / 100),
        },
        entries: [],
      };
      saveLedger(cleanState);
      touchUpdatedAt();
      setState(cleanState);
    },
    [touchUpdatedAt]
  );

  const replaceLedger = useCallback(
    (nextState: LedgerState) => {
      saveLedger(nextState);
      touchUpdatedAt();
      setState(nextState);
    },
    [touchUpdatedAt]
  );

  const replaceLedgerFromRemote = useCallback(
    (nextState: LedgerState, remoteUpdatedAt: number) => {
      saveLedger(nextState);
      touchUpdatedAt(remoteUpdatedAt);
      setState(nextState);
    },
    [touchUpdatedAt]
  );

  const restoreSnapshot = useCallback(
    (snapshot: LedgerState) => {
      const cleanSnapshot: LedgerState = {
        balances: { ...snapshot.balances },
        entries: snapshot.entries.map((entry) => ({ ...entry })),
      };
      saveLedger(cleanSnapshot);
      touchUpdatedAt();
      setState(cleanSnapshot);
    },
    [touchUpdatedAt]
  );

  const clearAllData = useCallback(() => {
    clearAllStorage();
    setLedgerUpdatedAtState(0);
    setState(createEmptyLedger());
  }, []);

  const getDayEntries = useCallback(
    (dateKey: string): LedgerEntry[] => getEntriesForDate(state.entries, dateKey),
    [state.entries]
  );

  return {
    todayKey,
    ledgerState: state,
    ledgerUpdatedAt,
    balances: state.balances,
    entries: state.entries,
    spendable,
    netWorth,
    spentToday,
    spentTodayBySource,
    todayEntries,
    topItems,
    frequentChips,
    categoryBreakdown,
    addEntry,
    repeatEntry,
    addParsedEntries,
    updateEntry,
    deleteEntry,
    restoreEntry,
    adjustBalance,
    initializeStartingBalances,
    replaceLedger,
    replaceLedgerFromRemote,
    restoreSnapshot,
    clearAllData,
    getDayEntries,
  };
}

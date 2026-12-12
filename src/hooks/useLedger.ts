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
  computeNetWorth,
  computeSpendable,
  computeTopItems,
  deleteEntryFromState,
  getEntriesForDate,
  restoreEntryInState,
  updateEntryInState,
  type NewEntryInput,
  type UpdateEntryPatch,
} from '../lib/ledgerMath';
import { computeCategoryBreakdown } from '../lib/categories';
import { createSeedLedger } from '../lib/seedData';
import {
  clearAllStorage,
  createEmptyLedger,
  loadLedger,
  saveLedger,
} from '../lib/storage';

function makeEntryId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `entry-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function useLedger(persistEnabled: boolean) {
  const [state, setState] = useState<LedgerState>(() => loadLedger());
  const todayKey = useMemo(() => toDateKey(new Date()), []);

  useEffect(() => {
    if (!persistEnabled) return;
    saveLedger(state);
  }, [state, persistEnabled]);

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
  const categoryBreakdown = useMemo(
    () => computeCategoryBreakdown(state.entries),
    [state.entries]
  );

  const addEntry = useCallback(
    (input: Omit<NewEntryInput, 'date'> & { date?: string }) => {
      const targetDate = input.date ?? todayKey;
      setState((prev) =>
        applyEntriesToState(prev, [{ ...input, date: targetDate }], makeEntryId)
      );
    },
    [todayKey]
  );

  const repeatEntry = useCallback(
    (entry: LedgerEntry) => {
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
    [todayKey]
  );

  const addParsedEntries = useCallback(
    (items: ParsedNoteItem[], date?: string) => {
      const targetDate = date ?? todayKey;
      setState((prev) =>
        applyEntriesToState(
          prev,
          items.map((item) => ({ ...item, date: targetDate })),
          makeEntryId
        )
      );
    },
    [todayKey]
  );

  const updateEntry = useCallback((entryId: string, patch: UpdateEntryPatch) => {
    setState((prev) => updateEntryInState(prev, entryId, patch));
  }, []);

  const deleteEntry = useCallback((entryId: string) => {
    setState((prev) => deleteEntryFromState(prev, entryId));
  }, []);

  const restoreEntry = useCallback((entry: LedgerEntry) => {
    setState((prev) => restoreEntryInState(prev, entry));
  }, []);

  const adjustBalance = useCallback(
    (account: AccountKey, mode: BalanceAdjustMode, amount: number) => {
      setState((prev) => adjustBalanceInState(prev, account, mode, amount));
    },
    []
  );

  const initializeStartingBalances = useCallback((balances: Balances) => {
    const cleanState: LedgerState = {
      balances: {
        online: Math.max(0, Math.round(balances.online * 100) / 100),
        cash: Math.max(0, Math.round(balances.cash * 100) / 100),
        groww: Math.max(0, Math.round(balances.groww * 100) / 100),
      },
      entries: [],
    };
    saveLedger(cleanState);
    setState(cleanState);
  }, []);

  const replaceLedger = useCallback((nextState: LedgerState) => {
    saveLedger(nextState);
    setState(nextState);
  }, []);

  const loadSampleData = useCallback(() => {
    const sample = createSeedLedger(new Date());
    saveLedger(sample);
    setState(sample);
  }, []);

  const clearAllData = useCallback(() => {
    clearAllStorage();
    setState(createEmptyLedger());
  }, []);

  const getDayEntries = useCallback(
    (dateKey: string): LedgerEntry[] => getEntriesForDate(state.entries, dateKey),
    [state.entries]
  );

  return {
    todayKey,
    ledgerState: state,
    balances: state.balances,
    entries: state.entries,
    spendable,
    netWorth,
    spentToday,
    spentTodayBySource,
    todayEntries,
    topItems,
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
    loadSampleData,
    clearAllData,
    getDayEntries,
  };
}

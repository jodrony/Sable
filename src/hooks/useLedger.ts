import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  AccountKey,
  BalanceAdjustMode,
  Balances,
  BuyingGoal,
  BuyingGoalPriority,
  LedgerEntry,
  LedgerState,
  ParsedNoteItem,
  PaymentSource,
  PinnedItem,
  RecurringCadence,
  RecurringItem,
  RecurringMode,
} from '../types/ledger';
import { toDateKey } from '../lib/format';
import {
  addDaysToDateKey,
  clampDueDay,
  clampIntervalDays,
  deductSingleRecurringInState,
  isValidDateKey,
} from '../lib/recurring';
import {
  addIouInState,
  adjustBalanceInState,
  applyEntriesToState,
  computeDaySpendBySource,
  computeDaySpent,
  computeFrequentSpendChips,
  computeNetWorth,
  computeSpendable,
  computeTopItems,
  deleteEntryFromState,
  deleteIouInState,
  getEntriesForDate,
  restoreEntryInState,
  settleIouInState,
  transferBetweenSourcesInState,
  updateEntryInState,
  type FrequentChip,
  type NewEntryInput,
  type NewIouInput,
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

  const pinnedItems = state.pinnedItems ?? [];
  const monthlyBudget =
    typeof state.monthlyBudget === 'number' && state.monthlyBudget > 0
      ? state.monthlyBudget
      : null;
  const buyingGoals = state.buyingGoals ?? [];
  const recurringItems = state.recurringItems ?? [];
  const ious = state.ious ?? [];

  const preserveExtras = (prev: LedgerState) => ({
    pinnedItems: prev.pinnedItems ?? [],
    monthlyBudget: prev.monthlyBudget ?? null,
    buyingGoals: prev.buyingGoals ?? [],
    recurringItems: prev.recurringItems ?? [],
    ious: prev.ious ?? [],
  });

  const addEntry = useCallback(
    (input: Omit<NewEntryInput, 'date'> & { date?: string }) => {
      const targetDate = input.date ?? todayKey;
      touchUpdatedAt();
      setState((prev) => ({
        ...applyEntriesToState(prev, [{ ...input, date: targetDate }], makeEntryId),
        ...preserveExtras(prev),
      }));
    },
    [todayKey, touchUpdatedAt]
  );

  const repeatEntry = useCallback(
    (entry: LedgerEntry) => {
      touchUpdatedAt();
      setState((prev) => ({
        ...applyEntriesToState(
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
        ),
        ...preserveExtras(prev),
      }));
    },
    [todayKey, touchUpdatedAt]
  );

  const addParsedEntries = useCallback(
    (items: ParsedNoteItem[], date?: string) => {
      const targetDate = date ?? todayKey;
      touchUpdatedAt();
      setState((prev) => ({
        ...applyEntriesToState(
          prev,
          items.map((item) => ({ ...item, date: targetDate })),
          makeEntryId
        ),
        ...preserveExtras(prev),
      }));
    },
    [todayKey, touchUpdatedAt]
  );

  const updateEntry = useCallback(
    (entryId: string, patch: UpdateEntryPatch) => {
      touchUpdatedAt();
      setState((prev) => ({
        ...updateEntryInState(prev, entryId, patch),
        ...preserveExtras(prev),
      }));
    },
    [touchUpdatedAt]
  );

  const deleteEntry = useCallback(
    (entryId: string) => {
      touchUpdatedAt();
      setState((prev) => ({
        ...deleteEntryFromState(prev, entryId),
        ...preserveExtras(prev),
      }));
    },
    [touchUpdatedAt]
  );

  const restoreEntry = useCallback(
    (entry: LedgerEntry) => {
      touchUpdatedAt();
      setState((prev) => ({
        ...restoreEntryInState(prev, entry),
        ...preserveExtras(prev),
      }));
    },
    [touchUpdatedAt]
  );

  const adjustBalance = useCallback(
    (account: AccountKey, mode: BalanceAdjustMode, amount: number) => {
      touchUpdatedAt();
      setState((prev) => ({
        ...adjustBalanceInState(prev, account, mode, amount),
        ...preserveExtras(prev),
      }));
    },
    [touchUpdatedAt]
  );

  const setMonthlyBudget = useCallback(
    (amount: number | null) => {
      const cleanBudget =
        typeof amount === 'number' && Number.isFinite(amount) && amount > 0
          ? Math.round(amount * 100) / 100
          : null;
      touchUpdatedAt();
      setState((prev) => ({
        ...prev,
        monthlyBudget: cleanBudget,
      }));
    },
    [touchUpdatedAt]
  );

  const addBuyingGoal = useCallback(
    (input: {
      title: string;
      targetAmount: number;
      savedAmount?: number;
      note?: string;
      priority?: BuyingGoalPriority;
    }) => {
      const cleanTitle = input.title.trim();
      const target = Math.round(input.targetAmount * 100) / 100;
      if (!cleanTitle || !Number.isFinite(target) || target <= 0) return;
      const saved =
        typeof input.savedAmount === 'number' && Number.isFinite(input.savedAmount) && input.savedAmount >= 0
          ? Math.round(input.savedAmount * 100) / 100
          : 0;
      const newGoal: BuyingGoal = {
        id: makeEntryId(),
        title: cleanTitle,
        targetAmount: target,
        savedAmount: saved,
        priority: input.priority ?? 'planned',
        status: 'active',
        createdAt: Date.now(),
        boughtAt: null,
      };
      if (input.note?.trim()) {
        newGoal.note = input.note.trim();
      }
      touchUpdatedAt();
      setState((prev) => ({
        ...prev,
        buyingGoals: [newGoal, ...(prev.buyingGoals ?? [])],
      }));
    },
    [touchUpdatedAt]
  );

  const updateBuyingGoal = useCallback(
    (
      goalId: string,
      patch: {
        title: string;
        targetAmount: number;
        savedAmount: number;
        note?: string;
        priority?: BuyingGoalPriority;
      }
    ) => {
      const cleanTitle = patch.title.trim();
      const target = Math.round(patch.targetAmount * 100) / 100;
      const saved = Math.max(0, Math.round(patch.savedAmount * 100) / 100);
      if (!cleanTitle || !Number.isFinite(target) || target <= 0) return;
      touchUpdatedAt();
      setState((prev) => ({
        ...prev,
        buyingGoals: (prev.buyingGoals ?? []).map((goal) => {
          if (goal.id !== goalId) return goal;
          const nextGoal: BuyingGoal = {
            ...goal,
            title: cleanTitle,
            targetAmount: target,
            savedAmount: saved,
            priority: patch.priority ?? goal.priority ?? 'planned',
          };
          if (patch.note?.trim()) {
            nextGoal.note = patch.note.trim();
          } else {
            delete nextGoal.note;
          }
          return nextGoal;
        }),
      }));
    },
    [touchUpdatedAt]
  );

  const adjustGoalSaved = useCallback(
    (goalId: string, delta: number) => {
      if (!Number.isFinite(delta) || delta === 0) return;
      touchUpdatedAt();
      setState((prev) => ({
        ...prev,
        buyingGoals: (prev.buyingGoals ?? []).map((goal) => {
          if (goal.id !== goalId) return goal;
          const nextSaved = Math.max(0, Math.round((goal.savedAmount + delta) * 100) / 100);
          return { ...goal, savedAmount: nextSaved };
        }),
      }));
    },
    [touchUpdatedAt]
  );

  const markGoalBought = useCallback(
    (goalId: string, spendSource?: PaymentSource | null) => {
      touchUpdatedAt();
      setState((prev) => {
        const goals = prev.buyingGoals ?? [];
        const targetGoal = goals.find((g) => g.id === goalId);
        if (!targetGoal) return prev;

        const now = Date.now();
        const updatedGoals = goals.map((g) =>
          g.id === goalId ? { ...g, status: 'bought' as const, boughtAt: now } : g
        );

        if (spendSource === 'cash' || spendSource === 'online') {
          const nextLedger = applyEntriesToState(
            prev,
            [
              {
                item: targetGoal.title,
                amount: targetGoal.targetAmount,
                source: spendSource,
                type: 'spend',
                date: todayKey,
                isOneOff: true,
              },
            ],
            makeEntryId,
            now
          );
          return {
            ...nextLedger,
            pinnedItems: prev.pinnedItems ?? [],
            monthlyBudget: prev.monthlyBudget ?? null,
            buyingGoals: updatedGoals,
            recurringItems: prev.recurringItems ?? [],
          };
        }

        return {
          ...prev,
          buyingGoals: updatedGoals,
        };
      });
    },
    [todayKey, touchUpdatedAt]
  );

  const deleteBuyingGoal = useCallback(
    (goalId: string) => {
      touchUpdatedAt();
      setState((prev) => ({
        ...prev,
        buyingGoals: (prev.buyingGoals ?? []).filter((g) => g.id !== goalId),
      }));
    },
    [touchUpdatedAt]
  );

  const addPinnedItem = useCallback(
    (input: Omit<PinnedItem, 'id' | 'createdAt'>) => {
      const cleanName = input.item.trim();
      if (!cleanName) return;
      const cleanCategory =
        typeof input.category === 'string' && input.category.trim()
          ? input.category.trim()
          : undefined;
      const newItem: PinnedItem = {
        id: makeEntryId(),
        item: cleanName,
        amount:
          typeof input.amount === 'number' && Number.isFinite(input.amount) && input.amount > 0
            ? Math.round(input.amount * 100) / 100
            : null,
        source: input.source,
        type: input.type,
        ...(cleanCategory ? { category: cleanCategory } : {}),
        createdAt: Date.now(),
      };
      touchUpdatedAt();
      setState((prev) => ({
        ...prev,
        pinnedItems: [newItem, ...(prev.pinnedItems ?? [])],
      }));
    },
    [touchUpdatedAt]
  );

  const updatePinnedItem = useCallback(
    (pinnedId: string, patch: Omit<PinnedItem, 'id' | 'createdAt'>) => {
      const cleanName = patch.item.trim();
      if (!cleanName) return;
      const cleanCategory =
        typeof patch.category === 'string' && patch.category.trim()
          ? patch.category.trim()
          : undefined;
      touchUpdatedAt();
      setState((prev) => ({
        ...prev,
        pinnedItems: (prev.pinnedItems ?? []).map((p) => {
          if (p.id !== pinnedId) return p;
          const updated: PinnedItem = {
            id: p.id,
            item: cleanName,
            amount:
              typeof patch.amount === 'number' && Number.isFinite(patch.amount) && patch.amount > 0
                ? Math.round(patch.amount * 100) / 100
                : null,
            source: patch.source,
            type: patch.type,
            createdAt: p.createdAt,
          };
          if (cleanCategory) {
            updated.category = cleanCategory;
          }
          return updated;
        }),
      }));
    },
    [touchUpdatedAt]
  );

  const deletePinnedItem = useCallback(
    (pinnedId: string) => {
      touchUpdatedAt();
      setState((prev) => ({
        ...prev,
        pinnedItems: (prev.pinnedItems ?? []).filter((p) => p.id !== pinnedId),
      }));
    },
    [touchUpdatedAt]
  );

  const addRecurringItem = useCallback(
    (input: {
      title: string;
      amount: number;
      source: PaymentSource;
      cadence: RecurringCadence;
      dueDay: number;
      intervalDays?: number;
      nextDueDate?: string;
      mode: RecurringMode;
    }) => {
      const cleanTitle = input.title.trim();
      const amount = Math.round(input.amount * 100) / 100;
      if (!cleanTitle || !Number.isFinite(amount) || amount <= 0) return;
      const cleanInterval =
        input.cadence === 'interval' ? clampIntervalDays(input.intervalDays) : null;
      const cleanNextDue =
        input.cadence === 'interval'
          ? isValidDateKey(input.nextDueDate)
            ? input.nextDueDate
            : addDaysToDateKey(todayKey, cleanInterval ?? 28)
          : null;

      const newItem: RecurringItem = {
        id: makeEntryId(),
        title: cleanTitle,
        amount,
        source: input.source,
        cadence: input.cadence,
        dueDay: clampDueDay(input.cadence, input.dueDay),
        ...(input.cadence === 'interval'
          ? { intervalDays: cleanInterval, nextDueDate: cleanNextDue }
          : {}),
        mode: input.mode,
        paused: false,
        lastDeductedCycle: null,
        createdAt: Date.now(),
      };
      touchUpdatedAt();
      setState((prev) => ({
        ...prev,
        recurringItems: [newItem, ...(prev.recurringItems ?? [])],
      }));
    },
    [todayKey, touchUpdatedAt]
  );

  const updateRecurringItem = useCallback(
    (
      recurringId: string,
      patch: {
        title: string;
        amount: number;
        source: PaymentSource;
        cadence: RecurringCadence;
        dueDay: number;
        intervalDays?: number;
        nextDueDate?: string;
        mode: RecurringMode;
      }
    ) => {
      const cleanTitle = patch.title.trim();
      const amount = Math.round(patch.amount * 100) / 100;
      if (!cleanTitle || !Number.isFinite(amount) || amount <= 0) return;
      touchUpdatedAt();
      setState((prev) => ({
        ...prev,
        recurringItems: (prev.recurringItems ?? []).map((item) => {
          if (item.id !== recurringId) return item;
          const cadenceChanged = item.cadence !== patch.cadence;
          const cleanInterval =
            patch.cadence === 'interval' ? clampIntervalDays(patch.intervalDays) : null;
          const cleanNextDue =
            patch.cadence === 'interval'
              ? isValidDateKey(patch.nextDueDate)
                ? patch.nextDueDate
                : addDaysToDateKey(todayKey, cleanInterval ?? 28)
              : null;

          const updated: RecurringItem = {
            ...item,
            title: cleanTitle,
            amount,
            source: patch.source,
            cadence: patch.cadence,
            dueDay: clampDueDay(patch.cadence, patch.dueDay),
            mode: patch.mode,
            lastDeductedCycle: cadenceChanged ? null : item.lastDeductedCycle ?? null,
          };
          if (patch.cadence === 'interval') {
            updated.intervalDays = cleanInterval;
            updated.nextDueDate = cleanNextDue;
          } else {
            delete updated.intervalDays;
            delete updated.nextDueDate;
          }
          return updated;
        }),
      }));
    },
    [todayKey, touchUpdatedAt]
  );

  const togglePauseRecurringItem = useCallback(
    (recurringId: string) => {
      touchUpdatedAt();
      setState((prev) => ({
        ...prev,
        recurringItems: (prev.recurringItems ?? []).map((item) =>
          item.id === recurringId ? { ...item, paused: !item.paused } : item
        ),
      }));
    },
    [touchUpdatedAt]
  );

  const deleteRecurringItem = useCallback(
    (recurringId: string) => {
      touchUpdatedAt();
      setState((prev) => ({
        ...prev,
        recurringItems: (prev.recurringItems ?? []).filter((item) => item.id !== recurringId),
      }));
    },
    [touchUpdatedAt]
  );

  const deductRecurringItem = useCallback(
    (recurringId: string, now: Date = new Date()) => {
      touchUpdatedAt();
      setState((prev) => deductSingleRecurringInState(prev, recurringId, now, makeEntryId).nextState);
    },
    [touchUpdatedAt]
  );

  const commitAutoRecurringState = useCallback(
    (nextState: LedgerState) => {
      touchUpdatedAt();
      setState(nextState);
    },
    [touchUpdatedAt]
  );

  const transferBetweenSources = useCallback(
    (from: PaymentSource, to: PaymentSource, amount: number) => {
      touchUpdatedAt();
      setState((prev) => transferBetweenSourcesInState(prev, from, to, amount));
    },
    [touchUpdatedAt]
  );

  const addIou = useCallback(
    (input: NewIouInput) => {
      touchUpdatedAt();
      setState((prev) => addIouInState(prev, input, makeEntryId));
    },
    [touchUpdatedAt]
  );

  const settleIou = useCallback(
    (iouId: string, settleSource: PaymentSource) => {
      touchUpdatedAt();
      setState((prev) => settleIouInState(prev, iouId, settleSource).nextState);
    },
    [touchUpdatedAt]
  );

  const deleteIou = useCallback(
    (iouId: string) => {
      touchUpdatedAt();
      setState((prev) => deleteIouInState(prev, iouId));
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
        pinnedItems: [],
        monthlyBudget: null,
        buyingGoals: [],
        recurringItems: [],
        ious: [],
      };
      saveLedger(cleanState);
      touchUpdatedAt();
      setState(cleanState);
    },
    [touchUpdatedAt]
  );

  const replaceLedger = useCallback(
    (nextState: LedgerState) => {
      const normalized: LedgerState = {
        ...nextState,
        pinnedItems: nextState.pinnedItems ?? [],
        monthlyBudget: nextState.monthlyBudget ?? null,
        buyingGoals: nextState.buyingGoals ?? [],
        recurringItems: nextState.recurringItems ?? [],
        ious: nextState.ious ?? [],
      };
      saveLedger(normalized);
      touchUpdatedAt();
      setState(normalized);
    },
    [touchUpdatedAt]
  );

  const replaceLedgerFromRemote = useCallback(
    (nextState: LedgerState, remoteUpdatedAt: number) => {
      const normalized: LedgerState = {
        ...nextState,
        pinnedItems: nextState.pinnedItems ?? [],
        monthlyBudget: nextState.monthlyBudget ?? null,
        buyingGoals: nextState.buyingGoals ?? [],
        recurringItems: nextState.recurringItems ?? [],
        ious: nextState.ious ?? [],
      };
      saveLedger(normalized);
      touchUpdatedAt(remoteUpdatedAt);
      setState(normalized);
    },
    [touchUpdatedAt]
  );

  const restoreSnapshot = useCallback(
    (snapshot: LedgerState) => {
      const cleanSnapshot: LedgerState = {
        balances: { ...snapshot.balances },
        entries: snapshot.entries.map((entry) => ({ ...entry })),
        pinnedItems: (snapshot.pinnedItems ?? []).map((p) => ({ ...p })),
        monthlyBudget: snapshot.monthlyBudget ?? null,
        buyingGoals: (snapshot.buyingGoals ?? []).map((g) => ({ ...g })),
        recurringItems: (snapshot.recurringItems ?? []).map((r) => ({ ...r })),
        ious: (snapshot.ious ?? []).map((i) => ({ ...i })),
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
    pinnedItems,
    monthlyBudget,
    buyingGoals,
    recurringItems,
    ious,
    categoryBreakdown,
    addEntry,
    repeatEntry,
    addParsedEntries,
    updateEntry,
    deleteEntry,
    restoreEntry,
    adjustBalance,
    setMonthlyBudget,
    addBuyingGoal,
    updateBuyingGoal,
    adjustGoalSaved,
    markGoalBought,
    deleteBuyingGoal,
    addPinnedItem,
    updatePinnedItem,
    deletePinnedItem,
    addRecurringItem,
    updateRecurringItem,
    togglePauseRecurringItem,
    deleteRecurringItem,
    deductRecurringItem,
    commitAutoRecurringState,
    transferBetweenSources,
    addIou,
    settleIou,
    deleteIou,
    initializeStartingBalances,
    replaceLedger,
    replaceLedgerFromRemote,
    restoreSnapshot,
    clearAllData,
    getDayEntries,
  };
}

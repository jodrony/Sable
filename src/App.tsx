import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AppearanceProvider, useAppearance, useMotionBehavior, type AppearancePreferences } from './context/AppearanceContext';
import { useLedger } from './hooks/useLedger';
import { useCloudSync } from './hooks/useCloudSync';
import { type BackupAppearancePrefs } from './lib/backup';
import { formatINR } from './lib/format';
import {
  applyDueAutoRecurringToState,
  isRecurringItemDue,
} from './lib/recurring';
import {
  hapticCaution,
  hapticCommit,
  hapticSuccess,
  hapticTick,
} from './utils/haptics';
import {
  getTabDirection,
  SHEET_SPRING,
  TAB_SPRING,
  tabSlideVariants,
  TAP_SPRING,
} from './lib/motion';
import {
  getLastBackupDate,
  isOnboarded,
  requestPersistentStorage,
  setLastBackupDate,
  setOnboarded,
} from './lib/storage';
import type { FrequentChip } from './lib/ledgerMath';
import type {
  AccountKey,
  ActiveTab,
  Balances,
  EntryType,
  IouItem,
  LedgerEntry,
  LedgerState,
  PaymentSource,
  PinnedItem,
  RecurringItem,
} from './types/ledger';
import type { NewIouInput } from './lib/ledgerMath';
import { AmbientGlow } from './components/AmbientGlow';
import { BottomDock } from './components/BottomDock';
import { TodayTab } from './components/TodayTab';
import { MonthTab } from './components/MonthTab';
import { NetWorthTab } from './components/NetWorthTab';
import { EntrySheet } from './components/EntrySheet';
import { EditEntrySheet } from './components/EditEntrySheet';
import { BalanceAdjustSheet } from './components/BalanceAdjustSheet';
import { SettingsSheet, type ResetScope } from './components/SettingsSheet';
import { AppearanceSheet } from './components/AppearanceSheet';
import { AboutSableView } from './components/AboutSableView';
import { SavedItemsDrawer } from './components/SavedItemsDrawer';
import { AdditionalFeaturesSheet } from './components/AdditionalFeaturesSheet';
import { RecurringSheet } from './components/RecurringSheet';
import { MoveMoneySheet } from './components/MoveMoneySheet';
import { IouSheet } from './components/IouSheet';
import { GoalSheet, type GoalSheetRequest } from './components/GoalSheet';
import { WelcomeFlow } from './components/WelcomeFlow';
import { SheetDepthProvider, useSheetDepth } from './components/glass/SheetDepthContext';

type ActiveToast =
  | { id: number; kind: 'status'; message: string; tone: 'neutral' | 'error' }
  | {
      id: number;
      kind: 'undo';
      message: string;
      snapshot: LedgerState;
      undoneCycles?: string[];
      appearanceSnapshot?: AppearancePreferences;
    };

function makeAutoEntryId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `entry-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function cloneSnapshot(state: LedgerState): LedgerState {
  return {
    balances: { ...state.balances },
    entries: state.entries.map((entry) => ({ ...entry })),
    pinnedItems: (state.pinnedItems ?? []).map((p) => ({ ...p })),
    monthlyBudget: state.monthlyBudget ?? null,
    buyingGoals: (state.buyingGoals ?? []).map((g) => ({ ...g })),
    recurringItems: (state.recurringItems ?? []).map((r) => ({ ...r })),
    ious: (state.ious ?? []).map((i) => ({ ...i })),
  };
}

function AppShell() {
  const [onboarded, setOnboardedState] = useState<boolean>(() => isOnboarded());
  const [lastBackupDate, setLastBackupDateState] = useState<string | null>(() =>
    getLastBackupDate()
  );
  const [activeToast, setActiveToast] = useState<ActiveToast | null>(null);
  const [splitPulseKey, setSplitPulseKey] = useState(0);

  const toastTimerRef = useRef<number | null>(null);

  const {
    todayKey,
    ledgerState,
    ledgerUpdatedAt,
    balances,
    entries,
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
  } = useLedger(onboarded);

  const { prefs: appearancePrefs, restoreAppearancePreferences } = useAppearance();
  const { isOff, isReduced } = useMotionBehavior();
  const { hasOpenSheet } = useSheetDepth();
  const scrollContainerRef = useRef<HTMLElement>(null);

  const [[activeTab, tabDirection], setTabState] = useState<[ActiveTab, number]>(['today', 1]);
  const [entrySheetOpen, setEntrySheetOpen] = useState(false);
  const [entryInitialDraft, setEntryInitialDraft] = useState<{
    item: string;
    source: PaymentSource;
    type: EntryType;
  } | null>(null);
  const [savedItemsOpen, setSavedItemsOpen] = useState(false);
  const [additionalFeaturesOpen, setAdditionalFeaturesOpen] = useState(false);
  const [recurringOpen, setRecurringOpen] = useState(false);
  const [moveMoneyOpen, setMoveMoneyOpen] = useState(false);
  const [iouSheetOpen, setIouSheetOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [goalSheetRequest, setGoalSheetRequest] = useState<GoalSheetRequest>(null);
  const [editingEntry, setEditingEntry] = useState<LedgerEntry | null>(null);
  const [adjustTarget, setAdjustTarget] = useState<AccountKey | 'spendable' | null>(null);

  // Silently ask browser to protect local storage from automatic eviction
  useEffect(() => {
    requestPersistentStorage();
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setActiveToast(null);
  }, []);

  const showToast = useCallback((message: string, tone: 'neutral' | 'error' = 'neutral') => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setActiveToast({ id: Date.now(), kind: 'status', message, tone });
    toastTimerRef.current = window.setTimeout(() => {
      setActiveToast(null);
      toastTimerRef.current = null;
    }, 2600);
  }, []);

  const showUndoToast = useCallback(
    (
      message: string,
      snapshot: LedgerState,
      undoneCycles?: string[],
      appearanceSnapshot?: AppearancePreferences
    ) => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      setActiveToast({
        id: Date.now(),
        kind: 'undo',
        message,
        snapshot,
        undoneCycles,
        appearanceSnapshot,
      });
      toastTimerRef.current = window.setTimeout(() => {
        setActiveToast(null);
        toastTimerRef.current = null;
      }, 5000);
    },
    []
  );

  // Auto-dismiss Undo toast only when a NEW sheet/modal opens or the tab changes
  const prevSheetVisibleRef = useRef(false);
  const anySheetVisibleNow = hasOpenSheet || aboutOpen;

  useEffect(() => {
    const wasVisible = prevSheetVisibleRef.current;
    prevSheetVisibleRef.current = anySheetVisibleNow;
    if (!wasVisible && anySheetVisibleNow) {
      setActiveToast((prev) => {
        if (prev?.kind === 'undo') {
          if (toastTimerRef.current !== null) {
            window.clearTimeout(toastTimerRef.current);
            toastTimerRef.current = null;
          }
          return null;
        }
        return prev;
      });
    }
  }, [anySheetVisibleNow]);

  useEffect(() => {
    setActiveToast((prev) => {
      if (prev?.kind === 'undo') {
        if (toastTimerRef.current !== null) {
          window.clearTimeout(toastTimerRef.current);
          toastTimerRef.current = null;
        }
        return null;
      }
      return prev;
    });
  }, [activeTab]);

  const triggerSplitPulse = useCallback(() => {
    setSplitPulseKey((k) => k + 1);
  }, []);

  const handleRemoteLedger = useCallback(
    (remoteState: LedgerState, remoteUpdatedAt: number, hasData: boolean) => {
      replaceLedgerFromRemote(remoteState, remoteUpdatedAt);
      if (hasData) {
        setOnboarded(true);
        setOnboardedState(true);
      }
      triggerSplitPulse();
    },
    [replaceLedgerFromRemote, triggerSplitPulse]
  );

  const {
    cloudUser,
    cloudSyncBusy,
    cloudSyncStatus,
    cloudSyncError,
    lastSyncedAt,
    hasLoadedCloud,
    isCloudAvailable,
    connectGoogleSync,
    syncNow,
    disconnectGoogleSync,
    wipeCloudLedger,
  } = useCloudSync({
    onboarded,
    ledgerState,
    ledgerUpdatedAt,
    onRemoteLedger: handleRemoteLedger,
    onNotify: showToast,
  });

  const ledgerStateRef = useRef(ledgerState);
  ledgerStateRef.current = ledgerState;

  const onboardedRef = useRef(onboarded);
  onboardedRef.current = onboarded;

  const undoneAutoCyclesRef = useRef<Set<string>>(new Set());

  const runAutoRecurringCheck = useCallback(() => {
    if (!onboardedRef.current) return;
    const currentState = ledgerStateRef.current;
    const result = applyDueAutoRecurringToState(
      currentState,
      new Date(),
      makeAutoEntryId,
      undoneAutoCyclesRef.current
    );
    if (result.deducted.length === 0) return;

    const snapshot = cloneSnapshot(currentState);
    commitAutoRecurringState(result.nextState);
    triggerSplitPulse();
    hapticSuccess();

    const first = result.deducted[0];
    const message =
      result.deducted.length === 1
        ? `Auto-deducted: ${first.title} ${formatINR(first.amount)}`
        : `Auto-deducted: ${first.title} +${result.deducted.length - 1} more`;
    const undoneCycles = result.deducted.map((d) => `${d.id}:${d.cycleKey}`);
    showUndoToast(message, snapshot, undoneCycles);
  }, [commitAutoRecurringState, triggerSplitPulse, showUndoToast]);

  useEffect(() => {
    if (!onboarded) return;
    if (isCloudAvailable && cloudUser && !hasLoadedCloud) return;
    runAutoRecurringCheck();
  }, [onboarded, isCloudAvailable, cloudUser, hasLoadedCloud, runAutoRecurringCheck]);

  useEffect(() => {
    if (typeof window === 'undefined' || !onboarded) return;
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        runAutoRecurringCheck();
      }
    };
    const handleFocus = () => {
      runAutoRecurringCheck();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleFocus);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleFocus);
    };
  }, [onboarded, runAutoRecurringCheck]);

  // Native Android Back button / swipe-back handling via History API
  const anySheetOpen =
    entrySheetOpen ||
    savedItemsOpen ||
    additionalFeaturesOpen ||
    recurringOpen ||
    moveMoneyOpen ||
    iouSheetOpen ||
    settingsOpen ||
    appearanceOpen ||
    aboutOpen ||
    goalSheetRequest !== null ||
    editingEntry !== null ||
    adjustTarget !== null;
  const targetHistoryDepth = onboarded
    ? (activeTab !== 'today' ? 1 : 0) + (anySheetOpen ? 1 : 0)
    : 0;

  const historyDepthRef = useRef(0);
  const ignorePopCountRef = useRef(0);

  const backContextRef = useRef({
    activeTab,
    entrySheetOpen,
    savedItemsOpen,
    additionalFeaturesOpen,
    recurringOpen,
    moveMoneyOpen,
    iouSheetOpen,
    settingsOpen,
    appearanceOpen,
    aboutOpen,
    goalSheetRequest,
    editingEntry,
    adjustTarget,
  });
  backContextRef.current = {
    activeTab,
    entrySheetOpen,
    savedItemsOpen,
    additionalFeaturesOpen,
    recurringOpen,
    moveMoneyOpen,
    iouSheetOpen,
    settingsOpen,
    appearanceOpen,
    aboutOpen,
    goalSheetRequest,
    editingEntry,
    adjustTarget,
  };

  useEffect(() => {
    if (typeof window === 'undefined' || Capacitor.isNativePlatform()) return;
    const diff = targetHistoryDepth - historyDepthRef.current;
    if (diff > 0) {
      for (let i = 0; i < diff; i++) {
        window.history.pushState({ sableDepth: historyDepthRef.current + i + 1 }, '');
      }
      historyDepthRef.current = targetHistoryDepth;
    } else if (diff < 0) {
      const stepsBack = -diff;
      historyDepthRef.current = targetHistoryDepth;
      ignorePopCountRef.current += stepsBack;
      window.history.go(-stepsBack);
    }
  }, [targetHistoryDepth]);

  useEffect(() => {
    if (typeof window === 'undefined' || Capacitor.isNativePlatform()) return;
    const handlePopState = () => {
      if (ignorePopCountRef.current > 0) {
        ignorePopCountRef.current -= 1;
        return;
      }

      historyDepthRef.current = Math.max(0, historyDepthRef.current - 1);
      const ctx = backContextRef.current;

      if (ctx.editingEntry !== null) {
        setEditingEntry(null);
        return;
      }
      if (ctx.adjustTarget !== null) {
        setAdjustTarget(null);
        return;
      }
      if (ctx.goalSheetRequest !== null) {
        setGoalSheetRequest(null);
        return;
      }
      if (ctx.entrySheetOpen) {
        setEntrySheetOpen(false);
        setEntryInitialDraft(null);
        return;
      }
      if (ctx.aboutOpen) {
        setAboutOpen(false);
        return;
      }
      if (ctx.appearanceOpen) {
        setAppearanceOpen(false);
        return;
      }
      if (ctx.savedItemsOpen) {
        setSavedItemsOpen(false);
        return;
      }
      if (ctx.recurringOpen) {
        setRecurringOpen(false);
        return;
      }
      if (ctx.moveMoneyOpen) {
        setMoveMoneyOpen(false);
        return;
      }
      if (ctx.iouSheetOpen) {
        setIouSheetOpen(false);
        return;
      }
      if (ctx.additionalFeaturesOpen) {
        setAdditionalFeaturesOpen(false);
        return;
      }
      if (ctx.settingsOpen) {
        setSettingsOpen(false);
        return;
      }
      if (ctx.activeTab !== 'today') {
        hapticTick();
        setTabState(['today', getTabDirection(ctx.activeTab, 'today')]);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Native Capacitor Android hardware Back button handling
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const listenerPromise = CapApp.addListener('backButton', () => {
      const ctx = backContextRef.current;

      if (ctx.editingEntry !== null) {
        setEditingEntry(null);
        return;
      }
      if (ctx.adjustTarget !== null) {
        setAdjustTarget(null);
        return;
      }
      if (ctx.goalSheetRequest !== null) {
        setGoalSheetRequest(null);
        return;
      }
      if (ctx.entrySheetOpen) {
        setEntrySheetOpen(false);
        setEntryInitialDraft(null);
        return;
      }
      if (ctx.aboutOpen) {
        setAboutOpen(false);
        return;
      }
      if (ctx.appearanceOpen) {
        setAppearanceOpen(false);
        return;
      }
      if (ctx.savedItemsOpen) {
        setSavedItemsOpen(false);
        return;
      }
      if (ctx.recurringOpen) {
        setRecurringOpen(false);
        return;
      }
      if (ctx.moveMoneyOpen) {
        setMoveMoneyOpen(false);
        return;
      }
      if (ctx.iouSheetOpen) {
        setIouSheetOpen(false);
        return;
      }
      if (ctx.additionalFeaturesOpen) {
        setAdditionalFeaturesOpen(false);
        return;
      }
      if (ctx.settingsOpen) {
        setSettingsOpen(false);
        return;
      }
      if (ctx.activeTab !== 'today') {
        hapticTick();
        setTabState(['today', getTabDirection(ctx.activeTab, 'today')]);
        return;
      }

      void CapApp.exitApp();
    });

    return () => {
      void listenerPromise.then((handle) => handle.remove());
    };
  }, []);

  const handleTabChange = (nextTab: ActiveTab) => {
    if (nextTab === activeTab) return;
    hapticTick();
    setTabState([nextTab, getTabDirection(activeTab, nextTab)]);
  };

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0 });
    }
    scrollContainerRef.current?.scrollTo({ top: 0 });
  }, [activeTab]);

  const handleWelcomeComplete = (startingBalances: Balances) => {
    hapticSuccess();
    initializeStartingBalances(startingBalances);
    setOnboarded(true);
    setTabState(['today', 1]);
    setOnboardedState(true);
  };

  const handleBackupExported = (exportedIso: string) => {
    setLastBackupDate(exportedIso);
    setLastBackupDateState(exportedIso);
  };

  const handleRestoreBackup = useCallback(
    (
      nextState: LedgerState,
      restoredAppearance?: BackupAppearancePrefs
    ) => {
      const snapshot = cloneSnapshot(ledgerState);
      const prevAppearance = restoredAppearance ? { ...appearancePrefs } : undefined;

      replaceLedger(nextState);
      if (restoredAppearance) {
        restoreAppearancePreferences(restoredAppearance);
      }
      setOnboarded(true);
      setOnboardedState(true);
      triggerSplitPulse();
      showUndoToast(
        'Backup restored',
        snapshot,
        undefined,
        prevAppearance
      );
    },
    [
      ledgerState,
      appearancePrefs,
      replaceLedger,
      restoreAppearancePreferences,
      triggerSplitPulse,
      showUndoToast,
    ]
  );

  const handleQuickTapChip = useCallback(
    (chip: FrequentChip) => {
      const snapshot = cloneSnapshot(ledgerState);
      hapticSuccess();
      addEntry({
        item: chip.item,
        amount: chip.amount,
        source: chip.source,
        type: 'spend',
        icon: chip.icon,
        isOneOff: chip.isOneOff,
      });
      triggerSplitPulse();
      showUndoToast(`Added ${formatINR(chip.amount)} ${chip.item}`, snapshot);
    },
    [ledgerState, addEntry, triggerSplitPulse, showUndoToast]
  );

  const handleRepeatEntry = useCallback(
    (entry: LedgerEntry) => {
      const snapshot = cloneSnapshot(ledgerState);
      hapticSuccess();
      repeatEntry(entry);
      triggerSplitPulse();
      showUndoToast(`Repeated ${formatINR(entry.amount)} ${entry.item}`, snapshot);
    },
    [ledgerState, repeatEntry, triggerSplitPulse, showUndoToast]
  );

  const handleSwipeDeleteEntry = useCallback(
    (entry: LedgerEntry) => {
      const snapshot = cloneSnapshot(ledgerState);
      hapticCaution();
      deleteEntry(entry.id);
      triggerSplitPulse();
      showUndoToast(`Deleted ${entry.item}`, snapshot);
    },
    [ledgerState, deleteEntry, triggerSplitPulse, showUndoToast]
  );

  const handleUndo = useCallback(() => {
    if (!activeToast || activeToast.kind !== 'undo') return;
    const { snapshot, undoneCycles, appearanceSnapshot } = activeToast;
    if (undoneCycles) {
      for (const key of undoneCycles) {
        undoneAutoCyclesRef.current.add(key);
      }
    }
    dismissToast();
    hapticCaution();
    restoreSnapshot(snapshot);
    if (appearanceSnapshot) {
      restoreAppearancePreferences(appearanceSnapshot);
    }
    triggerSplitPulse();
  }, [
    activeToast,
    dismissToast,
    restoreSnapshot,
    restoreAppearancePreferences,
    triggerSplitPulse,
  ]);

  const handleDeductRecurring = useCallback(
    (item: RecurringItem) => {
      const snapshot = cloneSnapshot(ledgerState);
      deductRecurringItem(item.id);
      triggerSplitPulse();
      showUndoToast(`Deducted ${formatINR(item.amount)} ${item.title}`, snapshot);
    },
    [ledgerState, deductRecurringItem, triggerSplitPulse, showUndoToast]
  );

  const handleDeleteRecurring = useCallback(
    (recurringId: string) => {
      const snapshot = cloneSnapshot(ledgerState);
      const title = recurringItems.find((r) => r.id === recurringId)?.title;
      deleteRecurringItem(recurringId);
      showUndoToast(title ? `Removed ${title}` : 'Bill removed', snapshot);
    },
    [ledgerState, recurringItems, deleteRecurringItem, showUndoToast]
  );

  const recurringActiveCount = useMemo(
    () => recurringItems.filter((item) => !item.paused).length,
    [recurringItems]
  );

  const recurringDueCount = useMemo(() => {
    const now = new Date();
    return recurringItems.filter(
      (item) => item.mode === 'manual' && isRecurringItemDue(item, now)
    ).length;
  }, [recurringItems]);

  const { openIouCount, openIouTotal } = useMemo(() => {
    let count = 0;
    let total = 0;
    for (const item of ious) {
      if (!item.settled) {
        count += 1;
        total += item.amount;
      }
    }
    return {
      openIouCount: count,
      openIouTotal: Math.round(total * 100) / 100,
    };
  }, [ious]);

  const handleMoveMoney = useCallback(
    (from: PaymentSource, to: PaymentSource, amount: number, note?: string) => {
      const snapshot = cloneSnapshot(ledgerState);
      transferBetweenSources(from, to, amount);
      triggerSplitPulse();
      const destLabel = to === 'cash' ? 'Cash' : 'Online';
      const msg = note
        ? `Moved ${formatINR(amount)} to ${destLabel} · ${note}`
        : `Moved ${formatINR(amount)} to ${destLabel}`;
      showUndoToast(msg, snapshot);
    },
    [ledgerState, transferBetweenSources, triggerSplitPulse, showUndoToast]
  );

  const handleAddIou = useCallback(
    (input: NewIouInput) => {
      const snapshot = cloneSnapshot(ledgerState);
      addIou(input);
      if (input.updateBalanceNow) {
        triggerSplitPulse();
      }
      const verb = input.direction === 'lent' ? 'Lent' : 'Borrowed';
      showUndoToast(
        `${verb} ${formatINR(input.amount)} · ${input.person}`,
        snapshot
      );
    },
    [ledgerState, addIou, triggerSplitPulse, showUndoToast]
  );

  const handleSettleIou = useCallback(
    (iou: IouItem, settleSource: PaymentSource) => {
      const snapshot = cloneSnapshot(ledgerState);
      settleIou(iou.id, settleSource);
      triggerSplitPulse();
      showUndoToast(`Settled ${formatINR(iou.amount)} · ${iou.person}`, snapshot);
    },
    [ledgerState, settleIou, triggerSplitPulse, showUndoToast]
  );

  const handleDeleteIou = useCallback(
    (iou: IouItem) => {
      const snapshot = cloneSnapshot(ledgerState);
      deleteIou(iou.id);
      showUndoToast(`Removed IOU · ${iou.person}`, snapshot);
    },
    [ledgerState, deleteIou, showUndoToast]
  );

  const handleDeleteBuyingGoal = useCallback(
    (goalId: string) => {
      const snapshot = cloneSnapshot(ledgerState);
      const deletedTitle = buyingGoals.find((g) => g.id === goalId)?.title;
      hapticCaution();
      deleteBuyingGoal(goalId);
      showUndoToast(deletedTitle ? `Removed ${deletedTitle}` : 'Goal removed', snapshot);
    },
    [buyingGoals, ledgerState, deleteBuyingGoal, showUndoToast]
  );

  const handleSelectPinnedItem = useCallback(
    (pinned: PinnedItem) => {
      setSavedItemsOpen(false);
      const entryType: EntryType = pinned.type === 'income' ? 'add' : 'spend';

      if (typeof pinned.amount === 'number' && pinned.amount > 0) {
        const snapshot = cloneSnapshot(ledgerState);
        hapticCommit();
        addEntry({
          item: pinned.item,
          amount: pinned.amount,
          source: pinned.source,
          type: entryType,
        });
        triggerSplitPulse();
        showUndoToast(`Logged ${formatINR(pinned.amount)} ${pinned.item}`, snapshot);
      } else {
        setEntryInitialDraft({
          item: pinned.item,
          source: pinned.source,
          type: entryType,
        });
        setEntrySheetOpen(true);
      }
    },
    [ledgerState, addEntry, triggerSplitPulse, showUndoToast]
  );

  const handleMarkGoalBought = useCallback(
    (goalId: string, spendSource?: PaymentSource | null) => {
      const targetGoal = buyingGoals.find((g) => g.id === goalId);
      const snapshot = cloneSnapshot(ledgerState);
      hapticCommit();
      markGoalBought(goalId, spendSource);
      if (spendSource === 'cash' || spendSource === 'online') {
        triggerSplitPulse();
      }
      if (targetGoal) {
        const msg =
          spendSource === 'cash' || spendSource === 'online'
            ? `Bought ${targetGoal.title} (${formatINR(targetGoal.targetAmount)})`
            : `Marked ${targetGoal.title} as bought`;
        showUndoToast(msg, snapshot);
      }
    },
    [buyingGoals, ledgerState, markGoalBought, triggerSplitPulse, showUndoToast]
  );

  const handleWipeAllData = (scope: ResetScope) => {
    setSettingsOpen(false);
    setAppearanceOpen(false);
    setAboutOpen(false);
    setSavedItemsOpen(false);
    setAdditionalFeaturesOpen(false);
    setRecurringOpen(false);
    setMoveMoneyOpen(false);
    setIouSheetOpen(false);
    setGoalSheetRequest(null);
    setEntrySheetOpen(false);
    setEntryInitialDraft(null);
    setEditingEntry(null);
    setAdjustTarget(null);
    dismissToast();
    if (scope === 'local-and-cloud') {
      void wipeCloudLedger();
    } else if (cloudUser) {
      void disconnectGoogleSync(true);
    }
    clearAllData();
    setLastBackupDateState(null);
    setTabState(['today', 1]);
    setOnboardedState(false);
  };

  return (
    <div className="relative min-h-[100dvh] h-auto w-full bg-transparent overflow-visible touch-pan-y text-[#F4F4F5]">
      <AmbientGlow activeTab={onboarded ? activeTab : 'today'} />

      <AnimatePresence mode="wait" initial={false}>
        {!onboarded ? (
          <motion.div
            key="welcome-screen"
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -22 }}
            transition={TAB_SPRING}
            className="transform-gpu will-change-transform relative z-[1] flex min-h-[100dvh] w-full flex-col bg-transparent"
          >
            <WelcomeFlow onComplete={handleWelcomeComplete} />
          </motion.div>
        ) : (
          <motion.div
            key="main-ledger"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={TAB_SPRING}
            className="relative z-[1] h-auto w-full bg-transparent overflow-visible touch-pan-y"
          >
            <motion.main
              ref={scrollContainerRef}
              animate={{
                opacity: hasOpenSheet || aboutOpen ? 0.55 : 1,
              }}
              transition={SHEET_SPRING}
              className="relative z-[1] mx-auto h-auto w-full max-w-[430px] bg-transparent overflow-visible touch-pan-y px-6 pb-32"
            >
              <div className="grid min-h-[100dvh] h-auto grid-cols-1 grid-rows-1 overflow-visible touch-pan-y">
                <AnimatePresence initial={false} custom={tabDirection}>
                  <motion.div
                    key={activeTab}
                    custom={tabDirection}
                    variants={tabSlideVariants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    transition={TAB_SPRING}
                    className="transform-gpu will-change-transform col-start-1 row-start-1 w-full"
                  >
                    {activeTab === 'today' && (
                      <TodayTab
                        todayKey={todayKey}
                        balances={balances}
                        spendable={spendable}
                        spentToday={spentToday}
                        spentTodayBySource={spentTodayBySource}
                        entries={todayEntries}
                        frequentChips={frequentChips}
                        pinnedItems={pinnedItems}
                        recurringActiveCount={recurringActiveCount}
                        recurringDueCount={recurringDueCount}
                        cloudSyncStatus={cloudSyncStatus}
                        userName={cloudUser?.displayName}
                        userEmail={cloudUser?.email}
                        splitPulseKey={splitPulseKey}
                        onQuickAdjust={() => setAdjustTarget('spendable')}
                        onQuickTapChip={handleQuickTapChip}
                        onSelectEntry={setEditingEntry}
                        onRepeatEntry={handleRepeatEntry}
                        onSwipeDeleteEntry={handleSwipeDeleteEntry}
                        onOpenSavedItems={() => setSavedItemsOpen(true)}
                        onOpenAdditionalFeatures={() => setAdditionalFeaturesOpen(true)}
                        onOpenSettings={() => setSettingsOpen(true)}
                      />
                    )}

                    {activeTab === 'month' && (
                      <MonthTab
                        todayKey={todayKey}
                        entries={entries}
                        monthlyBudget={monthlyBudget}
                        onSetMonthlyBudget={setMonthlyBudget}
                        onSelectEntry={setEditingEntry}
                        onRepeatEntry={handleRepeatEntry}
                      />
                    )}

                    {activeTab === 'networth' && (
                      <NetWorthTab
                        spendable={spendable}
                        netWorth={netWorth}
                        balances={balances}
                        topItems={topItems}
                        categoryBreakdown={categoryBreakdown}
                        buyingGoals={buyingGoals}
                        onAdjustAccount={(account) => setAdjustTarget(account)}
                        onSelectEntry={setEditingEntry}
                        onAddGoal={() => setGoalSheetRequest({ mode: 'create' })}
                        onEditGoal={(goal) => setGoalSheetRequest({ mode: 'edit', goal })}
                        onAdjustGoalSaved={(goal) => setGoalSheetRequest({ mode: 'adjust', goal })}
                        onMarkGoalBought={(goal) => setGoalSheetRequest({ mode: 'buy', goal })}
                        onDeleteGoal={handleDeleteBuyingGoal}
                      />
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>
            </motion.main>
          </motion.div>
        )}
      </AnimatePresence>

      {onboarded && (
        <>
          <BottomDock
            activeTab={activeTab}
            onTabChange={handleTabChange}
            onOpenAdd={() => {
              setEntryInitialDraft(null);
              setEntrySheetOpen(true);
            }}
          />

          <EntrySheet
            open={entrySheetOpen}
            balances={balances}
            initialDraft={entryInitialDraft}
            onClose={() => {
              setEntrySheetOpen(false);
              setEntryInitialDraft(null);
            }}
            onAddManual={(entry) => {
              const snapshot = cloneSnapshot(ledgerState);
              addEntry(entry);
              triggerSplitPulse();
              showUndoToast(`Added ${formatINR(entry.amount)} ${entry.item}`, snapshot);
            }}
            onAddParsed={(items) => {
              if (items.length === 0) return;
              const snapshot = cloneSnapshot(ledgerState);
              addParsedEntries(items);
              triggerSplitPulse();
              const label =
                items.length === 1
                  ? `Added ${formatINR(items[0].amount)} ${items[0].item}`
                  : `Added ${items.length} items`;
              showUndoToast(label, snapshot);
            }}
          />

          <EditEntrySheet
            entry={editingEntry}
            onClose={() => setEditingEntry(null)}
            onSave={(entryId, patch) => {
              const snapshot = cloneSnapshot(ledgerState);
              updateEntry(entryId, patch);
              triggerSplitPulse();
              showUndoToast(`Updated ${patch.item.trim() || 'entry'}`, snapshot);
            }}
            onDelete={(entryId) => {
              const snapshot = cloneSnapshot(ledgerState);
              const targetName =
                ledgerState.entries.find((e) => e.id === entryId)?.item ?? 'entry';
              deleteEntry(entryId);
              triggerSplitPulse();
              showUndoToast(`Deleted ${targetName}`, snapshot);
            }}
            onPinItem={addPinnedItem}
          />

          <SavedItemsDrawer
            open={savedItemsOpen}
            pinnedItems={pinnedItems}
            onClose={() => setSavedItemsOpen(false)}
            onSelectPinned={handleSelectPinnedItem}
            onAddPinned={addPinnedItem}
            onUpdatePinned={updatePinnedItem}
            onDeletePinned={deletePinnedItem}
          />

          <AdditionalFeaturesSheet
            open={additionalFeaturesOpen}
            recurringActiveCount={recurringActiveCount}
            recurringDueCount={recurringDueCount}
            openIouCount={openIouCount}
            openIouTotal={openIouTotal}
            onClose={() => setAdditionalFeaturesOpen(false)}
            onOpenRecurring={() => {
              setAdditionalFeaturesOpen(false);
              setRecurringOpen(true);
            }}
            onOpenMoveMoney={() => {
              setAdditionalFeaturesOpen(false);
              setMoveMoneyOpen(true);
            }}
            onOpenIous={() => {
              setAdditionalFeaturesOpen(false);
              setIouSheetOpen(true);
            }}
          />

          <MoveMoneySheet
            open={moveMoneyOpen}
            balances={balances}
            onClose={() => setMoveMoneyOpen(false)}
            onTransfer={handleMoveMoney}
          />

          <IouSheet
            open={iouSheetOpen}
            ious={ious}
            onClose={() => setIouSheetOpen(false)}
            onAdd={handleAddIou}
            onSettle={handleSettleIou}
            onDelete={handleDeleteIou}
          />

          <RecurringSheet
            open={recurringOpen}
            recurringItems={recurringItems}
            onClose={() => setRecurringOpen(false)}
            onAdd={addRecurringItem}
            onUpdate={updateRecurringItem}
            onTogglePause={togglePauseRecurringItem}
            onDelete={handleDeleteRecurring}
            onDeduct={handleDeductRecurring}
          />

          <GoalSheet
            request={goalSheetRequest}
            onClose={() => setGoalSheetRequest(null)}
            onCreate={addBuyingGoal}
            onUpdate={updateBuyingGoal}
            onAdjustSaved={adjustGoalSaved}
            onMarkBought={handleMarkGoalBought}
            onDelete={handleDeleteBuyingGoal}
          />

          <AppearanceSheet
            open={appearanceOpen}
            onClose={() => setAppearanceOpen(false)}
            onNotify={showToast}
          />

          <AnimatePresence>
            {aboutOpen && (
              <AboutSableView open={aboutOpen} onClose={() => setAboutOpen(false)} />
            )}
          </AnimatePresence>

          <BalanceAdjustSheet
            open={adjustTarget !== null}
            target={adjustTarget}
            balances={balances}
            onClose={() => setAdjustTarget(null)}
            onApply={(account, mode, amount) => {
              const snapshot = cloneSnapshot(ledgerState);
              const accountLabel =
                account === 'online'
                  ? 'Online'
                  : account === 'cash'
                    ? 'Cash'
                    : 'Groww';
              adjustBalance(account, mode, amount);
              triggerSplitPulse();
              showUndoToast(`Updated ${accountLabel} balance`, snapshot);
            }}
          />

          <SettingsSheet
            open={settingsOpen}
            ledgerState={ledgerState}
            lastBackupDate={lastBackupDate}
            cloudUserEmail={cloudUser?.email}
            cloudUserName={cloudUser?.displayName}
            cloudSyncBusy={cloudSyncBusy}
            cloudSyncStatus={cloudSyncStatus}
            cloudSyncError={cloudSyncError}
            lastSyncedAt={lastSyncedAt}
            isCloudAvailable={isCloudAvailable}
            onConnectGoogleSync={() => void connectGoogleSync()}
            onSyncNow={() => void syncNow()}
            onDisconnectGoogleSync={() => void disconnectGoogleSync()}
            onOpenAppearance={() => {
              setSettingsOpen(false);
              setAppearanceOpen(true);
            }}
            onOpenAbout={() => {
              setSettingsOpen(false);
              setAboutOpen(true);
            }}
            onClose={() => setSettingsOpen(false)}
            onBackupExported={handleBackupExported}
            onRestoreBackup={handleRestoreBackup}
            onWipeAllData={handleWipeAllData}
            onNotify={showToast}
          />
        </>
      )}

      {/* Single consolidated toast slot (z-30: strictly below sheets/modals) */}
      <AnimatePresence mode="wait">
        {activeToast && (
          <motion.div
            key={activeToast.id}
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={
              isOff ? { duration: 0 } : isReduced ? { duration: 0.14 } : TAB_SPRING
            }
            className="pointer-events-none fixed bottom-[calc(max(12px,env(safe-area-inset-bottom))+92px)] left-1/2 z-30 flex w-full max-w-[430px] -translate-x-1/2 justify-center px-6"
          >
            {activeToast.kind === 'undo' ? (
              <div className="liquid-glass-dock pointer-events-auto flex items-center gap-3 rounded-full py-2 pl-4 pr-2 text-[13px] text-[#F4F4F5]/90">
                <span className="max-w-[210px] truncate">{activeToast.message}</span>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  transition={TAP_SPRING}
                  onClick={handleUndo}
                  className="transform-gpu rounded-full bg-white/[0.14] px-3 py-1 text-[12px] font-semibold text-[#F4F4F5] transition-colors hover:bg-white/[0.22] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
                >
                  Undo
                </motion.button>
              </div>
            ) : (
              <div
                className={`liquid-glass-dock pointer-events-auto rounded-full px-4 py-2 text-[13px] font-medium ${
                  activeToast.tone === 'error' ? 'text-red-300' : 'text-[#F4F4F5]'
                }`}
              >
                {activeToast.message}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function MotionShell() {
  const { prefs } = useAppearance();

  const motionTransition =
    prefs.motionMode === 'off'
      ? { duration: 0 }
      : prefs.motionMode === 'reduced'
        ? { duration: 0.14, ease: 'easeOut' as const }
        : { type: 'spring' as const, stiffness: 400, damping: 30, mass: 0.8 };

  return (
    <MotionConfig
      reducedMotion={prefs.motionMode === 'fluid' ? 'never' : 'always'}
      transition={motionTransition}
    >
      <SheetDepthProvider>
        <AppShell />
      </SheetDepthProvider>
    </MotionConfig>
  );
}

export default function App() {
  return (
    <AppearanceProvider>
      <MotionShell />
    </AppearanceProvider>
  );
}

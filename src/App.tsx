import { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AppearanceProvider, useAppearance, useMotionBehavior } from './context/AppearanceContext';
import { useLedger } from './hooks/useLedger';
import { useCloudSync } from './hooks/useCloudSync';
import { formatINR } from './lib/format';
import { haptic } from './lib/haptics';
import { notifySuccess, tapHeavy, tapLight, tapTick } from './utils/haptics';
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
  LedgerEntry,
  LedgerState,
  PaymentSource,
  PinnedItem,
} from './types/ledger';
import { AmbientGlow } from './components/AmbientGlow';
import { BottomDock } from './components/BottomDock';
import { TodayTab } from './components/TodayTab';
import { MonthTab } from './components/MonthTab';
import { NetWorthTab } from './components/NetWorthTab';
import { EntrySheet } from './components/EntrySheet';
import { EditEntrySheet } from './components/EditEntrySheet';
import { BalanceAdjustSheet } from './components/BalanceAdjustSheet';
import { SettingsSheet } from './components/SettingsSheet';
import { AppearanceSheet } from './components/AppearanceSheet';
import { AboutSableView } from './components/AboutSableView';
import { SavedItemsDrawer } from './components/SavedItemsDrawer';
import { GoalSheet, type GoalSheetRequest } from './components/GoalSheet';
import { WelcomeFlow } from './components/WelcomeFlow';
import { SheetDepthProvider, useSheetDepth } from './components/glass/SheetDepthContext';

type ActiveToast =
  | { id: number; kind: 'status'; message: string; tone: 'neutral' | 'error' }
  | { id: number; kind: 'undo'; message: string; snapshot: LedgerState };

function cloneSnapshot(state: LedgerState): LedgerState {
  return {
    balances: { ...state.balances },
    entries: state.entries.map((entry) => ({ ...entry })),
    pinnedItems: (state.pinnedItems ?? []).map((p) => ({ ...p })),
    monthlyBudget: state.monthlyBudget ?? null,
    buyingGoals: (state.buyingGoals ?? []).map((g) => ({ ...g })),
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
    initializeStartingBalances,
    replaceLedger,
    replaceLedgerFromRemote,
    restoreSnapshot,
    clearAllData,
  } = useLedger(onboarded);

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

  const showUndoToast = useCallback((message: string, snapshot: LedgerState) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setActiveToast({
      id: Date.now(),
      kind: 'undo',
      message,
      snapshot,
    });
    toastTimerRef.current = window.setTimeout(() => {
      setActiveToast(null);
      toastTimerRef.current = null;
    }, 5000);
  }, []);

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

  // Native Android Back button / swipe-back handling via History API
  const anySheetOpen =
    entrySheetOpen ||
    savedItemsOpen ||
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
      if (ctx.settingsOpen) {
        setSettingsOpen(false);
        return;
      }
      if (ctx.activeTab !== 'today') {
        haptic('light');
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
      if (ctx.settingsOpen) {
        setSettingsOpen(false);
        return;
      }
      if (ctx.activeTab !== 'today') {
        haptic('light');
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
    haptic('light');
    setTabState([nextTab, getTabDirection(activeTab, nextTab)]);
  };

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0 });
    }
    scrollContainerRef.current?.scrollTo({ top: 0 });
  }, [activeTab]);

  const handleWelcomeComplete = (startingBalances: Balances) => {
    haptic('confirm');
    initializeStartingBalances(startingBalances);
    setOnboarded(true);
    setTabState(['today', 1]);
    setOnboardedState(true);
  };

  const handleBackupExported = (exportedIso: string) => {
    setLastBackupDate(exportedIso);
    setLastBackupDateState(exportedIso);
  };

  const handleRestoreBackup = (nextState: LedgerState) => {
    replaceLedger(nextState);
    setOnboarded(true);
    setOnboardedState(true);
    triggerSplitPulse();
  };

  const handleQuickTapChip = useCallback(
    (chip: FrequentChip) => {
      const snapshot = cloneSnapshot(ledgerState);
      haptic('confirm');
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
      haptic('confirm');
      repeatEntry(entry);
      triggerSplitPulse();
      showUndoToast(`Repeated ${formatINR(entry.amount)} ${entry.item}`, snapshot);
    },
    [ledgerState, repeatEntry, triggerSplitPulse, showUndoToast]
  );

  const handleSwipeDeleteEntry = useCallback(
    (entry: LedgerEntry) => {
      const snapshot = cloneSnapshot(ledgerState);
      haptic('destructive');
      deleteEntry(entry.id);
      triggerSplitPulse();
      showUndoToast(`Deleted ${entry.item}`, snapshot);
    },
    [ledgerState, deleteEntry, triggerSplitPulse, showUndoToast]
  );

  const handleUndo = useCallback(() => {
    if (!activeToast || activeToast.kind !== 'undo') return;
    const { snapshot } = activeToast;
    dismissToast();
    tapLight();
    haptic('confirm');
    restoreSnapshot(snapshot);
    triggerSplitPulse();
  }, [activeToast, dismissToast, restoreSnapshot, triggerSplitPulse]);

  const handleDeleteBuyingGoal = useCallback(
    (goalId: string) => {
      const snapshot = cloneSnapshot(ledgerState);
      const deletedTitle = buyingGoals.find((g) => g.id === goalId)?.title;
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
        notifySuccess();
        haptic('confirm');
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
      haptic('confirm');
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

  const handleWipeAllData = () => {
    setSettingsOpen(false);
    setAppearanceOpen(false);
    setAboutOpen(false);
    setSavedItemsOpen(false);
    setGoalSheetRequest(null);
    setEntrySheetOpen(false);
    setEntryInitialDraft(null);
    setEditingEntry(null);
    setAdjustTarget(null);
    dismissToast();
    void wipeCloudLedger();
    clearAllData();
    setLastBackupDateState(null);
    setTabState(['today', 1]);
    setOnboardedState(false);
  };

  return (
    <div className="relative min-h-[100dvh] w-full text-[#F4F4F5]">
      <AmbientGlow activeTab={onboarded ? activeTab : 'today'} />

      <AnimatePresence mode="wait" initial={false}>
        {!onboarded ? (
          <motion.div
            key="welcome-screen"
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -22 }}
            transition={TAB_SPRING}
            className="transform-gpu will-change-transform relative z-10 flex min-h-[100dvh] w-full flex-col"
          >
            <WelcomeFlow onComplete={handleWelcomeComplete} />
          </motion.div>
        ) : (
          <motion.div
            key="main-ledger"
            initial={{ opacity: 0, x: 22 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 18 }}
            transition={TAB_SPRING}
            className="transform-gpu will-change-transform relative z-10 w-full"
          >
            <motion.main
              ref={scrollContainerRef}
              animate={{
                y: hasOpenSheet ? -6 : 0,
                opacity: hasOpenSheet ? 0.55 : 1,
              }}
              transition={SHEET_SPRING}
              className="transform-gpu will-change-transform relative z-10 mx-auto w-full max-w-[430px] px-6"
            >
              <div className="grid min-h-full grid-cols-1 grid-rows-1">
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
                adjustBalance(account, mode, amount);
                triggerSplitPulse();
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
          </motion.div>
        )}
      </AnimatePresence>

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
            className="pointer-events-none fixed bottom-[calc(env(safe-area-inset-bottom)+84px)] left-1/2 z-30 flex w-full max-w-[430px] -translate-x-1/2 justify-center px-6"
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

  // Global capture-phase tactile feedback on any interactive control
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const interactiveSelector =
      'button, [role="button"], [role="switch"], [role="tab"], a, input[type="checkbox"], select';

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      const interactive = target.closest(interactiveSelector) as HTMLElement | null;
      if (!interactive) return;
      if (
        interactive.hasAttribute('disabled') ||
        interactive.getAttribute('aria-disabled') === 'true' ||
        interactive.hasAttribute('data-no-haptic')
      ) {
        return;
      }
      const override = interactive.getAttribute('data-haptic');
      if (override === 'heavy') {
        tapHeavy();
        return;
      }
      if (override === 'success') {
        return;
      }
      tapTick();
    };

    window.addEventListener('pointerdown', handlePointerDown, { capture: true, passive: true });
    return () => window.removeEventListener('pointerdown', handlePointerDown, { capture: true });
  }, []);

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

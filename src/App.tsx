import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useLedger } from './hooks/useLedger';
import { useCloudSync } from './hooks/useCloudSync';
import { formatINR } from './lib/format';
import { haptic } from './lib/haptics';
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
import type { AccountKey, ActiveTab, Balances, LedgerEntry, LedgerState } from './types/ledger';
import { AmbientGlow } from './components/AmbientGlow';
import { BottomDock } from './components/BottomDock';
import { TodayTab } from './components/TodayTab';
import { MonthTab } from './components/MonthTab';
import { NetWorthTab } from './components/NetWorthTab';
import { EntrySheet } from './components/EntrySheet';
import { EditEntrySheet } from './components/EditEntrySheet';
import { BalanceAdjustSheet } from './components/BalanceAdjustSheet';
import { SettingsSheet } from './components/SettingsSheet';
import { WelcomeFlow } from './components/WelcomeFlow';
import { SheetDepthProvider, useSheetDepth } from './components/glass/SheetDepthContext';

interface ToastState {
  message: string;
  tone: 'neutral' | 'error';
}

interface UndoState {
  id: number;
  label: string;
  snapshot: LedgerState;
}

function cloneSnapshot(state: LedgerState): LedgerState {
  return {
    balances: { ...state.balances },
    entries: state.entries.map((entry) => ({ ...entry })),
  };
}

function AppShell() {
  const [onboarded, setOnboardedState] = useState<boolean>(() => isOnboarded());
  const [lastBackupDate, setLastBackupDateState] = useState<string | null>(() =>
    getLastBackupDate()
  );
  const [toast, setToast] = useState<ToastState | null>(null);
  const [undoState, setUndoState] = useState<UndoState | null>(null);
  const [splitPulseKey, setSplitPulseKey] = useState(0);

  const toastTimerRef = useRef<number | null>(null);
  const undoTimerRef = useRef<number | null>(null);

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
  } = useLedger(onboarded);

  const { hasOpenSheet } = useSheetDepth();
  const scrollContainerRef = useRef<HTMLElement>(null);

  const [[activeTab, tabDirection], setTabState] = useState<[ActiveTab, number]>(['today', 1]);
  const [entrySheetOpen, setEntrySheetOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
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
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
      }
    };
  }, []);

  const showToast = useCallback((message: string, tone: 'neutral' | 'error' = 'neutral') => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ message, tone });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2600);
  }, []);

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
    entrySheetOpen || settingsOpen || editingEntry !== null || adjustTarget !== null;
  const targetHistoryDepth = onboarded
    ? (activeTab !== 'today' ? 1 : 0) + (anySheetOpen ? 1 : 0)
    : 0;

  const historyDepthRef = useRef(0);
  const ignorePopCountRef = useRef(0);

  const backContextRef = useRef({
    activeTab,
    entrySheetOpen,
    settingsOpen,
    editingEntry,
    adjustTarget,
  });
  backContextRef.current = {
    activeTab,
    entrySheetOpen,
    settingsOpen,
    editingEntry,
    adjustTarget,
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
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
    if (typeof window === 'undefined') return;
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
      if (ctx.entrySheetOpen) {
        setEntrySheetOpen(false);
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

  const handleTabChange = (nextTab: ActiveTab) => {
    if (nextTab === activeTab) return;
    haptic('light');
    setTabState([nextTab, getTabDirection(activeTab, nextTab)]);
  };

  useEffect(() => {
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

  const showUndoToast = useCallback((label: string, snapshot: LedgerState) => {
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
    }
    setUndoState({
      id: Date.now(),
      label,
      snapshot,
    });
    undoTimerRef.current = window.setTimeout(() => {
      setUndoState(null);
      undoTimerRef.current = null;
    }, 5000);
  }, []);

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
      showUndoToast(`Added ${formatINR(entry.amount)} ${entry.item}`, snapshot);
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
    if (!undoState) return;
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    haptic('confirm');
    restoreSnapshot(undoState.snapshot);
    triggerSplitPulse();
    setUndoState(null);
  }, [undoState, restoreSnapshot, triggerSplitPulse]);

  const handleWipeAllData = () => {
    setSettingsOpen(false);
    setEntrySheetOpen(false);
    setEditingEntry(null);
    setAdjustTarget(null);
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    setUndoState(null);
    void wipeCloudLedger();
    clearAllData();
    setLastBackupDateState(null);
    setTabState(['today', 1]);
    setOnboardedState(false);
  };

  return (
    <div className="relative flex h-[100dvh] flex-col overflow-hidden bg-[#070709] text-[#F4F4F5]">
      <AmbientGlow activeTab={onboarded ? activeTab : 'today'} />

      <AnimatePresence mode="wait" initial={false}>
        {!onboarded ? (
          <motion.div
            key="welcome-screen"
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -22 }}
            transition={TAB_SPRING}
            className="transform-gpu will-change-transform relative z-10 flex h-full w-full flex-1 flex-col"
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
            className="transform-gpu will-change-transform relative z-10 flex h-full w-full flex-1 flex-col overflow-hidden"
          >
            <motion.main
              ref={scrollContainerRef}
              animate={{
                y: hasOpenSheet ? -6 : 0,
                opacity: hasOpenSheet ? 0.55 : 1,
              }}
              transition={SHEET_SPRING}
              className="no-scrollbar transform-gpu will-change-transform relative z-10 mx-auto w-full max-w-md flex-1 overflow-y-auto overflow-x-hidden px-6"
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
                        cloudSyncStatus={cloudSyncStatus}
                        splitPulseKey={splitPulseKey}
                        onQuickAdjust={() => setAdjustTarget('spendable')}
                        onQuickTapChip={handleQuickTapChip}
                        onSelectEntry={setEditingEntry}
                        onRepeatEntry={handleRepeatEntry}
                        onSwipeDeleteEntry={handleSwipeDeleteEntry}
                        onOpenSettings={() => setSettingsOpen(true)}
                      />
                    )}

                    {activeTab === 'month' && (
                      <MonthTab
                        todayKey={todayKey}
                        entries={entries}
                        onSelectEntry={setEditingEntry}
                      />
                    )}

                    {activeTab === 'networth' && (
                      <NetWorthTab
                        spendable={spendable}
                        netWorth={netWorth}
                        balances={balances}
                        topItems={topItems}
                        categoryBreakdown={categoryBreakdown}
                        onAdjustAccount={(account) => setAdjustTarget(account)}
                        onSelectEntry={setEditingEntry}
                      />
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>
            </motion.main>

            <BottomDock
              activeTab={activeTab}
              onTabChange={handleTabChange}
              onOpenAdd={() => setEntrySheetOpen(true)}
            />

            <EntrySheet
              open={entrySheetOpen}
              balances={balances}
              onClose={() => setEntrySheetOpen(false)}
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
            />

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
              onClose={() => setSettingsOpen(false)}
              onBackupExported={handleBackupExported}
              onRestoreBackup={handleRestoreBackup}
              onWipeAllData={handleWipeAllData}
              onNotify={showToast}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Quiet floating confirmation toast (top) */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.message}
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={TAB_SPRING}
            className="pointer-events-none fixed inset-x-0 top-5 z-[60] flex justify-center px-6"
          >
            <div
              className={`liquid-glass-dock rounded-full px-4 py-2 text-[13px] font-medium ${
                toast.tone === 'error' ? 'text-red-300' : 'text-[#F4F4F5]'
              }`}
            >
              {toast.message}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating frosted Undo toast positioned right above the bottom dock (5s) */}
      <AnimatePresence>
        {undoState && (
          <motion.div
            key={undoState.id}
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={TAB_SPRING}
            className="pointer-events-none fixed inset-x-0 bottom-24 z-[55] flex justify-center px-6"
          >
            <div className="liquid-glass-dock pointer-events-auto flex items-center gap-3 rounded-full py-2 pl-4 pr-2 text-[13px] text-[#F4F4F5]/90">
              <span className="truncate max-w-[210px]">{undoState.label}</span>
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
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function App() {
  return (
    <SheetDepthProvider>
      <AppShell />
    </SheetDepthProvider>
  );
}

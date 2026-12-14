import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CalendarClock, ChevronRight, Cloud, Download, Info, LogOut, Palette, RefreshCw, Trash2, Upload } from 'lucide-react';
import {
  createBackupPayload,
  formatBackupFilename,
  formatLastBackupDate,
  parseAndValidateBackup,
} from '../lib/backup';
import { TAP_SPRING } from '../lib/motion';
import type { LedgerState } from '../types/ledger';
import { GlassSheet } from './glass/GlassSheet';
import { hapticCaution, hapticSnap, hapticSuccess, hapticTick } from '../utils/haptics';

interface SettingsSheetProps {
  open: boolean;
  ledgerState: LedgerState;
  lastBackupDate: string | null;
  cloudUserEmail?: string | null;
  cloudUserName?: string | null;
  cloudSyncBusy?: boolean;
  cloudSyncStatus?: 'off' | 'live' | 'syncing' | 'offline';
  cloudSyncError?: string | null;
  lastSyncedAt?: number | null;
  isCloudAvailable?: boolean;
  onConnectGoogleSync?: () => void;
  onSyncNow?: () => void;
  onDisconnectGoogleSync?: () => void;
  onOpenAppearance?: () => void;
  onOpenAbout?: () => void;
  onOpenRecurring?: () => void;
  recurringDueCount?: number;
  recurringTotalCount?: number;
  onClose: () => void;
  onBackupExported: (exportedIso: string) => void;
  onRestoreBackup: (nextState: LedgerState) => void;
  onWipeAllData: () => void;
  onNotify: (message: string, tone?: 'neutral' | 'error') => void;
}

const WIPE_COUNTDOWN_SECONDS = 2;

export function SettingsSheet({
  open,
  ledgerState,
  lastBackupDate,
  cloudUserEmail = null,
  cloudUserName = null,
  cloudSyncBusy = false,
  cloudSyncStatus = 'off',
  cloudSyncError = null,
  lastSyncedAt = null,
  isCloudAvailable = false,
  onConnectGoogleSync,
  onSyncNow,
  onDisconnectGoogleSync,
  onOpenAppearance,
  onOpenAbout,
  onOpenRecurring,
  recurringDueCount = 0,
  recurringTotalCount = 0,
  onClose,
  onBackupExported,
  onRestoreBackup,
  onWipeAllData,
  onNotify,
}: SettingsSheetProps) {
  const [wipeStep, setWipeStep] = useState<'idle' | 'confirm'>('idle');
  const [countdown, setCountdown] = useState(WIPE_COUNTDOWN_SECONDS);
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const updateStatus = () => {
      setIsOffline(typeof navigator !== 'undefined' ? !navigator.onLine : false);
    };
    updateStatus();
    window.addEventListener('online', updateStatus);
    window.addEventListener('offline', updateStatus);

    return () => {
      window.removeEventListener('online', updateStatus);
      window.removeEventListener('offline', updateStatus);
    };
  }, [open]);

  // Reset two-step wipe whenever sheet closes
  useEffect(() => {
    if (!open) {
      setWipeStep('idle');
      setCountdown(WIPE_COUNTDOWN_SECONDS);
    }
  }, [open]);

  // 2-second safety countdown for Step 2 wipe confirmation
  useEffect(() => {
    if (wipeStep !== 'confirm') return;
    setCountdown(WIPE_COUNTDOWN_SECONDS);

    const timer = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [wipeStep]);

  const handleExport = () => {
    const now = new Date();
    const payload = createBackupPayload(ledgerState, now);
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = formatBackupFilename(now);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);

    hapticSuccess();
    onBackupExported(payload.exportedAt);
    onNotify('Backup exported');
  };

  const handleFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const result = parseAndValidateBackup(text);
      if (!result.ok) {
        onNotify(result.error, 'error');
        return;
      }
      hapticSuccess();
      onRestoreBackup(result.state);
      onClose();
      onNotify('Backup restored');
    } catch {
      onNotify('Could not read backup file.', 'error');
    }
  };

  const handleConfirmWipe = () => {
    if (countdown > 0) {
      hapticCaution();
      return;
    }
    hapticCaution();
    onWipeAllData();
  };

  const handleReloadApp = async () => {
    hapticTick();
    try {
      const registration = await navigator.serviceWorker?.getRegistration?.();
      await registration?.update();
    } catch {
      // Reload safely even if service worker update check fails offline
    }
    window.location.reload();
  };

  const formatSyncedLabel = (ts: number | null): string | null => {
    if (!ts) return null;
    if (Date.now() - ts < 60_000) return 'Synced just now';
    return `Synced ${new Date(ts).toLocaleTimeString('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
    })}`;
  };

  const syncedLabel = formatSyncedLabel(lastSyncedAt);

  return (
    <GlassSheet open={open} onClose={onClose} ariaLabel="Data and settings">
      <div className="flex flex-col gap-5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-[#F4F4F5]">
            Data & Settings
          </h2>
          <span className="inline-flex items-center gap-2 select-none text-[11px] font-semibold tracking-[0.24em] text-[#8E8E93]/60">
            <img
              src="/logo.png"
              alt=""
              aria-hidden="true"
              width={20}
              height={20}
              className="h-5 w-5 rounded-[5px] object-cover opacity-90"
            />
            SABLE
          </span>
        </div>

        {isOffline && (
          <div className="flex justify-start px-1">
            <span
              role="status"
              aria-live="polite"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-[#8E8E93]"
            >
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-amber-300/70" />
              Offline · saved locally
            </span>
          </div>
        )}

        {/* 1. Data & Sync */}
        <div className="flex flex-col gap-2.5">
          <p className="px-1 text-[13px] font-medium text-[#8E8E93]">
            Data & Sync
          </p>

          <div className="obsidian-surface divide-y divide-white/[0.06] rounded-[20px] px-2 py-1">
            {!isCloudAvailable ? (
              <div
                aria-disabled="true"
                className="flex min-h-[52px] cursor-not-allowed items-center justify-between gap-3 rounded-2xl px-3.5 text-left opacity-55"
              >
                <span className="text-[14px] font-medium text-[#8E8E93]">
                  Cloud sync not configured in build
                </span>
                <Cloud aria-hidden="true" className="h-4 w-4 shrink-0 text-[#8E8E93]/70" />
              </div>
            ) : cloudUserEmail || cloudUserName ? (
              <>
                <div className="flex min-h-[56px] items-center justify-between gap-3 px-3.5 py-2.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                          cloudSyncStatus === 'offline'
                            ? 'bg-amber-300/80'
                            : cloudSyncStatus === 'syncing'
                              ? 'bg-[#94A3B8] animate-pulse'
                              : 'bg-emerald-400/85'
                        }`}
                      />
                      <span className="text-[14px] font-medium text-[#F4F4F5]/92">
                        Synced with Google
                      </span>
                      <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-1.5 py-[2px] text-[10px] font-medium leading-none text-[#8E8E93]">
                        {cloudSyncStatus === 'offline'
                          ? 'Offline'
                          : cloudSyncStatus === 'syncing'
                            ? 'Syncing'
                            : 'Live'}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate pl-3.5 text-[12px] text-[#8E8E93]">
                      {cloudUserEmail ?? cloudUserName}
                    </p>
                    {syncedLabel && (
                      <p className="mt-0.5 pl-3.5 text-[11px] text-[#8E8E93]/70">
                        {cloudSyncBusy ? 'Syncing...' : syncedLabel}
                      </p>
                    )}
                  </div>
                  <motion.button
                    type="button"
                    whileTap={cloudSyncBusy ? undefined : { scale: 0.95 }}
                    transition={TAP_SPRING}
                    disabled={cloudSyncBusy}
                    onClick={() => {
                      hapticTick();
                      onSyncNow?.();
                    }}
                    className="transform-gpu inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/[0.1] bg-white/[0.06] px-3 py-1.5 text-[12px] font-medium text-[#F4F4F5]/90 transition-colors hover:bg-white/[0.12] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                  >
                    <RefreshCw
                      aria-hidden="true"
                      className={`h-3.5 w-3.5 text-[#94A3B8] ${cloudSyncBusy ? 'animate-spin' : ''}`}
                    />
                    <span>{cloudSyncBusy ? 'Syncing' : 'Sync now'}</span>
                  </motion.button>
                </div>

                {cloudSyncError && (
                  <p
                    role="alert"
                    className="px-3.5 py-2.5 text-[12px] leading-snug text-red-300/90 break-words"
                  >
                    {cloudSyncError}
                  </p>
                )}

                <motion.button
                  type="button"
                  whileTap={cloudSyncBusy ? undefined : { scale: 0.97 }}
                  transition={TAP_SPRING}
                  disabled={cloudSyncBusy}
                  onClick={() => {
                    hapticCaution();
                    onDisconnectGoogleSync?.();
                  }}
                  className="transform-gpu flex min-h-[50px] w-full items-center justify-between rounded-2xl px-3.5 text-left text-[15px] font-medium text-[#F4F4F5]/85 transition-colors hover:bg-white/[0.04] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                >
                  <span>{cloudSyncBusy ? 'Signing out...' : 'Sign out'}</span>
                  <LogOut aria-hidden="true" className="h-4 w-4 text-[#8E8E93]" />
                </motion.button>
              </>
            ) : (
              <motion.button
                type="button"
                whileTap={cloudSyncBusy ? undefined : { scale: 0.97 }}
                transition={TAP_SPRING}
                disabled={cloudSyncBusy}
                onClick={() => {
                  hapticSnap();
                  onConnectGoogleSync?.();
                }}
                className="transform-gpu flex min-h-[52px] w-full items-center justify-between rounded-2xl px-3.5 text-left text-[15px] font-medium text-[#F4F4F5]/92 transition-colors hover:bg-white/[0.04] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
              >
                <span>{cloudSyncBusy ? 'Connecting...' : 'Sync with Google'}</span>
                <Cloud aria-hidden="true" className="h-4 w-4 text-[#94A3B8]" />
              </motion.button>
            )}
            {!cloudUserEmail && !cloudUserName && cloudSyncError && (
              <p
                role="alert"
                className="px-3.5 py-2.5 text-[12px] leading-snug text-red-300/90 break-words"
              >
                {cloudSyncError}
              </p>
            )}
          </div>
        </div>

        {/* 2. Backup & Restore */}
        <div className="flex flex-col gap-2.5">
          <div className="flex items-baseline justify-between px-1">
            <p className="text-[13px] font-medium text-[#8E8E93]">Backup & Restore</p>
            <span className="text-[11.5px] text-[#8E8E93]/70">Export, import</span>
          </div>

          <div className="obsidian-surface divide-y divide-white/[0.06] rounded-[20px] px-2 py-1">
            {/* Export data: Upload icon (arrow pointing UP out of a tray — data going out) */}
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              transition={TAP_SPRING}
              onClick={handleExport}
              className="transform-gpu flex min-h-[52px] w-full items-center justify-between rounded-2xl px-3.5 text-left text-[15px] font-medium text-[#F4F4F5]/92 transition-colors hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
            >
              <span>Export data</span>
              <Upload aria-hidden="true" data-icon="upload" className="h-4 w-4 text-[#8E8E93]" />
            </motion.button>

            {/* Restore backup: Download icon (arrow pointing DOWN into a tray — data coming in) */}
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              transition={TAP_SPRING}
              onClick={() => fileInputRef.current?.click()}
              className="transform-gpu flex min-h-[52px] w-full items-center justify-between rounded-2xl px-3.5 text-left text-[15px] font-medium text-[#F4F4F5]/92 transition-colors hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
            >
              <span>Restore backup</span>
              <Download aria-hidden="true" data-icon="download" className="h-4 w-4 text-[#8E8E93]" />
            </motion.button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileSelected}
            aria-label="Restore backup JSON file"
            className="hidden"
          />

          {lastBackupDate && (
            <p className="px-2 text-[12px] text-[#8E8E93]/80 tabular-nums">
              Last backup: {formatLastBackupDate(lastBackupDate)}
            </p>
          )}
        </div>

        {/* 3. Additional Features */}
        {onOpenRecurring && (
          <div className="flex flex-col gap-2.5">
            <p className="px-1 text-[13px] font-medium text-[#8E8E93]">
              Additional Features
            </p>
            <div className="obsidian-surface rounded-[20px] px-2 py-1">
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                transition={TAP_SPRING}
                onClick={() => {
                  hapticSnap();
                  onOpenRecurring();
                }}
                className="transform-gpu flex min-h-[58px] w-full items-center justify-between gap-3 rounded-2xl px-3.5 py-2 text-left transition-colors hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <CalendarClock aria-hidden="true" className="h-4 w-4 shrink-0 text-[#8E8E93]" />
                  <span className="min-w-0">
                    <span className="block text-[15px] font-medium text-[#F4F4F5]/92">
                      Recurring & Bills
                    </span>
                    <span className="block truncate text-[12px] text-[#8E8E93]">
                      Subscriptions, tuition & fixed commitments
                    </span>
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  {recurringDueCount > 0 ? (
                    <span
                      style={{
                        borderColor: 'var(--accent-border)',
                        backgroundColor: 'var(--accent-surface)',
                        color: 'var(--accent)',
                      }}
                      className="rounded-full border px-2 py-0.5 text-[10.5px] font-semibold tabular-nums"
                    >
                      {recurringDueCount} due
                    </span>
                  ) : recurringTotalCount > 0 ? (
                    <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[10.5px] font-medium tabular-nums text-[#8E8E93]">
                      {recurringTotalCount}
                    </span>
                  ) : null}
                  <ChevronRight aria-hidden="true" className="h-4 w-4 text-[#8E8E93]" />
                </span>
              </motion.button>
            </div>
          </div>
        )}

        {/* 4. Preferences & 5. About SABLE */}
        {(onOpenAppearance || onOpenAbout) && (
          <div className="obsidian-surface divide-y divide-white/[0.06] rounded-[20px] px-2 py-1">
            {onOpenAppearance && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                transition={TAP_SPRING}
                onClick={() => {
                  hapticSnap();
                  onOpenAppearance();
                }}
                className="transform-gpu flex min-h-[58px] w-full items-center justify-between gap-3 rounded-2xl px-3.5 py-2 text-left transition-colors hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <Palette aria-hidden="true" className="h-4 w-4 shrink-0 text-[#8E8E93]" />
                  <span className="min-w-0">
                    <span className="block text-[15px] font-medium text-[#F4F4F5]/92">
                      Preferences
                    </span>
                    <span className="block truncate text-[12px] text-[#8E8E93]">
                      Appearance, motion and personalisation
                    </span>
                  </span>
                </span>
                <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-[#8E8E93]" />
              </motion.button>
            )}

            {onOpenAbout && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                transition={TAP_SPRING}
                onClick={() => {
                  hapticSnap();
                  onOpenAbout();
                }}
                className="transform-gpu flex min-h-[58px] w-full items-center justify-between gap-3 rounded-2xl px-3.5 py-2 text-left transition-colors hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <Info aria-hidden="true" className="h-4 w-4 shrink-0 text-[#8E8E93]" />
                  <span className="min-w-0">
                    <span className="block text-[15px] font-medium text-[#F4F4F5]/92">
                      About SABLE
                    </span>
                    <span className="block truncate text-[12px] text-[#8E8E93]">
                      Creator, website, GitHub and app details
                    </span>
                  </span>
                </span>
                <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-[#8E8E93]" />
              </motion.button>
            )}
          </div>
        )}

        {/* Two-Step Clear All Data */}
        <div>
          <AnimatePresence mode="wait" initial={false}>
            {wipeStep === 'idle' ? (
              <motion.div
                key="wipe-step-1"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                className="transform-gpu"
              >
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  transition={TAP_SPRING}
                  onClick={() => {
                    hapticCaution();
                    setWipeStep('confirm');
                  }}
                  className="transform-gpu flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border border-red-400/20 bg-red-500/[0.07] px-5 text-[14px] font-medium text-red-300/90 transition-colors hover:bg-red-500/[0.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400/40"
                >
                  <Trash2 className="h-4 w-4" />
                  Clear all data
                </motion.button>
              </motion.div>
            ) : (
              <motion.div
                key="wipe-step-2"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                className="transform-gpu rounded-[20px] border border-red-400/20 bg-red-500/[0.06] p-4"
              >
                <p className="text-[14px] leading-snug text-[#F4F4F5]/90">
                  Wipes all items, Cash, Online, and Groww.
                </p>

                <button
                  type="button"
                  onClick={handleExport}
                  className="mt-2 inline-flex text-[13px] font-medium text-[#94A3B8] underline underline-offset-4 transition-colors hover:text-[#F4F4F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded"
                >
                  Export backup first
                </button>

                <div className="mt-4 grid grid-cols-2 gap-2.5">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    transition={TAP_SPRING}
                    onClick={() => {
                      hapticSnap();
                      setWipeStep('idle');
                    }}
                    className="transform-gpu min-h-[44px] rounded-full border border-white/[0.1] bg-white/[0.06] text-[14px] font-medium text-[#F4F4F5]/85 transition-colors hover:bg-white/[0.1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                  >
                    Cancel
                  </motion.button>

                  <motion.button
                    type="button"
                    disabled={countdown > 0}
                    whileTap={countdown === 0 ? { scale: 0.96 } : undefined}
                    transition={TAP_SPRING}
                    onClick={handleConfirmWipe}
                    className={`transform-gpu min-h-[44px] rounded-full text-[14px] font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400/50 ${
                      countdown > 0
                        ? 'cursor-not-allowed border border-red-400/15 bg-red-500/[0.08] text-red-200/45'
                        : 'bg-red-500/85 text-white hover:bg-red-500'
                    }`}
                  >
                    {countdown > 0 ? `Confirm wipe (${countdown}s)` : 'Confirm wipe'}
                  </motion.button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <p className="px-2 text-center text-[11.5px] leading-relaxed text-[#8E8E93]/70">
          Clearing browser site data resets local storage unless backed up.
        </p>

        <div className="flex justify-center">
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            transition={TAP_SPRING}
            onClick={() => void handleReloadApp()}
            className="transform-gpu inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-3.5 py-1.5 text-[11.5px] font-medium text-[#8E8E93]/80 transition-colors hover:bg-white/[0.06] hover:text-[#F4F4F5]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          >
            <RefreshCw aria-hidden="true" className="h-3 w-3 opacity-80" />
            <span>Check for updates / Reload app</span>
          </motion.button>
        </div>

        <p className="pb-2 text-center text-[11px] text-[#8E8E93]/50">
          Built by{' '}
          <a
            href="https://instagram.com/theonly_rony"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#8E8E93]/75 underline decoration-white/15 underline-offset-4 transition-colors hover:text-[#F4F4F5]/85"
          >
            @theonly_rony
          </a>
        </p>
      </div>
    </GlassSheet>
  );
}

import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Download,
  FileSpreadsheet,
  Info,
  LogOut,
  Palette,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  useAppearance,
  type AppearancePreferences,
} from '../context/AppearanceContext';
import {
  buildTransactionsCsv,
  createBackupPayload,
  formatBackupFilename,
  formatCsvFilename,
  formatLastBackupDate,
  parseAndValidateBackup,
  type BackupAppearancePrefs,
  type ParsedBackupPreview,
} from '../lib/backup';
import { formatINR } from '../lib/format';
import { TAP_SPRING } from '../lib/motion';
import type { LedgerState } from '../types/ledger';
import { GlassSheet } from './glass/GlassSheet';
import {
  hapticCaution,
  hapticCommit,
  hapticSnap,
  hapticSuccess,
  hapticTick,
} from '../utils/haptics';

export type ResetScope = 'local' | 'local-and-cloud';

interface PendingRestoreState {
  fileName: string;
  preview: ParsedBackupPreview;
}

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
  onClose: () => void;
  onBackupExported: (exportedIso: string) => void;
  onRestoreBackup: (
    nextState: LedgerState,
    restoredAppearance?: BackupAppearancePrefs
  ) => void;
  onWipeAllData: (scope: ResetScope) => void;
  onNotify: (message: string, tone?: 'neutral' | 'error') => void;
}

function downloadBlob(content: string, mimeType: string, filename: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function toBackupAppearance(prefs: AppearancePreferences): BackupAppearancePrefs {
  return {
    themeMode: prefs.themeMode,
    motionMode: prefs.motionMode,
    hapticsEnabled: prefs.hapticsEnabled,
    accentId: prefs.accentId,
    surfaceStyle: prefs.surfaceStyle,
    gradientId: prefs.gradientId,
  };
}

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
  onClose,
  onBackupExported,
  onRestoreBackup,
  onWipeAllData,
  onNotify,
}: SettingsSheetProps) {
  const { prefs } = useAppearance();

  const [pendingRestore, setPendingRestore] = useState<PendingRestoreState | null>(null);

  const [wipeStep, setWipeStep] = useState<'idle' | 'confirm'>('idle');
  const [resetScope, setResetScope] = useState<ResetScope>('local');
  const [resetConfirmText, setResetConfirmText] = useState('');

  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isCloudSignedIn = Boolean(cloudUserEmail || cloudUserName);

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

  // Reset transient restore preview & wipe confirmation when sheet closes
  useEffect(() => {
    if (!open) {
      setPendingRestore(null);
      setWipeStep('idle');
      setResetScope('local');
      setResetConfirmText('');
    }
  }, [open]);

  const handleExportJson = () => {
    const now = new Date();
    const payload = createBackupPayload(ledgerState, now, toBackupAppearance(prefs));
    const json = JSON.stringify(payload, null, 2);
    downloadBlob(json, 'application/json', formatBackupFilename(now));

    hapticSuccess();
    onBackupExported(payload.exportedAt);
    onNotify('Full backup saved');
  };

  const handleExportCsv = () => {
    if (ledgerState.entries.length === 0) {
      hapticCaution();
      onNotify('No transactions to export yet.', 'error');
      return;
    }

    const now = new Date();
    const csv = buildTransactionsCsv(ledgerState.entries);
    downloadBlob(csv, 'text/csv;charset=utf-8;', formatCsvFilename(now));

    hapticSuccess();
    onNotify('Transactions CSV exported');
  };

  const handleFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const result = parseAndValidateBackup(text);
      if (!result.ok) {
        hapticCaution();
        onNotify(result.error, 'error');
        return;
      }
      hapticSnap();
      setPendingRestore({
        fileName: file.name,
        preview: result.preview,
      });
    } catch {
      hapticCaution();
      onNotify('Could not read backup file.', 'error');
    }
  };

  const handleConfirmRestore = () => {
    if (!pendingRestore) return;
    hapticCommit();
    const nextState = pendingRestore.preview.state;
    const restoredAppearance = pendingRestore.preview.appearance;
    setPendingRestore(null);
    onRestoreBackup(nextState, restoredAppearance);
    onClose();
  };

  const canConfirmWipe = resetConfirmText.trim().toUpperCase() === 'RESET';

  const handleConfirmWipe = () => {
    if (!canConfirmWipe) {
      hapticCaution();
      return;
    }
    hapticCaution();
    onWipeAllData(isCloudSignedIn ? resetScope : 'local');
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

  const formatBackupTimestamp = (iso: string | null): string => {
    if (!iso) return 'Date unavailable';
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return iso;
    return parsed.toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  const syncedLabel = formatSyncedLabel(lastSyncedAt);

  return (
    <GlassSheet
      open={open}
      onClose={onClose}
      ariaLabel={pendingRestore ? 'Restore backup preview' : 'Data and settings'}
    >
      {pendingRestore ? (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2 px-1">
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              transition={TAP_SPRING}
              onClick={() => {
                hapticSnap();
                setPendingRestore(null);
              }}
              className="liquid-glass-subtle transform-gpu inline-flex items-center gap-1 rounded-full py-1.5 pl-2 pr-3 text-[13px] font-medium text-[#F4F4F5]/90"
            >
              <ChevronLeft aria-hidden="true" className="h-4 w-4 text-[#8E8E93]" />
              <span>Back</span>
            </motion.button>
            <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-[#F4F4F5]">
              Restore Preview
            </h2>
            <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[10.5px] font-medium tabular-nums text-[#8E8E93]">
              v{pendingRestore.preview.schemaVersion}
            </span>
          </div>

          <div className="obsidian-surface rounded-[20px] p-4">
            <p className="truncate text-[13.5px] font-medium text-[#F4F4F5]">
              {pendingRestore.fileName}
            </p>
            <p className="mt-0.5 text-[11.5px] tabular-nums text-[#8E8E93]">
              Exported {formatBackupTimestamp(pendingRestore.preview.exportedAt)}
            </p>

            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/[0.06] pt-3">
              <div>
                <p className="text-[11px] text-[#8E8E93]">Spendable</p>
                <p className="mt-0.5 text-[16px] font-semibold tabular-nums text-[#F4F4F5]">
                  {formatINR(
                    pendingRestore.preview.state.balances.online +
                      pendingRestore.preview.state.balances.cash
                  )}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#8E8E93]">Net Worth</p>
                <p className="mt-0.5 text-[16px] font-semibold tabular-nums text-[#F4F4F5]">
                  {formatINR(
                    pendingRestore.preview.state.balances.online +
                      pendingRestore.preview.state.balances.cash +
                      pendingRestore.preview.state.balances.groww
                  )}
                </p>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 border-t border-white/[0.06] pt-3 text-[12px] tabular-nums">
              <div className="rounded-xl bg-white/[0.03] px-2.5 py-2 text-center">
                <p className="text-[10.5px] text-[#8E8E93]">Transactions</p>
                <p className="mt-0.5 font-semibold text-[#F4F4F5]">
                  {pendingRestore.preview.state.entries.length}
                </p>
              </div>
              <div className="rounded-xl bg-white/[0.03] px-2.5 py-2 text-center">
                <p className="text-[10.5px] text-[#8E8E93]">Goals</p>
                <p className="mt-0.5 font-semibold text-[#F4F4F5]">
                  {pendingRestore.preview.state.buyingGoals?.length ?? 0}
                </p>
              </div>
              <div className="rounded-xl bg-white/[0.03] px-2.5 py-2 text-center">
                <p className="text-[10.5px] text-[#8E8E93]">Recurring</p>
                <p className="mt-0.5 font-semibold text-[#F4F4F5]">
                  {pendingRestore.preview.state.recurringItems?.length ?? 0}
                </p>
              </div>
            </div>
          </div>

          <p className="px-1 text-[12px] leading-relaxed text-[#8E8E93]">
            This will replace your current data with this backup. You can undo right after.
          </p>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={TAP_SPRING}
              onClick={() => {
                hapticSnap();
                setPendingRestore(null);
              }}
              className="transform-gpu min-h-[46px] rounded-full border border-white/[0.1] bg-white/[0.06] text-[14px] font-medium text-[#F4F4F5]/85 transition-colors hover:bg-white/[0.1]"
            >
              Cancel
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={TAP_SPRING}
              onClick={handleConfirmRestore}
              className="accent-btn transform-gpu min-h-[46px] rounded-full text-[14px] font-semibold"
            >
              Restore Backup
            </motion.button>
          </div>
        </div>
      ) : (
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
            <p className="px-1 text-[13px] font-medium text-[#8E8E93]">Data & Sync</p>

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
              ) : isCloudSignedIn ? (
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
              {!isCloudSignedIn && cloudSyncError && (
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
            <p className="px-1 text-[13px] font-medium text-[#8E8E93]">Backup & Restore</p>

            <div className="obsidian-surface divide-y divide-white/[0.06] rounded-[20px] px-2 py-1">
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                transition={TAP_SPRING}
                onClick={handleExportJson}
                className="transform-gpu flex min-h-[52px] w-full items-center justify-between rounded-2xl px-3.5 text-left text-[15px] font-medium text-[#F4F4F5]/92 transition-colors hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
              >
                <span>Save Full Backup</span>
                <Upload aria-hidden="true" data-icon="upload" className="h-4 w-4 text-[#8E8E93]" />
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                transition={TAP_SPRING}
                onClick={() => fileInputRef.current?.click()}
                className="transform-gpu flex min-h-[52px] w-full items-center justify-between rounded-2xl px-3.5 text-left text-[15px] font-medium text-[#F4F4F5]/92 transition-colors hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
              >
                <span>Restore Backup</span>
                <Download aria-hidden="true" data-icon="download" className="h-4 w-4 text-[#8E8E93]" />
              </motion.button>
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.98 }}
              transition={TAP_SPRING}
              onClick={handleExportCsv}
              className="transform-gpu flex min-h-[44px] w-full items-center justify-between rounded-2xl border border-white/[0.08] bg-white/[0.02] px-4 py-2 text-left transition-colors hover:border-white/[0.15] hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
            >
              <span className="min-w-0">
                <span className="block text-[13px] font-medium text-[#F4F4F5]/85">
                  Export Spreadsheet (CSV)
                </span>
                <span className="block text-[11px] text-[#8E8E93]/80">
                  For Excel or Google Sheets
                </span>
              </span>
              <FileSpreadsheet aria-hidden="true" className="h-4 w-4 shrink-0 text-[#8E8E93]" />
            </motion.button>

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

          {/* 3. Preferences & 4. About SABLE */}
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

          {/* Danger Zone: Safe Financial Data Reset */}
          <div className="flex flex-col gap-2.5">
            <p className="px-1 text-[13px] font-medium text-red-300/80">Danger Zone</p>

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
                      setResetScope('local');
                      setResetConfirmText('');
                      setWipeStep('confirm');
                    }}
                    className="transform-gpu flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border border-red-400/20 bg-red-500/[0.07] px-5 text-[14px] font-medium text-red-300/90 transition-colors hover:bg-red-500/[0.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400/40"
                  >
                    <Trash2 className="h-4 w-4" />
                    Reset financial data
                  </motion.button>
                </motion.div>
              ) : (
                <motion.div
                  key="wipe-step-2"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  className="transform-gpu rounded-[20px] border border-red-400/25 bg-red-500/[0.07] p-4"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle
                      aria-hidden="true"
                      className="mt-0.5 h-4 w-4 shrink-0 text-red-300"
                    />
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-medium leading-snug text-[#F4F4F5]/95">
                        Wipes all transactions, balances, goals, saved items, and recurring bills.
                      </p>
                      <p className="mt-1 text-[11.5px] text-[#8E8E93]">
                        Appearance & theme settings stay untouched.
                      </p>
                    </div>
                  </div>

                  {isCloudSignedIn && (
                    <div className="mt-3 flex flex-col gap-1.5">
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            hapticSnap();
                            setResetScope('local');
                          }}
                          className={`min-h-[38px] rounded-xl border px-2.5 text-[12px] font-medium transition-colors ${
                            resetScope === 'local'
                              ? 'border-red-300/45 bg-red-500/20 text-[#F4F4F5]'
                              : 'border-white/[0.08] bg-white/[0.04] text-[#8E8E93]'
                          }`}
                        >
                          This device only
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            hapticSnap();
                            setResetScope('local-and-cloud');
                          }}
                          className={`min-h-[38px] rounded-xl border px-2.5 text-[12px] font-medium transition-colors ${
                            resetScope === 'local-and-cloud'
                              ? 'border-red-400/60 bg-red-500/30 text-[#F4F4F5]'
                              : 'border-white/[0.08] bg-white/[0.04] text-[#8E8E93]'
                          }`}
                        >
                          Device + Cloud
                        </button>
                      </div>
                      <p className="text-[11px] text-[#8E8E93]">
                        {resetScope === 'local'
                          ? 'Clears this device and signs out of Google Sync (cloud copy stays safe).'
                          : 'Permanently clears this device AND your synced Firestore cloud ledger.'}
                      </p>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="mt-2.5 inline-flex text-[12.5px] font-medium text-[#94A3B8] underline underline-offset-4 transition-colors hover:text-[#F4F4F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded"
                  >
                    Export JSON backup first
                  </button>

                  <div className="mt-3">
                    <input
                      type="text"
                      value={resetConfirmText}
                      onChange={(e) => setResetConfirmText(e.target.value)}
                      placeholder="Type RESET to confirm"
                      aria-label="Type RESET to confirm financial reset"
                      autoCapitalize="characters"
                      className="min-h-[42px] w-full rounded-xl border border-red-400/30 bg-white/[0.04] px-3 text-[13.5px] font-medium tracking-wider text-[#F4F4F5] placeholder:text-[#8E8E93]/60 focus:outline-none"
                    />
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2.5">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      transition={TAP_SPRING}
                      onClick={() => {
                        hapticSnap();
                        setWipeStep('idle');
                        setResetConfirmText('');
                      }}
                      className="transform-gpu min-h-[44px] rounded-full border border-white/[0.1] bg-white/[0.06] text-[14px] font-medium text-[#F4F4F5]/85 transition-colors hover:bg-white/[0.1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                    >
                      Cancel
                    </motion.button>

                    <motion.button
                      type="button"
                      disabled={!canConfirmWipe}
                      whileTap={canConfirmWipe ? { scale: 0.96 } : undefined}
                      transition={TAP_SPRING}
                      onClick={handleConfirmWipe}
                      className={`transform-gpu min-h-[44px] rounded-full text-[14px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400/50 ${
                        !canConfirmWipe
                          ? 'cursor-not-allowed border border-red-400/15 bg-red-500/[0.08] text-red-200/40'
                          : 'bg-red-500/90 text-white hover:bg-red-500'
                      }`}
                    >
                      Confirm reset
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
      )}
    </GlassSheet>
  );
}

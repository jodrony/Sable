import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  fetchUserLedger,
  formatFirebaseError,
  isFirebaseConfigured,
  normalizeLedgerForSync,
  saveUserLedger,
  signInWithGoogle,
  signOutGoogle,
  subscribeToAuth,
  subscribeUserLedger,
} from '../lib/firebase';
import { createEmptyLedger } from '../lib/storage';
import type { LedgerState } from '../types/ledger';

function hasNonEmptyLedger(state: LedgerState): boolean {
  return (
    state.entries.length > 0 ||
    (state.pinnedItems?.length ?? 0) > 0 ||
    (typeof state.monthlyBudget === 'number' && state.monthlyBudget > 0) ||
    (state.buyingGoals?.length ?? 0) > 0 ||
    (state.recurringItems?.length ?? 0) > 0 ||
    (state.ious?.length ?? 0) > 0 ||
    state.balances.online > 0 ||
    state.balances.cash > 0 ||
    state.balances.groww > 0
  );
}

function mergeEntriesPreservingAll(
  primary: LedgerState['entries'],
  secondary: LedgerState['entries']
): LedgerState['entries'] {
  const byId = new Map<string, LedgerState['entries'][number]>();
  for (const entry of secondary) {
    byId.set(entry.id, entry);
  }
  for (const entry of primary) {
    byId.set(entry.id, entry);
  }
  return Array.from(byId.values()).sort((a, b) => b.createdAt - a.createdAt);
}

export type CloudSyncStatus = 'off' | 'live' | 'syncing' | 'offline';

interface UseCloudSyncOptions {
  onboarded: boolean;
  ledgerState: LedgerState;
  ledgerUpdatedAt: number;
  onRemoteLedger: (state: LedgerState, remoteUpdatedAt: number, hasData: boolean) => void;
  onNotify: (message: string, tone?: 'neutral' | 'error') => void;
}

export function useCloudSync({
  onboarded,
  ledgerState,
  ledgerUpdatedAt,
  onRemoteLedger,
  onNotify,
}: UseCloudSyncOptions) {
  const [user, setUser] = useState<User | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);
  const [hasLoadedCloud, setHasLoadedCloud] = useState(false);
  const [hasPendingWrites, setHasPendingWrites] = useState(false);
  const [fromCache, setFromCache] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const loadedUidRef = useRef<string | null>(null);
  const lastSyncedJsonRef = useRef<string | null>(null);
  const isReconcilingRef = useRef(false);

  const ledgerRef = useRef(ledgerState);
  ledgerRef.current = ledgerState;

  const updatedAtRef = useRef(ledgerUpdatedAt);
  updatedAtRef.current = ledgerUpdatedAt;

  const onboardedRef = useRef(onboarded);
  onboardedRef.current = onboarded;

  const onRemoteLedgerRef = useRef(onRemoteLedger);
  onRemoteLedgerRef.current = onRemoteLedger;

  const onNotifyRef = useRef(onNotify);
  onNotifyRef.current = onNotify;

  const reconcileWithCloud = useCallback(async (uid: string, forcePushIfDirty = false) => {
    isReconcilingRef.current = true;
    try {
      const localNormalized = normalizeLedgerForSync(ledgerRef.current);
      const localJson = JSON.stringify(localNormalized);
      const localHasData = hasNonEmptyLedger(localNormalized);
      const localTs = updatedAtRef.current;

      const remote = await fetchUserLedger(uid, true);

      if (!remote) {
        if (localHasData || onboardedRef.current) {
          const ts = localTs || Date.now();
          await saveUserLedger(uid, localNormalized, ts);
          lastSyncedJsonRef.current = localJson;
        } else {
          lastSyncedJsonRef.current = localJson;
        }
      } else {
        const remoteNormalized = normalizeLedgerForSync(remote.state);
        const remoteJson = JSON.stringify(remoteNormalized);
        const remoteHasData = hasNonEmptyLedger(remoteNormalized);

        const localIsDirty =
          forcePushIfDirty &&
          lastSyncedJsonRef.current !== null &&
          localJson !== lastSyncedJsonRef.current;
        const localIsNewer = localHasData && localTs > remote.updatedAt;

        if ((localIsDirty || localIsNewer) || (!remoteHasData && localHasData && remote.updatedAt === 0)) {
          const mergedState: LedgerState =
            remoteHasData && localHasData && localIsNewer
              ? {
                  balances: localNormalized.balances,
                  entries: mergeEntriesPreservingAll(
                    localNormalized.entries,
                    remoteNormalized.entries
                  ),
                  pinnedItems: localNormalized.pinnedItems ?? [],
                  monthlyBudget: localNormalized.monthlyBudget ?? null,
                  buyingGoals: localNormalized.buyingGoals ?? [],
                  recurringItems: localNormalized.recurringItems ?? [],
                  ious: localNormalized.ious ?? [],
                }
              : localNormalized;
          const mergedJson = JSON.stringify(mergedState);
          const ts = Math.max(Date.now(), localTs);
          await saveUserLedger(uid, mergedState, ts);
          lastSyncedJsonRef.current = mergedJson;
          if (mergedJson !== localJson) {
            onRemoteLedgerRef.current(mergedState, ts, hasNonEmptyLedger(mergedState));
          }
        } else if (remoteHasData || (!localHasData && remote.updatedAt > localTs)) {
          lastSyncedJsonRef.current = remoteJson;
          if (remoteJson !== localJson) {
            onRemoteLedgerRef.current(remoteNormalized, remote.updatedAt, remoteHasData);
          }
        } else {
          lastSyncedJsonRef.current = localJson;
        }
      }

      loadedUidRef.current = uid;
      setHasLoadedCloud(true);
      setSyncError(null);
      setLastSyncedAt(Date.now());
    } finally {
      isReconcilingRef.current = false;
    }
  }, []);

  // Listen to Firebase Auth state (no login wall on startup)
  useEffect(() => {
    const unsubscribe = subscribeToAuth((nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        loadedUidRef.current = null;
        lastSyncedJsonRef.current = null;
        setHasLoadedCloud(false);
        setSyncError(null);
        setLastSyncedAt(null);
      } else if (loadedUidRef.current !== nextUser.uid) {
        setHasLoadedCloud(false);
      }
    });
    return unsubscribe;
  }, []);

  // Initial cloud fetch + reconciliation whenever a signed-in uid is active
  // (Blocks any local->cloud write until initial fetch finishes for this uid)
  useEffect(() => {
    if (!user) return;
    if (loadedUidRef.current === user.uid) return;

    let cancelled = false;
    setSyncBusy(true);
    setSyncError(null);

    reconcileWithCloud(user.uid, false)
      .catch((err) => {
        if (cancelled) return;
        const msg = formatFirebaseError(err);
        setSyncError(msg);
      })
      .finally(() => {
        if (!cancelled) {
          setSyncBusy(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [user, reconcileWithCloud]);

  // Subscribe to real-time updates at users/{user.uid} ONLY after initial cloud load completes
  useEffect(() => {
    if (!user || !hasLoadedCloud || loadedUidRef.current !== user.uid) return;

    const unsubscribe = subscribeUserLedger(
      user.uid,
      (remote) => {
        setHasPendingWrites(Boolean(remote.hasPendingWrites));
        setFromCache(Boolean(remote.fromCache));
        if (remote.hasPendingWrites || isReconcilingRef.current) return;

        const normalized = normalizeLedgerForSync(remote.state);
        const remoteJson = JSON.stringify(normalized);
        const localNormalized = normalizeLedgerForSync(ledgerRef.current);

        // Protect against stale cache or empty cloud snapshots overwriting newer local edits
        if (remote.fromCache && remote.updatedAt < updatedAtRef.current) return;
        if (
          !hasNonEmptyLedger(normalized) &&
          hasNonEmptyLedger(localNormalized) &&
          remote.updatedAt <= updatedAtRef.current
        ) {
          return;
        }

        if (remoteJson === lastSyncedJsonRef.current) {
          if (!remote.fromCache) {
            setSyncError(null);
            setLastSyncedAt(Date.now());
          }
          return;
        }

        lastSyncedJsonRef.current = remoteJson;
        setSyncError(null);
        setLastSyncedAt(Date.now());
        onRemoteLedgerRef.current(normalized, remote.updatedAt, hasNonEmptyLedger(normalized));
      },
      (err) => {
        const msg = formatFirebaseError(err);
        setSyncError(msg);
        onNotifyRef.current('Cloud sync error — saved locally', 'error');
      }
    );

    return unsubscribe;
  }, [user, hasLoadedCloud]);

  // Push local changes to Firestore ONLY after initial cloud load completes for this uid
  useEffect(() => {
    if (
      !user ||
      !onboarded ||
      !hasLoadedCloud ||
      loadedUidRef.current !== user.uid ||
      isReconcilingRef.current
    ) {
      return;
    }

    const normalized = normalizeLedgerForSync(ledgerState);
    const currentJson = JSON.stringify(normalized);
    if (currentJson === lastSyncedJsonRef.current) return;

    const writeTs = ledgerUpdatedAt || Date.now();
    lastSyncedJsonRef.current = currentJson;

    saveUserLedger(user.uid, normalized, writeTs)
      .then(() => {
        setSyncError(null);
        setLastSyncedAt(Date.now());
      })
      .catch((err) => {
        const msg = formatFirebaseError(err);
        setSyncError(msg);
        onNotifyRef.current('Could not sync to cloud — saved locally', 'error');
      });
  }, [user, onboarded, hasLoadedCloud, ledgerState, ledgerUpdatedAt]);

  const connectGoogleSync = useCallback(async () => {
    if (!isFirebaseConfigured) {
      const msg = 'Firebase is not configured in build.';
      setSyncError(msg);
      onNotifyRef.current(msg, 'error');
      return;
    }
    setSyncBusy(true);
    setSyncError(null);
    try {
      const signedInUser = await signInWithGoogle();
      await reconcileWithCloud(signedInUser.uid, false);
      onNotifyRef.current('Synced with Google');
    } catch (err) {
      const code = (err as { code?: string } | null)?.code;
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        const msg = formatFirebaseError(err);
        setSyncError(msg);
        onNotifyRef.current('Google sign-in failed', 'error');
      }
    } finally {
      setSyncBusy(false);
    }
  }, [reconcileWithCloud]);

  const syncNow = useCallback(async () => {
    if (!user) return;
    setSyncBusy(true);
    setSyncError(null);
    try {
      await reconcileWithCloud(user.uid, true);
      onNotifyRef.current('Synced just now');
    } catch (err) {
      const msg = formatFirebaseError(err);
      setSyncError(msg);
      onNotifyRef.current('Sync failed — saved locally', 'error');
    } finally {
      setSyncBusy(false);
    }
  }, [user, reconcileWithCloud]);

  const disconnectGoogleSync = useCallback(async (silent = false) => {
    setSyncBusy(true);
    try {
      await signOutGoogle();
      loadedUidRef.current = null;
      lastSyncedJsonRef.current = null;
      setHasLoadedCloud(false);
      setSyncError(null);
      setLastSyncedAt(null);
      if (!silent) {
        onNotifyRef.current('Signed out — staying local');
      }
    } catch (err) {
      const msg = formatFirebaseError(err);
      setSyncError(msg);
      if (!silent) {
        onNotifyRef.current('Could not sign out', 'error');
      }
    } finally {
      setSyncBusy(false);
    }
  }, []);

  const wipeCloudLedger = useCallback(async () => {
    if (!user) return;
    const empty = createEmptyLedger();
    const emptyJson = JSON.stringify(empty);
    lastSyncedJsonRef.current = emptyJson;
    try {
      await saveUserLedger(user.uid, empty, Date.now());
      setSyncError(null);
      setLastSyncedAt(Date.now());
    } catch (err) {
      const msg = formatFirebaseError(err);
      setSyncError(msg);
    }
  }, [user]);

  const cloudSyncStatus: CloudSyncStatus = !user
    ? 'off'
    : !isOnline
      ? 'offline'
      : syncBusy || hasPendingWrites
        ? 'syncing'
        : fromCache && !hasLoadedCloud
          ? 'syncing'
          : 'live';

  return {
    cloudUser: user,
    cloudSyncBusy: syncBusy,
    cloudSyncStatus,
    cloudSyncError: syncError,
    lastSyncedAt,
    hasLoadedCloud,
    isCloudAvailable: isFirebaseConfigured,
    connectGoogleSync,
    syncNow,
    disconnectGoogleSync,
    wipeCloudLedger,
  };
}

import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  fetchUserLedger,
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
    state.balances.online > 0 ||
    state.balances.cash > 0 ||
    state.balances.groww > 0
  );
}

interface UseCloudSyncOptions {
  onboarded: boolean;
  ledgerState: LedgerState;
  onRemoteLedger: (state: LedgerState, hasData: boolean) => void;
  onNotify: (message: string, tone?: 'neutral' | 'error') => void;
}

export function useCloudSync({
  onboarded,
  ledgerState,
  onRemoteLedger,
  onNotify,
}: UseCloudSyncOptions) {
  const [user, setUser] = useState<User | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);

  const lastSyncedJsonRef = useRef<string | null>(null);
  const isReconcilingRef = useRef(false);
  const ledgerRef = useRef(ledgerState);
  ledgerRef.current = ledgerState;

  const onRemoteLedgerRef = useRef(onRemoteLedger);
  onRemoteLedgerRef.current = onRemoteLedger;

  const onNotifyRef = useRef(onNotify);
  onNotifyRef.current = onNotify;

  // Listen to Firebase Auth state (no login wall on startup)
  useEffect(() => {
    const unsubscribe = subscribeToAuth((nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        lastSyncedJsonRef.current = null;
      }
    });
    return unsubscribe;
  }, []);

  // Subscribe to real-time updates at users/{user.uid} when signed in
  useEffect(() => {
    if (!user) return;
    const unsubscribe = subscribeUserLedger(
      user.uid,
      (remoteState) => {
        if (isReconcilingRef.current) return;
        const normalized = normalizeLedgerForSync(remoteState);
        const remoteJson = JSON.stringify(normalized);
        if (remoteJson === lastSyncedJsonRef.current) return;
        lastSyncedJsonRef.current = remoteJson;
        onRemoteLedgerRef.current(normalized, hasNonEmptyLedger(normalized));
      },
      () => {
        onNotifyRef.current('Cloud sync paused — using local copy', 'error');
      }
    );
    return unsubscribe;
  }, [user]);

  // Push local changes to Firestore whenever ledgerState updates while signed in
  useEffect(() => {
    if (!user || !onboarded || isReconcilingRef.current) return;
    const normalized = normalizeLedgerForSync(ledgerState);
    const currentJson = JSON.stringify(normalized);
    if (currentJson === lastSyncedJsonRef.current) return;

    lastSyncedJsonRef.current = currentJson;
    saveUserLedger(user.uid, normalized).catch(() => {
      onNotifyRef.current('Could not sync to cloud — saved locally', 'error');
    });
  }, [user, onboarded, ledgerState]);

  const connectGoogleSync = useCallback(async () => {
    if (!isFirebaseConfigured) {
      onNotifyRef.current('Firebase is not configured.', 'error');
      return;
    }
    setSyncBusy(true);
    isReconcilingRef.current = true;
    try {
      const signedInUser = await signInWithGoogle();
      const remote = await fetchUserLedger(signedInUser.uid);
      const localNormalized = normalizeLedgerForSync(ledgerRef.current);

      if (remote && hasNonEmptyLedger(remote)) {
        const remoteNormalized = normalizeLedgerForSync(remote);
        lastSyncedJsonRef.current = JSON.stringify(remoteNormalized);
        onRemoteLedgerRef.current(remoteNormalized, true);
      } else {
        lastSyncedJsonRef.current = JSON.stringify(localNormalized);
        await saveUserLedger(signedInUser.uid, localNormalized);
      }
      onNotifyRef.current('Synced with Google');
    } catch (err) {
      const code = (err as { code?: string } | null)?.code;
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        onNotifyRef.current('Google sign-in failed', 'error');
      }
    } finally {
      isReconcilingRef.current = false;
      setSyncBusy(false);
    }
  }, []);

  const disconnectGoogleSync = useCallback(async () => {
    setSyncBusy(true);
    try {
      await signOutGoogle();
      lastSyncedJsonRef.current = null;
      onNotifyRef.current('Signed out — staying local');
    } catch {
      onNotifyRef.current('Could not sign out', 'error');
    } finally {
      setSyncBusy(false);
    }
  }, []);

  const wipeCloudLedger = useCallback(async () => {
    if (!user) return;
    const empty = createEmptyLedger();
    lastSyncedJsonRef.current = JSON.stringify(empty);
    try {
      await saveUserLedger(user.uid, empty);
    } catch {
      // Local wipe still completes cleanly even if offline
    }
  }, [user]);

  return {
    cloudUser: user,
    cloudSyncBusy: syncBusy,
    isCloudAvailable: isFirebaseConfigured,
    connectGoogleSync,
    disconnectGoogleSync,
    wipeCloudLedger,
  };
}

import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  initializeFirestore,
  onSnapshot,
  persistentLocalCache,
  persistentMultipleTabManager,
  setDoc,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import type { Balances, LedgerEntry, LedgerState } from '../types/ledger';
import { isValidIconKey } from './itemIcon';

const coreConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY?.trim() || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim() || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID?.trim() || '',
};

const optionalStorageBucket = import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim();
const optionalMessagingSenderId = import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim();
const optionalMeasurementId = import.meta.env.VITE_FIREBASE_MEASUREMENT_ID?.trim();

const firebaseConfig = {
  ...coreConfig,
  ...(optionalStorageBucket ? { storageBucket: optionalStorageBucket } : {}),
  ...(optionalMessagingSenderId ? { messagingSenderId: optionalMessagingSenderId } : {}),
  ...(optionalMeasurementId ? { measurementId: optionalMeasurementId } : {}),
};

export const isFirebaseConfigured = Boolean(
  coreConfig.apiKey &&
    coreConfig.authDomain &&
    coreConfig.projectId &&
    coreConfig.appId
);

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;

function ensureFirebaseApp(): FirebaseApp | null {
  if (!isFirebaseConfigured) return null;
  if (cachedApp) return cachedApp;
  const existing = getApps();
  cachedApp = existing.length > 0 ? existing[0] : initializeApp(firebaseConfig);
  return cachedApp;
}

export function getFirebaseAuth(): Auth | null {
  if (cachedAuth) return cachedAuth;
  const app = ensureFirebaseApp();
  if (!app) return null;
  cachedAuth = getAuth(app);
  return cachedAuth;
}

export function getFirebaseDb(): Firestore | null {
  if (cachedDb) return cachedDb;
  const app = ensureFirebaseApp();
  if (!app) return null;
  cachedDb = initializeFirestore(app, {
    localCache: persistentLocalCache({
      tabManager: persistentMultipleTabManager(),
    }),
  });
  return cachedDb;
}

export async function signInWithGoogle(): Promise<User> {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error('Firebase is not configured.');
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function signOutGoogle(): Promise<void> {
  const auth = getFirebaseAuth();
  if (!auth) return;
  await signOut(auth);
}

export function subscribeToAuth(callback: (user: User | null) => void): () => void {
  const auth = getFirebaseAuth();
  if (!auth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(auth, callback);
}

function sanitizeBalanceValue(val: unknown): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return 0;
  return Math.max(0, Math.round(val * 100) / 100);
}

function sanitizeBalances(raw: unknown): Balances {
  const record = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    online: sanitizeBalanceValue(record.online),
    cash: sanitizeBalanceValue(record.cash),
    groww: sanitizeBalanceValue(record.groww),
  };
}

function sanitizeEntryForWrite(entry: LedgerEntry): LedgerEntry {
  const clean: LedgerEntry = {
    id: entry.id,
    item: entry.item,
    amount: Math.round(entry.amount * 100) / 100,
    source: entry.source,
    type: entry.type,
    date: entry.date,
    createdAt: entry.createdAt,
  };
  if (entry.icon !== undefined && isValidIconKey(entry.icon)) {
    clean.icon = entry.icon;
  }
  if (typeof entry.isOneOff === 'boolean') {
    clean.isOneOff = entry.isOneOff;
  }
  return clean;
}

function sanitizeEntriesFromRemote(raw: unknown): LedgerEntry[] {
  if (!Array.isArray(raw)) return [];
  const entries: LedgerEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const e = item as Record<string, unknown>;
    if (
      typeof e.id !== 'string' ||
      !e.id.trim() ||
      typeof e.item !== 'string' ||
      !e.item.trim() ||
      typeof e.amount !== 'number' ||
      !Number.isFinite(e.amount) ||
      e.amount <= 0 ||
      (e.source !== 'online' && e.source !== 'cash') ||
      (e.type !== 'spend' && e.type !== 'add') ||
      typeof e.date !== 'string' ||
      typeof e.createdAt !== 'number' ||
      !Number.isFinite(e.createdAt)
    ) {
      continue;
    }
    const clean: LedgerEntry = {
      id: e.id,
      item: e.item.trim(),
      amount: Math.round(e.amount * 100) / 100,
      source: e.source,
      type: e.type,
      date: e.date,
      createdAt: e.createdAt,
    };
    if (e.icon !== undefined && isValidIconKey(e.icon)) {
      clean.icon = e.icon;
    }
    if (typeof e.isOneOff === 'boolean') {
      clean.isOneOff = e.isOneOff;
    }
    entries.push(clean);
  }
  return entries;
}

export function normalizeLedgerForSync(state: LedgerState): LedgerState {
  return {
    balances: sanitizeBalances(state.balances),
    entries: state.entries.map(sanitizeEntryForWrite),
  };
}

export async function fetchUserLedger(uid: string): Promise<LedgerState | null> {
  const db = getFirebaseDb();
  if (!db) return null;
  const ref = doc(db, 'users', uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  const data = snap.data();
  return {
    balances: sanitizeBalances(data?.balances),
    entries: sanitizeEntriesFromRemote(data?.entries),
  };
}

export async function saveUserLedger(uid: string, state: LedgerState): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  const clean = normalizeLedgerForSync(state);
  const ref = doc(db, 'users', uid);
  await setDoc(ref, {
    balances: clean.balances,
    entries: clean.entries,
    updatedAt: Date.now(),
  });
}

export function subscribeUserLedger(
  uid: string,
  onRemoteState: (state: LedgerState) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const db = getFirebaseDb();
  if (!db) return () => {};
  const ref = doc(db, 'users', uid);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) return;
      if (snap.metadata.hasPendingWrites) return;
      const data = snap.data();
      onRemoteState({
        balances: sanitizeBalances(data?.balances),
        entries: sanitizeEntriesFromRemote(data?.entries),
      });
    },
    (err) => {
      onError?.(err);
    }
  );
}

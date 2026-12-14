import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  initializeFirestore,
  onSnapshot,
  persistentLocalCache,
  persistentMultipleTabManager,
  setDoc,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import type {
  Balances,
  BuyingGoal,
  IouItem,
  LedgerEntry,
  LedgerState,
  PinnedItem,
  RecurringItem,
} from '../types/ledger';
import { isValidIconKey } from './itemIcon';
import {
  clampDueDay,
  clampIntervalDays,
  isValidDateKey,
} from './recurring';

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
  if (Capacitor.isNativePlatform()) {
    const result = await FirebaseAuthentication.signInWithGoogle();
    const idToken = result.credential?.idToken;
    if (!idToken) {
      throw new Error('Google sign-in did not return an ID token.');
    }
    const credential = GoogleAuthProvider.credential(idToken);
    const userCredential = await signInWithCredential(auth, credential);
    return userCredential.user;
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function signOutGoogle(): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    await FirebaseAuthentication.signOut();
  }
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

function sanitizePinnedItemForWrite(pinned: PinnedItem): PinnedItem {
  const clean: PinnedItem = {
    id: pinned.id,
    item: pinned.item.trim(),
    source: pinned.source,
    type: pinned.type,
    createdAt: pinned.createdAt,
  };
  if (typeof pinned.amount === 'number' && Number.isFinite(pinned.amount) && pinned.amount > 0) {
    clean.amount = Math.round(pinned.amount * 100) / 100;
  } else {
    clean.amount = null;
  }
  if (typeof pinned.category === 'string' && pinned.category.trim()) {
    clean.category = pinned.category.trim();
  }
  return clean;
}

function sanitizePinnedItemsFromRemote(raw: unknown): PinnedItem[] {
  if (!Array.isArray(raw)) return [];
  const list: PinnedItem[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const p = item as Record<string, unknown>;
    if (
      typeof p.id !== 'string' ||
      !p.id.trim() ||
      typeof p.item !== 'string' ||
      !p.item.trim() ||
      (p.source !== 'online' && p.source !== 'cash') ||
      (p.type !== 'spend' && p.type !== 'income') ||
      typeof p.createdAt !== 'number' ||
      !Number.isFinite(p.createdAt)
    ) {
      continue;
    }
    const clean: PinnedItem = {
      id: p.id,
      item: p.item.trim(),
      source: p.source,
      type: p.type,
      createdAt: p.createdAt,
    };
    if (typeof p.amount === 'number' && Number.isFinite(p.amount) && p.amount > 0) {
      clean.amount = Math.round(p.amount * 100) / 100;
    } else {
      clean.amount = null;
    }
    if (typeof p.category === 'string' && p.category.trim()) {
      clean.category = p.category.trim();
    }
    list.push(clean);
  }
  return list;
}

function sanitizeMonthlyBudget(raw: unknown): number | null {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0) return null;
  return Math.round(raw * 100) / 100;
}

function sanitizeGoalForWrite(goal: BuyingGoal): BuyingGoal {
  const clean: BuyingGoal = {
    id: goal.id,
    title: goal.title.trim(),
    targetAmount: Math.round(goal.targetAmount * 100) / 100,
    savedAmount: Math.max(0, Math.round(goal.savedAmount * 100) / 100),
    status: goal.status,
    createdAt: goal.createdAt,
    boughtAt: typeof goal.boughtAt === 'number' && Number.isFinite(goal.boughtAt) ? goal.boughtAt : null,
  };
  if (typeof goal.note === 'string' && goal.note.trim()) {
    clean.note = goal.note.trim();
  }
  if (
    goal.priority === 'essential' ||
    goal.priority === 'planned' ||
    goal.priority === 'wishlist'
  ) {
    clean.priority = goal.priority;
  }
  return clean;
}

function sanitizeGoalsFromRemote(raw: unknown): BuyingGoal[] {
  if (!Array.isArray(raw)) return [];
  const goals: BuyingGoal[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const g = item as Record<string, unknown>;
    if (
      typeof g.id !== 'string' ||
      !g.id.trim() ||
      typeof g.title !== 'string' ||
      !g.title.trim() ||
      typeof g.targetAmount !== 'number' ||
      !Number.isFinite(g.targetAmount) ||
      g.targetAmount <= 0 ||
      typeof g.savedAmount !== 'number' ||
      !Number.isFinite(g.savedAmount) ||
      g.savedAmount < 0 ||
      (g.status !== 'active' && g.status !== 'bought') ||
      typeof g.createdAt !== 'number' ||
      !Number.isFinite(g.createdAt)
    ) {
      continue;
    }
    const clean: BuyingGoal = {
      id: g.id,
      title: g.title.trim(),
      targetAmount: Math.round(g.targetAmount * 100) / 100,
      savedAmount: Math.round(g.savedAmount * 100) / 100,
      status: g.status,
      createdAt: g.createdAt,
      boughtAt: typeof g.boughtAt === 'number' && Number.isFinite(g.boughtAt) ? g.boughtAt : null,
    };
    if (typeof g.note === 'string' && g.note.trim()) {
      clean.note = g.note.trim();
    }
    if (
      g.priority === 'essential' ||
      g.priority === 'planned' ||
      g.priority === 'wishlist'
    ) {
      clean.priority = g.priority;
    }
    goals.push(clean);
  }
  return goals;
}

function sanitizeRecurringForWrite(item: RecurringItem): RecurringItem {
  const clean: RecurringItem = {
    id: item.id,
    title: item.title.trim(),
    amount: Math.round(item.amount * 100) / 100,
    source: item.source,
    cadence: item.cadence,
    dueDay: clampDueDay(item.cadence, item.dueDay),
    mode: item.mode,
    paused: Boolean(item.paused),
    lastDeductedCycle:
      typeof item.lastDeductedCycle === 'string' && item.lastDeductedCycle.trim()
        ? item.lastDeductedCycle.trim()
        : null,
    createdAt: item.createdAt,
  };
  if (item.cadence === 'interval') {
    clean.intervalDays = clampIntervalDays(item.intervalDays);
    if (isValidDateKey(item.nextDueDate)) {
      clean.nextDueDate = item.nextDueDate;
    }
  }
  return clean;
}

function sanitizeRecurringFromRemote(raw: unknown): RecurringItem[] {
  if (!Array.isArray(raw)) return [];
  const items: RecurringItem[] = [];
  for (const rawRec of raw) {
    if (!rawRec || typeof rawRec !== 'object') continue;
    const r = rawRec as Record<string, unknown>;
    if (
      typeof r.id !== 'string' ||
      !r.id.trim() ||
      typeof r.title !== 'string' ||
      !r.title.trim() ||
      typeof r.amount !== 'number' ||
      !Number.isFinite(r.amount) ||
      r.amount <= 0 ||
      (r.source !== 'online' && r.source !== 'cash') ||
      (r.cadence !== 'monthly' &&
        r.cadence !== 'weekly' &&
        r.cadence !== 'interval') ||
      typeof r.dueDay !== 'number' ||
      !Number.isFinite(r.dueDay) ||
      (r.mode !== 'auto' && r.mode !== 'manual') ||
      typeof r.paused !== 'boolean' ||
      typeof r.createdAt !== 'number' ||
      !Number.isFinite(r.createdAt)
    ) {
      continue;
    }
    if (r.cadence === 'interval' && !isValidDateKey(r.nextDueDate)) {
      continue;
    }
    const clean: RecurringItem = {
      id: r.id,
      title: r.title.trim(),
      amount: Math.round(r.amount * 100) / 100,
      source: r.source,
      cadence: r.cadence,
      dueDay: clampDueDay(r.cadence, r.dueDay),
      mode: r.mode,
      paused: r.paused,
      lastDeductedCycle:
        typeof r.lastDeductedCycle === 'string' && r.lastDeductedCycle.trim()
          ? r.lastDeductedCycle.trim()
          : null,
      createdAt: r.createdAt,
    };
    if (r.cadence === 'interval') {
      clean.intervalDays = clampIntervalDays(r.intervalDays);
      clean.nextDueDate = r.nextDueDate as string;
    }
    items.push(clean);
  }
  return items;
}

function sanitizeIouForWrite(iou: IouItem): IouItem {
  const clean: IouItem = {
    id: iou.id,
    person: iou.person.trim(),
    amount: Math.round(iou.amount * 100) / 100,
    direction: iou.direction,
    source: iou.source,
    createdAt: iou.createdAt,
    settled: Boolean(iou.settled),
    settledAt:
      typeof iou.settledAt === 'number' && Number.isFinite(iou.settledAt)
        ? iou.settledAt
        : null,
  };
  if (typeof iou.note === 'string' && iou.note.trim()) {
    clean.note = iou.note.trim();
  }
  return clean;
}

function sanitizeIousFromRemote(raw: unknown): IouItem[] {
  if (!Array.isArray(raw)) return [];
  const items: IouItem[] = [];
  for (const rawIou of raw) {
    if (!rawIou || typeof rawIou !== 'object') continue;
    const x = rawIou as Record<string, unknown>;
    if (
      typeof x.id !== 'string' ||
      !x.id.trim() ||
      typeof x.person !== 'string' ||
      !x.person.trim() ||
      typeof x.amount !== 'number' ||
      !Number.isFinite(x.amount) ||
      x.amount <= 0 ||
      (x.direction !== 'lent' && x.direction !== 'borrowed') ||
      (x.source !== 'online' && x.source !== 'cash') ||
      typeof x.createdAt !== 'number' ||
      !Number.isFinite(x.createdAt) ||
      typeof x.settled !== 'boolean'
    ) {
      continue;
    }
    const clean: IouItem = {
      id: x.id,
      person: x.person.trim(),
      amount: Math.round(x.amount * 100) / 100,
      direction: x.direction,
      source: x.source,
      createdAt: x.createdAt,
      settled: x.settled,
      settledAt:
        typeof x.settledAt === 'number' && Number.isFinite(x.settledAt)
          ? x.settledAt
          : null,
    };
    if (typeof x.note === 'string' && x.note.trim()) {
      clean.note = x.note.trim();
    }
    items.push(clean);
  }
  return items;
}

export function normalizeLedgerForSync(state: LedgerState): LedgerState {
  return {
    balances: sanitizeBalances(state.balances),
    entries: state.entries.map(sanitizeEntryForWrite),
    pinnedItems: (state.pinnedItems ?? []).map(sanitizePinnedItemForWrite),
    monthlyBudget: sanitizeMonthlyBudget(state.monthlyBudget),
    buyingGoals: (state.buyingGoals ?? []).map(sanitizeGoalForWrite),
    recurringItems: (state.recurringItems ?? []).map(sanitizeRecurringForWrite),
    ious: (state.ious ?? []).map(sanitizeIouForWrite),
  };
}

export interface RemoteLedgerSnapshot {
  state: LedgerState;
  updatedAt: number;
  fromCache?: boolean;
  hasPendingWrites?: boolean;
}

export function formatFirebaseError(err: unknown): string {
  if (!err || typeof err !== 'object') return 'Sync failed.';
  const e = err as { code?: unknown; message?: unknown };
  const code = typeof e.code === 'string' ? e.code : '';
  const message = typeof e.message === 'string' ? e.message : '';
  if (code) {
    return message ? `${code}: ${message}` : code;
  }
  return message || 'Sync failed.';
}

export async function fetchUserLedger(
  uid: string,
  preferServer = false
): Promise<RemoteLedgerSnapshot | null> {
  const db = getFirebaseDb();
  if (!db) return null;
  const ref = doc(db, 'users', uid);

  let snap;
  if (preferServer) {
    try {
      snap = await getDocFromServer(ref);
    } catch (err) {
      const code = (err as { code?: string } | null)?.code;
      if (code === 'permission-denied') {
        throw err;
      }
      // Fall back to local Firestore cache when offline
      snap = await getDoc(ref);
    }
  } else {
    snap = await getDoc(ref);
  }

  if (!snap.exists()) return null;
  const data = snap.data();
  const updatedAt =
    typeof data?.updatedAt === 'number' && Number.isFinite(data.updatedAt)
      ? data.updatedAt
      : 0;

  return {
    state: {
      balances: sanitizeBalances(data?.balances),
      entries: sanitizeEntriesFromRemote(data?.entries),
      pinnedItems: sanitizePinnedItemsFromRemote(data?.pinnedItems),
      monthlyBudget: sanitizeMonthlyBudget(data?.monthlyBudget),
      buyingGoals: sanitizeGoalsFromRemote(data?.buyingGoals),
      recurringItems: sanitizeRecurringFromRemote(data?.recurringItems),
      ious: sanitizeIousFromRemote(data?.ious),
    },
    updatedAt,
  };
}

export async function saveUserLedger(
  uid: string,
  state: LedgerState,
  updatedAt = Date.now()
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  const clean = normalizeLedgerForSync(state);
  const ref = doc(db, 'users', uid);
  await setDoc(
    ref,
    {
      balances: clean.balances,
      entries: clean.entries,
      pinnedItems: clean.pinnedItems ?? [],
      monthlyBudget: clean.monthlyBudget ?? null,
      buyingGoals: clean.buyingGoals ?? [],
      recurringItems: clean.recurringItems ?? [],
      ious: clean.ious ?? [],
      updatedAt,
    },
    { merge: true }
  );
}

export function subscribeUserLedger(
  uid: string,
  onRemoteState: (remote: RemoteLedgerSnapshot) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const db = getFirebaseDb();
  if (!db) return () => {};
  const ref = doc(db, 'users', uid);
  return onSnapshot(
    ref,
    { includeMetadataChanges: true },
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      const updatedAt =
        typeof data?.updatedAt === 'number' && Number.isFinite(data.updatedAt)
          ? data.updatedAt
          : 0;
      onRemoteState({
        state: {
          balances: sanitizeBalances(data?.balances),
          entries: sanitizeEntriesFromRemote(data?.entries),
          pinnedItems: sanitizePinnedItemsFromRemote(data?.pinnedItems),
          monthlyBudget: sanitizeMonthlyBudget(data?.monthlyBudget),
          buyingGoals: sanitizeGoalsFromRemote(data?.buyingGoals),
          recurringItems: sanitizeRecurringFromRemote(data?.recurringItems),
          ious: sanitizeIousFromRemote(data?.ious),
        },
        updatedAt,
        fromCache: snap.metadata.fromCache,
        hasPendingWrites: snap.metadata.hasPendingWrites,
      });
    },
    (err) => {
      onError?.(err);
    }
  );
}

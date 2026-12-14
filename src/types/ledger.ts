export type PaymentSource = 'cash' | 'online';

export type AccountKey = 'online' | 'cash' | 'groww';

export type EntryType = 'spend' | 'add';

export type PinnedEntryType = 'spend' | 'income';

export interface PinnedItem {
  id: string;
  item: string;
  amount?: number | null;
  source: PaymentSource;
  type: PinnedEntryType;
  category?: string | null;
  createdAt: number;
}

export type BuyingGoalStatus = 'active' | 'bought';

export type BuyingGoalPriority = 'essential' | 'planned' | 'wishlist';

export interface BuyingGoal {
  id: string;
  title: string;
  targetAmount: number;
  savedAmount: number;
  note?: string;
  priority?: BuyingGoalPriority;
  status: BuyingGoalStatus;
  createdAt: number;
  boughtAt?: number | null;
}

export type ActiveTab = 'today' | 'month' | 'networth';

export type BalanceAdjustMode = 'add' | 'deduct' | 'set';

export type ItemIconKey =
  | 'train'
  | 'auto'
  | 'cycle'
  | 'fuel'
  | 'chai'
  | 'snacks'
  | 'meal'
  | 'drink'
  | 'xerox'
  | 'study'
  | 'recharge'
  | 'groom'
  | 'outing'
  | 'style'
  | 'initial';

export type CategoryKey =
  | 'food'
  | 'commute'
  | 'study'
  | 'style'
  | 'hangouts'
  | 'bills'
  | 'oneoffs';

export interface LedgerEntry {
  id: string;
  item: string;
  amount: number;
  source: PaymentSource;
  type: EntryType;
  /** YYYY-MM-DD in local time */
  date: string;
  createdAt: number;
  icon?: ItemIconKey;
  isOneOff?: boolean;
}

export interface Balances {
  online: number;
  cash: number;
  groww: number;
}

export type RecurringCadence = 'monthly' | 'weekly';

export type RecurringMode = 'auto' | 'manual';

export interface RecurringItem {
  id: string;
  title: string;
  amount: number;
  source: PaymentSource;
  cadence: RecurringCadence;
  /** 1-31 for monthly, 0-6 (Sun-Sat) for weekly */
  dueDay: number;
  mode: RecurringMode;
  paused: boolean;
  /** Cycle identifier e.g. '2026-12' (monthly) or '2026-W51' (weekly) */
  lastDeductedCycle?: string | null;
  createdAt: number;
}

export interface LedgerState {
  balances: Balances;
  entries: LedgerEntry[];
  pinnedItems?: PinnedItem[];
  monthlyBudget?: number | null;
  buyingGoals?: BuyingGoal[];
  recurringItems?: RecurringItem[];
}

export interface ParsedNoteItem {
  item: string;
  amount: number;
  source: PaymentSource;
  type: EntryType;
  icon?: ItemIconKey;
  isOneOff?: boolean;
}

export interface TopItemSummary {
  name: string;
  total: number;
  icon?: ItemIconKey;
}

export interface SpendBySource {
  online: number;
  cash: number;
}

export interface CategorySummary {
  key: CategoryKey;
  label: string;
  icon: ItemIconKey;
  total: number;
  count: number;
  sharePct: number;
  entries: LedgerEntry[];
}

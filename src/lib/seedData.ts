import type { ItemIconKey, LedgerEntry, LedgerState, PaymentSource } from '../types/ledger';
import { shiftDateKey, toDateKey } from './format';

interface SeedItemTemplate {
  daysAgo: number;
  item: string;
  amount: number;
  source: PaymentSource;
  icon?: ItemIconKey;
  isOneOff?: boolean;
}

const SEED_TEMPLATE: SeedItemTemplate[] = [
  // Today (5 realistic Indian student items incl. 1 One-off)
  { daysAgo: 0, item: 'Chai', amount: 20, source: 'cash' },
  { daysAgo: 0, item: 'Local train', amount: 15, source: 'cash' },
  { daysAgo: 0, item: 'Lunch', amount: 180, source: 'online' },
  { daysAgo: 0, item: 'Auto', amount: 50, source: 'cash' },
  { daysAgo: 0, item: 'USB-C cable', amount: 349, source: 'online', icon: 'initial', isOneOff: true },

  // Recent days in current month
  { daysAgo: 1, item: 'Chai', amount: 20, source: 'cash' },
  { daysAgo: 1, item: 'Lunch', amount: 195, source: 'online' },
  { daysAgo: 1, item: 'Snacks', amount: 75, source: 'cash' },
  { daysAgo: 1, item: 'Xerox', amount: 35, source: 'cash' },

  { daysAgo: 2, item: 'Local train', amount: 20, source: 'cash' },
  { daysAgo: 2, item: 'Blinkit', amount: 540, source: 'online' },
  { daysAgo: 2, item: 'Dinner', amount: 320, source: 'online' },

  { daysAgo: 3, item: 'Auto', amount: 60, source: 'cash' },
  { daysAgo: 3, item: 'Lunch', amount: 160, source: 'online' },
  { daysAgo: 3, item: 'Xerox', amount: 45, source: 'cash' },

  { daysAgo: 5, item: 'Cold drink', amount: 40, source: 'cash' },
  { daysAgo: 5, item: 'Local train', amount: 20, source: 'cash' },
  { daysAgo: 5, item: 'Tripod', amount: 650, source: 'online', icon: 'initial', isOneOff: true },

  { daysAgo: 6, item: 'Friends outing', amount: 880, source: 'online' },
  { daysAgo: 6, item: 'Toto', amount: 30, source: 'cash' },

  { daysAgo: 7, item: 'Chai', amount: 20, source: 'cash' },
  { daysAgo: 7, item: 'Lunch', amount: 195, source: 'online' },
  { daysAgo: 7, item: 'Jio recharge', amount: 299, source: 'online' },

  { daysAgo: 9, item: 'Momos', amount: 120, source: 'online' },
  { daysAgo: 9, item: 'Haircut', amount: 180, source: 'cash' },
  { daysAgo: 9, item: 'Chai', amount: 20, source: 'cash' },

  { daysAgo: 10, item: 'Local train', amount: 30, source: 'online' },
  { daysAgo: 10, item: 'Notebook', amount: 140, source: 'cash' },
  { daysAgo: 10, item: 'Cycle stand', amount: 15, source: 'cash' },

  { daysAgo: 11, item: 'Dinner', amount: 480, source: 'online' },
  { daysAgo: 11, item: 'Petrol', amount: 320, source: 'online' },

  { daysAgo: 14, item: 'Blinkit', amount: 690, source: 'online' },
  { daysAgo: 14, item: 'Lunch', amount: 185, source: 'online' },
  { daysAgo: 14, item: 'Chai', amount: 20, source: 'cash' },

  { daysAgo: 18, item: 'Snacks', amount: 110, source: 'cash' },
  { daysAgo: 18, item: 'Auto', amount: 55, source: 'cash' },
  { daysAgo: 18, item: 'Dinner', amount: 440, source: 'online' },

  { daysAgo: 22, item: 'Lunch', amount: 210, source: 'online' },
  { daysAgo: 22, item: 'Auto', amount: 65, source: 'cash' },
  { daysAgo: 22, item: 'Cold coffee', amount: 160, source: 'online' },
];

export function createSeedLedger(referenceDate = new Date()): LedgerState {
  const todayKey = toDateKey(referenceDate);
  const baseTime = referenceDate.getTime();

  const entries: LedgerEntry[] = SEED_TEMPLATE.map((tpl, idx) => {
    const entry: LedgerEntry = {
      id: `seed-${idx + 1}`,
      item: tpl.item,
      amount: tpl.amount,
      source: tpl.source,
      type: 'spend',
      date: shiftDateKey(todayKey, -tpl.daysAgo),
      createdAt: baseTime - tpl.daysAgo * 86_400_000 - idx * 1000,
    };
    if (tpl.icon) entry.icon = tpl.icon;
    if (tpl.isOneOff) entry.isOneOff = true;
    return entry;
  });

  return {
    balances: {
      online: 18420,
      cash: 2350,
      groww: 146800,
    },
    entries,
  };
}

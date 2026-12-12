import type {
  CategoryKey,
  CategorySummary,
  ItemIconKey,
  LedgerEntry,
} from '../types/ledger';
import { isValidIconKey, matchItemIconKey } from './itemIcon';

export interface CategoryMeta {
  key: CategoryKey;
  label: string;
  icon: ItemIconKey;
}

export const CATEGORY_META: Record<CategoryKey, CategoryMeta> = {
  food: { key: 'food', label: 'Food & Chai', icon: 'chai' },
  commute: { key: 'commute', label: 'Commute', icon: 'train' },
  study: { key: 'study', label: 'Study', icon: 'study' },
  style: { key: 'style', label: 'Style & Grooming', icon: 'groom' },
  hangouts: { key: 'hangouts', label: 'Hangouts', icon: 'outing' },
  bills: { key: 'bills', label: 'Bills & Recharge', icon: 'recharge' },
  oneoffs: { key: 'oneoffs', label: 'One-offs', icon: 'initial' },
};

const ICON_TO_CATEGORY: Record<ItemIconKey, CategoryKey> = {
  chai: 'food',
  snacks: 'food',
  meal: 'food',
  drink: 'food',
  train: 'commute',
  auto: 'commute',
  cycle: 'commute',
  fuel: 'commute',
  xerox: 'study',
  study: 'study',
  style: 'style',
  groom: 'style',
  outing: 'hangouts',
  recharge: 'bills',
  initial: 'oneoffs',
};

export function categorizeEntry(
  entry: Pick<LedgerEntry, 'item' | 'icon' | 'isOneOff'>
): CategoryKey {
  if (entry.isOneOff) return 'oneoffs';
  const iconKey =
    entry.icon && isValidIconKey(entry.icon) ? entry.icon : matchItemIconKey(entry.item);
  return ICON_TO_CATEGORY[iconKey] ?? 'oneoffs';
}

export function computeCategoryBreakdown(entries: LedgerEntry[]): CategorySummary[] {
  const buckets = new Map<CategoryKey, { total: number; entries: LedgerEntry[] }>();
  let grandTotal = 0;

  for (const entry of entries) {
    if (entry.type !== 'spend') continue;
    const cat = categorizeEntry(entry);
    grandTotal += entry.amount;
    const existing = buckets.get(cat);
    if (existing) {
      existing.total += entry.amount;
      existing.entries.push(entry);
    } else {
      buckets.set(cat, { total: entry.amount, entries: [entry] });
    }
  }

  return Array.from(buckets.entries())
    .map(([key, bucket]) => {
      const meta = CATEGORY_META[key];
      const sortedEntries = [...bucket.entries].sort((a, b) => b.createdAt - a.createdAt);
      const total = Math.round(bucket.total * 100) / 100;
      const sharePct =
        grandTotal > 0 ? Math.round((total / grandTotal) * 1000) / 10 : 0;

      return {
        key,
        label: meta.label,
        icon: meta.icon,
        total,
        count: sortedEntries.length,
        sharePct,
        entries: sortedEntries,
      };
    })
    .sort((a, b) => b.total - a.total);
}

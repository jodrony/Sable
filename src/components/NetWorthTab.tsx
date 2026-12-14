import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronDown, Pencil, Plus, Trash2 } from 'lucide-react';
import { formatINR } from '../lib/format';
import { haptic } from '../lib/haptics';
import { TAB_SPRING, TAP_SPRING } from '../lib/motion';
import type {
  AccountKey,
  Balances,
  BuyingGoal,
  BuyingGoalPriority,
  CategoryKey,
  CategorySummary,
  LedgerEntry,
  TopItemSummary,
} from '../types/ledger';
import { AnimatedRupee } from './glass/AnimatedRupee';
import { GlassSegmented } from './glass/GlassSegmented';
import { ItemBadgeIcon } from './ItemBadgeIcon';

type BreakdownView = 'categories' | 'items';
type PriorityFilter = 'all' | BuyingGoalPriority;

const PRIORITY_FILTER_OPTIONS: { value: PriorityFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'essential', label: 'Essential' },
  { value: 'planned', label: 'Planned' },
  { value: 'wishlist', label: 'Wishlist' },
];

const PRIORITY_LABELS: Record<BuyingGoalPriority, string> = {
  essential: 'Essential',
  planned: 'Planned',
  wishlist: 'Wishlist',
};

interface NetWorthTabProps {
  spendable: number;
  netWorth: number;
  balances: Balances;
  topItems: TopItemSummary[];
  categoryBreakdown: CategorySummary[];
  buyingGoals?: BuyingGoal[];
  onAdjustAccount: (account: AccountKey) => void;
  onSelectEntry: (entry: LedgerEntry) => void;
  onAddGoal?: () => void;
  onEditGoal?: (goal: BuyingGoal) => void;
  onAdjustGoalSaved?: (goal: BuyingGoal) => void;
  onMarkGoalBought?: (goal: BuyingGoal) => void;
  onDeleteGoal?: (goalId: string) => void;
}

export function NetWorthTab({
  spendable,
  netWorth,
  balances,
  topItems,
  categoryBreakdown,
  buyingGoals = [],
  onAdjustAccount,
  onSelectEntry,
  onAddGoal,
  onEditGoal,
  onAdjustGoalSaved,
  onMarkGoalBought,
  onDeleteGoal,
}: NetWorthTabProps) {
  const [vaultRevealed, setVaultRevealed] = useState(false);
  const [[breakdownView, viewDirection], setBreakdownState] = useState<[BreakdownView, number]>([
    'categories',
    1,
  ]);
  const [expandedCategory, setExpandedCategory] = useState<CategoryKey | null>(null);
  const [showBoughtGoals, setShowBoughtGoals] = useState(false);
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('all');

  const activeGoals = buyingGoals.filter((g) => g.status === 'active');
  const filteredActiveGoals =
    priorityFilter === 'all'
      ? activeGoals
      : activeGoals.filter((g) => (g.priority ?? 'planned') === priorityFilter);
  const boughtGoals = buyingGoals.filter((g) => g.status === 'bought');

  const longPressTimerRef = useRef<number | null>(null);
  const didLongPressRef = useRef(false);

  const handleVaultPointerDown = () => {
    didLongPressRef.current = false;
    longPressTimerRef.current = window.setTimeout(() => {
      didLongPressRef.current = true;
      onAdjustAccount('groww');
    }, 550);
  };

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handleVaultClick = () => {
    if (didLongPressRef.current) {
      didLongPressRef.current = false;
      return;
    }
    setVaultRevealed((prev) => !prev);
  };

  const handleBreakdownChange = (next: BreakdownView) => {
    if (next === breakdownView) return;
    haptic('light');
    setBreakdownState([next, next === 'items' ? 1 : -1]);
  };

  const toggleCategory = (key: CategoryKey) => {
    setExpandedCategory((prev) => (prev === key ? null : key));
  };

  return (
    <section
      className="flex min-h-full w-full flex-col pt-[calc(var(--safe-top)+1.5rem)] pb-28"
      aria-label="Net Worth"
    >
      <div className="text-center">
        <p className="text-[14px] font-normal text-[#8E8E93]">Spendable</p>
        <h1 className="mt-2 text-[44px] font-semibold leading-none tracking-[-0.03em] text-[#F4F4F5]">
          <AnimatedRupee value={spendable} accentSymbol />
        </h1>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3.5">
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          transition={TAP_SPRING}
          onClick={() => onAdjustAccount('online')}
          aria-label={`Online balance ${formatINR(balances.online)}`}
          className="liquid-glass transform-gpu will-change-transform flex min-h-[92px] flex-col justify-between rounded-[20px] px-5 py-4 text-left transition-colors hover:border-white/[0.14] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        >
          <span className="flex items-center gap-2 text-[13px] font-medium text-[#8E8E93]">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#94A3B8]" />
            Online
          </span>
          <span className="text-[22px] font-semibold tracking-[-0.02em] text-[#F4F4F5]">
            <AnimatedRupee value={balances.online} />
          </span>
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          transition={TAP_SPRING}
          onClick={() => onAdjustAccount('cash')}
          aria-label={`Cash balance ${formatINR(balances.cash)}`}
          className="liquid-glass transform-gpu will-change-transform flex min-h-[92px] flex-col justify-between rounded-[20px] px-5 py-4 text-left transition-colors hover:border-white/[0.14] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        >
          <span className="flex items-center gap-2 text-[13px] font-medium text-[#8E8E93]">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#C2A878]" />
            Cash
          </span>
          <span className="text-[22px] font-semibold tracking-[-0.02em] text-[#F4F4F5]">
            <AnimatedRupee value={balances.cash} />
          </span>
        </motion.button>
      </div>

      <div className="mt-7" aria-label="Spending breakdown">
        <div className="mb-3 flex items-center justify-between gap-3 px-1">
          <h2 className="text-[14px] font-medium text-[#8E8E93]">
            {breakdownView === 'categories' ? 'Spending' : 'Most spent on'}
          </h2>
          <div className="w-[176px] shrink-0">
            <GlassSegmented<BreakdownView>
              options={[
                { value: 'categories', label: 'Categories' },
                { value: 'items', label: 'Items' },
              ]}
              value={breakdownView}
              onChange={handleBreakdownChange}
              layoutId="netWorthBreakdownToggle"
              ariaLabel="Breakdown view"
              size="sm"
            />
          </div>
        </div>

        <motion.div
          key={breakdownView}
          initial={{ opacity: 0, x: viewDirection > 0 ? 12 : -12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={TAB_SPRING}
          className="transform-gpu will-change-transform"
        >
          {breakdownView === 'categories' ? (
            <div className="obsidian-surface rounded-[20px] px-4 py-1">
              {categoryBreakdown.length > 0 ? (
                <div className="divide-y divide-white/[0.06]">
                  {categoryBreakdown.map((cat) => {
                    const isExpanded = expandedCategory === cat.key;
                    const barWidth = Math.max(cat.sharePct, 3);
                    return (
                      <div key={cat.key} className="py-1">
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.98 }}
                          transition={TAP_SPRING}
                          aria-expanded={isExpanded}
                          onClick={() => toggleCategory(cat.key)}
                          className="transform-gpu group flex w-full flex-col gap-2.5 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 rounded-2xl"
                        >
                          <div className="flex w-full items-center justify-between gap-3">
                            <span className="flex min-w-0 items-center gap-3">
                              <ItemBadgeIcon
                                icon={cat.icon}
                                isOneOff={cat.key === 'oneoffs'}
                                fallbackInitial={cat.key === 'oneoffs' ? '1×' : undefined}
                              />
                              <span className="flex min-w-0 items-baseline gap-2">
                                <span className="truncate text-[15px] text-[#F4F4F5]/90 transition-colors group-hover:text-[#F4F4F5]">
                                  {cat.label}
                                </span>
                                <span className="shrink-0 text-[12px] tabular-nums text-[#8E8E93]/70">
                                  {cat.count}
                                </span>
                              </span>
                            </span>

                            <span className="flex shrink-0 items-center gap-2">
                              <span className="text-[15px] font-medium tabular-nums text-[#F4F4F5]">
                                {formatINR(cat.total)}
                              </span>
                              <ChevronDown
                                aria-hidden="true"
                                className={`h-3.5 w-3.5 text-[#8E8E93]/70 transition-transform duration-200 ${
                                  isExpanded ? 'rotate-180 text-[#F4F4F5]/80' : ''
                                }`}
                              />
                            </span>
                          </div>

                          {/* Razor-thin 2px progress hairline */}
                          <div
                            aria-hidden="true"
                            className="h-[2px] w-full overflow-hidden rounded-full bg-white/[0.06]"
                          >
                            <div
                              className="h-full rounded-full bg-[var(--accent)]/60 transition-[width] duration-300 ease-out"
                              style={{ width: `${barWidth}%` }}
                            />
                          </div>
                        </motion.button>

                        <AnimatePresence initial={false}>
                          {isExpanded && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: 'auto', opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={TAB_SPRING}
                              className="overflow-hidden"
                            >
                              <div className="mb-2 ml-11 divide-y divide-white/[0.05] border-l border-white/[0.08] pl-3">
                                {cat.entries.map((entry) => {
                                  const isOnline = entry.source === 'online';
                                  return (
                                    <motion.button
                                      key={entry.id}
                                      type="button"
                                      whileTap={{ scale: 0.97 }}
                                      transition={TAP_SPRING}
                                      onClick={() => onSelectEntry(entry)}
                                      aria-label={`${entry.item}, ${formatINR(entry.amount)}, ${isOnline ? 'Online' : 'Cash'}`}
                                      className="transform-gpu flex min-h-[42px] w-full items-center justify-between py-2 text-left transition-colors hover:text-[#F4F4F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 rounded-xl"
                                    >
                                      <span className="flex min-w-0 items-center gap-2 pr-3">
                                        <ItemBadgeIcon
                                          name={entry.item}
                                          icon={entry.icon}
                                          isOneOff={entry.isOneOff}
                                          size="sm"
                                        />
                                        <span className="truncate text-[14px] text-[#F4F4F5]/80">
                                          {entry.item}
                                        </span>
                                      </span>
                                      <span className="flex shrink-0 items-center gap-2">
                                        <span className="text-[14px] font-medium tabular-nums text-[#F4F4F5]/88">
                                          {formatINR(entry.amount)}
                                        </span>
                                        <span
                                          aria-hidden="true"
                                          className={`h-1.5 w-1.5 rounded-full ${
                                            isOnline ? 'bg-[#94A3B8]' : 'bg-[#C2A878]'
                                          }`}
                                        />
                                      </span>
                                    </motion.button>
                                  );
                                })}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="py-6 text-center text-[14px] text-[#8E8E93]/70">No spend</p>
              )}
            </div>
          ) : (
            <div className="obsidian-surface rounded-[20px] px-4">
              {topItems.length > 0 ? (
                <div className="divide-y divide-white/[0.06]">
                  {topItems.map((item) => (
                    <div
                      key={item.name}
                      className="flex min-h-[52px] items-center justify-between py-2.5"
                    >
                      <span className="flex min-w-0 items-center gap-3 pr-4">
                        <ItemBadgeIcon name={item.name} icon={item.icon} />
                        <span className="truncate text-[15px] text-[#F4F4F5]/88">
                          {item.name}
                        </span>
                      </span>
                      <span className="shrink-0 text-[15px] font-medium tabular-nums text-[#F4F4F5]">
                        {formatINR(item.total)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="py-6 text-center text-[14px] text-[#8E8E93]/70">No spend</p>
              )}
            </div>
          )}
        </motion.div>
      </div>

      <div className="mt-7 flex flex-col items-center">
        <div className="liquid-glass-subtle transform-gpu inline-flex items-center gap-1 rounded-full pl-4 pr-1.5 py-1">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            transition={TAP_SPRING}
            onPointerDown={handleVaultPointerDown}
            onPointerUp={clearLongPress}
            onPointerLeave={clearLongPress}
            onPointerCancel={clearLongPress}
            onClick={handleVaultClick}
            aria-expanded={vaultRevealed}
            aria-label={
              vaultRevealed
                ? `Hide Groww vault, ${formatINR(balances.groww)}`
                : 'Reveal Groww vault'
            }
            className="flex min-h-[36px] items-center gap-2.5 pr-1 text-[13px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded-full"
          >
            <span className="text-[#8E8E93]">Groww</span>
            <span
              className={`font-medium tabular-nums transition-all duration-300 ${
                vaultRevealed
                  ? 'text-[#F4F4F5]/90 blur-0'
                  : 'select-none text-[#8E8E93] blur-[7px]'
              }`}
            >
              {formatINR(balances.groww)}
            </span>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            transition={TAP_SPRING}
            onClick={() => onAdjustAccount('groww')}
            aria-label="Edit Groww balance"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#8E8E93] transition-colors hover:bg-white/[0.08] hover:text-[#F4F4F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          >
            <Pencil className="h-3.5 w-3.5" />
          </motion.button>
        </div>

        <AnimatePresence>
          {vaultRevealed && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={TAB_SPRING}
              className="transform-gpu mt-3 flex items-center gap-2 text-[13px]"
            >
              <span className="text-[#8E8E93]">Net worth</span>
              <span className="font-medium tabular-nums text-[#F4F4F5]/85">
                {formatINR(netWorth)}
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Buying Goals section */}
      {onAddGoal && (
        <div className="mt-7" aria-label="Buying goals">
          <div className="mb-3 flex items-center justify-between px-1">
            <h2 className="text-[14px] font-medium text-[#8E8E93]">Buying Goals</h2>
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              transition={TAP_SPRING}
              onClick={() => {
                haptic('light');
                onAddGoal();
              }}
              className="liquid-glass-subtle transform-gpu inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[12px] font-medium text-[#F4F4F5]/90 transition-colors hover:border-white/[0.16] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
            >
              <Plus aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Add goal</span>
            </motion.button>
          </div>

          <div
            role="tablist"
            aria-label="Filter buying goals by priority"
            className="no-scrollbar mb-3 -mx-1 flex items-center gap-1.5 overflow-x-auto px-1"
          >
            {PRIORITY_FILTER_OPTIONS.map((opt) => {
              const active = priorityFilter === opt.value;
              return (
                <motion.button
                  key={opt.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  whileTap={{ scale: 0.95 }}
                  transition={TAP_SPRING}
                  onClick={() => {
                    haptic('light');
                    setPriorityFilter(opt.value);
                  }}
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--accent-surface)',
                          borderColor: 'var(--accent-border)',
                          color: 'var(--accent)',
                        }
                      : undefined
                  }
                  className={`transform-gpu shrink-0 rounded-full border px-3 py-1 text-[12px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                    active
                      ? ''
                      : 'border-white/[0.08] bg-white/[0.03] text-[#8E8E93] hover:text-[#F4F4F5]'
                  }`}
                >
                  {opt.label}
                </motion.button>
              );
            })}
          </div>

          {filteredActiveGoals.length > 0 ? (
            <div className="flex flex-col gap-2.5">
              {filteredActiveGoals.map((goal) => {
                const pct = Math.min(
                  100,
                  Math.round((goal.savedAmount / goal.targetAmount) * 100)
                );
                const remaining = Math.max(0, goal.targetAmount - goal.savedAmount);
                const isReady = goal.savedAmount >= goal.targetAmount || spendable >= remaining;
                const goalPriority: BuyingGoalPriority = goal.priority ?? 'planned';

                return (
                  <div
                    key={goal.id}
                    className="obsidian-surface flex flex-col gap-2.5 rounded-[20px] px-4 py-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-[15px] font-medium text-[#F4F4F5]/92">
                            {goal.title}
                          </span>
                          <span
                            className={`rounded-full border px-2 py-[2px] text-[10px] font-medium leading-none goal-badge-${goalPriority}`}
                          >
                            {PRIORITY_LABELS[goalPriority]}
                          </span>
                          {isReady && (
                            <span
                              style={{
                                borderColor: 'var(--accent-border)',
                                backgroundColor: 'var(--accent-surface)',
                                color: 'var(--accent)',
                              }}
                              className="rounded-full border px-2 py-[2px] text-[10.5px] font-medium leading-none"
                            >
                              Ready to buy
                            </span>
                          )}
                        </div>
                        {goal.note && (
                          <p className="mt-0.5 truncate text-[12px] text-[#8E8E93]">
                            {goal.note}
                          </p>
                        )}
                      </div>

                      <span className="shrink-0 text-[15px] font-semibold tabular-nums text-[#F4F4F5]">
                        {formatINR(goal.targetAmount)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[12px] tabular-nums text-[#8E8E93]">
                      <span>Saved {formatINR(goal.savedAmount)}</span>
                      <span>{pct}%</span>
                    </div>

                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                      <div
                        className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-300 ease-out"
                        style={{ width: `${Math.max(pct, goal.savedAmount > 0 ? 3 : 0)}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            haptic('light');
                            onAdjustGoalSaved?.(goal);
                          }}
                          className="rounded-full border border-white/[0.08] bg-white/[0.04] px-3 py-1 text-[11.5px] font-medium text-[#F4F4F5]/85 transition-colors hover:bg-white/[0.09]"
                        >
                          + Save / Update
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            haptic('light');
                            onMarkGoalBought?.(goal);
                          }}
                          className="inline-flex items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.04] px-3 py-1 text-[11.5px] font-medium text-[#8E8E93] transition-colors hover:bg-white/[0.09] hover:text-[#F4F4F5]"
                        >
                          <Check aria-hidden="true" className="h-3 w-3" />
                          <span>Mark as bought</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          haptic('light');
                          onEditGoal?.(goal);
                        }}
                        aria-label={`Edit ${goal.title}`}
                        className="flex h-7 w-7 items-center justify-center rounded-full text-[#8E8E93]/75 transition-colors hover:bg-white/[0.06] hover:text-[#F4F4F5]"
                      >
                        <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="obsidian-surface rounded-[20px] px-4 py-5 text-center">
              <p className="text-[13px] text-[#8E8E93]/75">
                {activeGoals.length > 0 && priorityFilter !== 'all'
                  ? `No ${PRIORITY_LABELS[priorityFilter].toLowerCase()} goals yet.`
                  : 'No active buying goals yet.'}
              </p>
            </div>
          )}

          {boughtGoals.length > 0 && (
            <div className="mt-3">
              <button
                type="button"
                onClick={() => {
                  haptic('light');
                  setShowBoughtGoals((prev) => !prev);
                }}
                className="flex w-full items-center justify-between rounded-2xl px-2 py-1.5 text-[12.5px] font-medium text-[#8E8E93] transition-colors hover:text-[#F4F4F5]"
              >
                <span>Bought ({boughtGoals.length})</span>
                <ChevronDown
                  aria-hidden="true"
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    showBoughtGoals ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <AnimatePresence initial={false}>
                {showBoughtGoals && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={TAB_SPRING}
                    className="overflow-hidden"
                  >
                    <div className="obsidian-surface mt-1.5 divide-y divide-white/[0.06] rounded-[20px] px-4 py-1">
                      {boughtGoals.map((goal) => (
                        <div
                          key={goal.id}
                          className="flex min-h-[46px] items-center justify-between gap-3 py-2"
                        >
                          <div className="min-w-0">
                            <span className="block truncate text-[13.5px] text-[#8E8E93] line-through">
                              {goal.title}
                            </span>
                          </div>
                          <div className="flex shrink-0 items-center gap-2.5">
                            <span className="text-[13.5px] tabular-nums text-[#8E8E93]">
                              {formatINR(goal.targetAmount)}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                haptic('light');
                                onDeleteGoal?.(goal.id);
                              }}
                              aria-label={`Delete ${goal.title}`}
                              className="flex h-7 w-7 items-center justify-center rounded-full text-[#8E8E93]/60 transition-colors hover:bg-rose-500/15 hover:text-rose-300"
                            >
                              <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

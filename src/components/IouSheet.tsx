import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronDown, HandCoins, Plus, Trash2, X } from 'lucide-react';
import { formatINR } from '../lib/format';
import { TAB_SPRING, TAP_SPRING } from '../lib/motion';
import {
  hapticCaution,
  hapticSnap,
  hapticSuccess,
  hapticTick,
} from '../utils/haptics';
import type { IouDirection, IouItem, PaymentSource } from '../types/ledger';
import { GlassSegmented } from './glass/GlassSegmented';
import { GlassSheet } from './glass/GlassSheet';

interface IouSheetProps {
  open: boolean;
  ious: IouItem[];
  onClose: () => void;
  onAdd: (input: {
    person: string;
    amount: number;
    direction: IouDirection;
    source: PaymentSource;
    note?: string;
    updateBalanceNow: boolean;
  }) => void;
  onSettle: (iou: IouItem, settleSource: PaymentSource) => void;
  onDelete: (iou: IouItem) => void;
}

export function IouSheet({
  open,
  ious,
  onClose,
  onAdd,
  onSettle,
  onDelete,
}: IouSheetProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [direction, setDirection] = useState<IouDirection>('lent');
  const [person, setPerson] = useState('');
  const [amountText, setAmountText] = useState('');
  const [source, setSource] = useState<PaymentSource>('online');
  const [note, setNote] = useState('');
  const [updateBalanceNow, setUpdateBalanceNow] = useState(true);
  const [settleSourceMap, setSettleSourceMap] = useState<Record<string, PaymentSource>>({});
  const [showSettled, setShowSettled] = useState(false);

  useEffect(() => {
    if (!open) {
      setFormOpen(false);
      setDirection('lent');
      setPerson('');
      setAmountText('');
      setSource('online');
      setNote('');
      setUpdateBalanceNow(true);
      setSettleSourceMap({});
      setShowSettled(false);
    }
  }, [open]);

  const { openItems, settledItems, owedToYouTotal, youOweTotal } = useMemo(() => {
    const openList: IouItem[] = [];
    const settledList: IouItem[] = [];
    let lentSum = 0;
    let borrowedSum = 0;

    for (const item of ious) {
      if (item.settled) {
        settledList.push(item);
      } else {
        openList.push(item);
        if (item.direction === 'lent') lentSum += item.amount;
        else borrowedSum += item.amount;
      }
    }

    return {
      openItems: openList,
      settledItems: settledList,
      owedToYouTotal: Math.round(lentSum * 100) / 100,
      youOweTotal: Math.round(borrowedSum * 100) / 100,
    };
  }, [ious]);

  const cleanPerson = person.trim();
  const parsedAmount = parseFloat(amountText);
  const canSubmit =
    cleanPerson.length > 0 && Number.isFinite(parsedAmount) && parsedAmount > 0;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit) {
      hapticCaution();
      return;
    }
    hapticSuccess();
    onAdd({
      person: cleanPerson,
      amount: Math.round(parsedAmount * 100) / 100,
      direction,
      source,
      note: note.trim() || undefined,
      updateBalanceNow,
    });
    setFormOpen(false);
    setPerson('');
    setAmountText('');
    setNote('');
  };

  const formatCreatedDate = (ts: number) =>
    new Date(ts).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
    });

  return (
    <GlassSheet open={open} onClose={onClose} ariaLabel="Lent and Borrowed">
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3 px-1">
          <div className="flex items-center gap-2.5">
            <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-[#F4F4F5]">
              Lent & Borrowed
            </h2>
            {openItems.length > 0 && (
              <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium tabular-nums text-[#8E8E93]">
                {openItems.length} open
              </span>
            )}
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            transition={TAP_SPRING}
            onClick={() => {
              hapticSnap();
              setFormOpen((prev) => !prev);
            }}
            className="liquid-glass-subtle transform-gpu inline-flex min-h-[34px] items-center gap-1 rounded-full px-3 text-[12.5px] font-medium text-[#F4F4F5]/90 transition-colors hover:border-white/[0.16] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          >
            {formOpen ? (
              <>
                <X aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Close</span>
              </>
            ) : (
              <>
                <Plus aria-hidden="true" className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span>Add IOU</span>
              </>
            )}
          </motion.button>
        </div>

        {/* Summary strip */}
        <div className="obsidian-surface grid grid-cols-2 divide-x divide-white/[0.08] rounded-[20px] px-2 py-3 tabular-nums">
          <div className="px-3 text-center">
            <p className="text-[11.5px] text-[#8E8E93]">Owed to you</p>
            <p className="mt-1 text-[17px] font-semibold text-emerald-400">
              {formatINR(owedToYouTotal)}
            </p>
          </div>
          <div className="px-3 text-center">
            <p className="text-[11.5px] text-[#8E8E93]">You owe</p>
            <p className="mt-1 text-[17px] font-semibold text-rose-300">
              {formatINR(youOweTotal)}
            </p>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {formOpen && (
            <motion.form
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={TAB_SPRING}
              onSubmit={handleSubmit}
              className="overflow-hidden"
            >
              <div className="obsidian-surface flex flex-col gap-3 rounded-[20px] p-4">
                <GlassSegmented<IouDirection>
                  ariaLabel="IOU direction"
                  layoutId="iouDirectionPill"
                  size="sm"
                  value={direction}
                  onChange={(next) => {
                    hapticSnap();
                    setDirection(next);
                  }}
                  options={[
                    { value: 'lent', label: 'I Lent' },
                    { value: 'borrowed', label: 'I Borrowed' },
                  ]}
                />

                <div className="grid grid-cols-5 gap-2">
                  <input
                    type="text"
                    value={person}
                    onChange={(e) => setPerson(e.target.value)}
                    placeholder="Friend's name"
                    aria-label="Person name"
                    className="col-span-3 min-h-[42px] rounded-xl border border-white/[0.1] bg-white/[0.04] px-3 text-[14px] text-[#F4F4F5] placeholder:text-[#8E8E93]/55 focus:outline-none"
                  />
                  <input
                    type="number"
                    inputMode="decimal"
                    min="1"
                    step="any"
                    value={amountText}
                    onChange={(e) => setAmountText(e.target.value)}
                    placeholder="₹ Amount"
                    aria-label="IOU amount"
                    className="col-span-2 min-h-[42px] rounded-xl border border-white/[0.1] bg-white/[0.04] px-3 text-[14px] tabular-nums text-[#F4F4F5] placeholder:text-[#8E8E93]/55 focus:outline-none"
                  />
                </div>

                <GlassSegmented<PaymentSource>
                  ariaLabel="Payment source"
                  layoutId="iouSourcePill"
                  size="sm"
                  value={source}
                  onChange={(next) => {
                    hapticSnap();
                    setSource(next);
                  }}
                  options={[
                    { value: 'online', label: 'Online' },
                    { value: 'cash', label: 'Cash' },
                  ]}
                />

                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Optional note (e.g. Lunch split)"
                  aria-label="IOU note"
                  className="min-h-[40px] w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 text-[13px] text-[#F4F4F5] placeholder:text-[#8E8E93]/50 focus:outline-none"
                />

                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5">
                  <div className="min-w-0">
                    <span className="block text-[12.5px] font-medium text-[#F4F4F5]/90">
                      Update my balance now
                    </span>
                    <span className="block text-[11px] text-[#8E8E93]">
                      {updateBalanceNow
                        ? direction === 'lent'
                          ? `Deducts from ${source === 'online' ? 'Online' : 'Cash'}`
                          : `Adds to ${source === 'online' ? 'Online' : 'Cash'}`
                        : 'Record only without changing current balance'}
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={updateBalanceNow}
                    onChange={(e) => {
                      hapticTick();
                      setUpdateBalanceNow(e.target.checked);
                    }}
                    className="h-4 w-4 shrink-0 accent-[var(--accent)]"
                  />
                </label>

                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.97 }}
                  transition={TAP_SPRING}
                  className="accent-btn transform-gpu min-h-[42px] w-full rounded-full text-[13.5px] font-semibold"
                >
                  Save IOU
                </motion.button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>

        {openItems.length > 0 ? (
          <div className="flex flex-col gap-2.5">
            {openItems.map((item) => {
              const chosenSource = settleSourceMap[item.id] ?? item.source;
              const isLent = item.direction === 'lent';

              return (
                <div
                  key={item.id}
                  className="obsidian-surface rounded-[20px] px-4 py-3.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-[15px] font-medium text-[#F4F4F5]">
                          {item.person}
                        </span>
                        <span
                          className={`shrink-0 rounded-full border px-1.5 py-[1px] text-[10px] font-semibold ${
                            isLent
                              ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-400'
                              : 'border-rose-400/30 bg-rose-500/10 text-rose-300'
                          }`}
                        >
                          {isLent ? 'Lent' : 'Borrowed'}
                        </span>
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11.5px] text-[#8E8E93]">
                        <span>{formatCreatedDate(item.createdAt)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.source === 'online' ? 'Online' : 'Cash'}</span>
                        {item.note && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="max-w-[160px] truncate">{item.note}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <p
                      className={`shrink-0 text-[15.5px] font-semibold tabular-nums ${
                        isLent ? 'text-emerald-400' : 'text-rose-300'
                      }`}
                    >
                      {formatINR(item.amount)}
                    </p>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5">
                    <div className="flex items-center gap-1.5">
                      <div className="inline-flex rounded-full border border-white/[0.08] bg-white/[0.03] p-0.5 text-[11px]">
                        {(['online', 'cash'] as const).map((src) => {
                          const active = chosenSource === src;
                          return (
                            <button
                              key={src}
                              type="button"
                              onClick={() => {
                                hapticTick();
                                setSettleSourceMap((prev) => ({ ...prev, [item.id]: src }));
                              }}
                              className={`rounded-full px-2 py-0.5 font-medium transition-colors ${
                                active
                                  ? 'bg-[var(--accent-surface)] text-[var(--accent)]'
                                  : 'text-[#8E8E93] hover:text-[#F4F4F5]'
                              }`}
                            >
                              {src === 'online' ? 'Online' : 'Cash'}
                            </button>
                          );
                        })}
                      </div>

                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.95 }}
                        transition={TAP_SPRING}
                        onClick={() => {
                          hapticSuccess();
                          onSettle(item, chosenSource);
                        }}
                        className="accent-btn transform-gpu inline-flex min-h-[30px] items-center gap-1 rounded-full px-3 text-[12px] font-semibold"
                      >
                        <Check aria-hidden="true" className="h-3 w-3" />
                        <span>Settled</span>
                      </motion.button>
                    </div>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.92 }}
                      transition={TAP_SPRING}
                      onClick={() => {
                        hapticCaution();
                        onDelete(item);
                      }}
                      aria-label={`Delete IOU for ${item.person}`}
                      className="transform-gpu flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.04] text-rose-300/80 transition-colors hover:border-rose-400/30 hover:bg-rose-500/[0.1]"
                    >
                      <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                    </motion.button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="obsidian-surface flex flex-col items-center justify-center rounded-[20px] px-5 py-7 text-center">
            <HandCoins aria-hidden="true" className="mb-2 h-5 w-5 text-[#8E8E93]/75" />
            <p className="text-[14px] font-medium text-[#F4F4F5]/85">No open IOUs</p>
            <p className="mt-1 text-[12px] text-[#8E8E93]">
              Keep track of money lent or borrowed with friends.
            </p>
          </div>
        )}

        {settledItems.length > 0 && (
          <div>
            <button
              type="button"
              onClick={() => {
                hapticTick();
                setShowSettled((prev) => !prev);
              }}
              className="flex w-full items-center justify-between rounded-2xl px-2 py-1.5 text-[12.5px] font-medium text-[#8E8E93] transition-colors hover:text-[#F4F4F5]"
            >
              <span>Settled ({settledItems.length})</span>
              <ChevronDown
                aria-hidden="true"
                className={`h-3.5 w-3.5 transition-transform duration-200 ${
                  showSettled ? 'rotate-180' : ''
                }`}
              />
            </button>

            <AnimatePresence initial={false}>
              {showSettled && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={TAB_SPRING}
                  className="overflow-hidden"
                >
                  <div className="obsidian-surface mt-1.5 divide-y divide-white/[0.06] rounded-[20px] px-4 py-1">
                    {settledItems.map((item) => (
                      <div
                        key={item.id}
                        className="flex min-h-[48px] items-center justify-between gap-3 py-2"
                      >
                        <div className="min-w-0">
                          <span className="block truncate text-[13.5px] text-[#8E8E93] line-through">
                            {item.person} · {item.direction === 'lent' ? 'Lent' : 'Borrowed'}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="text-[13.5px] tabular-nums text-[#8E8E93]">
                            {formatINR(item.amount)}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              hapticCaution();
                              onDelete(item);
                            }}
                            aria-label={`Delete settled IOU for ${item.person}`}
                            className="flex h-7 w-7 items-center justify-center rounded-full text-[#8E8E93]/65 transition-colors hover:bg-rose-500/15 hover:text-rose-300"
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
    </GlassSheet>
  );
}

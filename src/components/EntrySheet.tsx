import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { formatINR } from '../lib/format';
import { resolveItemIconKey, type ItemIconKey } from '../lib/itemIcon';
import { computeProjectedBalance } from '../lib/ledgerMath';
import { modeSlideVariants, TAB_SPRING, TAP_SPRING } from '../lib/motion';
import { extractManualDraft, parseNote, parseNoteAsync } from '../lib/parseNote';
import { hapticCaution, hapticSnap, hapticSuccess, hapticTick } from '../utils/haptics';
import type { Balances, EntryType, ParsedNoteItem, PaymentSource } from '../types/ledger';
import { GlassSegmented } from './glass/GlassSegmented';
import { GlassSheet } from './glass/GlassSheet';
import { IconPickerRow } from './IconPickerRow';
import { ItemBadgeIcon } from './ItemBadgeIcon';

type EntryMode = 'manual' | 'auto';

interface EntrySheetProps {
  open: boolean;
  balances: Balances;
  initialDraft?: {
    item: string;
    source: PaymentSource;
    type: EntryType;
  } | null;
  onClose: () => void;
  onAddManual: (entry: {
    amount: number;
    type: EntryType;
    source: PaymentSource;
    item: string;
    icon?: ItemIconKey;
    isOneOff?: boolean;
  }) => void;
  onAddParsed: (items: ParsedNoteItem[]) => void;
}

export function EntrySheet({
  open,
  balances,
  initialDraft = null,
  onClose,
  onAddManual,
  onAddParsed,
}: EntrySheetProps) {
  const [[mode, modeDirection], setModeState] = useState<[EntryMode, number]>(['manual', 1]);

  // Manual state
  const [amountText, setAmountText] = useState('');
  const [entryType, setEntryType] = useState<EntryType>('spend');
  const [source, setSource] = useState<PaymentSource>('online');
  const [itemName, setItemName] = useState('');
  const [selectedIcon, setSelectedIcon] = useState<ItemIconKey | undefined>(undefined);
  const [isOneOff, setIsOneOff] = useState(false);

  // Auto parser state
  const [noteText, setNoteText] = useState('');
  const [aiParsedItems, setAiParsedItems] = useState<ParsedNoteItem[] | null>(null);
  const [isAiParsing, setIsAiParsing] = useState(false);
  const [aiMessage, setAiMessage] = useState<string | null>(null);
  const [aiConnectionIssue, setAiConnectionIssue] = useState(false);
  const [sourceOverrides, setSourceOverrides] = useState<Record<number, PaymentSource>>({});

  // Smooth height interpolation measurement
  const [measuredHeight, setMeasuredHeight] = useState<number | 'auto'>('auto');
  const activePanelRef = useRef<HTMLFormElement | null>(null);

  const amountInputRef = useRef<HTMLInputElement>(null);
  const noteInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setAmountText('');
    setEntryType(initialDraft?.type ?? 'spend');
    setSource(initialDraft?.source ?? 'online');
    setItemName(initialDraft?.item ?? '');
    if (initialDraft) {
      setModeState(['manual', -1]);
    }
    setSelectedIcon(undefined);
    setIsOneOff(false);
    setNoteText('');
    setAiParsedItems(null);
    setIsAiParsing(false);
    setAiMessage(null);
    setAiConnectionIssue(false);
    setSourceOverrides({});
    setMeasuredHeight('auto');
  }, [open, initialDraft]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      if (mode === 'manual') {
        amountInputRef.current?.focus();
      } else {
        noteInputRef.current?.focus();
      }
    }, 110);
    return () => window.clearTimeout(timer);
  }, [open, mode]);

  useEffect(() => {
    if (!open || mode !== 'auto') return;
    const trimmed = noteText.trim();
    if (!trimmed) {
      setAiParsedItems(null);
      setIsAiParsing(false);
      setAiMessage(null);
      setAiConnectionIssue(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsAiParsing(true);
      setAiMessage(null);
      setAiConnectionIssue(false);
      try {
        const result = await parseNoteAsync(trimmed, controller.signal);
        if (!controller.signal.aborted) {
          setAiParsedItems(result.source === 'gemini' ? result.items : null);
          setAiMessage(result.error ?? null);
          setAiConnectionIssue(Boolean(result.connectionIssue));
        }
      } catch (err) {
        if (!controller.signal.aborted && !(err instanceof DOMException && err.name === 'AbortError')) {
          setAiParsedItems(null);
          setAiMessage("Connection slow — couldn't auto-parse");
          setAiConnectionIssue(true);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsAiParsing(false);
        }
      }
    }, 420);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, mode, noteText]);

  const parsedItems = useMemo(() => {
    const raw = aiParsedItems ?? parseNote(noteText);
    return raw.map((entry, idx) => ({
      ...entry,
      source: sourceOverrides[idx] ?? entry.source,
    }));
  }, [aiParsedItems, noteText, sourceOverrides]);

  const resolvedManualIcon = useMemo(
    () => resolveItemIconKey(itemName, selectedIcon, isOneOff),
    [itemName, selectedIcon, isOneOff]
  );

  const numericAmount = parseFloat(amountText);
  const canSubmitManual = Number.isFinite(numericAmount) && numericAmount > 0;
  const canSubmitAuto = parsedItems.length > 0;

  const projectedBalance = useMemo(
    () => computeProjectedBalance(balances, source, entryType, canSubmitManual ? numericAmount : 0),
    [balances, source, entryType, canSubmitManual, numericAmount]
  );

  useEffect(() => {
    if (!open) return;
    const el = activePanelRef.current;
    if (!el) return;

    const updateHeight = () => {
      const next = el.offsetHeight;
      if (next > 0) setMeasuredHeight(next);
    };

    updateHeight();

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(updateHeight);
    observer.observe(el);
    return () => observer.disconnect();
  }, [open, mode, parsedItems.length, entryType, canSubmitManual, aiMessage, aiConnectionIssue, isAiParsing]);

  const handleSwitchToManualFromAuto = () => {
    const draft = extractManualDraft(noteText);
    if (draft.amountText) {
      setAmountText(draft.amountText);
    }
    if (draft.itemName) {
      setItemName(draft.itemName);
    }
    if (draft.source) {
      setSource(draft.source);
    }
    handleModeChange('manual');
  };

  const handleModeChange = (nextMode: EntryMode) => {
    if (nextMode === mode) return;
    hapticSnap();
    setModeState([nextMode, nextMode === 'auto' ? 1 : -1]);
  };

  const handleManualSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmitManual) {
      hapticCaution();
      amountInputRef.current?.focus();
      return;
    }
    hapticSuccess();
    onAddManual({
      amount: numericAmount,
      type: entryType,
      source,
      item: itemName.trim() || (entryType === 'spend' ? 'Expense' : 'Added'),
      icon: entryType === 'spend' ? selectedIcon : undefined,
      isOneOff: entryType === 'spend' ? isOneOff : undefined,
    });
    onClose();
  };

  const handleAutoSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmitAuto) {
      hapticCaution();
      noteInputRef.current?.focus();
      return;
    }
    hapticSuccess();
    onAddParsed(parsedItems);
    onClose();
  };

  const toggleParsedSource = (index: number, current: PaymentSource) => {
    hapticSnap();
    setSourceOverrides((prev) => ({
      ...prev,
      [index]: current === 'online' ? 'cash' : 'online',
    }));
  };

  return (
    <GlassSheet open={open} onClose={onClose} ariaLabel="New entry">
      <div className="mb-5">
        <GlassSegmented<EntryMode>
          options={[
            { value: 'manual', label: 'Manual' },
            { value: 'auto', label: 'Auto' },
          ]}
          value={mode}
          onChange={handleModeChange}
          layoutId="entryModeToggle"
          ariaLabel="Entry mode"
        />
      </div>

      <motion.div
        animate={{ height: measuredHeight }}
        transition={TAB_SPRING}
        className="relative overflow-hidden"
      >
        <AnimatePresence mode="popLayout" initial={false} custom={modeDirection}>
          {mode === 'manual' ? (
            <motion.form
              key="manual-form"
              ref={activePanelRef}
              custom={modeDirection}
              variants={modeSlideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={TAB_SPRING}
              onSubmit={handleManualSubmit}
              className="transform-gpu will-change-transform flex w-full flex-col gap-3.5"
            >
              <div className="flex flex-col items-center py-2.5">
                <label className="flex cursor-text items-baseline justify-center gap-1">
                  <span className="text-[32px] font-medium text-[#8E8E93]">₹</span>
                  <input
                    ref={amountInputRef}
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0"
                    value={amountText}
                    onChange={(e) => setAmountText(e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.key >= '0' && e.key <= '9') || e.key === '.' || e.key === 'Backspace') {
                        hapticTick();
                      }
                    }}
                    placeholder="0"
                    aria-label="Amount in Rupees"
                    style={{ width: `${Math.min(Math.max((amountText || '0').length, 1) + 0.5, 9)}ch` }}
                    className="bg-transparent text-left text-[46px] font-semibold leading-none tracking-[-0.03em] text-[#F4F4F5] tabular-nums placeholder:text-white/22 focus:outline-none"
                  />
                </label>

                <div className="mt-2 h-4 flex items-center justify-center">
                  <AnimatePresence>
                    {canSubmitManual && (
                      <motion.p
                        key="live-balance-preview"
                        initial={{ opacity: 0, y: -3 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -2 }}
                        transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                        aria-live="polite"
                        className="flex items-center gap-1.5 text-[12.5px] font-normal text-[#8E8E93] tabular-nums"
                      >
                        <span
                          aria-hidden="true"
                          className={`h-1.5 w-1.5 rounded-full ${
                            source === 'online' ? 'bg-[#94A3B8]' : 'bg-[#C2A878]'
                          }`}
                        />
                        <span>{source === 'online' ? 'Online' : 'Cash'}</span>
                        <span>{formatINR(projectedBalance.current)}</span>
                        <span aria-hidden="true" className="text-[#8E8E93]/60">→</span>
                        <span className="font-medium text-[#F4F4F5]/85">
                          {formatINR(projectedBalance.next)}
                        </span>
                      </motion.p>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <GlassSegmented<EntryType>
                  options={[
                    { value: 'spend', label: 'Spend' },
                    { value: 'add', label: 'Add' },
                  ]}
                  value={entryType}
                  onChange={(next) => {
                    hapticSnap();
                    setEntryType(next);
                  }}
                  layoutId="manualEntryType"
                  ariaLabel="Transaction type"
                  size="sm"
                />
                <GlassSegmented<PaymentSource>
                  options={[
                    { value: 'online', label: 'Online' },
                    { value: 'cash', label: 'Cash' },
                  ]}
                  value={source}
                  onChange={(next) => {
                    hapticSnap();
                    setSource(next);
                  }}
                  layoutId="manualSource"
                  ariaLabel="Payment source"
                  size="sm"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder="Item"
                  aria-label="Item name"
                  className="min-h-[48px] min-w-0 flex-1 rounded-2xl border border-white/[0.09] bg-[#101012] px-4 text-[15px] text-[#F4F4F5] placeholder:text-[#8E8E93]/60 focus:border-white/25 focus:outline-none"
                />

                {entryType === 'spend' && (
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    transition={TAP_SPRING}
                    aria-pressed={isOneOff}
                    onClick={() => {
                      setIsOneOff((prev) => {
                        const next = !prev;
                        if (next) setSelectedIcon('initial');
                        return next;
                      });
                    }}
                    className={`transform-gpu inline-flex min-h-[48px] shrink-0 items-center rounded-2xl border px-3.5 text-[13px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                      isOneOff
                        ? 'border-white/28 bg-white/[0.14] text-[#F4F4F5] shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]'
                        : 'border-white/[0.08] bg-[#101012] text-[#8E8E93] hover:text-[#F4F4F5]'
                    }`}
                  >
                    One-off
                  </motion.button>
                )}
              </div>

              {entryType === 'spend' && (
                <IconPickerRow
                  selectedIcon={resolvedManualIcon}
                  itemName={itemName}
                  onSelect={(iconKey) => setSelectedIcon(iconKey)}
                />
              )}

              <motion.button
                type="submit"
                whileTap={canSubmitManual ? { scale: 0.96 } : undefined}
                transition={TAP_SPRING}
                aria-disabled={!canSubmitManual}
                className={`transform-gpu mt-1 min-h-[50px] w-full rounded-full text-[15px] font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 ${
                  canSubmitManual
                    ? 'accent-btn'
                    : 'cursor-not-allowed border border-white/[0.08] bg-white/[0.06] text-[#8E8E93]/70'
                }`}
              >
                Save
              </motion.button>
            </motion.form>
          ) : (
            <motion.form
              key="auto-form"
              ref={activePanelRef}
              custom={modeDirection}
              variants={modeSlideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={TAB_SPRING}
              onSubmit={handleAutoSubmit}
              className="transform-gpu will-change-transform flex w-full flex-col gap-4"
            >
              <input
                ref={noteInputRef}
                type="text"
                value={noteText}
                onChange={(e) => {
                  setNoteText(e.target.value);
                  setAiParsedItems(null);
                  setAiMessage(null);
                  setAiConnectionIssue(false);
                  setSourceOverrides({});
                }}
                placeholder="chai 20, toto 30, tripod 650 upi"
                aria-label="Quick note"
                className="min-h-[54px] w-full rounded-2xl border border-white/[0.1] bg-[#101012] px-4 text-[16px] text-[#F4F4F5] placeholder:text-[#8E8E93]/60 focus:border-white/25 focus:outline-none"
              />

              <div className="min-h-[64px]">
                {isAiParsing && parsedItems.length === 0 && (
                  <p className="px-1 py-2 text-[12.5px] text-[#8E8E93]/75">
                    Parsing note...
                  </p>
                )}
                {!isAiParsing && noteText.trim().length > 0 && (aiMessage || parsedItems.length === 0) && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="mb-2 flex items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2.5 text-[12.5px] text-[#8E8E93]"
                  >
                    <span className="leading-snug">
                      {aiMessage ??
                        'No entry found — include an amount like "chai 20" or "dad gave 500 upi".'}
                    </span>
                    {aiConnectionIssue && (
                      <button
                        type="button"
                        onClick={handleSwitchToManualFromAuto}
                        className="shrink-0 rounded-full bg-white/[0.1] px-3 py-1 text-[11.5px] font-medium text-[#F4F4F5]/90 transition-colors hover:bg-white/[0.16] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                      >
                        Switch to Manual
                      </button>
                    )}
                  </div>
                )}
                {parsedItems.length > 0 && (
                  <div className="obsidian-surface divide-y divide-white/[0.06] rounded-2xl px-3">
                    <AnimatePresence initial={false}>
                      {parsedItems.map((parsed, idx) => (
                        <motion.button
                          key={`${parsed.item}-${idx}`}
                          type="button"
                          initial={{ opacity: 0, y: -6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ opacity: TAB_SPRING, y: TAB_SPRING, scale: TAP_SPRING }}
                          whileTap={{ scale: 0.96 }}
                          onClick={() => toggleParsedSource(idx, parsed.source)}
                          aria-label={`${parsed.item}${parsed.isOneOff ? ', One-off' : ''}, ${formatINR(parsed.amount)}, ${parsed.source === 'online' ? 'Online' : 'Cash'}`}
                          className="transform-gpu flex min-h-[48px] w-full items-center justify-between py-2.5 text-left"
                        >
                          <span className="flex min-w-0 items-center gap-2.5 pr-3">
                            <ItemBadgeIcon
                              name={parsed.item}
                              icon={parsed.icon}
                              isOneOff={parsed.isOneOff}
                            />
                            <span className="flex min-w-0 items-center gap-2">
                              <span className="truncate text-[15px] text-[#F4F4F5]/90">
                                {parsed.item}
                              </span>
                              {parsed.isOneOff && (
                                <span className="shrink-0 rounded-full border border-dashed border-white/20 bg-white/[0.04] px-1.5 py-[3px] text-[10px] font-medium leading-none tracking-[0.01em] text-[#8E8E93]">
                                  one-off
                                </span>
                              )}
                            </span>
                          </span>
                          <span className="flex shrink-0 items-center gap-2.5">
                            <span className="text-[15px] font-medium tabular-nums text-[#F4F4F5]">
                              {parsed.type === 'add' ? `+${formatINR(parsed.amount)}` : formatINR(parsed.amount)}
                            </span>
                            <span
                              aria-hidden="true"
                              className={`h-1.5 w-1.5 rounded-full ${
                                parsed.source === 'online'
                                  ? 'bg-[#94A3B8]'
                                  : 'bg-[#C2A878]'
                              }`}
                            />
                          </span>
                        </motion.button>
                      ))}
                    </AnimatePresence>
                  </div>
                )}
              </div>

              <motion.button
                type="submit"
                whileTap={canSubmitAuto ? { scale: 0.96 } : undefined}
                transition={TAP_SPRING}
                aria-disabled={!canSubmitAuto}
                className={`transform-gpu min-h-[50px] w-full rounded-full text-[15px] font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 ${
                  canSubmitAuto
                    ? 'accent-btn'
                    : 'cursor-not-allowed border border-white/[0.08] bg-white/[0.06] text-[#8E8E93]/70'
                }`}
              >
                {parsedItems.length > 1 ? `Add ${parsedItems.length}` : 'Add'}
              </motion.button>
            </motion.form>
          )}
        </AnimatePresence>
      </motion.div>
    </GlassSheet>
  );
}

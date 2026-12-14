import { useEffect, useMemo, useState, type FormEvent, type KeyboardEvent } from 'react';
import { motion } from 'motion/react';
import { Bookmark, Check } from 'lucide-react';
import { formatINR } from '../lib/format';
import { resolveItemIconKey, type ItemIconKey } from '../lib/itemIcon';
import { TAP_SPRING } from '../lib/motion';
import type { LedgerEntry, PaymentSource, PinnedItem } from '../types/ledger';
import { GlassSegmented } from './glass/GlassSegmented';
import { GlassSheet } from './glass/GlassSheet';
import { IconPickerRow } from './IconPickerRow';
import { hapticCaution, hapticCommit, hapticSnap, hapticSuccess, hapticTick } from '../utils/haptics';

interface EditEntrySheetProps {
  entry: LedgerEntry | null;
  onClose: () => void;
  onSave: (
    entryId: string,
    patch: {
      item: string;
      amount: number;
      source: PaymentSource;
      icon?: ItemIconKey;
      isOneOff?: boolean;
    }
  ) => void;
  onDelete: (entryId: string) => void;
  onPinItem?: (input: Omit<PinnedItem, 'id' | 'createdAt'>) => void;
}

export function EditEntrySheet({
  entry,
  onClose,
  onSave,
  onDelete,
  onPinItem,
}: EditEntrySheetProps) {
  const [itemName, setItemName] = useState('');
  const [amountText, setAmountText] = useState('');
  const [source, setSource] = useState<PaymentSource>('online');
  const [selectedIcon, setSelectedIcon] = useState<ItemIconKey | undefined>(undefined);
  const [isOneOff, setIsOneOff] = useState(false);
  const [adjustOp, setAdjustOp] = useState<'add' | 'deduct'>('add');
  const [deltaText, setDeltaText] = useState('');
  const [pinWithPrice, setPinWithPrice] = useState(true);
  const [justPinned, setJustPinned] = useState(false);

  useEffect(() => {
    if (!entry) return;
    setItemName(entry.item);
    setAmountText(String(entry.amount));
    setSource(entry.source);
    setSelectedIcon(entry.icon);
    setIsOneOff(Boolean(entry.isOneOff));
    setAdjustOp('add');
    setDeltaText('');
    setPinWithPrice(true);
    setJustPinned(false);
  }, [entry]);

  const resolvedIcon = useMemo(
    () => resolveItemIconKey(itemName, selectedIcon, isOneOff),
    [itemName, selectedIcon, isOneOff]
  );

  const numericAmount = parseFloat(amountText);
  const canSave = Number.isFinite(numericAmount) && numericAmount > 0;

  const baseAmount = entry?.amount ?? 0;
  const numericDelta = parseFloat(deltaText);
  const hasValidDelta =
    deltaText.trim().length > 0 && Number.isFinite(numericDelta) && numericDelta > 0;
  const computedDeltaResult = hasValidDelta
    ? Math.round((baseAmount + (adjustOp === 'add' ? numericDelta : -numericDelta)) * 100) / 100
    : baseAmount;
  const isDeltaInvalidResult = hasValidDelta && computedDeltaResult <= 0;
  const canApplyDelta = Boolean(entry) && hasValidDelta && !isDeltaInvalidResult;

  const handleApplyDelta = () => {
    if (!entry || !canApplyDelta) {
      hapticCaution();
      return;
    }
    hapticSuccess();
    onSave(entry.id, {
      item: itemName.trim() || 'Expense',
      amount: computedDeltaResult,
      source,
      icon: selectedIcon,
      isOneOff,
    });
    onClose();
  };

  const handleDeltaKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleApplyDelta();
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!entry || !canSave) {
      hapticCaution();
      return;
    }
    hapticSuccess();
    onSave(entry.id, {
      item: itemName.trim() || 'Expense',
      amount: numericAmount,
      source,
      icon: selectedIcon,
      isOneOff,
    });
    onClose();
  };

  const handleDelete = () => {
    if (!entry) return;
    hapticCaution();
    onDelete(entry.id);
    onClose();
  };

  const handlePinToSaved = () => {
    if (!entry || !onPinItem) return;
    const cleanName = itemName.trim() || entry.item;
    const effectiveAmount =
      Number.isFinite(numericAmount) && numericAmount > 0 ? numericAmount : entry.amount;
    hapticCommit();
    onPinItem({
      item: cleanName,
      amount: pinWithPrice ? effectiveAmount : null,
      source,
      type: entry.type === 'add' ? 'income' : 'spend',
    });
    setJustPinned(true);
  };

  return (
    <GlassSheet open={entry !== null} onClose={onClose} ariaLabel="Edit entry">
      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
        <label className="flex cursor-text items-baseline justify-center gap-1 py-2.5">
          <span className="text-[30px] font-medium text-[#8E8E93]">₹</span>
          <input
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
            aria-label="Edit amount"
            style={{ width: `${Math.min(Math.max((amountText || '0').length, 1) + 0.5, 9)}ch` }}
            className="bg-transparent text-left text-[42px] font-semibold leading-none tracking-[-0.03em] text-[#F4F4F5] tabular-nums focus:outline-none"
          />
        </label>

        {/* Quick +/- delta adjust */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2 rounded-2xl border border-white/[0.08] bg-[#101012] p-1.5">
            <div
              role="group"
              aria-label="Quick adjust operation"
              className="grid shrink-0 grid-cols-2 rounded-xl border border-white/[0.06] bg-[#09090B] p-0.5"
            >
              <button
                type="button"
                aria-label="Add delta"
                aria-pressed={adjustOp === 'add'}
                onClick={() => {
                  hapticTick();
                  setAdjustOp('add');
                }}
                className={`h-8 w-8 rounded-[9px] text-[15px] font-semibold transition-colors ${
                  adjustOp === 'add'
                    ? 'bg-white/[0.14] text-[#F4F4F5]'
                    : 'text-[#8E8E93] hover:text-[#F4F4F5]'
                }`}
              >
                +
              </button>
              <button
                type="button"
                aria-label="Subtract delta"
                aria-pressed={adjustOp === 'deduct'}
                onClick={() => {
                  hapticTick();
                  setAdjustOp('deduct');
                }}
                className={`h-8 w-8 rounded-[9px] text-[15px] font-semibold transition-colors ${
                  adjustOp === 'deduct'
                    ? 'bg-white/[0.14] text-[#F4F4F5]'
                    : 'text-[#8E8E93] hover:text-[#F4F4F5]'
                }`}
              >
                −
              </button>
            </div>

            <input
              type="number"
              inputMode="decimal"
              step="any"
              min="0"
              value={deltaText}
              onChange={(e) => setDeltaText(e.target.value)}
              onKeyDown={handleDeltaKeyDown}
              placeholder={adjustOp === 'add' ? 'Add amount' : 'Subtract amount'}
              aria-label="Quick adjust amount"
              className="min-w-0 flex-1 bg-transparent px-2 text-[14px] tabular-nums text-[#F4F4F5] placeholder:text-[#8E8E93]/55 focus:outline-none"
            />

            <motion.button
              type="button"
              whileTap={canApplyDelta ? { scale: 0.94 } : undefined}
              transition={TAP_SPRING}
              disabled={!canApplyDelta}
              onClick={handleApplyDelta}
              className={`transform-gpu shrink-0 rounded-xl px-3 py-1.5 text-[12.5px] font-semibold transition-colors ${
                canApplyDelta
                  ? 'accent-btn'
                  : 'cursor-not-allowed bg-white/[0.06] text-[#8E8E93]/55'
              }`}
            >
              Apply
            </motion.button>
          </div>

          {hasValidDelta && (
            <p
              aria-live="polite"
              className={`px-1.5 text-[12px] tabular-nums ${
                isDeltaInvalidResult ? 'text-rose-300/85' : 'text-[#8E8E93]'
              }`}
            >
              {isDeltaInvalidResult ? (
                'Result must be greater than ₹0'
              ) : (
                <>
                  {formatINR(baseAmount)} {adjustOp === 'add' ? '+' : '−'} {formatINR(numericDelta)}{' '}
                  ={' '}
                  <span className="font-medium text-[#F4F4F5]/90">
                    {formatINR(computedDeltaResult)}
                  </span>
                </>
              )}
            </p>
          )}
        </div>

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
          layoutId="editEntrySource"
          ariaLabel="Payment source"
          size="sm"
        />

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={itemName}
            onChange={(e) => setItemName(e.target.value)}
            placeholder="Item"
            aria-label="Edit item name"
            className="min-h-[48px] min-w-0 flex-1 rounded-2xl border border-white/[0.09] bg-[#101012] px-4 text-[15px] text-[#F4F4F5] placeholder:text-[#8E8E93]/60 focus:border-white/25 focus:outline-none"
          />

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
        </div>

        <IconPickerRow
          selectedIcon={resolvedIcon}
          itemName={itemName}
          onSelect={(iconKey) => setSelectedIcon(iconKey)}
        />

        {onPinItem && (
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-white/[0.07] bg-[#101012] px-3 py-2">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={TAP_SPRING}
              onClick={handlePinToSaved}
              className="transform-gpu inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#F4F4F5]/90 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded"
            >
              {justPinned ? (
                <Check aria-hidden="true" className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Bookmark aria-hidden="true" className="h-3.5 w-3.5 text-[#8E8E93]" />
              )}
              <span>{justPinned ? 'Pinned to Saved' : 'Pin to Saved'}</span>
            </motion.button>

            <button
              type="button"
              onClick={() => {
                hapticSnap();
                setPinWithPrice((prev) => !prev);
                setJustPinned(false);
              }}
              className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-[#8E8E93] transition-colors hover:text-[#F4F4F5]"
            >
              {pinWithPrice ? 'Save with price' : 'Name only'}
            </button>
          </div>
        )}

        <div className="mt-1 grid grid-cols-2 gap-3">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            transition={TAP_SPRING}
            onClick={handleDelete}
            className="transform-gpu min-h-[48px] rounded-full border border-white/[0.09] bg-[#101012] text-[15px] font-medium text-rose-300/85 transition-colors hover:bg-rose-500/12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300/40"
          >
            Delete
          </motion.button>

          <motion.button
            type="submit"
            whileTap={canSave ? { scale: 0.96 } : undefined}
            transition={TAP_SPRING}
            disabled={!canSave}
            className={`transform-gpu min-h-[48px] rounded-full text-[15px] font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 ${
              canSave
                ? 'accent-btn'
                : 'cursor-not-allowed border border-white/[0.08] bg-white/[0.06] text-[#8E8E93]/70'
            }`}
          >
            Save
          </motion.button>
        </div>
      </form>
    </GlassSheet>
  );
}

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import { haptic } from '../lib/haptics';
import { resolveItemIconKey, type ItemIconKey } from '../lib/itemIcon';
import { TAP_SPRING } from '../lib/motion';
import type { LedgerEntry, PaymentSource } from '../types/ledger';
import { GlassSegmented } from './glass/GlassSegmented';
import { GlassSheet } from './glass/GlassSheet';
import { IconPickerRow } from './IconPickerRow';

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
}

export function EditEntrySheet({
  entry,
  onClose,
  onSave,
  onDelete,
}: EditEntrySheetProps) {
  const [itemName, setItemName] = useState('');
  const [amountText, setAmountText] = useState('');
  const [source, setSource] = useState<PaymentSource>('online');
  const [selectedIcon, setSelectedIcon] = useState<ItemIconKey | undefined>(undefined);
  const [isOneOff, setIsOneOff] = useState(false);

  useEffect(() => {
    if (!entry) return;
    setItemName(entry.item);
    setAmountText(String(entry.amount));
    setSource(entry.source);
    setSelectedIcon(entry.icon);
    setIsOneOff(Boolean(entry.isOneOff));
  }, [entry]);

  const resolvedIcon = useMemo(
    () => resolveItemIconKey(itemName, selectedIcon, isOneOff),
    [itemName, selectedIcon, isOneOff]
  );

  const numericAmount = parseFloat(amountText);
  const canSave = Number.isFinite(numericAmount) && numericAmount > 0;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!entry || !canSave) return;
    haptic('confirm');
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
    haptic('destructive');
    onDelete(entry.id);
    onClose();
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
            aria-label="Edit amount"
            style={{ width: `${Math.min(Math.max((amountText || '0').length, 1) + 0.5, 9)}ch` }}
            className="bg-transparent text-left text-[42px] font-semibold leading-none tracking-[-0.03em] text-[#F4F4F5] tabular-nums focus:outline-none"
          />
        </label>

        <GlassSegmented<PaymentSource>
          options={[
            { value: 'online', label: 'Online' },
            { value: 'cash', label: 'Cash' },
          ]}
          value={source}
          onChange={(next) => {
            haptic('light');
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
                ? 'bg-[#F4F4F5] text-[#050506] shadow-[0_6px_24px_rgba(255,255,255,0.14)] hover:bg-white'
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

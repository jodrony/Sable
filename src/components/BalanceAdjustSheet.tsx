import { useEffect, useRef, useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import { formatINR } from '../lib/format';
import { TAP_SPRING } from '../lib/motion';
import { hapticCaution, hapticSnap, hapticSuccess, hapticTick } from '../utils/haptics';
import type {
  AccountKey,
  BalanceAdjustMode,
  Balances,
  PaymentSource,
} from '../types/ledger';
import { GlassSegmented } from './glass/GlassSegmented';
import { GlassSheet } from './glass/GlassSheet';

interface BalanceAdjustSheetProps {
  open: boolean;
  /** When 'spendable', shows an Online / Cash switcher. Otherwise locks to that account. */
  target: AccountKey | 'spendable' | null;
  balances: Balances;
  onClose: () => void;
  onApply: (account: AccountKey, mode: BalanceAdjustMode, amount: number) => void;
}

const ACCOUNT_LABELS: Record<AccountKey, string> = {
  online: 'Online',
  cash: 'Cash',
  groww: 'Groww',
};

export function BalanceAdjustSheet({
  open,
  target,
  balances,
  onClose,
  onApply,
}: BalanceAdjustSheetProps) {
  const [selectedSource, setSelectedSource] = useState<PaymentSource>('online');
  const [mode, setMode] = useState<BalanceAdjustMode>('set');
  const [amountText, setAmountText] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const lastTargetRef = useRef<AccountKey | 'spendable' | null>(null);

  if (target !== null) {
    lastTargetRef.current = target;
  }
  const effectiveTarget = target ?? lastTargetRef.current;

  const activeAccount: AccountKey =
    effectiveTarget === 'spendable' || effectiveTarget === null
      ? selectedSource
      : effectiveTarget;

  useEffect(() => {
    if (!open) return;
    if (target === 'spendable') {
      setSelectedSource('online');
      setMode('set');
    } else if (target) {
      setMode('add');
    }
    setAmountText('');
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 100);
    return () => window.clearTimeout(timer);
  }, [open, target]);

  const numericAmount = parseFloat(amountText);
  const canApply =
    Number.isFinite(numericAmount) &&
    (mode === 'set' ? numericAmount >= 0 : numericAmount > 0);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!canApply) {
      hapticCaution();
      inputRef.current?.focus();
      return;
    }
    hapticSuccess();
    onApply(activeAccount, mode, numericAmount);
    onClose();
  };

  return (
    <GlassSheet
      open={open}
      onClose={onClose}
      ariaLabel={`Adjust ${ACCOUNT_LABELS[activeAccount]}`}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {effectiveTarget === 'spendable' ? (
          <div className="flex flex-col gap-3">
            <GlassSegmented<PaymentSource>
              options={[
                { value: 'online', label: 'Online' },
                { value: 'cash', label: 'Cash' },
              ]}
              value={selectedSource}
              onChange={(next) => {
                hapticSnap();
                setSelectedSource(next);
              }}
              layoutId="adjustAccountSwitch"
              ariaLabel="Account"
              size="sm"
            />
            <p className="text-center text-[14px] tabular-nums text-[#8E8E93]">
              {formatINR(balances[activeAccount])}
            </p>
          </div>
        ) : (
          <div className="flex items-baseline justify-between px-1">
            <h2 className="text-[17px] font-medium text-[#F4F4F5]">
              {ACCOUNT_LABELS[activeAccount]}
            </h2>
            <span className="text-[16px] font-medium tabular-nums text-[#8E8E93]">
              {formatINR(balances[activeAccount])}
            </span>
          </div>
        )}

        <GlassSegmented<BalanceAdjustMode>
          options={[
            { value: 'add', label: 'Add' },
            { value: 'deduct', label: 'Deduct' },
            { value: 'set', label: 'Set' },
          ]}
          value={mode}
          onChange={(next) => {
            hapticSnap();
            setMode(next);
          }}
          layoutId="adjustBalanceMode"
          ariaLabel="Adjustment action"
          size="sm"
        />

        <label className="flex cursor-text items-baseline justify-center gap-1 py-4">
          <span className="text-[30px] font-medium text-[#8E8E93]">₹</span>
          <input
            ref={inputRef}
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
            aria-label="Balance amount"
            style={{ width: `${Math.min(Math.max((amountText || '0').length, 1) + 0.5, 10)}ch` }}
            className="bg-transparent text-left text-[44px] font-semibold leading-none tracking-[-0.03em] text-[#F4F4F5] tabular-nums placeholder:text-white/22 focus:outline-none"
          />
        </label>

        <motion.button
          type="submit"
          whileTap={canApply ? { scale: 0.96 } : undefined}
          transition={TAP_SPRING}
          aria-disabled={!canApply}
          className={`transform-gpu min-h-[50px] w-full rounded-full text-[15px] font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 ${
            canApply
              ? 'accent-btn'
              : 'cursor-not-allowed border border-white/[0.08] bg-white/[0.06] text-[#8E8E93]/70'
          }`}
        >
          Update
        </motion.button>
      </form>
    </GlassSheet>
  );
}

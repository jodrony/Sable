import { useEffect, useRef, useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { formatINR } from '../lib/format';
import { TAP_SPRING } from '../lib/motion';
import { hapticCaution, hapticSnap, hapticSuccess } from '../utils/haptics';
import type { Balances, PaymentSource } from '../types/ledger';
import { GlassSegmented } from './glass/GlassSegmented';
import { GlassSheet } from './glass/GlassSheet';

type TransferDirection = 'online-to-cash' | 'cash-to-online';

interface MoveMoneySheetProps {
  open: boolean;
  balances: Balances;
  onClose: () => void;
  onTransfer: (
    from: PaymentSource,
    to: PaymentSource,
    amount: number,
    note?: string
  ) => void;
}

export function MoveMoneySheet({
  open,
  balances,
  onClose,
  onTransfer,
}: MoveMoneySheetProps) {
  const [direction, setDirection] = useState<TransferDirection>('online-to-cash');
  const [amountText, setAmountText] = useState('');
  const [noteText, setNoteText] = useState('');
  const amountInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setDirection('online-to-cash');
    setAmountText('');
    setNoteText('');
    const timer = window.setTimeout(() => {
      amountInputRef.current?.focus();
    }, 100);
    return () => window.clearTimeout(timer);
  }, [open]);

  const from: PaymentSource = direction === 'online-to-cash' ? 'online' : 'cash';
  const to: PaymentSource = direction === 'online-to-cash' ? 'cash' : 'online';

  const parsedAmount = parseFloat(amountText);
  const validAmount =
    Number.isFinite(parsedAmount) && parsedAmount > 0
      ? Math.round(parsedAmount * 100) / 100
      : 0;
  const canTransfer = validAmount > 0;

  const projectedOnline =
    direction === 'online-to-cash'
      ? Math.round((balances.online - validAmount) * 100) / 100
      : Math.round((balances.online + validAmount) * 100) / 100;
  const projectedCash =
    direction === 'online-to-cash'
      ? Math.round((balances.cash + validAmount) * 100) / 100
      : Math.round((balances.cash - validAmount) * 100) / 100;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!canTransfer) {
      hapticCaution();
      amountInputRef.current?.focus();
      return;
    }
    hapticSuccess();
    onTransfer(from, to, validAmount, noteText.trim() || undefined);
    onClose();
  };

  return (
    <GlassSheet open={open} onClose={onClose} ariaLabel="Move Money">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-[#F4F4F5]">
            Move Money
          </h2>
          <span className="text-[11.5px] text-[#8E8E93]">Not counted as spend</span>
        </div>

        <GlassSegmented<TransferDirection>
          ariaLabel="Transfer direction"
          layoutId="moveMoneyDirectionPill"
          value={direction}
          onChange={(next) => {
            hapticSnap();
            setDirection(next);
          }}
          options={[
            { value: 'online-to-cash', label: 'Online → Cash' },
            { value: 'cash-to-online', label: 'Cash → Online' },
          ]}
        />

        <div className="obsidian-surface grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-[20px] px-4 py-3 tabular-nums">
          <div>
            <p className="text-[11px] text-[#8E8E93]">Online</p>
            <p className="mt-0.5 text-[15px] font-semibold text-[#F4F4F5]">
              {formatINR(validAmount > 0 ? projectedOnline : balances.online)}
            </p>
            {validAmount > 0 && (
              <p className="mt-0.5 text-[10.5px] text-[#8E8E93]/80">
                was {formatINR(balances.online)}
              </p>
            )}
          </div>

          <ArrowRight
            aria-hidden="true"
            className={`h-4 w-4 text-[var(--accent)] transition-transform duration-200 ${
              direction === 'cash-to-online' ? 'rotate-180' : ''
            }`}
          />

          <div className="text-right">
            <p className="text-[11px] text-[#8E8E93]">Cash</p>
            <p className="mt-0.5 text-[15px] font-semibold text-[#F4F4F5]">
              {formatINR(validAmount > 0 ? projectedCash : balances.cash)}
            </p>
            {validAmount > 0 && (
              <p className="mt-0.5 text-[10.5px] text-[#8E8E93]/80">
                was {formatINR(balances.cash)}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <div className="obsidian-surface flex min-h-[52px] items-center gap-2 rounded-2xl px-4">
            <span className="text-[18px] font-medium text-[#8E8E93]">₹</span>
            <input
              ref={amountInputRef}
              type="number"
              inputMode="decimal"
              min="1"
              step="any"
              value={amountText}
              onChange={(e) => setAmountText(e.target.value)}
              placeholder="0"
              aria-label="Transfer amount"
              className="w-full bg-transparent text-[22px] font-semibold tabular-nums text-[#F4F4F5] placeholder:text-[#8E8E93]/40 focus:outline-none"
            />
          </div>

          <input
            type="text"
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="Optional note (e.g. ATM withdrawal)"
            aria-label="Transfer note"
            className="min-h-[42px] w-full rounded-2xl border border-white/[0.08] bg-white/[0.03] px-3.5 text-[13.5px] text-[#F4F4F5] placeholder:text-[#8E8E93]/55 focus:outline-none"
          />
        </div>

        <motion.button
          type="submit"
          whileTap={{ scale: 0.97 }}
          transition={TAP_SPRING}
          className="accent-btn transform-gpu min-h-[48px] w-full rounded-full text-[14.5px] font-semibold"
        >
          {canTransfer ? `Move ${formatINR(validAmount)}` : 'Move'}
        </motion.button>
      </form>
    </GlassSheet>
  );
}

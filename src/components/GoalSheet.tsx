import { useEffect, useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import { formatINR } from '../lib/format';
import { TAP_SPRING } from '../lib/motion';
import type { BuyingGoal, BuyingGoalPriority, PaymentSource } from '../types/ledger';
import { GlassSegmented } from './glass/GlassSegmented';
import { GlassSheet } from './glass/GlassSheet';
import { hapticCaution, hapticCommit, hapticSnap, hapticSuccess, hapticTick } from '../utils/haptics';

export type GoalSheetRequest =
  | { mode: 'create' }
  | { mode: 'edit'; goal: BuyingGoal }
  | { mode: 'adjust'; goal: BuyingGoal }
  | { mode: 'buy'; goal: BuyingGoal }
  | null;

interface GoalSheetProps {
  request: GoalSheetRequest;
  onClose: () => void;
  onCreate: (input: {
    title: string;
    targetAmount: number;
    savedAmount?: number;
    note?: string;
    priority?: BuyingGoalPriority;
  }) => void;
  onUpdate: (
    goalId: string,
    patch: {
      title: string;
      targetAmount: number;
      savedAmount: number;
      note?: string;
      priority?: BuyingGoalPriority;
    }
  ) => void;
  onAdjustSaved: (goalId: string, delta: number) => void;
  onMarkBought: (goalId: string, spendSource?: PaymentSource | null) => void;
  onDelete: (goalId: string) => void;
}

export function GoalSheet({
  request,
  onClose,
  onCreate,
  onUpdate,
  onAdjustSaved,
  onMarkBought,
  onDelete,
}: GoalSheetProps) {
  const [title, setTitle] = useState('');
  const [targetText, setTargetText] = useState('');
  const [savedText, setSavedText] = useState('');
  const [note, setNote] = useState('');
  const [priority, setPriority] = useState<BuyingGoalPriority>('planned');

  const [adjustOp, setAdjustOp] = useState<'add' | 'deduct'>('add');
  const [deltaText, setDeltaText] = useState('');

  useEffect(() => {
    if (!request) return;
    if (request.mode === 'create') {
      setTitle('');
      setTargetText('');
      setSavedText('');
      setNote('');
      setPriority('planned');
    } else if (request.mode === 'edit') {
      setTitle(request.goal.title);
      setTargetText(String(request.goal.targetAmount));
      setSavedText(String(request.goal.savedAmount));
      setNote(request.goal.note ?? '');
      setPriority(request.goal.priority ?? 'planned');
    } else if (request.mode === 'adjust') {
      setAdjustOp('add');
      setDeltaText('');
    }
  }, [request]);

  const parsedTarget = parseFloat(targetText);
  const parsedSaved = savedText.trim() === '' ? 0 : parseFloat(savedText);
  const canSaveForm =
    title.trim().length > 0 &&
    Number.isFinite(parsedTarget) &&
    parsedTarget > 0 &&
    Number.isFinite(parsedSaved) &&
    parsedSaved >= 0;

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!request || !canSaveForm) {
      hapticCaution();
      return;
    }
    hapticSuccess();
    if (request.mode === 'create') {
      onCreate({
        title: title.trim(),
        targetAmount: parsedTarget,
        savedAmount: parsedSaved,
        note: note.trim() || undefined,
        priority,
      });
    } else if (request.mode === 'edit') {
      onUpdate(request.goal.id, {
        title: title.trim(),
        targetAmount: parsedTarget,
        savedAmount: parsedSaved,
        note: note.trim() || undefined,
        priority,
      });
    }
    onClose();
  };

  const numericDelta = parseFloat(deltaText);
  const hasValidDelta =
    deltaText.trim().length > 0 && Number.isFinite(numericDelta) && numericDelta > 0;
  const currentSaved = request && request.mode === 'adjust' ? request.goal.savedAmount : 0;
  const nextSaved = hasValidDelta
    ? Math.max(
        0,
        Math.round((currentSaved + (adjustOp === 'add' ? numericDelta : -numericDelta)) * 100) / 100
      )
    : currentSaved;

  const handleAdjustSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!request || request.mode !== 'adjust' || !hasValidDelta) {
      hapticCaution();
      return;
    }
    hapticCommit();
    onAdjustSaved(request.goal.id, adjustOp === 'add' ? numericDelta : -numericDelta);
    onClose();
  };

  const ariaLabel =
    request?.mode === 'create'
      ? 'Add buying goal'
      : request?.mode === 'edit'
        ? 'Edit buying goal'
        : request?.mode === 'adjust'
          ? 'Update goal savings'
          : 'Mark goal as bought';

  return (
    <GlassSheet open={request !== null} onClose={onClose} ariaLabel={ariaLabel}>
      {request && (request.mode === 'create' || request.mode === 'edit') && (
        <form onSubmit={handleFormSubmit} className="flex flex-col gap-3.5">
          <h2 className="px-1 text-[17px] font-semibold tracking-[-0.01em] text-[#F4F4F5]">
            {request.mode === 'create' ? 'New buying goal' : 'Edit goal'}
          </h2>

          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Goal title (e.g. Headphones, Tripod)"
            aria-label="Goal title"
            autoFocus
            className="min-h-[48px] w-full rounded-2xl border border-white/[0.09] bg-[#101012] px-4 text-[15px] text-[#F4F4F5] placeholder:text-[#8E8E93]/55 focus:border-white/25 focus:outline-none"
          />

          <div className="grid grid-cols-2 gap-2.5">
            <div className="flex min-h-[48px] items-center gap-1 rounded-2xl border border-white/[0.09] bg-[#101012] px-3.5">
              <span className="text-[15px] text-[#8E8E93]">₹</span>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="1"
                value={targetText}
                onChange={(e) => setTargetText(e.target.value)}
                placeholder="Target"
                aria-label="Target amount"
                className="w-full bg-transparent text-[15px] font-medium tabular-nums text-[#F4F4F5] placeholder:text-[#8E8E93]/55 focus:outline-none"
              />
            </div>

            <div className="flex min-h-[48px] items-center gap-1 rounded-2xl border border-white/[0.09] bg-[#101012] px-3.5">
              <span className="text-[15px] text-[#8E8E93]">₹</span>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={savedText}
                onChange={(e) => setSavedText(e.target.value)}
                placeholder="Saved (0)"
                aria-label="Saved amount"
                className="w-full bg-transparent text-[15px] font-medium tabular-nums text-[#F4F4F5] placeholder:text-[#8E8E93]/55 focus:outline-none"
              />
            </div>
          </div>

          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional note"
            aria-label="Goal note"
            className="min-h-[44px] w-full rounded-2xl border border-white/[0.08] bg-[#101012] px-4 text-[14px] text-[#F4F4F5] placeholder:text-[#8E8E93]/55 focus:border-white/25 focus:outline-none"
          />

          <div className="flex flex-col gap-1.5">
            <span className="px-1 text-[12px] font-medium text-[#8E8E93]">Priority</span>
            <GlassSegmented<BuyingGoalPriority>
              options={[
                { value: 'essential', label: 'Essential' },
                { value: 'planned', label: 'Planned' },
                { value: 'wishlist', label: 'Wishlist' },
              ]}
              value={priority}
              onChange={(next) => {
                hapticSnap();
                setPriority(next);
              }}
              layoutId="goalPriorityToggle"
              ariaLabel="Goal priority"
              size="sm"
            />
          </div>

          <div
            className={`mt-1 grid gap-3 ${request.mode === 'edit' ? 'grid-cols-2' : 'grid-cols-1'}`}
          >
            {request.mode === 'edit' && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                transition={TAP_SPRING}
                onClick={() => {
                  hapticCaution();
                  onDelete(request.goal.id);
                  onClose();
                }}
                className="transform-gpu min-h-[48px] rounded-full border border-white/[0.09] bg-[#101012] text-[15px] font-medium text-rose-300/85 transition-colors hover:bg-rose-500/12"
              >
                Delete
              </motion.button>
            )}

            <motion.button
              type="submit"
              whileTap={canSaveForm ? { scale: 0.96 } : undefined}
              transition={TAP_SPRING}
              disabled={!canSaveForm}
              className={`transform-gpu min-h-[48px] rounded-full text-[15px] font-semibold transition-colors ${
                canSaveForm
                  ? 'accent-btn'
                  : 'cursor-not-allowed border border-white/[0.08] bg-white/[0.06] text-[#8E8E93]/60'
              }`}
            >
              Save
            </motion.button>
          </div>
        </form>
      )}

      {request && request.mode === 'adjust' && (
        <form onSubmit={handleAdjustSubmit} className="flex flex-col gap-3.5">
          <div className="px-1">
            <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-[#F4F4F5]">
              {request.goal.title}
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#8E8E93] tabular-nums">
              Saved {formatINR(request.goal.savedAmount)} of {formatINR(request.goal.targetAmount)}
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-2xl border border-white/[0.08] bg-[#101012] p-1.5">
            <div className="grid shrink-0 grid-cols-2 rounded-xl border border-white/[0.06] bg-[#09090B] p-0.5">
              <button
                type="button"
                aria-label="Add to saved"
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
                aria-label="Subtract from saved"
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
              placeholder={adjustOp === 'add' ? 'Add savings' : 'Deduct savings'}
              aria-label="Savings delta amount"
              autoFocus
              className="min-w-0 flex-1 bg-transparent px-2 text-[15px] tabular-nums text-[#F4F4F5] placeholder:text-[#8E8E93]/55 focus:outline-none"
            />
          </div>

          {hasValidDelta && (
            <p className="px-1 text-[12.5px] text-[#8E8E93] tabular-nums">
              New saved total:{' '}
              <span className="font-medium text-[#F4F4F5]">{formatINR(nextSaved)}</span>
            </p>
          )}

          <p className="px-1 text-[11.5px] text-[#8E8E93]/75">
            Tracks progress only — does not change Cash or Online balances.
          </p>

          <motion.button
            type="submit"
            whileTap={hasValidDelta ? { scale: 0.96 } : undefined}
            transition={TAP_SPRING}
            disabled={!hasValidDelta}
            className={`transform-gpu min-h-[48px] w-full rounded-full text-[15px] font-semibold transition-colors ${
              hasValidDelta
                ? 'accent-btn'
                : 'cursor-not-allowed border border-white/[0.08] bg-white/[0.06] text-[#8E8E93]/60'
            }`}
          >
            Apply
          </motion.button>
        </form>
      )}

      {request && request.mode === 'buy' && (
        <div className="flex flex-col gap-4">
          <div className="px-1">
            <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-[#F4F4F5]">
              {request.goal.title}
            </h2>
            <p className="mt-1 text-[14px] text-[#8E8E93]">
              Log {formatINR(request.goal.targetAmount)} as a spend entry?
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={TAP_SPRING}
              onClick={() => {
                onMarkBought(request.goal.id, 'cash');
                onClose();
              }}
              className="transform-gpu flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-white/[0.1] bg-[#101012] text-[14px] font-semibold text-[#F4F4F5] transition-colors hover:border-white/20"
            >
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#C2A878]" />
              <span>Log Cash</span>
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={TAP_SPRING}
              onClick={() => {
                onMarkBought(request.goal.id, 'online');
                onClose();
              }}
              className="transform-gpu flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-white/[0.1] bg-[#101012] text-[14px] font-semibold text-[#F4F4F5] transition-colors hover:border-white/20"
            >
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#94A3B8]" />
              <span>Log Online</span>
            </motion.button>
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            transition={TAP_SPRING}
            onClick={() => {
              onMarkBought(request.goal.id, null);
              onClose();
            }}
            className="transform-gpu min-h-[46px] w-full rounded-full border border-white/[0.08] bg-white/[0.04] text-[14px] font-medium text-[#8E8E93] transition-colors hover:text-[#F4F4F5]"
          >
            Just mark bought
          </motion.button>
        </div>
      )}
    </GlassSheet>
  );
}

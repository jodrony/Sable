import { useRef } from 'react';
import { animate, motion, useMotionValue, useTransform, type PanInfo } from 'motion/react';
import { RotateCw, Trash2 } from 'lucide-react';
import { formatINR } from '../lib/format';
import { getRowSwipeAction, TAB_SPRING, TAP_SPRING } from '../lib/motion';
import type { LedgerEntry } from '../types/ledger';
import { ItemBadgeIcon } from './ItemBadgeIcon';

interface EntryRowProps {
  entry: LedgerEntry;
  onSelect: (entry: LedgerEntry) => void;
  onRepeat?: (entry: LedgerEntry) => void;
  onSwipeDelete?: (entry: LedgerEntry) => void;
}

export function EntryRow({
  entry,
  onSelect,
  onRepeat,
  onSwipeDelete,
}: EntryRowProps) {
  const isOnline = entry.source === 'online';
  const swipeEnabled = Boolean(onRepeat || onSwipeDelete);
  const dragX = useMotionValue(0);
  const didDragRef = useRef(false);

  const repeatOpacity = useTransform(dragX, [14, 70], [0, 1]);
  const repeatScale = useTransform(dragX, [14, 70], [0.82, 1]);
  const deleteOpacity = useTransform(dragX, [-14, -70], [0, 1]);
  const deleteScale = useTransform(dragX, [-14, -70], [0.82, 1]);

  const handleDragStart = () => {
    didDragRef.current = true;
  };

  const handleDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    const action = getRowSwipeAction(info.offset.x);
    if (action === 'repeat' && onRepeat) {
      animate(dragX, 0, TAB_SPRING);
      onRepeat(entry);
    } else if (action === 'delete' && onSwipeDelete) {
      animate(dragX, -120, { duration: 0.16, ease: [0.22, 1, 0.36, 1] });
      onSwipeDelete(entry);
    } else {
      animate(dragX, 0, TAB_SPRING);
    }

    window.setTimeout(() => {
      didDragRef.current = false;
    }, 60);
  };

  const handleClick = () => {
    if (didDragRef.current) return;
    onSelect(entry);
  };

  const rowContent = (
    <>
      <span className="flex min-w-0 items-center gap-3 pr-4">
        <ItemBadgeIcon name={entry.item} icon={entry.icon} isOneOff={entry.isOneOff} />
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate text-[15px] font-normal text-[#F4F4F5]/90 transition-colors group-hover:text-[#F4F4F5]">
            {entry.item}
          </span>
          {entry.isOneOff && (
            <span className="shrink-0 rounded-full border border-dashed border-white/20 bg-white/[0.04] px-1.5 py-[3px] text-[10px] font-medium leading-none tracking-[0.01em] text-[#8E8E93]">
              one-off
            </span>
          )}
        </span>
      </span>

      <span className="flex shrink-0 items-center gap-2.5">
        <span className="text-[15px] font-medium tabular-nums text-[#F4F4F5]">
          {formatINR(entry.amount)}
        </span>
        <span
          aria-hidden="true"
          className={`h-1.5 w-1.5 rounded-full ${
            isOnline ? 'bg-[#94A3B8]' : 'bg-[#C2A878]'
          }`}
        />
        <span className="sr-only">{isOnline ? 'Online' : 'Cash'}</span>
      </span>
    </>
  );

  if (!swipeEnabled) {
    return (
      <motion.button
        type="button"
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{
          opacity: TAB_SPRING,
          y: TAB_SPRING,
          scale: TAP_SPRING,
        }}
        whileTap={{ scale: 0.96 }}
        onClick={handleClick}
        aria-label={`${entry.item}${entry.isOneOff ? ', one-off' : ''}, ${formatINR(entry.amount)}, ${isOnline ? 'Online' : 'Cash'}`}
        className="transform-gpu will-change-transform group flex min-h-[52px] w-full items-center justify-between py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 rounded-2xl"
      >
        {rowContent}
      </motion.button>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ opacity: TAB_SPRING, y: TAB_SPRING }}
      className="relative overflow-hidden"
    >
      {/* Left reveal: subtle muted repeat icon */}
      <motion.div
        aria-hidden="true"
        style={{ opacity: repeatOpacity }}
        className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-2 text-[#94A3B8]"
      >
        <motion.span
          style={{ scale: repeatScale }}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.06]"
        >
          <RotateCw className="h-3.5 w-3.5" />
        </motion.span>
      </motion.div>

      {/* Right reveal: subtle muted delete icon */}
      <motion.div
        aria-hidden="true"
        style={{ opacity: deleteOpacity }}
        className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2 text-rose-300/80"
      >
        <motion.span
          style={{ scale: deleteScale }}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-rose-500/[0.1]"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </motion.span>
      </motion.div>

      {/* Draggable foreground row */}
      <motion.button
        type="button"
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: -104, right: 104 }}
        dragElastic={0.18}
        style={{ x: dragX }}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        whileTap={{ scale: 0.985 }}
        transition={{ scale: TAP_SPRING }}
        onClick={handleClick}
        aria-label={`${entry.item}${entry.isOneOff ? ', one-off' : ''}, ${formatINR(entry.amount)}, ${isOnline ? 'Online' : 'Cash'}`}
        className="transform-gpu will-change-transform group relative z-10 flex min-h-[52px] w-full touch-pan-y items-center justify-between bg-[#101012] py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 rounded-2xl"
      >
        {rowContent}
      </motion.button>
    </motion.div>
  );
}

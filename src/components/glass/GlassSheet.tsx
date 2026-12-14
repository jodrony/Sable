import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, animate, motion, useMotionValue, type PanInfo } from 'motion/react';
import { SHEET_SPRING, shouldDismissSheetDrag } from '../../lib/motion';
import { hapticSnap } from '../../utils/haptics';
import { useRegisterOpenSheet } from './SheetDepthContext';

interface GlassSheetProps {
  open: boolean;
  onClose: () => void;
  ariaLabel: string;
  children: ReactNode;
}

export function GlassSheet({ open, onClose, ariaLabel, children }: GlassSheetProps) {
  const dragY = useMotionValue(0);
  const wasOpenRef = useRef(false);
  useRegisterOpenSheet(open);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      dragY.set(0);
      hapticSnap();
    } else if (!open && wasOpenRef.current) {
      hapticSnap();
    }
    wasOpenRef.current = open;
  }, [open, dragY]);

  const handleClose = useCallback(() => {
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, handleClose]);

  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (shouldDismissSheetDrag(info.offset.y, info.velocity.y)) {
      handleClose();
    } else {
      animate(dragY, 0, SHEET_SPRING);
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className="pointer-events-none fixed inset-0 z-50 flex items-end justify-center overflow-hidden"
          role="dialog"
          aria-modal="true"
          aria-label={ariaLabel}
        >
          <motion.button
            type="button"
            aria-label={`Close ${ariaLabel}`}
            onClick={handleClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, pointerEvents: 'none' }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="transform-gpu pointer-events-auto fixed inset-0 cursor-default bg-black/60"
          />

          <motion.div
            style={{ y: dragY }}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%', pointerEvents: 'none' }}
            transition={SHEET_SPRING}
            drag="y"
            dragConstraints={{ top: 0 }}
            dragElastic={{ top: 0.08, bottom: 0.45 }}
            onDragEnd={handleDragEnd}
            className="transform-gpu will-change-transform pointer-events-auto relative z-10 w-full max-w-md px-3 pb-3 pt-2"
          >
            <div className="liquid-glass-sheet no-scrollbar relative max-h-[82dvh] overflow-y-auto overflow-x-hidden rounded-[20px] px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-3">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent"
              />
              <div
                aria-hidden="true"
                className="mx-auto mb-5 flex cursor-grab justify-center py-1 active:cursor-grabbing touch-none"
              >
                <span className="h-1 w-9 rounded-full bg-white/20" />
              </div>
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}

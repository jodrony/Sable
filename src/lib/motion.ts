import type { Variants } from 'motion/react';
import type { ActiveTab } from '../types/ledger';

export const TAB_SPRING = {
  type: 'spring' as const,
  stiffness: 340,
  damping: 32,
  mass: 0.85,
};

export const SHEET_SPRING = {
  type: 'spring' as const,
  stiffness: 320,
  damping: 32,
  mass: 0.9,
};

export const TAP_SPRING = {
  type: 'spring' as const,
  stiffness: 500,
  damping: 30,
};

export const TAB_INDEX: Record<ActiveTab, number> = {
  today: 0,
  month: 1,
  networth: 2,
};

export function getTabDirection(from: ActiveTab, to: ActiveTab): 1 | -1 {
  return TAB_INDEX[to] >= TAB_INDEX[from] ? 1 : -1;
}

export const tabSlideVariants: Variants = {
  enter: (direction: number) => ({
    x: direction > 0 ? 22 : -22,
    opacity: 0,
  }),
  center: {
    x: 0,
    opacity: 1,
  },
  exit: (direction: number) => ({
    x: direction > 0 ? -22 : 22,
    opacity: 0,
  }),
};

export const modeSlideVariants: Variants = {
  enter: (direction: number) => ({
    x: direction > 0 ? 22 : -22,
    opacity: 0,
  }),
  center: {
    x: 0,
    opacity: 1,
  },
  exit: (direction: number) => ({
    x: direction > 0 ? -22 : 22,
    opacity: 0,
  }),
};

export const SHEET_DISMISS_OFFSET = 90;
export const SHEET_DISMISS_VELOCITY = 500;

export function shouldDismissSheetDrag(offsetY: number, velocityY: number): boolean {
  return offsetY > SHEET_DISMISS_OFFSET || velocityY > SHEET_DISMISS_VELOCITY;
}

export const ROW_SWIPE_THRESHOLD = 70;

export type RowSwipeAction = 'repeat' | 'delete' | null;

export function getRowSwipeAction(offsetX: number): RowSwipeAction {
  if (offsetX > ROW_SWIPE_THRESHOLD) return 'repeat';
  if (offsetX < -ROW_SWIPE_THRESHOLD) return 'delete';
  return null;
}

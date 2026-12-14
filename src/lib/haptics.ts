import {
  hapticCaution,
  hapticSuccess,
  hapticTick,
  isHapticsEnabled,
} from '../utils/haptics';

export type HapticPattern = 'light' | 'confirm' | 'destructive';

export const HAPTIC_PATTERNS: Record<HapticPattern, number | number[]> = {
  light: 8,
  confirm: [10, 30, 12],
  destructive: 18,
};

export function haptic(pattern: HapticPattern): boolean {
  if (!isHapticsEnabled()) {
    return false;
  }

  if (pattern === 'light') hapticTick();
  else if (pattern === 'confirm') hapticSuccess();
  else hapticCaution();

  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return false;
  }
  try {
    return navigator.vibrate(HAPTIC_PATTERNS[pattern]);
  } catch {
    return false;
  }
}

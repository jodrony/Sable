import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

const APPEARANCE_STORAGE_KEY = 'sable_appearance_prefs';
const HAPTIC_COOLDOWN_MS = 55;

let hapticsEnabledCache: boolean | null = null;
let lastHapticTime = 0;

export function setHapticsEnabledState(enabled: boolean): void {
  hapticsEnabledCache = enabled;
}

export function isHapticsEnabled(): boolean {
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(APPEARANCE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { hapticsEnabled?: unknown };
        if (typeof parsed.hapticsEnabled === 'boolean') {
          hapticsEnabledCache = parsed.hapticsEnabled;
          return parsed.hapticsEnabled;
        }
      }
    } catch {
      // Fall back to in-memory cache
    }
  }
  return hapticsEnabledCache ?? true;
}

function claimHapticSlot(): boolean {
  if (!isHapticsEnabled()) return false;
  try {
    if (typeof window === 'undefined' || !Capacitor.isNativePlatform()) {
      return false;
    }
  } catch {
    return false;
  }

  const now = Date.now();
  if (now - lastHapticTime < HAPTIC_COOLDOWN_MS) {
    return false;
  }
  lastHapticTime = now;
  return true;
}

/**
 * Ultra-light, dry micro-click for tabs, calendar dates, filter chips, and keypad ticks.
 */
export function hapticTick(): void {
  if (!claimHapticSlot()) return;
  void (async () => {
    try {
      await Haptics.selectionStart();
      await Haptics.selectionChanged();
    } catch {
      // Ignore cleanly on unsupported environments
    }
  })();
}

/**
 * Clean mechanical detent for toggles, segmented switches, radio cards, and drawers/sheets.
 */
export function hapticSnap(): void {
  if (!claimHapticSlot()) return;
  try {
    void Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
  } catch {
    // Ignore cleanly on unsupported environments
  }
}

/**
 * Solid, deliberate tap for completing goals, applying settings, or logging Saved Items.
 */
export function hapticCommit(): void {
  if (!claimHapticSlot()) return;
  try {
    void Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
  } catch {
    // Ignore cleanly on unsupported environments
  }
}

/**
 * Distinct confirmation pulse for saving transactions or balance updates.
 */
export function hapticSuccess(): void {
  if (!claimHapticSlot()) return;
  try {
    void Haptics.notification({ type: NotificationType.Success }).catch(() => {});
  } catch {
    // Ignore cleanly on unsupported environments
  }
}

/**
 * Crisp cautionary tap for Undo, deletions, or invalid empty/zero submit attempts.
 */
export function hapticCaution(): void {
  if (!claimHapticSlot()) return;
  try {
    void Haptics.notification({ type: NotificationType.Warning }).catch(() => {});
  } catch {
    // Ignore cleanly on unsupported environments
  }
}

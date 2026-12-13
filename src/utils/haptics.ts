import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

const APPEARANCE_STORAGE_KEY = 'sable_appearance_prefs';

let hapticsEnabledCache: boolean | null = null;
let lastTickAt = 0;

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

function canTriggerNativeHaptic(): boolean {
  if (!isHapticsEnabled()) return false;
  try {
    return typeof window !== 'undefined' && Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function tapTick(): void {
  if (!canTriggerNativeHaptic()) return;
  const now = Date.now();
  if (now - lastTickAt < 55) return;
  lastTickAt = now;

  try {
    void Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {
      try {
        void Haptics.vibrate({ duration: 15 }).catch(() => {});
      } catch {
        // Ignore cleanly
      }
    });
  } catch {
    // Ignore cleanly on unsupported environments
  }
}

export function tapLight(): void {
  tapTick();
}

export function tapHeavy(): void {
  if (!canTriggerNativeHaptic()) return;
  lastTickAt = Date.now();
  try {
    void Haptics.impact({ style: ImpactStyle.Heavy }).catch(() => {
      try {
        void Haptics.vibrate({ duration: 24 }).catch(() => {});
      } catch {
        // Ignore cleanly
      }
    });
  } catch {
    // Ignore cleanly on unsupported environments
  }
}

export function tapMedium(): void {
  tapHeavy();
}

export function notifySuccess(): void {
  if (!canTriggerNativeHaptic()) return;
  lastTickAt = Date.now();
  try {
    void Haptics.notification({ type: NotificationType.Success }).catch(() => {
      try {
        void Haptics.vibrate({ duration: 20 }).catch(() => {});
      } catch {
        // Ignore cleanly
      }
    });
  } catch {
    // Ignore cleanly on unsupported environments
  }
}

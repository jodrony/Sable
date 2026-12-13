import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import type { ResolvedTheme } from '../context/AppearanceContext';

let overlayConfigured = false;

export function isNativeCapacitor(): boolean {
  try {
    return typeof window !== 'undefined' && Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export async function syncNativeStatusBar(resolvedTheme: ResolvedTheme): Promise<void> {
  if (!isNativeCapacitor()) return;

  try {
    if (!overlayConfigured) {
      overlayConfigured = true;
      await StatusBar.setOverlaysWebView({ overlay: true });
      await StatusBar.setBackgroundColor({ color: '#00000000' });
    }
    await StatusBar.setStyle({
      style: resolvedTheme === 'dark' ? Style.Dark : Style.Light,
    });
  } catch {
    // Ignore status bar errors gracefully on unsupported runtimes
  }
}

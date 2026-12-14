import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { setHapticsEnabledState } from '../utils/haptics';
import { isNativeCapacitor, syncNativeStatusBar } from '../utils/statusBar';
import {
  buildAtmosphereBackground,
  getAtmosphereStage,
  PRESET_GRADIENT_LIST,
  PRESET_GRADIENTS,
  type AtmosphereStage,
  type GradientId,
  type SurfaceStyle,
} from '../lib/atmosphere';

export {
  buildAtmosphereBackground,
  getAtmosphereStage,
  PRESET_GRADIENT_LIST,
  PRESET_GRADIENTS,
  type AtmosphereStage,
  type GradientId,
  type SurfaceStyle,
};

export const APPEARANCE_STORAGE_KEY = 'sable_appearance_prefs';

export type ThemeMode = 'dark' | 'light' | 'system';
export type MotionMode = 'fluid' | 'reduced' | 'off';
export type ResolvedTheme = 'dark' | 'light';
export type AccentId = 'sand' | 'terracotta' | 'moss' | 'cobalt' | 'brass' | 'plum';

export interface AccentTokens {
  accent: string;
  contrast: string;
  surface: string;
  border: string;
  glow: string;
}

export interface AccentPalette {
  id: AccentId;
  label: string;
  dark: AccentTokens;
  light: AccentTokens;
}

export const ACCENT_PALETTES: Record<AccentId, AccentPalette> = {
  sand: {
    id: 'sand',
    label: 'Sand',
    dark: {
      accent: '#D6B48C',
      contrast: '#0B0C0E',
      surface: 'rgba(214, 180, 140, 0.16)',
      border: 'rgba(214, 180, 140, 0.40)',
      glow: 'rgba(214, 180, 140, 0.15)',
    },
    light: {
      accent: '#8C6239',
      contrast: '#FFFFFF',
      surface: 'rgba(140, 98, 57, 0.15)',
      border: 'rgba(140, 98, 57, 0.38)',
      glow: 'rgba(140, 98, 57, 0.11)',
    },
  },
  terracotta: {
    id: 'terracotta',
    label: 'Terracotta',
    dark: {
      accent: '#D97757',
      contrast: '#0B0C0E',
      surface: 'rgba(217, 119, 87, 0.16)',
      border: 'rgba(217, 119, 87, 0.40)',
      glow: 'rgba(217, 119, 87, 0.15)',
    },
    light: {
      accent: '#B5492B',
      contrast: '#FFFFFF',
      surface: 'rgba(181, 73, 43, 0.15)',
      border: 'rgba(181, 73, 43, 0.38)',
      glow: 'rgba(181, 73, 43, 0.11)',
    },
  },
  moss: {
    id: 'moss',
    label: 'Moss',
    dark: {
      accent: '#7FA68A',
      contrast: '#0B0C0E',
      surface: 'rgba(127, 166, 138, 0.16)',
      border: 'rgba(127, 166, 138, 0.40)',
      glow: 'rgba(127, 166, 138, 0.15)',
    },
    light: {
      accent: '#3D6B4B',
      contrast: '#FFFFFF',
      surface: 'rgba(61, 107, 75, 0.15)',
      border: 'rgba(61, 107, 75, 0.38)',
      glow: 'rgba(61, 107, 75, 0.11)',
    },
  },
  cobalt: {
    id: 'cobalt',
    label: 'Cobalt',
    dark: {
      accent: '#7398B8',
      contrast: '#0B0C0E',
      surface: 'rgba(115, 152, 184, 0.16)',
      border: 'rgba(115, 152, 184, 0.40)',
      glow: 'rgba(115, 152, 184, 0.15)',
    },
    light: {
      accent: '#355C7D',
      contrast: '#FFFFFF',
      surface: 'rgba(53, 92, 125, 0.15)',
      border: 'rgba(53, 92, 125, 0.38)',
      glow: 'rgba(53, 92, 125, 0.11)',
    },
  },
  brass: {
    id: 'brass',
    label: 'Brass',
    dark: {
      accent: '#D4A359',
      contrast: '#0B0C0E',
      surface: 'rgba(212, 163, 89, 0.16)',
      border: 'rgba(212, 163, 89, 0.40)',
      glow: 'rgba(212, 163, 89, 0.15)',
    },
    light: {
      accent: '#9A6B21',
      contrast: '#FFFFFF',
      surface: 'rgba(154, 107, 33, 0.15)',
      border: 'rgba(154, 107, 33, 0.38)',
      glow: 'rgba(154, 107, 33, 0.11)',
    },
  },
  plum: {
    id: 'plum',
    label: 'Plum',
    dark: {
      accent: '#B87A96',
      contrast: '#0B0C0E',
      surface: 'rgba(184, 122, 150, 0.16)',
      border: 'rgba(184, 122, 150, 0.40)',
      glow: 'rgba(184, 122, 150, 0.15)',
    },
    light: {
      accent: '#823F5E',
      contrast: '#FFFFFF',
      surface: 'rgba(130, 63, 94, 0.15)',
      border: 'rgba(130, 63, 94, 0.38)',
      glow: 'rgba(130, 63, 94, 0.11)',
    },
  },
};

export const ACCENT_LIST: AccentPalette[] = Object.values(ACCENT_PALETTES);

export interface AppearancePreferences {
  themeMode: ThemeMode;
  motionMode: MotionMode;
  hapticsEnabled: boolean;
  accentId: AccentId;
  surfaceStyle: SurfaceStyle;
  gradientId: GradientId;
}

export const DEFAULT_APPEARANCE_PREFS: AppearancePreferences = {
  themeMode: 'dark',
  motionMode: 'fluid',
  hapticsEnabled: true,
  accentId: 'sand',
  surfaceStyle: 'solid',
  gradientId: 'aurora-mineral',
};

const LEGACY_ACCENT_MAP: Record<string, AccentId> = {
  sage: 'moss',
  glacier: 'cobalt',
  lavender: 'plum',
  amber: 'brass',
  rose: 'terracotta',
};

const LEGACY_GRADIENT_MAP: Record<string, GradientId> = {
  'obsidian-sand': 'aurora-mineral',
  'slate-mist': 'nordic-dusk',
  'dusk-clay': 'solstice-clay',
  'dusk-terracotta': 'solstice-clay',
  'forest-stone': 'sage-ochre',
  'midnight-plum': 'velvet-graphite',
};

export function resolveSurfaceAccentTokens(params: {
  surfaceStyle: SurfaceStyle;
  accentId: AccentId;
  gradientId: GradientId;
  atmosphereStage: AtmosphereStage;
  theme: ResolvedTheme;
}): AccentTokens {
  const { surfaceStyle, accentId, gradientId, atmosphereStage, theme } = params;
  if (surfaceStyle === 'atmosphere') {
    return atmosphereStage[theme].accentTokens;
  }
  if (surfaceStyle === 'gradient') {
    return PRESET_GRADIENTS[gradientId][theme].accentTokens;
  }
  return ACCENT_PALETTES[accentId][theme];
}

function resolveAccentId(value: unknown): AccentId {
  if (typeof value === 'string') {
    if (value in ACCENT_PALETTES) return value as AccentId;
    if (value in LEGACY_ACCENT_MAP) return LEGACY_ACCENT_MAP[value];
  }
  return DEFAULT_APPEARANCE_PREFS.accentId;
}

function resolveSurfaceStyle(value: unknown): SurfaceStyle {
  if (value === 'solid' || value === 'atmosphere' || value === 'gradient') {
    return value;
  }
  return DEFAULT_APPEARANCE_PREFS.surfaceStyle;
}

function resolveGradientId(value: unknown): GradientId {
  if (typeof value === 'string') {
    if (value in PRESET_GRADIENTS) return value as GradientId;
    if (value in LEGACY_GRADIENT_MAP) return LEGACY_GRADIENT_MAP[value];
  }
  return DEFAULT_APPEARANCE_PREFS.gradientId;
}

function readInitialPreferences(): AppearancePreferences {
  if (typeof window === 'undefined') return { ...DEFAULT_APPEARANCE_PREFS };
  try {
    const raw = window.localStorage.getItem(APPEARANCE_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_APPEARANCE_PREFS };
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      themeMode:
        parsed.themeMode === 'dark' ||
        parsed.themeMode === 'light' ||
        parsed.themeMode === 'system'
          ? parsed.themeMode
          : DEFAULT_APPEARANCE_PREFS.themeMode,
      motionMode:
        parsed.motionMode === 'fluid' ||
        parsed.motionMode === 'reduced' ||
        parsed.motionMode === 'off'
          ? parsed.motionMode
          : DEFAULT_APPEARANCE_PREFS.motionMode,
      hapticsEnabled:
        typeof parsed.hapticsEnabled === 'boolean'
          ? parsed.hapticsEnabled
          : DEFAULT_APPEARANCE_PREFS.hapticsEnabled,
      accentId: resolveAccentId(parsed.accentId),
      surfaceStyle: resolveSurfaceStyle(parsed.surfaceStyle),
      gradientId: resolveGradientId(parsed.gradientId),
    };
  } catch {
    return { ...DEFAULT_APPEARANCE_PREFS };
  }
}

function getSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return true;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function persistPreferences(prefs: AppearancePreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

interface AppearanceContextValue {
  prefs: AppearancePreferences;
  resolvedTheme: ResolvedTheme;
  systemTheme: ResolvedTheme;
  activeAccent: AccentTokens;
  atmosphereStage: AtmosphereStage;
  canvasAtmosphere: string;
  setThemeMode: (mode: ThemeMode) => void;
  setMotionMode: (mode: MotionMode) => void;
  setHapticsEnabled: (enabled: boolean) => void;
  setAccentId: (accentId: AccentId) => void;
  setSurfaceStyle: (surfaceStyle: SurfaceStyle) => void;
  setGradientId: (gradientId: GradientId) => void;
  applyThemeAndAccent: (themeMode: ThemeMode, accentId: AccentId) => void;
  applyAppearanceDraft: (patch: {
    themeMode: ThemeMode;
    accentId: AccentId;
    surfaceStyle: SurfaceStyle;
    gradientId: GradientId;
  }) => void;
  restoreAppearancePreferences: (nextPrefs: AppearancePreferences) => void;
  resetSetting: <K extends keyof AppearancePreferences>(key: K) => void;
  resetAllAppearance: () => void;
}

const AppearanceContext = createContext<AppearanceContextValue | null>(null);

const ATMOSPHERE_CHECK_INTERVAL_MS = 60_000;

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<AppearancePreferences>(() => readInitialPreferences());
  const [systemDark, setSystemDark] = useState<boolean>(() => getSystemPrefersDark());
  const [atmosphereStage, setAtmosphereStage] = useState<AtmosphereStage>(() =>
    getAtmosphereStage()
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (event: MediaQueryListEvent) => {
      setSystemDark(event.matches);
    };
    setSystemDark(media.matches);
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncStage = () => {
      const next = getAtmosphereStage();
      setAtmosphereStage((prev) => (prev.id === next.id ? prev : next));
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') syncStage();
    };
    syncStage();
    window.addEventListener('focus', syncStage);
    document.addEventListener('visibilitychange', handleVisibility);
    const interval = window.setInterval(syncStage, ATMOSPHERE_CHECK_INTERVAL_MS);
    return () => {
      window.removeEventListener('focus', syncStage);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(interval);
    };
  }, []);

  const systemTheme: ResolvedTheme = systemDark ? 'dark' : 'light';
  const resolvedTheme: ResolvedTheme =
    prefs.themeMode === 'system' ? systemTheme : prefs.themeMode;
  const activeAccent = useMemo(
    () =>
      resolveSurfaceAccentTokens({
        surfaceStyle: prefs.surfaceStyle,
        accentId: prefs.accentId,
        gradientId: prefs.gradientId,
        atmosphereStage,
        theme: resolvedTheme,
      }),
    [prefs.surfaceStyle, prefs.accentId, prefs.gradientId, atmosphereStage, resolvedTheme]
  );
  const canvasAtmosphere = useMemo(() => {
    if (prefs.surfaceStyle === 'atmosphere') {
      return buildAtmosphereBackground(atmosphereStage, resolvedTheme);
    }
    if (prefs.surfaceStyle === 'gradient') {
      return PRESET_GRADIENTS[prefs.gradientId][resolvedTheme].background;
    }
    return 'none';
  }, [prefs.surfaceStyle, prefs.gradientId, atmosphereStage, resolvedTheme]);

  useLayoutEffect(() => {
    setHapticsEnabledState(prefs.hapticsEnabled);
    if (typeof document === 'undefined') return;

    const root = document.documentElement;
    root.setAttribute('data-theme', resolvedTheme);
    root.setAttribute('data-motion', prefs.motionMode);
    root.setAttribute('data-accent', prefs.accentId);
    root.setAttribute('data-surface', prefs.surfaceStyle);
    if (isNativeCapacitor()) {
      root.setAttribute('data-platform', 'native');
    } else {
      root.removeAttribute('data-platform');
    }
    root.classList.toggle('dark', resolvedTheme === 'dark');
    root.classList.toggle('light', resolvedTheme === 'light');

    root.style.setProperty('--accent', activeAccent.accent);
    root.style.setProperty('--accent-contrast', activeAccent.contrast);
    root.style.setProperty('--accent-surface', activeAccent.surface);
    root.style.setProperty('--accent-border', activeAccent.border);
    root.style.setProperty('--accent-glow', activeAccent.glow);
    root.style.setProperty('--accent-soft', activeAccent.surface);
    root.style.setProperty('--accent-contrast-text', activeAccent.contrast);
    root.style.setProperty('--canvas-atmosphere', canvasAtmosphere);

    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      const metaColor =
        prefs.surfaceStyle === 'atmosphere'
          ? resolvedTheme === 'light'
            ? atmosphereStage.light.base
            : atmosphereStage.dark.base
          : resolvedTheme === 'light'
            ? '#F5F3EE'
            : '#070709';
      themeMeta.setAttribute('content', metaColor);
    }

    void syncNativeStatusBar(resolvedTheme);
  }, [
    resolvedTheme,
    prefs.motionMode,
    prefs.hapticsEnabled,
    prefs.accentId,
    prefs.surfaceStyle,
    activeAccent,
    atmosphereStage,
    canvasAtmosphere,
  ]);

  const updatePrefs = useCallback(
    (updater: (prev: AppearancePreferences) => AppearancePreferences) => {
      setPrefs((prev) => {
        const next = updater(prev);
        persistPreferences(next);
        return next;
      });
    },
    []
  );

  const setThemeMode = useCallback(
    (themeMode: ThemeMode) => updatePrefs((prev) => ({ ...prev, themeMode })),
    [updatePrefs]
  );

  const setMotionMode = useCallback(
    (motionMode: MotionMode) => updatePrefs((prev) => ({ ...prev, motionMode })),
    [updatePrefs]
  );

  const setHapticsEnabled = useCallback(
    (hapticsEnabled: boolean) => updatePrefs((prev) => ({ ...prev, hapticsEnabled })),
    [updatePrefs]
  );

  const setAccentId = useCallback(
    (accentId: AccentId) => updatePrefs((prev) => ({ ...prev, accentId })),
    [updatePrefs]
  );

  const setSurfaceStyle = useCallback(
    (surfaceStyle: SurfaceStyle) => updatePrefs((prev) => ({ ...prev, surfaceStyle })),
    [updatePrefs]
  );

  const setGradientId = useCallback(
    (gradientId: GradientId) => updatePrefs((prev) => ({ ...prev, gradientId })),
    [updatePrefs]
  );

  const applyThemeAndAccent = useCallback(
    (themeMode: ThemeMode, accentId: AccentId) =>
      updatePrefs((prev) => ({ ...prev, themeMode, accentId })),
    [updatePrefs]
  );

  const applyAppearanceDraft = useCallback(
    (patch: {
      themeMode: ThemeMode;
      accentId: AccentId;
      surfaceStyle: SurfaceStyle;
      gradientId: GradientId;
    }) =>
      updatePrefs((prev) => ({
        ...prev,
        themeMode: patch.themeMode,
        accentId: patch.accentId,
        surfaceStyle: patch.surfaceStyle,
        gradientId: patch.gradientId,
      })),
    [updatePrefs]
  );

  const resetSetting = useCallback(
    <K extends keyof AppearancePreferences>(key: K) => {
      updatePrefs((prev) => ({
        ...prev,
        [key]: DEFAULT_APPEARANCE_PREFS[key],
      }));
    },
    [updatePrefs]
  );

  const resetAllAppearance = useCallback(() => {
    const cleanDefaults = { ...DEFAULT_APPEARANCE_PREFS };
    persistPreferences(cleanDefaults);
    setPrefs(cleanDefaults);
  }, []);

  const restoreAppearancePreferences = useCallback(
    (nextPrefs: AppearancePreferences) => {
      const sanitized: AppearancePreferences = {
        themeMode:
          nextPrefs.themeMode === 'dark' ||
          nextPrefs.themeMode === 'light' ||
          nextPrefs.themeMode === 'system'
            ? nextPrefs.themeMode
            : DEFAULT_APPEARANCE_PREFS.themeMode,
        motionMode:
          nextPrefs.motionMode === 'fluid' ||
          nextPrefs.motionMode === 'reduced' ||
          nextPrefs.motionMode === 'off'
            ? nextPrefs.motionMode
            : DEFAULT_APPEARANCE_PREFS.motionMode,
        hapticsEnabled:
          typeof nextPrefs.hapticsEnabled === 'boolean'
            ? nextPrefs.hapticsEnabled
            : DEFAULT_APPEARANCE_PREFS.hapticsEnabled,
        accentId: resolveAccentId(nextPrefs.accentId),
        surfaceStyle: resolveSurfaceStyle(nextPrefs.surfaceStyle),
        gradientId: resolveGradientId(nextPrefs.gradientId),
      };
      persistPreferences(sanitized);
      setPrefs(sanitized);
    },
    []
  );

  const value = useMemo<AppearanceContextValue>(
    () => ({
      prefs,
      resolvedTheme,
      systemTheme,
      activeAccent,
      atmosphereStage,
      canvasAtmosphere,
      setThemeMode,
      setMotionMode,
      setHapticsEnabled,
      setAccentId,
      setSurfaceStyle,
      setGradientId,
      applyThemeAndAccent,
      applyAppearanceDraft,
      restoreAppearancePreferences,
      resetSetting,
      resetAllAppearance,
    }),
    [
      prefs,
      resolvedTheme,
      systemTheme,
      activeAccent,
      atmosphereStage,
      canvasAtmosphere,
      setThemeMode,
      setMotionMode,
      setHapticsEnabled,
      setAccentId,
      setSurfaceStyle,
      setGradientId,
      applyThemeAndAccent,
      applyAppearanceDraft,
      restoreAppearancePreferences,
      resetSetting,
      resetAllAppearance,
    ]
  );

  return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>;
}

export function useAppearance(): AppearanceContextValue {
  const ctx = useContext(AppearanceContext);
  if (!ctx) {
    throw new Error('useAppearance must be used inside AppearanceProvider');
  }
  return ctx;
}

export function useMotionBehavior() {
  const { prefs } = useAppearance();
  return useMemo(
    () => ({
      motionMode: prefs.motionMode,
      isFluid: prefs.motionMode === 'fluid',
      isReduced: prefs.motionMode === 'reduced',
      isOff: prefs.motionMode === 'off',
    }),
    [prefs.motionMode]
  );
}

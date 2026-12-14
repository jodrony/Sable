import { useEffect, useState, type CSSProperties } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronDown, Palette, Plus, RotateCcw } from 'lucide-react';
import {
  ACCENT_LIST,
  ACCENT_PALETTES,
  DEFAULT_APPEARANCE_PREFS,
  PRESET_GRADIENT_LIST,
  PRESET_GRADIENTS,
  buildAtmosphereBackground,
  resolveSurfaceAccentTokens,
  useAppearance,
  type AccentId,
  type GradientId,
  type MotionMode,
  type SurfaceStyle,
  type ThemeMode,
} from '../context/AppearanceContext';
import { TAB_SPRING, TAP_SPRING } from '../lib/motion';
import { hapticCommit, hapticSnap } from '../utils/haptics';
import { GlassSegmented } from './glass/GlassSegmented';
import { GlassSheet } from './glass/GlassSheet';

interface AppearanceSheetProps {
  open: boolean;
  onClose: () => void;
  onNotify?: (message: string) => void;
}

type AccordionSection = 'theme' | 'motion';

const THEME_LABELS: Record<ThemeMode, string> = {
  dark: 'Dark',
  light: 'Light',
  system: 'System',
};

const SURFACE_LABELS: Record<SurfaceStyle, string> = {
  solid: 'Solid',
  atmosphere: 'Atmosphere',
  gradient: 'Gradient',
};

const MOTION_LABELS: Record<MotionMode, string> = {
  fluid: 'Fluid Mode',
  reduced: 'Reduced Motion',
  off: 'Motion Off',
};

const MOTION_OPTIONS: {
  value: MotionMode;
  title: string;
  recommended?: boolean;
}[] = [
  { value: 'fluid', title: 'Fluid Mode' },
  { value: 'reduced', title: 'Reduced Motion', recommended: true },
  { value: 'off', title: 'Motion Off' },
];

export function AppearanceSheet({ open, onClose, onNotify }: AppearanceSheetProps) {
  const {
    prefs,
    systemTheme,
    atmosphereStage,
    setMotionMode,
    setHapticsEnabled,
    applyAppearanceDraft,
    resetSetting,
    resetAllAppearance,
  } = useAppearance();

  const [openSection, setOpenSection] = useState<AccordionSection | null>('theme');
  const [draftTheme, setDraftTheme] = useState<ThemeMode>(prefs.themeMode);
  const [draftAccent, setDraftAccent] = useState<AccentId>(prefs.accentId);
  const [draftSurface, setDraftSurface] = useState<SurfaceStyle>(prefs.surfaceStyle);
  const [draftGradient, setDraftGradient] = useState<GradientId>(prefs.gradientId);

  useEffect(() => {
    if (!open) return;
    setDraftTheme(prefs.themeMode);
    setDraftAccent(prefs.accentId);
    setDraftSurface(prefs.surfaceStyle);
    setDraftGradient(prefs.gradientId);
  }, [open, prefs.themeMode, prefs.accentId, prefs.surfaceStyle, prefs.gradientId]);

  const hasDraftChanges =
    draftTheme !== prefs.themeMode ||
    draftAccent !== prefs.accentId ||
    draftSurface !== prefs.surfaceStyle ||
    draftGradient !== prefs.gradientId;

  const previewTheme = draftTheme === 'system' ? systemTheme : draftTheme;
  const previewTokens = resolveSurfaceAccentTokens({
    surfaceStyle: draftSurface,
    accentId: draftAccent,
    gradientId: draftGradient,
    atmosphereStage,
    theme: previewTheme,
  });
  const previewIsLight = previewTheme === 'light';
  const previewSurfaceBackground =
    draftSurface === 'atmosphere'
      ? buildAtmosphereBackground(atmosphereStage, previewTheme)
      : draftSurface === 'gradient'
        ? PRESET_GRADIENTS[draftGradient][previewTheme].background
        : 'none';

  const isThemeDefault = draftTheme === DEFAULT_APPEARANCE_PREFS.themeMode;
  const isSurfaceDefault = draftSurface === DEFAULT_APPEARANCE_PREFS.surfaceStyle;
  const isGradientDefault = draftGradient === DEFAULT_APPEARANCE_PREFS.gradientId;
  const isAccentDefault = draftAccent === DEFAULT_APPEARANCE_PREFS.accentId;
  const isMotionDefault = prefs.motionMode === DEFAULT_APPEARANCE_PREFS.motionMode;
  const isHapticsDefault = prefs.hapticsEnabled === DEFAULT_APPEARANCE_PREFS.hapticsEnabled;

  const toggleSection = (section: AccordionSection) => {
    hapticSnap();
    setOpenSection((prev) => (prev === section ? null : section));
  };

  const handleApplyDraft = () => {
    hapticCommit();
    applyAppearanceDraft({
      themeMode: draftTheme,
      accentId: draftAccent,
      surfaceStyle: draftSurface,
      gradientId: draftGradient,
    });
    onNotify?.('Appearance updated');
  };

  const handleDiscardDraft = () => {
    hapticSnap();
    setDraftTheme(prefs.themeMode);
    setDraftAccent(prefs.accentId);
    setDraftSurface(prefs.surfaceStyle);
    setDraftGradient(prefs.gradientId);
  };

  return (
    <GlassSheet open={open} onClose={onClose} ariaLabel="Preferences">
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <Palette aria-hidden="true" className="h-4 w-4 text-[#8E8E93]" />
            <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-[#F4F4F5]">
              Preferences
            </h2>
          </div>
          <span className="select-none text-[11px] font-semibold tracking-[0.22em] text-[#8E8E93]/60">
            APPEARANCE
          </span>
        </div>

        {/* Live Mini-Preview Card */}
        <div id="appearance-preview-slot" className="flex flex-col gap-2.5">
          <div
            aria-label="Live appearance preview"
            style={
              {
                '--accent': previewTokens.accent,
                '--accent-contrast': previewTokens.contrast,
                '--accent-surface': previewTokens.surface,
                '--accent-border': previewTokens.border,
                '--accent-glow': previewTokens.glow,
                backgroundColor: previewIsLight ? '#F5F3EE' : '#09090C',
                backgroundImage: previewSurfaceBackground,
                borderColor: previewTokens.border,
                color: previewIsLight ? '#141416' : '#F4F4F5',
              } as CSSProperties
            }
            className="relative overflow-hidden rounded-[20px] border p-3.5 transition-colors duration-200"
          >
            <div
              aria-hidden="true"
              style={{
                background:
                  'radial-gradient(ellipse 92% 68% at 50% -12%, var(--accent-glow) 0%, transparent 74%)',
                opacity: draftSurface === 'solid' ? 1 : draftSurface === 'gradient' ? 0.2 : 0.45,
              }}
              className="pointer-events-none absolute inset-0"
            />

            <div className="relative z-10">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p
                    style={{ color: previewIsLight ? '#57575F' : '#8E8E93' }}
                    className="text-[11px] font-medium"
                  >
                    Spendable
                  </p>
                  <p className="mt-0.5 text-[22px] font-semibold leading-none tracking-[-0.02em] tabular-nums">
                    <span style={{ color: 'var(--accent)' }}>₹</span>4,280
                  </p>
                  <div
                    style={{
                      backgroundColor: previewIsLight
                        ? 'rgba(20,20,22,0.08)'
                        : 'rgba(255,255,255,0.08)',
                    }}
                    className="mt-2 flex h-[3px] w-24 gap-[2px] overflow-hidden rounded-full"
                  >
                    <span className="h-full w-3/5 rounded-full bg-[#94A3B8]" />
                    <span
                      style={{ backgroundColor: 'var(--accent)' }}
                      className="h-full w-2/5 rounded-full"
                    />
                  </div>
                </div>

                <div
                  style={{
                    backgroundColor:
                      draftSurface === 'gradient'
                        ? previewIsLight
                          ? 'rgba(255, 255, 255, 0.78)'
                          : 'rgba(14, 15, 20, 0.72)'
                        : previewIsLight
                          ? '#FFFFFF'
                          : '#141418',
                    borderColor:
                      draftSurface === 'gradient'
                        ? 'var(--accent-border)'
                        : previewIsLight
                          ? 'rgba(20,20,22,0.1)'
                          : 'rgba(255,255,255,0.09)',
                  }}
                  className="grid grid-cols-2 rounded-full border p-0.5 text-[10.5px] font-medium"
                >
                  <span
                    style={{
                      backgroundColor: 'var(--accent-surface)',
                      border: '1px solid var(--accent-border)',
                      color: previewIsLight ? '#141416' : '#F4F4F5',
                    }}
                    className="rounded-full px-2.5 py-0.5"
                  >
                    UPI
                  </span>
                  <span
                    style={{ color: previewIsLight ? '#57575F' : '#8E8E93' }}
                    className="px-2.5 py-0.5"
                  >
                    Cash
                  </span>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between gap-2">
                <div
                  style={{
                    backgroundColor:
                      draftSurface === 'gradient'
                        ? previewIsLight
                          ? 'rgba(255, 255, 255, 0.78)'
                          : 'rgba(14, 15, 20, 0.72)'
                        : previewIsLight
                          ? '#FFFFFF'
                          : '#111115',
                    borderColor: 'var(--accent-border)',
                  }}
                  className="flex flex-1 items-center justify-between rounded-2xl border px-3 py-2 text-[12px]"
                >
                  <span className="flex items-center gap-2 font-medium">
                    <span
                      style={{ backgroundColor: 'var(--accent)' }}
                      className="h-1.5 w-1.5 rounded-full"
                    />
                    <span>Chai</span>
                  </span>
                  <span className="font-semibold tabular-nums">₹20</span>
                </div>

                <span
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-contrast)',
                  }}
                  className="inline-flex items-center gap-1 rounded-full px-3 py-2 text-[11.5px] font-semibold"
                >
                  <Plus aria-hidden="true" className="h-3 w-3" />
                  <span>Log</span>
                </span>
              </div>
            </div>
          </div>

          <AnimatePresence initial={false}>
            {hasDraftChanges && (
              <motion.div
                key="draft-action-bar"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={TAB_SPRING}
                className="flex items-center justify-end gap-2 px-1"
              >
                <button
                  type="button"
                  onClick={handleDiscardDraft}
                  className="rounded-full border border-white/[0.1] bg-white/[0.04] px-3.5 py-1.5 text-[12px] font-medium text-[#8E8E93] transition-colors hover:text-[#F4F4F5]"
                >
                  Discard
                </button>
                <button
                  type="button"
                  onClick={handleApplyDraft}
                  style={{
                    backgroundColor: previewTokens.accent,
                    color: previewTokens.contrast,
                  }}
                  className="inline-flex items-center gap-1 rounded-full px-4 py-1.5 text-[12px] font-semibold transition-colors hover:brightness-105"
                >
                  <Check aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Apply</span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Collapsible Section 1: Theme & Surface */}
        <div className="obsidian-surface overflow-hidden rounded-[20px] px-3.5 py-1">
          <button
            type="button"
            aria-expanded={openSection === 'theme'}
            onClick={() => toggleSection('theme')}
            className="flex min-h-[50px] w-full items-center justify-between gap-3 rounded-2xl py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          >
            <span className="text-[14.5px] font-medium text-[#F4F4F5]/92">
              Theme & Surface
            </span>
            <span className="flex shrink-0 items-center gap-2">
              <span className="text-[12.5px] text-[#8E8E93]">
                {THEME_LABELS[draftTheme]} · {SURFACE_LABELS[draftSurface]}
              </span>
              <ChevronDown
                aria-hidden="true"
                className={`h-4 w-4 text-[#8E8E93] transition-transform duration-200 ${
                  openSection === 'theme' ? 'rotate-180 text-[#F4F4F5]/85' : ''
                }`}
              />
            </span>
          </button>

          <AnimatePresence initial={false}>
            {openSection === 'theme' && (
              <motion.div
                key="section-theme"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={TAB_SPRING}
                className="overflow-hidden"
              >
                <div className="flex flex-col gap-3.5 border-t border-white/[0.06] pb-3.5 pt-3">
                  {/* Theme Mode */}
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between px-1">
                      <span className="text-[12.5px] font-medium text-[#8E8E93]">Mode</span>
                      <button
                        type="button"
                        disabled={isThemeDefault && prefs.themeMode === DEFAULT_APPEARANCE_PREFS.themeMode}
                        onClick={() => {
                          hapticSnap();
                          setDraftTheme(DEFAULT_APPEARANCE_PREFS.themeMode);
                          resetSetting('themeMode');
                        }}
                        aria-label="Reset theme preference"
                        title="Reset theme"
                        className="flex h-6 w-6 items-center justify-center rounded-full text-[#8E8E93] transition-colors hover:bg-white/[0.06] hover:text-[#F4F4F5] disabled:pointer-events-none disabled:opacity-25"
                      >
                        <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <GlassSegmented<ThemeMode>
                      options={[
                        { value: 'dark', label: 'Dark' },
                        { value: 'light', label: 'Light' },
                        { value: 'system', label: 'System' },
                      ]}
                      value={draftTheme}
                      onChange={(next) => {
                        hapticSnap();
                        setDraftTheme(next);
                      }}
                      layoutId="appearanceThemeToggle"
                      ariaLabel="Theme mode"
                      size="sm"
                    />
                  </div>

                  {/* Surface Style */}
                  <div className="flex flex-col gap-2 border-t border-white/[0.06] pt-3">
                    <div className="flex items-center justify-between px-1">
                      <span className="text-[12.5px] font-medium text-[#8E8E93]">Surface</span>
                      <button
                        type="button"
                        disabled={
                          isSurfaceDefault &&
                          prefs.surfaceStyle === DEFAULT_APPEARANCE_PREFS.surfaceStyle
                        }
                        onClick={() => {
                          hapticSnap();
                          setDraftSurface(DEFAULT_APPEARANCE_PREFS.surfaceStyle);
                          resetSetting('surfaceStyle');
                        }}
                        aria-label="Reset surface style"
                        title="Reset surface"
                        className="flex h-6 w-6 items-center justify-center rounded-full text-[#8E8E93] transition-colors hover:bg-white/[0.06] hover:text-[#F4F4F5] disabled:pointer-events-none disabled:opacity-25"
                      >
                        <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <GlassSegmented<SurfaceStyle>
                      options={[
                        { value: 'solid', label: 'Solid' },
                        { value: 'atmosphere', label: 'Atmosphere' },
                        { value: 'gradient', label: 'Gradient' },
                      ]}
                      value={draftSurface}
                      onChange={(next) => {
                        hapticSnap();
                        setDraftSurface(next);
                      }}
                      layoutId="appearanceSurfaceToggle"
                      ariaLabel="Surface style"
                      size="sm"
                    />

                    {draftSurface === 'atmosphere' && (
                      <div
                        style={{
                          borderColor: previewTokens.border,
                          backgroundColor: previewTokens.surface,
                        }}
                        className="mt-1 flex items-center justify-between rounded-2xl border px-3 py-2"
                      >
                        <span className="flex items-center gap-2 text-[12px] font-medium text-[#F4F4F5]/92">
                          <span
                            aria-hidden="true"
                            style={{
                              background: `linear-gradient(135deg, ${atmosphereStage[previewTheme].wash}, ${previewTokens.accent})`,
                            }}
                            className="h-3.5 w-3.5 shrink-0 rounded-full ring-1 ring-white/20"
                          />
                          <span>
                            {atmosphereStage.label} · {atmosphereStage.tone}
                          </span>
                        </span>
                      </div>
                    )}

                    {draftSurface === 'gradient' && (
                      <div className="mt-1 flex flex-col gap-2">
                        <div className="flex items-center justify-between px-1">
                          <span className="text-[11.5px] font-medium text-[#8E8E93]/85">
                            Preset
                          </span>
                          <button
                            type="button"
                            disabled={
                              isGradientDefault &&
                              prefs.gradientId === DEFAULT_APPEARANCE_PREFS.gradientId
                            }
                            onClick={() => {
                              hapticSnap();
                              setDraftGradient(DEFAULT_APPEARANCE_PREFS.gradientId);
                              resetSetting('gradientId');
                            }}
                            aria-label="Reset preset gradient"
                            title="Reset gradient"
                            className="flex h-6 w-6 items-center justify-center rounded-full text-[#8E8E93] transition-colors hover:bg-white/[0.06] hover:text-[#F4F4F5] disabled:pointer-events-none disabled:opacity-25"
                          >
                            <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div
                          role="radiogroup"
                          aria-label="Preset gradients"
                          className="grid grid-cols-2 gap-2"
                        >
                          {PRESET_GRADIENT_LIST.map((preset) => {
                            const selected = draftGradient === preset.id;
                            const [fromColor, toColor] = preset[previewTheme].swatch;
                            const presetAccent = preset[previewTheme].accentTokens;
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                role="radio"
                                aria-checked={selected}
                                onClick={() => {
                                  hapticSnap();
                                  setDraftGradient(preset.id);
                                }}
                                style={
                                  selected
                                    ? {
                                        borderColor: presetAccent.border,
                                        backgroundColor: presetAccent.surface,
                                      }
                                    : undefined
                                }
                                className={`flex items-center gap-2 rounded-2xl border px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                                  selected
                                    ? ''
                                    : 'border-white/[0.07] bg-white/[0.02] hover:bg-white/[0.05]'
                                }`}
                              >
                                <span
                                  aria-hidden="true"
                                  style={{
                                    background: `linear-gradient(135deg, ${fromColor}, ${toColor})`,
                                    boxShadow: selected
                                      ? `0 0 0 2px ${presetAccent.accent}`
                                      : undefined,
                                  }}
                                  className={`h-3.5 w-3.5 shrink-0 rounded-full ${
                                    selected ? '' : 'ring-1 ring-white/20'
                                  }`}
                                />
                                <span className="truncate text-[12px] font-medium text-[#F4F4F5]/90">
                                  {preset.label}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Accent Color Swatches (only shown in Solid mode) */}
                  {draftSurface === 'solid' && (
                    <div className="flex flex-col gap-2 border-t border-white/[0.06] pt-3">
                      <div className="flex items-center justify-between px-1">
                        <span className="text-[12.5px] font-medium text-[#8E8E93]">
                          Accent Color
                        </span>
                        <button
                          type="button"
                          disabled={
                            isAccentDefault &&
                            prefs.accentId === DEFAULT_APPEARANCE_PREFS.accentId
                          }
                          onClick={() => {
                            hapticSnap();
                            setDraftAccent(DEFAULT_APPEARANCE_PREFS.accentId);
                            resetSetting('accentId');
                          }}
                          aria-label="Reset accent color"
                          title="Reset accent color"
                          className="flex h-6 w-6 items-center justify-center rounded-full text-[#8E8E93] transition-colors hover:bg-white/[0.06] hover:text-[#F4F4F5] disabled:pointer-events-none disabled:opacity-25"
                        >
                          <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div
                        role="radiogroup"
                        aria-label="Accent color"
                        className="grid grid-cols-3 gap-2"
                      >
                        {ACCENT_LIST.map((palette) => {
                          const selected = draftAccent === palette.id;
                          const paletteTokens = palette[previewTheme];
                          return (
                            <button
                              key={palette.id}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              onClick={() => {
                                hapticSnap();
                                setDraftAccent(palette.id);
                              }}
                              style={
                                selected
                                  ? {
                                      borderColor: paletteTokens.border,
                                      backgroundColor: paletteTokens.surface,
                                    }
                                  : undefined
                              }
                              className={`flex items-center gap-2 rounded-2xl border px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                                selected
                                  ? ''
                                  : 'border-white/[0.07] bg-white/[0.02] hover:bg-white/[0.05]'
                              }`}
                            >
                              <span
                                aria-hidden="true"
                                style={{
                                  backgroundColor: paletteTokens.accent,
                                  boxShadow: selected
                                    ? `0 0 0 2px ${paletteTokens.accent}`
                                    : undefined,
                                }}
                                className={`h-3.5 w-3.5 shrink-0 rounded-full ${
                                  selected ? '' : 'ring-1 ring-white/20'
                                }`}
                              />
                              <span className="truncate text-[12px] font-medium text-[#F4F4F5]/90">
                                {palette.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Collapsible Section 2: Motion & Haptics */}
        <div className="obsidian-surface overflow-hidden rounded-[20px] px-3.5 py-1">
          <button
            type="button"
            aria-expanded={openSection === 'motion'}
            onClick={() => toggleSection('motion')}
            className="flex min-h-[50px] w-full items-center justify-between gap-3 rounded-2xl py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          >
            <span className="text-[14.5px] font-medium text-[#F4F4F5]/92">
              Motion & Haptics
            </span>
            <span className="flex shrink-0 items-center gap-2">
              <span className="text-[12.5px] text-[#8E8E93]">
                {MOTION_LABELS[prefs.motionMode]} · {prefs.hapticsEnabled ? 'Haptics On' : 'Muted'}
              </span>
              <ChevronDown
                aria-hidden="true"
                className={`h-4 w-4 text-[#8E8E93] transition-transform duration-200 ${
                  openSection === 'motion' ? 'rotate-180 text-[#F4F4F5]/85' : ''
                }`}
              />
            </span>
          </button>

          <AnimatePresence initial={false}>
            {openSection === 'motion' && (
              <motion.div
                key="section-motion"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={TAB_SPRING}
                className="overflow-hidden"
              >
                <div className="flex flex-col gap-3.5 border-t border-white/[0.06] pb-3.5 pt-3">
                  {/* Single-line Motion option rows */}
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between px-1">
                      <span className="text-[12.5px] font-medium text-[#8E8E93]">Motion</span>
                      <button
                        type="button"
                        disabled={isMotionDefault}
                        onClick={() => {
                          hapticSnap();
                          resetSetting('motionMode');
                        }}
                        aria-label="Reset motion preference"
                        title="Reset motion"
                        className="flex h-6 w-6 items-center justify-center rounded-full text-[#8E8E93] transition-colors hover:bg-white/[0.06] hover:text-[#F4F4F5] disabled:pointer-events-none disabled:opacity-25"
                      >
                        <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div role="radiogroup" aria-label="Motion mode" className="flex flex-col gap-1.5">
                      {MOTION_OPTIONS.map((opt) => {
                        const selected = prefs.motionMode === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() => {
                              hapticSnap();
                              setMotionMode(opt.value);
                            }}
                            className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-2xl border px-3.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                              selected
                                ? 'border-[var(--accent-border)] bg-[var(--accent-surface)]'
                                : 'border-white/[0.07] bg-white/[0.02] hover:bg-white/[0.05]'
                            }`}
                          >
                            <span className="flex items-center gap-2.5">
                              <span
                                aria-hidden="true"
                                className={`h-2 w-2 rounded-full border ${
                                  selected
                                    ? 'border-[var(--accent)] bg-[var(--accent)]'
                                    : 'border-[#8E8E93]/50 bg-transparent'
                                }`}
                              />
                              <span className="text-[13.5px] font-medium text-[#F4F4F5]">
                                {opt.title}
                              </span>
                            </span>
                            {opt.recommended && (
                              <span className="rounded-full border border-[var(--accent-border)] bg-[var(--accent-surface)] px-2 py-[2px] text-[10px] font-medium leading-none text-[#F4F4F5]/95">
                                Recommended
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Single-line Tactile Haptics switch */}
                  <div className="flex flex-col gap-2 border-t border-white/[0.06] pt-3">
                    <div className="flex items-center justify-between px-1">
                      <span className="text-[12.5px] font-medium text-[#8E8E93]">
                        Tactile Haptics
                      </span>
                      <button
                        type="button"
                        disabled={isHapticsDefault}
                        onClick={() => {
                          hapticSnap();
                          resetSetting('hapticsEnabled');
                        }}
                        aria-label="Reset haptics preference"
                        title="Reset haptics"
                        className="flex h-6 w-6 items-center justify-center rounded-full text-[#8E8E93] transition-colors hover:bg-white/[0.06] hover:text-[#F4F4F5] disabled:pointer-events-none disabled:opacity-25"
                      >
                        <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-3 px-1">
                      <span className="text-[14px] font-medium text-[#F4F4F5]/92">
                        Haptic feedback
                      </span>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={prefs.hapticsEnabled}
                        aria-label="Toggle tactile haptics"
                        onClick={() => {
                          const next = !prefs.hapticsEnabled;
                          setHapticsEnabled(next);
                          if (next) hapticSnap();
                        }}
                        style={
                          prefs.hapticsEnabled
                            ? { backgroundColor: 'var(--accent)', borderColor: 'var(--accent)' }
                            : undefined
                        }
                        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                          prefs.hapticsEnabled
                            ? ''
                            : 'border-white/[0.12] bg-white/[0.08]'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          style={
                            prefs.hapticsEnabled
                              ? { backgroundColor: 'var(--accent-contrast)' }
                              : undefined
                          }
                          className={`inline-block h-5 w-5 rounded-full shadow transition-transform duration-200 ${
                            prefs.hapticsEnabled
                              ? 'translate-x-6'
                              : 'translate-x-1 bg-[#F4F4F5]'
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Reset All Appearance */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          transition={TAP_SPRING}
          onClick={() => {
            resetAllAppearance();
            setDraftTheme(DEFAULT_APPEARANCE_PREFS.themeMode);
            setDraftAccent(DEFAULT_APPEARANCE_PREFS.accentId);
            setDraftSurface(DEFAULT_APPEARANCE_PREFS.surfaceStyle);
            setDraftGradient(DEFAULT_APPEARANCE_PREFS.gradientId);
            hapticCommit();
            onNotify?.('Appearance reset to defaults');
          }}
          className="liquid-glass-subtle transform-gpu mt-1 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full px-5 text-[13.5px] font-medium text-[#F4F4F5]/88 transition-colors hover:border-white/[0.18] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        >
          <RotateCcw aria-hidden="true" className="h-3.5 w-3.5 text-[#8E8E93]" />
          <span>Reset All Appearance</span>
        </motion.button>
      </div>
    </GlassSheet>
  );
}

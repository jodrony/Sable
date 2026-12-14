import { type CSSProperties } from 'react';
import { motion } from 'motion/react';
import { useAppearance } from '../context/AppearanceContext';
import {
  AMBIENT_PHASE_GRADIENTS,
  getAmbientPhase,
} from '../lib/atmosphere';
import type { ActiveTab } from '../types/ledger';

interface AmbientGlowProps {
  activeTab: ActiveTab;
}

const FIXED_TAB_GRADIENTS: Record<Exclude<ActiveTab, 'today'>, string> = {
  month:
    'radial-gradient(ellipse 88% 48% at 50% -6%, rgba(183, 215, 200, 0.10) 0%, rgba(183, 215, 200, 0.03) 45%, rgba(7, 7, 9, 0) 78%)',
  networth:
    'radial-gradient(ellipse 88% 48% at 50% -6%, rgba(228, 198, 180, 0.10) 0%, rgba(228, 198, 180, 0.03) 45%, rgba(7, 7, 9, 0) 78%)',
};

const TABS: ActiveTab[] = ['today', 'month', 'networth'];

export function AmbientGlow({ activeTab }: AmbientGlowProps) {
  const { resolvedTheme, prefs, atmosphereStage, canvasAtmosphere } = useAppearance();
  const isLight = resolvedTheme === 'light';
  const ambientPhase = getAmbientPhase(new Date().getHours());
  const isSurfaceCustom = prefs.surfaceStyle !== 'solid';

  const getSolidTabGradient = (tab: ActiveTab): string =>
    tab === 'today' ? AMBIENT_PHASE_GRADIENTS[ambientPhase] : FIXED_TAB_GRADIENTS[tab];

  return (
    <div
      aria-hidden="true"
      style={{ position: 'fixed', inset: 0, zIndex: 0, pointerEvents: 'none' }}
    >
      {/* Base tonal canvas */}
      <div
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          backgroundColor: isLight ? '#F5F3EE' : '#09090C',
          backgroundImage: isSurfaceCustom
            ? canvasAtmosphere
            : isLight
              ? 'radial-gradient(ellipse 96% 68% at 50% 0%, #FAF8F4 0%, #F5F3EE 58%, #EEEAE2 100%)'
              : 'radial-gradient(ellipse 96% 68% at 50% 0%, #0D0D11 0%, #09090C 48%, #070709 86%)',
        }}
      />

      {/* Ambient palette wash behind dot-grid canvas */}
      <div
        data-surface={prefs.surfaceStyle}
        data-ambient-stage={prefs.surfaceStyle === 'atmosphere' ? atmosphereStage.id : undefined}
        className="ambient-life-layer pointer-events-none fixed inset-0 z-0"
        style={
          {
            '--sable-ambient-glow': isSurfaceCustom
              ? 'radial-gradient(ellipse 92% 68% at 50% -12%, var(--accent-glow) 0%, transparent 74%)'
              : isLight
                ? 'radial-gradient(ellipse 92% 54% at 50% -6%, var(--accent-glow) 0%, rgba(245, 243, 238, 0) 76%)'
                : activeTab === 'today'
                  ? `radial-gradient(ellipse 92% 54% at 50% -6%, var(--accent-glow) 0%, rgba(7, 7, 9, 0) 74%), ${AMBIENT_PHASE_GRADIENTS[ambientPhase]}`
                  : `radial-gradient(ellipse 92% 54% at 50% -6%, var(--accent-glow) 0%, rgba(7, 7, 9, 0) 74%), ${FIXED_TAB_GRADIENTS[activeTab]}`,
            opacity: prefs.surfaceStyle === 'gradient' ? 0.3 : isSurfaceCustom ? 0.6 : 1,
          } as CSSProperties
        }
      />

      {/* Subtle tab crossfade wash in solid dark mode */}
      {!isLight &&
        !isSurfaceCustom &&
        TABS.map((tab) => (
          <motion.div
            key={tab}
            aria-hidden="true"
            initial={false}
            animate={{ opacity: activeTab === tab ? 0.45 : 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="transform-gpu will-change-opacity pointer-events-none fixed inset-0 z-0"
            style={{ backgroundImage: getSolidTabGradient(tab) }}
          />
        ))}

      {/* Faded radial-masked architectural micro dot-grid */}
      <div
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          backgroundImage: isLight
            ? 'radial-gradient(circle, rgba(20, 20, 22, 0.055) 1px, transparent 1px)'
            : 'radial-gradient(circle, rgba(255, 255, 255, 0.04) 1px, transparent 1px)',
          backgroundSize: '22px 22px',
          maskImage:
            'radial-gradient(ellipse 84% 62% at 50% 14%, rgba(0, 0, 0, 1) 12%, rgba(0, 0, 0, 0.42) 48%, rgba(0, 0, 0, 0) 78%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 84% 62% at 50% 14%, rgba(0, 0, 0, 1) 12%, rgba(0, 0, 0, 0.42) 48%, rgba(0, 0, 0, 0) 78%)',
        }}
      />
    </div>
  );
}

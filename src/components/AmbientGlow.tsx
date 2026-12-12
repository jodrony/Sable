import { useEffect, useState, type CSSProperties } from 'react';
import { motion } from 'motion/react';
import {
  AMBIENT_PHASE_GRADIENTS,
  getAmbientPhase,
  type AmbientPhase,
} from '../lib/atmosphere';
import type { ActiveTab } from '../types/ledger';

interface AmbientGlowProps {
  activeTab: ActiveTab;
}

const FIXED_TAB_GRADIENTS: Record<Exclude<ActiveTab, 'today'>, string> = {
  // Soft pastel sage-mint top wash
  month:
    'radial-gradient(ellipse 88% 48% at 50% -6%, rgba(183, 215, 200, 0.13) 0%, rgba(183, 215, 200, 0.045) 45%, rgba(7, 7, 9, 0) 78%)',
  // Soft pastel dusty-peach & warm cream top wash
  networth:
    'radial-gradient(ellipse 88% 48% at 50% -6%, rgba(228, 198, 180, 0.13) 0%, rgba(228, 198, 180, 0.045) 45%, rgba(7, 7, 9, 0) 78%)',
};

const TABS: ActiveTab[] = ['today', 'month', 'networth'];
const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

export function AmbientGlow({ activeTab }: AmbientGlowProps) {
  const [ambientPhase, setAmbientPhase] = useState<AmbientPhase>(() =>
    getAmbientPhase(new Date().getHours())
  );

  useEffect(() => {
    const syncPhase = () => setAmbientPhase(getAmbientPhase(new Date().getHours()));
    syncPhase();
    window.addEventListener('focus', syncPhase);
    const interval = window.setInterval(syncPhase, FIFTEEN_MINUTES_MS);
    return () => {
      window.removeEventListener('focus', syncPhase);
      window.clearInterval(interval);
    };
  }, []);

  const getTabGradient = (tab: ActiveTab): string =>
    tab === 'today' ? AMBIENT_PHASE_GRADIENTS[ambientPhase] : FIXED_TAB_GRADIENTS[tab];

  return (
    <>
      {/* Deep obsidian base tonal gradient (zero filter:blur, zero neon) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 96% 68% at 50% 0%, #0D0D11 0%, #09090C 48%, #070709 86%)',
        }}
      />

      {/* Ambient time-of-day glow behind dot-grid canvas (4-8% CSS var, 1.5s ease) */}
      <div
        aria-hidden="true"
        data-ambient-phase={ambientPhase}
        className="ambient-life-layer pointer-events-none fixed inset-0 z-0"
        style={
          {
            '--sable-ambient-glow':
              activeTab === 'today' ? AMBIENT_PHASE_GRADIENTS[ambientPhase] : FIXED_TAB_GRADIENTS[activeTab],
          } as CSSProperties
        }
      />

      {/* Subtle tab crossfade wash */}
      {TABS.map((tab) => (
        <motion.div
          key={tab}
          aria-hidden="true"
          data-day-period={tab === 'today' ? ambientPhase : undefined}
          initial={false}
          animate={{ opacity: activeTab === tab ? 0.55 : 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="transform-gpu will-change-opacity pointer-events-none fixed inset-0 z-0"
          style={{ backgroundImage: getTabGradient(tab) }}
        />
      ))}

      {/* Faded radial-masked architectural micro dot-grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[1]"
        style={{
          backgroundImage:
            'radial-gradient(circle, rgba(255, 255, 255, 0.04) 1px, transparent 1px)',
          backgroundSize: '22px 22px',
          maskImage:
            'radial-gradient(ellipse 84% 62% at 50% 14%, rgba(0, 0, 0, 1) 12%, rgba(0, 0, 0, 0.42) 48%, rgba(0, 0, 0, 0) 78%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 84% 62% at 50% 14%, rgba(0, 0, 0, 1) 12%, rgba(0, 0, 0, 0.42) 48%, rgba(0, 0, 0, 0) 78%)',
        }}
      />
    </>
  );
}

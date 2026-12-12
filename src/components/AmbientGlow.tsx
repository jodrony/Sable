import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  getDayPeriod,
  TODAY_ATMOSPHERE_GRADIENTS,
  type DayPeriod,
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
  const [dayPeriod, setDayPeriod] = useState<DayPeriod>(() =>
    getDayPeriod(new Date().getHours())
  );

  useEffect(() => {
    const syncPeriod = () => setDayPeriod(getDayPeriod(new Date().getHours()));
    syncPeriod();
    const interval = window.setInterval(syncPeriod, FIFTEEN_MINUTES_MS);
    return () => window.clearInterval(interval);
  }, []);

  const getTabGradient = (tab: ActiveTab): string =>
    tab === 'today' ? TODAY_ATMOSPHERE_GRADIENTS[dayPeriod] : FIXED_TAB_GRADIENTS[tab];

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

      {/* Per-tab static pastel radial washes — Today adapts to local time-of-day (0 FPS cost) */}
      {TABS.map((tab) => (
        <motion.div
          key={tab}
          aria-hidden="true"
          data-day-period={tab === 'today' ? dayPeriod : undefined}
          initial={false}
          animate={{ opacity: activeTab === tab ? 1 : 0 }}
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

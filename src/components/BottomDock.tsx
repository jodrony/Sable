import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import { Plus } from 'lucide-react';
import type { ActiveTab } from '../types/ledger';
import { TAB_SPRING, TAP_SPRING } from '../lib/motion';

interface BottomDockProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  onOpenAdd: () => void;
}

const TABS: { id: ActiveTab; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'month', label: 'Month' },
  { id: 'networth', label: 'Net Worth' },
];

export function BottomDock({
  activeTab,
  onTabChange,
  onOpenAdd,
}: BottomDockProps) {
  const dockContent = (
    <>
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          bottom: 0,
          left: '50%',
          transform: 'translateX(-50%)',
          width: '100%',
          maxWidth: '430px',
          height: '28px',
          zIndex: 35,
          pointerEvents: 'none',
        }}
        className="dock-vignette"
      />

      <div
        style={{
          position: 'fixed',
          bottom: 'calc(max(12px, env(safe-area-inset-bottom)) + 10px)',
          left: '50%',
          transform: 'translateX(-50%)',
          width: '100%',
          maxWidth: '430px',
          zIndex: 40,
          pointerEvents: 'none',
        }}
        className="flex justify-center px-5"
      >
        <div className="pointer-events-auto flex items-center gap-3">
          <nav
            aria-label="Primary"
            role="tablist"
            className="liquid-glass-dock transform-gpu relative flex items-center overflow-hidden rounded-full p-1.5"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent"
            />

            {TABS.map((tab) => {
              const isActive = tab.id === activeTab;
              return (
                <motion.button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  whileTap={{ scale: 0.96 }}
                  transition={TAP_SPRING}
                  onClick={() => onTabChange(tab.id)}
                  className={`transform-gpu relative z-10 min-h-[44px] whitespace-nowrap rounded-full px-4 text-[14px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                    isActive ? 'text-[#F4F4F5]' : 'text-[#8E8E93] hover:text-[#F4F4F5]/85'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="dockActivePill"
                      transition={TAB_SPRING}
                      className="liquid-glass-pill-active transform-gpu will-change-transform absolute inset-0 -z-10 rounded-full"
                    />
                  )}
                  {tab.label}
                </motion.button>
              );
            })}
          </nav>

          <motion.button
            type="button"
            aria-label="Add entry"
            whileTap={{ scale: 0.96 }}
            whileHover={{ scale: 1.03 }}
            transition={TAP_SPRING}
            onClick={onOpenAdd}
            className="accent-btn dock-add-elevated transform-gpu will-change-transform relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
          >
            <Plus className="h-5 w-5 stroke-[2.2]" />
          </motion.button>
        </div>
      </div>
    </>
  );

  if (typeof document === 'undefined') return dockContent;
  return createPortal(dockContent, document.body);
}

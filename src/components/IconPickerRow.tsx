import { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { getItemInitial, ICON_PICKER_OPTIONS, type ItemIconKey } from '../lib/itemIcon';
import { TAP_SPRING } from '../lib/motion';
import { DAILY_ICON_MAP } from './icons/DailyIcons';

interface IconPickerRowProps {
  selectedIcon: ItemIconKey;
  itemName?: string;
  onSelect: (icon: ItemIconKey) => void;
}

export function IconPickerRow({
  selectedIcon,
  itemName = '',
  onSelect,
}: IconPickerRowProps) {
  const buttonRefs = useRef<Partial<Record<ItemIconKey, HTMLButtonElement | null>>>({});

  useEffect(() => {
    const activeEl = buttonRefs.current[selectedIcon];
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
        inline: 'center',
      });
    }
  }, [selectedIcon]);

  const liveInitial = itemName.trim() ? getItemInitial(itemName) : 'Aa';

  return (
    <div
      role="radiogroup"
      aria-label="Choose icon"
      className="no-scrollbar -mx-1 flex items-center gap-2 overflow-x-auto px-1 py-0.5"
    >
      {ICON_PICKER_OPTIONS.map((opt) => {
        const isActive = opt.key === selectedIcon;
        const isInitial = opt.key === 'initial';
        const Icon = opt.key === 'initial' ? null : DAILY_ICON_MAP[opt.key];

        return (
          <motion.button
            key={opt.key}
            ref={(el) => {
              buttonRefs.current[opt.key] = el;
            }}
            type="button"
            role="radio"
            aria-checked={isActive}
            aria-label={`${opt.label} icon`}
            whileTap={{ scale: 0.92 }}
            transition={TAP_SPRING}
            onClick={() => onSelect(opt.key)}
            className={`transform-gpu flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
              isActive
                ? 'border-white/30 bg-white/[0.14] text-[#F4F4F5] shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]'
                : 'border-white/[0.08] bg-[#101012] text-[#8E8E93] hover:border-white/[0.16] hover:text-[#F4F4F5]'
            }`}
          >
            {isInitial ? (
              <span className="select-none text-[11px] font-semibold tracking-tight">
                {liveInitial}
              </span>
            ) : (
              Icon && <Icon className="h-4 w-4" />
            )}
          </motion.button>
        );
      })}
    </div>
  );
}

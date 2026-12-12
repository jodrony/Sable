import { motion } from 'motion/react';
import { TAB_SPRING } from '../../lib/motion';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

interface GlassSegmentedProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  layoutId: string;
  ariaLabel: string;
  size?: 'sm' | 'md';
}

export function GlassSegmented<T extends string>({
  options,
  value,
  onChange,
  layoutId,
  ariaLabel,
  size = 'md',
}: GlassSegmentedProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className="liquid-glass-subtle relative flex items-center rounded-full p-1"
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(opt.value)}
            className={`relative z-10 flex-1 whitespace-nowrap rounded-full font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
              size === 'sm' ? 'min-h-[36px] px-3 text-[13px]' : 'min-h-[40px] px-4 text-sm'
            } ${active ? 'text-[#F4F4F5]' : 'text-[#8E8E93] hover:text-[#F4F4F5]/85'}`}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={TAB_SPRING}
                className="liquid-glass-pill-active transform-gpu will-change-transform absolute inset-0 -z-10 rounded-full"
              />
            )}
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

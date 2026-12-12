import { getItemInitial, resolveItemIconKey, type ItemIconKey } from '../lib/itemIcon';
import { DAILY_ICON_MAP } from './icons/DailyIcons';

interface ItemBadgeIconProps {
  name?: string;
  icon?: ItemIconKey;
  isOneOff?: boolean;
  size?: 'sm' | 'md';
  fallbackInitial?: string;
}

export function ItemBadgeIcon({
  name = '',
  icon,
  isOneOff,
  size = 'md',
  fallbackInitial,
}: ItemBadgeIconProps) {
  const key = resolveItemIconKey(name, icon, isOneOff);
  const dim = size === 'sm' ? 'h-7 w-7' : 'h-8 w-8';
  const iconDim = size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4';
  const textSize = size === 'sm' ? 'text-[11px]' : 'text-[12px]';
  const borderClass = isOneOff
    ? 'border-dashed border-white/25 bg-white/[0.03]'
    : 'border-white/[0.08] bg-white/[0.035]';

  if (key === 'initial') {
    const letter = fallbackInitial ?? getItemInitial(name);
    return (
      <span
        aria-hidden="true"
        className={`flex ${dim} shrink-0 select-none items-center justify-center rounded-full border ${borderClass} ${textSize} font-semibold leading-none tracking-tight text-[#F4F4F5]/75`}
      >
        {letter}
      </span>
    );
  }

  const Icon = DAILY_ICON_MAP[key];

  return (
    <span
      aria-hidden="true"
      className={`flex ${dim} shrink-0 items-center justify-center rounded-full border ${borderClass} text-[#F4F4F5]/58`}
    >
      <Icon className={iconDim} />
    </span>
  );
}

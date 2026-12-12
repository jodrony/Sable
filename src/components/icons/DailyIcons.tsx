import type { SVGProps } from 'react';
import {
  Bike,
  BookOpen,
  Fuel,
  Printer,
  Scissors,
  Shirt,
  TrainFront,
  Users,
  Wifi,
} from 'lucide-react';
import type { ItemIconKey } from '../../types/ledger';

type IconComponent = (props: SVGProps<SVGSVGElement>) => React.JSX.Element;

/** Iconic Indian tapri cutting chai fluted glass */
export function CuttingChaiIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M6.5 8h11l-1.4 11.2a2 2 0 0 1-2 1.8H9.9a2 2 0 0 1-2-1.8L6.5 8Z" />
      <path d="M7.2 12.5h9.6" />
      <path d="M9.5 4.8c0-.9.8-1.3.8-2.1" />
      <path d="M14 4.8c0-.9.8-1.3.8-2.1" />
    </svg>
  );
}

/** Indian three-wheeler Auto / Toto silhouette */
export function AutoTotoIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M4 16v-5a5 5 0 0 1 5-5h5.5a4 4 0 0 1 3.7 2.5L20 13v3a1 1 0 0 1-1 1h-1" />
      <path d="M4 16a1 1 0 0 0 1 1h1" />
      <path d="M10 17h4" />
      <path d="M12.5 6v6h7" />
      <path d="M4 12h8.5" />
      <circle cx="8" cy="17.5" r="2" />
      <circle cx="16.5" cy="17.5" r="2" />
    </svg>
  );
}

/** Street snacks (samosa / roll / tapri snack) */
export function StreetSnacksIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M12 4.5 4.6 17.4a1.6 1.6 0 0 0 1.4 2.4h12a1.6 1.6 0 0 0 1.4-2.4L12 4.5Z" />
      <path d="M8.5 14.2c1.4.8 3.2.8 4.8 0" />
      <path d="M11 10.5h.01" />
      <path d="M14.5 16h.01" />
    </svg>
  );
}

/** Indian stacked Tiffin Dabba / Canteen Meal */
export function TiffinMealIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M8.5 6.5a3.5 3.5 0 0 1 7 0" />
      <rect x="6.5" y="7" width="11" height="12.5" rx="2" />
      <path d="M6.5 11.2h11" />
      <path d="M6.5 15.4h11" />
      <path d="M4.5 8.5v9.5" />
      <path d="M19.5 8.5v9.5" />
    </svg>
  );
}

/** Cold drink / Mineral water bottle */
export function ColdDrinkBottleIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M10 3.5h4" />
      <path d="M10.5 3.5v2.7L8.2 9.4a2 2 0 0 0-.4 1.2v8.2a1.7 1.7 0 0 0 1.7 1.7h5a1.7 1.7 0 0 0 1.7-1.7v-8.2a2 2 0 0 0-.4-1.2l-2.3-3.2V3.5" />
      <path d="M8 13h8" />
      <path d="M8 16.5h8" />
    </svg>
  );
}

export const DAILY_ICON_MAP: Record<Exclude<ItemIconKey, 'initial'>, IconComponent> = {
  train: (props) => <TrainFront strokeWidth={1.5} {...props} />,
  auto: AutoTotoIcon,
  cycle: (props) => <Bike strokeWidth={1.5} {...props} />,
  fuel: (props) => <Fuel strokeWidth={1.5} {...props} />,
  chai: CuttingChaiIcon,
  snacks: StreetSnacksIcon,
  meal: TiffinMealIcon,
  drink: ColdDrinkBottleIcon,
  xerox: (props) => <Printer strokeWidth={1.5} {...props} />,
  study: (props) => <BookOpen strokeWidth={1.5} {...props} />,
  recharge: (props) => <Wifi strokeWidth={1.5} {...props} />,
  groom: (props) => <Scissors strokeWidth={1.5} {...props} />,
  outing: (props) => <Users strokeWidth={1.5} {...props} />,
  style: (props) => <Shirt strokeWidth={1.5} {...props} />,
};

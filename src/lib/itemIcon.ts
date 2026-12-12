import type { ItemIconKey } from '../types/ledger';

export type { ItemIconKey };

export interface IconPickerOption {
  key: ItemIconKey;
  label: string;
}

export const ICON_PICKER_OPTIONS: IconPickerOption[] = [
  { key: 'initial', label: 'Initial / Auto' },
  { key: 'chai', label: 'Chai' },
  { key: 'snacks', label: 'Street Snacks' },
  { key: 'meal', label: 'Meal / Tiffin' },
  { key: 'drink', label: 'Cold Drink' },
  { key: 'train', label: 'Local Train' },
  { key: 'auto', label: 'Auto / Toto' },
  { key: 'cycle', label: 'Bicycle' },
  { key: 'fuel', label: 'Bike / Petrol' },
  { key: 'xerox', label: 'Xerox / Print' },
  { key: 'study', label: 'Notebook' },
  { key: 'recharge', label: 'Recharge / Wi-Fi' },
  { key: 'groom', label: 'Grooming' },
  { key: 'outing', label: 'Friends Outing' },
  { key: 'style', label: 'Clothes / Shoes' },
];

const ICON_RULES: { key: ItemIconKey; pattern: RegExp }[] = [
  // Commute
  {
    key: 'train',
    pattern: /\b(train|local|ticket|metro|rail|irctc|pass|subway|station)\b/i,
  },
  {
    key: 'auto',
    pattern: /\b(auto|toto|rickshaw|e-rickshaw|cab|uber|ola|taxi|bus|shuttle|commute)\b/i,
  },
  {
    key: 'cycle',
    pattern: /\b(cycle|bicycle|stand|puncture|cycle\s*stand)\b/i,
  },
  {
    key: 'fuel',
    pattern: /\b(petrol|fuel|diesel|bike|scooty|scooter|motorcycle|rapido|cng|refuel)\b/i,
  },
  // Food & Tapri
  {
    key: 'chai',
    pattern: /\b(chai|tea|coffee|cutting|tapri|latte|espresso|cappuccino|cafe|brew)\b/i,
  },
  {
    key: 'snacks',
    pattern:
      /\b(roll|momos|momo|samosa|phuchka|fuchka|golgappa|pani\s*puri|snack|snacks|chaat|maggi|vada\s*pav|patty|patties|chowmein|burger|pizza|fries|chips|sandwich|bakery|cake|pastry|sweet|sweets|biscuit)\b/i,
  },
  {
    key: 'meal',
    pattern:
      /\b(lunch|dinner|biryani|canteen|meal|tiffin|thali|mess|breakfast|brunch|dosa|idli|poha|paratha|noodles|pasta|roti|rice|curry|food|swiggy|zomato|blinkit|zepto|instamart|grocery|groceries|fruits|fruit|milk|eggs)\b/i,
  },
  {
    key: 'drink',
    pattern: /\b(water|cold\s*drink|soda|coke|pepsi|sprite|limca|frooti|maaza|juice|lassi|shake|bottle|bisleri|nimbu)\b/i,
  },
  // College & Essentials
  {
    key: 'xerox',
    pattern: /\b(xerox|print|printout|printing|photocopy|scan|binding|spiral)\b/i,
  },
  {
    key: 'study',
    pattern: /\b(pen|pencil|notebook|book|books|lab|notes|college|stationery|copy|file|tuition|exam|fee|fees|library|study)\b/i,
  },
  {
    key: 'recharge',
    pattern:
      /\b(recharge|data|wifi|wi-fi|internet|broadband|jio|airtel|vi|sim|mobile|prepaid|postpaid|bill|electricity|rent|spotify|youtube|netflix)\b/i,
  },
  {
    key: 'groom',
    pattern: /\b(haircut|barber|salon|trim|grooming|shave|facewash|perfume|laundry|soap|shampoo)\b/i,
  },
  // Outings & Hangouts
  {
    key: 'outing',
    pattern:
      /\b(outing|friends|treat|hangout|hangouts|trip|party|split|splitwise|movie|movies|cinema|pvr|inox|turf|pool|bowling|picnic|club|pub|gym)\b/i,
  },
  {
    key: 'style',
    pattern:
      /\b(shirt|tshirt|t-shirt|jeans|shoes|shoe|sneakers|sneaker|clothes|clothing|hoodie|jacket|chappal|sandals|slippers|socks|myntra|ajio|zara)\b/i,
  },
];

const VALID_ICON_KEYS = new Set<ItemIconKey>(ICON_PICKER_OPTIONS.map((o) => o.key));

export function isValidIconKey(value: unknown): value is ItemIconKey {
  return typeof value === 'string' && VALID_ICON_KEYS.has(value as ItemIconKey);
}

export function matchItemIconKey(itemName: string): ItemIconKey {
  const cleaned = itemName.trim();
  if (!cleaned) return 'initial';
  for (const rule of ICON_RULES) {
    if (rule.pattern.test(cleaned)) {
      return rule.key;
    }
  }
  return 'initial';
}

export function isKnownDailyItem(itemName: string): boolean {
  return matchItemIconKey(itemName) !== 'initial';
}

export function getItemInitial(itemName: string): string {
  const match = itemName.trim().match(/[\p{L}\p{N}]/u);
  return match ? match[0].toUpperCase() : '•';
}

export function resolveItemIconKey(
  itemName: string,
  customIcon?: ItemIconKey,
  isOneOff?: boolean
): ItemIconKey {
  if (customIcon && isValidIconKey(customIcon)) {
    return customIcon;
  }
  if (isOneOff) return 'initial';
  return matchItemIconKey(itemName);
}

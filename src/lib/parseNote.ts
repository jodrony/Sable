import { Capacitor } from '@capacitor/core';
import type { EntryType, ParsedNoteItem, PaymentSource } from '../types/ledger';
import { isKnownDailyItem } from './itemIcon';

const ONLINE_TOKENS = new Set([
  'upi',
  'gpay',
  'phonepe',
  'paytm',
  'online',
  'card',
  'bank',
  'netbanking',
  'cred',
  'amazonpay',
  'blinkit',
  'zepto',
  'swiggy',
  'zomato',
  'instamart',
  'uber',
  'ola',
  'rapido',
]);

const CASH_TOKENS = new Set(['cash', 'notes', 'coins', 'wallet']);

const ADD_TOKENS = new Set([
  'received',
  'receive',
  'got',
  'refund',
  'cashback',
  'added',
  'add',
  'salary',
  'credit',
  'credited',
  'give',
  'gave',
  'given',
  'sent',
  'allowance',
  'pocket',
  'returned',
  'bonus',
  'stipend',
]);

const KEEP_ADD_NAME_TOKENS = new Set([
  'refund',
  'cashback',
  'salary',
  'allowance',
  'bonus',
  'stipend',
]);

const ADD_FILLER_TOKENS = new Set(['me', 'from', 'to', 'by', 'via', 'in']);

const FILLER_VERBS = new Set(['bought', 'paid', 'spent', 'for', 'on']);

const EXPLICIT_ONE_OFF_TOKENS = new Set(['random', 'one-off', 'oneoff', 'misc', 'unique', 'repair']);

function capitalizeItem(raw: string): string {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'Expense';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function parseAmountToken(token: string): number | null {
  const normalized = token
    .replace(/^[₹rs.\s]+/i, '')
    .replace(/,/g, '')
    .trim();

  if (!normalized) return null;

  const kMatch = normalized.match(/^([+-]?)(\d+(?:\.\d+)?)k$/i);
  if (kMatch) {
    const val = parseFloat(kMatch[2]) * 1000;
    return Number.isFinite(val) && val > 0 ? Math.round(val) : null;
  }

  const numMatch = normalized.match(/^([+-]?)(\d+(?:\.\d+)?)$/);
  if (numMatch) {
    const val = parseFloat(numMatch[2]);
    return Number.isFinite(val) && val > 0 ? Math.round(val * 100) / 100 : null;
  }

  return null;
}

/**
 * Isolated natural-language parser for quick multi-item notes like:
 *   "chai 20, auto 40 upi"
 *   "metro 60 upi, samosa 30 cash, lunch 180 gpay"
 *   "bought tripod 650, random repair 200"
 */
export function parseNote(input: string): ParsedNoteItem[] {
  const trimmed = input.trim();
  if (!trimmed) return [];

  const segments = trimmed
    .split(/[,;\n]+|\s+\band\b\s+/i)
    .map((s) => s.trim())
    .filter(Boolean);

  const results: ParsedNoteItem[] = [];

  for (const segment of segments) {
    const rawTokens = segment.split(/\s+/).filter(Boolean);
    if (rawTokens.length === 0) continue;

    let amount: number | null = null;
    let source: PaymentSource = 'cash';
    let type: EntryType = 'spend';
    let explicitOneOff = false;
    const nameTokens: string[] = [];

    for (const token of rawTokens) {
      const lower = token.toLowerCase().replace(/[()]/g, '');

      if (lower.startsWith('+') && amount === null) {
        const parsed = parseAmountToken(lower.slice(1));
        if (parsed !== null) {
          amount = parsed;
          type = 'add';
          continue;
        }
      }

      if (ADD_TOKENS.has(lower)) {
        type = 'add';
        if (KEEP_ADD_NAME_TOKENS.has(lower)) {
          nameTokens.push(token);
        }
        continue;
      }

      if (ONLINE_TOKENS.has(lower)) {
        source = 'online';
        // Keep well-known merchants as item names if nothing else describes the item
        if (
          lower === 'blinkit' ||
          lower === 'zepto' ||
          lower === 'swiggy' ||
          lower === 'zomato' ||
          lower === 'instamart' ||
          lower === 'uber' ||
          lower === 'ola' ||
          lower === 'rapido'
        ) {
          nameTokens.push(token);
        }
        continue;
      }

      if (CASH_TOKENS.has(lower)) {
        source = 'cash';
        continue;
      }

      // Skip standalone currency words like "rs" or "₹"
      if (lower === 'rs' || lower === 'rs.' || lower === 'inr' || lower === '₹') {
        continue;
      }

      if (EXPLICIT_ONE_OFF_TOKENS.has(lower)) {
        explicitOneOff = true;
        if (lower === 'one-off' || lower === 'oneoff' || lower === 'unique') {
          continue;
        }
      }

      if (amount === null) {
        const parsed = parseAmountToken(token);
        if (parsed !== null) {
          amount = parsed;
          continue;
        }
      }

      nameTokens.push(token);
    }

    // Strip leading conversational verbs like "bought tripod" -> "tripod"
    while (nameTokens.length > 1 && FILLER_VERBS.has(nameTokens[0].toLowerCase())) {
      nameTokens.shift();
    }

    // For income notes like "dad give me 500 online", drop filler pronouns/prepositions ("me", "from", etc.)
    const cleanedNameTokens =
      type === 'add'
        ? nameTokens.filter((t) => !ADD_FILLER_TOKENS.has(t.toLowerCase()))
        : nameTokens;

    if (amount !== null && amount > 0) {
      const fallbackName = type === 'add' ? 'Added' : 'Expense';
      const itemName =
        cleanedNameTokens.length > 0 ? capitalizeItem(cleanedNameTokens.join(' ')) : fallbackName;

      const isUnmatchedSpend =
        type === 'spend' &&
        cleanedNameTokens.length > 0 &&
        (explicitOneOff || !isKnownDailyItem(itemName));

      const parsedItem: ParsedNoteItem = {
        item: itemName,
        amount,
        source,
        type,
      };

      if (isUnmatchedSpend) {
        parsedItem.isOneOff = true;
        parsedItem.icon = 'initial';
      }

      results.push(parsedItem);
    }
  }

  return results;
}

export interface ParseNoteAsyncResult {
  items: ParsedNoteItem[];
  source: 'gemini' | 'local';
  error?: string;
  connectionIssue?: boolean;
}

const AUTO_PARSE_TIMEOUT_MS = 8000;
const CONNECTION_SLOW_MESSAGE = "Connection slow — couldn't auto-parse";

/**
 * Extracts a quick Manual-tab draft (amount, item label, optional source)
 * from raw Auto-mode text when falling back to Manual entry.
 */
export function extractManualDraft(text: string): {
  amountText: string;
  itemName: string;
  source?: PaymentSource;
} {
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  let amountText = '';
  let source: PaymentSource | undefined;
  const remaining: string[] = [];

  for (const token of tokens) {
    const lower = token.toLowerCase().replace(/[()]/g, '');
    if (lower === 'rs' || lower === 'rs.' || lower === 'inr' || lower === '₹') {
      continue;
    }
    if (!amountText) {
      const parsed = parseAmountToken(token);
      if (parsed !== null) {
        amountText = String(parsed);
        continue;
      }
    }
    if (ONLINE_TOKENS.has(lower)) {
      source = 'online';
      if (
        lower === 'blinkit' ||
        lower === 'zepto' ||
        lower === 'swiggy' ||
        lower === 'zomato' ||
        lower === 'instamart' ||
        lower === 'uber' ||
        lower === 'ola' ||
        lower === 'rapido'
      ) {
        remaining.push(token);
      }
      continue;
    }
    if (CASH_TOKENS.has(lower)) {
      source = 'cash';
      continue;
    }
    remaining.push(token);
  }

  const rawLabel = remaining.join(' ').replace(/\s+/g, ' ').trim();
  const itemName = rawLabel ? rawLabel.charAt(0).toUpperCase() + rawLabel.slice(1) : '';
  return source ? { amountText, itemName, source } : { amountText, itemName };
}

/**
 * Async parser that attempts Gemini-powered extraction via `/api/parse-note`
 * with an 8-second timeout and offline check, falling back cleanly to local `parseNote`.
 */
export async function parseNoteAsync(
  input: string,
  externalSignal?: AbortSignal
): Promise<ParseNoteAsyncResult> {
  const localItems = parseNote(input);
  const trimmed = input.trim();
  if (!trimmed) {
    return { items: [], source: 'local' };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      items: localItems,
      source: 'local',
      error: CONNECTION_SLOW_MESSAGE,
      connectionIssue: true,
    };
  }

  const controller = new AbortController();
  let timedOut = false;
  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, AUTO_PARSE_TIMEOUT_MS);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timeoutId);
      throw new DOMException('Aborted', 'AbortError');
    }
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const isNative = typeof window !== 'undefined' && Capacitor.isNativePlatform();
    const parseUrl = isNative ? 'https://sable-tan.vercel.app/api/parse-note' : '/api/parse-note';
    const response = await fetch(parseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: trimmed }),
      signal: controller.signal,
    });

    let data: {
      fallback?: boolean;
      unconfigured?: boolean;
      entries?: ParsedNoteItem[];
      error?: string;
    } | null = null;

    try {
      data = (await response.json()) as {
        fallback?: boolean;
        unconfigured?: boolean;
        entries?: ParsedNoteItem[];
        error?: string;
      };
    } catch {
      data = null;
    }

    if (!response.ok || data?.error) {
      return {
        items: localItems,
        source: 'local',
        error: CONNECTION_SLOW_MESSAGE,
        connectionIssue: true,
      };
    }

    if (data && !data.fallback && Array.isArray(data.entries)) {
      if (data.entries.length > 0) {
        return { items: data.entries, source: 'gemini' };
      }
      return {
        items: localItems,
        source: 'local',
        error:
          localItems.length === 0
            ? 'No entry found — include an amount like "chai 20" or "dad gave 500 upi".'
            : undefined,
      };
    }

    return { items: localItems, source: 'local' };
  } catch (err) {
    if (externalSignal?.aborted && !timedOut) {
      throw err instanceof Error ? err : new DOMException('Aborted', 'AbortError');
    }
    return {
      items: localItems,
      source: 'local',
      error: CONNECTION_SLOW_MESSAGE,
      connectionIssue: true,
    };
  } finally {
    clearTimeout(timeoutId);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

import { GoogleGenAI, Type } from '@google/genai';
import type { EntryType, ParsedNoteItem, PaymentSource } from '../types/ledger';
import { isKnownDailyItem } from './itemIcon';

export interface RawGeminiEntry {
  item: string;
  amount: number;
  type: EntryType;
  mode: PaymentSource;
  isOneOff?: boolean;
}

const SYSTEM_INSTRUCTION = `You parse short Indian personal-expense and income notes written in English, Hinglish, or Bengali (Bangla script or romanized) into structured ledger items.
Extract every item mentioned in the text as a JSON array of objects with:
- item: concise capitalized label preserving natural language/script or clean title (e.g. "Chai", "চা", "Auto", "টোটো", "Lunch", "Tripod", "Dad").
- amount: positive number in INR (support "k" shorthand like 1.5k = 1500 and Bengali/English digits)
- type:
  - "add" for any incoming money, gifts, pocket money, transfers received, refunds, cashback, salary, or casual phrases like "dad give me 500 online", "dad gave 500", "বাবা 500 দিল", "got 200 cash", "received 1000 upi".
  - "spend" for expenses, purchases, bills, or payments like "toto 50 upi", "চা 10 cash", "chai 20", "lunch 180 cash".
- mode: "online" if UPI, GPay, PhonePe, Paytm, online, card, bank, netbanking, Swiggy, Zomato, Blinkit, Zepto, Uber, or Ola is mentioned; otherwise "cash".
- isOneOff: true ONLY for irregular/one-time spend purchases or repairs (e.g. tripod, repair, shoes, gadget), false for daily items and false for all "add" entries.

Examples:
- "চা 10 cash" -> [{"item":"চা","amount":10,"type":"spend","mode":"cash","isOneOff":false}]
- "dad gave 500 online" -> [{"item":"Dad","amount":500,"type":"add","mode":"online","isOneOff":false}]
- "toto 50 upi, chai 20" -> [{"item":"Toto","amount":50,"type":"spend","mode":"online","isOneOff":false},{"item":"Chai","amount":20,"type":"spend","mode":"cash","isOneOff":false}]

Return [] if no valid amount/entry can be extracted.`;

export function normalizeGeminiEntries(raw: unknown): ParsedNoteItem[] {
  if (!Array.isArray(raw)) return [];
  const results: ParsedNoteItem[] = [];

  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const record = entry as Record<string, unknown>;
    const rawItem = typeof record.item === 'string' ? record.item.trim() : '';
    const rawAmount = typeof record.amount === 'number' ? record.amount : Number(record.amount);
    if (!rawItem || !Number.isFinite(rawAmount) || rawAmount <= 0) continue;

    const type: EntryType = record.type === 'add' ? 'add' : 'spend';
    const source: PaymentSource = record.mode === 'online' ? 'online' : 'cash';
    const amount = Math.round(rawAmount * 100) / 100;
    const item = rawItem.charAt(0).toUpperCase() + rawItem.slice(1);
    const flaggedOneOff =
      type === 'spend' &&
      (record.isOneOff === true || !isKnownDailyItem(item));

    const parsed: ParsedNoteItem = {
      item,
      amount,
      source,
      type,
    };

    if (flaggedOneOff) {
      parsed.isOneOff = true;
      parsed.icon = 'initial';
    }

    results.push(parsed);
  }

  return results;
}

const GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.8-flash'] as const;

export async function parseNoteWithGemini(
  text: string,
  apiKey: string
): Promise<ParsedNoteItem[]> {
  const trimmed = text.trim();
  if (!trimmed || !apiKey || apiKey === 'YOUR_GEMINI_API_KEY') {
    return [];
  }

  const ai = new GoogleGenAI({ apiKey });
  let lastError: unknown;

  for (const model of GEMINI_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: trimmed,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                item: { type: Type.STRING },
                amount: { type: Type.NUMBER },
                type: { type: Type.STRING, enum: ['spend', 'add'] },
                mode: { type: Type.STRING, enum: ['cash', 'online'] },
                isOneOff: { type: Type.BOOLEAN },
              },
              required: ['item', 'amount', 'type', 'mode'],
            },
          },
          temperature: 0.1,
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) return [];
      const parsedJson: unknown = JSON.parse(rawText);
      return normalizeGeminiEntries(parsedJson);
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Gemini request failed');
}

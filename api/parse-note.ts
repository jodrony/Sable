import { parseNoteWithGemini } from '../src/lib/geminiParse';

interface ServerlessRequest {
  method?: string;
  body?: unknown;
}

interface ServerlessResponse {
  status: (code: number) => ServerlessResponse;
  json: (payload: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

export default async function handler(req: ServerlessRequest, res: ServerlessResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Content-Type', 'application/json');

  if (req.method === 'OPTIONS') {
    res.status(200).json({ ok: true });
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const rawBody =
      typeof req.body === 'string'
        ? (JSON.parse(req.body) as { text?: unknown })
        : (req.body as { text?: unknown } | undefined);

    const text = typeof rawBody?.text === 'string' ? rawBody.text.trim() : '';
    const apiKey = process.env.GEMINI_API_KEY ?? '';

    if (!apiKey || apiKey === 'YOUR_GEMINI_API_KEY') {
      res.status(200).json({ fallback: true, unconfigured: true, entries: [] });
      return;
    }

    if (!text) {
      res.status(200).json({ fallback: false, entries: [] });
      return;
    }

    if (text.length > 300) {
      res.status(400).json({ error: 'Note must be 300 characters or fewer.' });
      return;
    }

    const entries = await parseNoteWithGemini(text, apiKey);
    res.status(200).json({ fallback: false, entries });
  } catch (err) {
    const reason =
      err instanceof Error && err.message.trim()
        ? err.message.trim()
        : 'Gemini request failed';
    res.status(502).json({ fallback: true, entries: [], error: reason });
  }
}

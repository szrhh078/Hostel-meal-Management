import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function splitUtf8(text: string, maxBytes = 440): string[] {
  const chunks: string[] = [];
  let current = '';
  let size = 0;
  for (const character of text) {
    const bytes = new TextEncoder().encode(character).length;
    if (current && size + bytes > maxBytes) {
      chunks.push(current);
      current = '';
      size = 0;
    }
    current += character;
    size += bytes;
  }
  if (current) chunks.push(current);
  return chunks;
}

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/gi, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

async function translateWithMyMemory(text: string, source: string, target: string): Promise<string> {
  const chunks = splitUtf8(text);
  const translated: string[] = [];
  for (const chunk of chunks) {
    const params = new URLSearchParams({ q: chunk, langpair: `${source}|${target}` });
    const response = await fetch(`https://api.mymemory.translated.net/get?${params.toString()}`, {
      headers: { Accept: 'application/json' },
    });
    const data = await response.json();
    if (!response.ok || Number(data?.responseStatus) !== 200 || data?.responseData?.quotaFinished) {
      throw new Error(data?.responseDetails || 'Free translation service is temporarily unavailable or its daily limit has been reached.');
    }
    const part = String(data?.responseData?.translatedText || '').trim();
    if (!part) throw new Error('The translation service returned an empty result.');
    translated.push(decodeHtmlEntities(part));
  }
  return translated.join(' ');
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405, headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = await req.json();
    const text = String(body.text || '').trim();
    const source = String(body.source || 'en');
    const target = String(body.target || 'bn');
    if (!text || text.length > 5000) throw new Error('Text must contain 1 to 5,000 characters.');
    if (!['en', 'bn'].includes(source) || !['en', 'bn'].includes(target) || source === target) {
      throw new Error('Only English ↔ Bangla translation is supported.');
    }

    const googleKey = Deno.env.get('GOOGLE_TRANSLATE_API_KEY');
    let translation: string;
    let provider: string;
    if (googleKey) {
      const response = await fetch(`https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(googleKey)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: text, source, target, format: 'text' }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error?.message || 'Google Translation request failed.');
      translation = String(data?.data?.translations?.[0]?.translatedText || '');
      provider = 'Google Cloud Translation';
    } else {
      translation = await translateWithMyMemory(text, source, target);
      provider = 'MyMemory free fallback';
    }
    if (!translation) throw new Error('No translated text returned.');
    return new Response(JSON.stringify({ translation, source, target, provider }), {
      headers: { ...cors, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Translation failed' }), {
      status: 400, headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }
});

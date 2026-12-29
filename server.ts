import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

// Ordered fallback cascade of active, multimodal Gemini models supported in AI Studio
const VISION_MODEL_CASCADE = [
  'gemini-helium',
  'gemini-3.5-flash-lite',
  'gemini-4-hydrogen',
] as const;

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const AGENCY_TAGS = [
  'Editorial',
  'Runway',
  'Beauty',
  'Commercial',
  'Luxury',
  'Swimwear',
  'Lingerie',
  'Street',
  'Fitness',
  'Bridal',
];

function getAiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || process.env.API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function normalizeMime(raw: string): string {
  const lower = (raw || '').toLowerCase().trim();
  if (lower === 'image/jpg') return 'image/jpeg';
  return ALLOWED_MIME_TYPES.has(lower) ? lower : 'image/jpeg';
}

function stripDataUrlPrefix(input: string): { data: string; mimeType?: string } {
  const trimmed = input.trim();
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(trimmed);
  if (match) {
    return { mimeType: normalizeMime(match[1]), data: match[2] };
  }
  return { data: trimmed };
}

function isSafeExternalImageUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.startsWith('127.') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      return false;
    }
    const private172 = /^172\.(1[6-9]|2\d|3[01])\./.test(host);
    if (private172) return false;
    return true;
  } catch {
    return false;
  }
}

async function fetchImageAsBase64(
  urlOrDataUrl: string,
  timeoutMs = 2800,
): Promise<{ data: string; mimeType: string } | null> {
  if (!urlOrDataUrl) return null;
  if (urlOrDataUrl.startsWith('data:image/')) {
    const stripped = stripDataUrlPrefix(urlOrDataUrl);
    if (!stripped.data || stripped.data.length > 2_500_000) return null;
    return { data: stripped.data, mimeType: stripped.mimeType || 'image/jpeg' };
  }
  if (!isSafeExternalImageUrl(urlOrDataUrl)) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(urlOrDataUrl, { signal: controller.signal });
    if (!res.ok) return null;
    const contentType = (res.headers.get('content-type') || 'image/jpeg').split(';')[0].trim();
    if (!contentType.startsWith('image/')) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length === 0 || buf.length > 2_500_000) return null;
    return { data: buf.toString('base64'), mimeType: normalizeMime(contentType) };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function classifyGeminiError(err: unknown): { status: number; code: string; message: string; retryable: boolean } {
  const rawMsg = err instanceof Error ? err.message : String(err);
  const lower = rawMsg.toLowerCase();
  if (lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return {
      status: 429,
      code: 'RESOURCE_EXHAUSTED',
      message: 'Quota Gemini temporaneamente esaurita. Riprova tra poco o verifica la chiave API in Settings > Secrets.',
      retryable: true,
    };
  }
  if (lower.includes('403') || lower.includes('permission_denied') || lower.includes('api_key_invalid')) {
    return {
      status: 403,
      code: 'API_KEY_INVALID',
      message: 'Chiave API Gemini non valida o non autorizzata (verifica Settings > Secrets).',
      retryable: false,
    };
  }
  if (lower.includes('404') || lower.includes('not_found') || lower.includes('not supported') || lower.includes('not available')) {
    return {
      status: 404,
      code: 'MODEL_NOT_FOUND',
      message: 'Modello Gemini Vision non disponibile per questa chiave API.',
      retryable: true,
    };
  }
  return {
    status: 502,
    code: 'UPSTREAM_ERROR',
    message: rawMsg.slice(0, 220) || 'Errore nella chiamata a Gemini Vision.',
    retryable: true,
  };
}

function safeJsonParse<T>(rawText: string | undefined): T | null {
  if (!rawText) return null;
  const trimmed = rawText.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate) as T;
  } catch {
    return null;
  }
}

async function runVisionCascade(
  ai: GoogleGenAI,
  buildRequest: (model: string) => Parameters<typeof ai.interactions.create>[0],
): Promise<{ outputText: string; modelUsed: string }> {
  let lastError: unknown = new Error('Nessun modello disponibile nella catena di fallback.');

  for (const model of VISION_MODEL_CASCADE) {
    try {
      const interaction = await ai.interactions.create({
        ...buildRequest(model),
        stream: false,
      });
      const text = 'output_text' in interaction ? interaction.output_text : undefined;
      if (text && text.trim().length > 0) {
        return { outputText: text, modelUsed: model };
      }
      lastError = new Error(`Risposta vuota da ${model}.`);
    } catch (err) {
      lastError = err;
      const classified = classifyGeminiError(err);
      if (!classified.retryable) {
        throw err;
      }
      console.warn(`[Vision cascade] ${model} failed (${classified.code}), trying next fallback...`);
    }
  }

  throw lastError;
}

interface AnalyzeRequestBody {
  imageBase64?: string;
  mimeType?: string;
}

const ETHNICITY_OPTIONS = [
  'European / White',
  'Black / African Descent',
  'East Asian',
  'South Asian',
  'Southeast Asian',
  'Middle Eastern / North African',
  'Hispanic / Latina',
  'Indigenous / Native',
  'Pacific Islander',
  'Mixed / Multiracial',
] as const;

const HAIR_COLOR_OPTIONS = [
  'Neri',
  'Castano scuro',
  'Castano chiaro',
  'Biondo scuro',
  'Biondo',
  'Cenere',
  'Platino',
] as const;

const EYE_COLOR_OPTIONS = [
  'Neri',
  'Marroni',
  'Verdi',
  'Azzurri',
  'Grigi',
  'Hazel',
] as const;

const HAIRSTYLE_OPTIONS = [
  'Lunghi',
  'Medi',
  'Corti',
  'Rasati',
  'Treccine',
  'Afro',
] as const;

interface RankModelInput {
  id: string;
  name: string;
  division: string;
  ethnicity?: string;
  eyes: string;
  hair: string;
  hairstyle: string;
  heightCm: number;
  tags: string[];
  description: string;
  freckles: boolean;
  coverUrl?: string;
}

interface RankRequestBody {
  referenceImageBase64?: string;
  referenceMimeType?: string;
  referenceTraitsText?: string;
  activeTraitLabels?: string[];
  models?: RankModelInput[];
}

const app = express();
app.use(express.json({ limit: '15mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    geminiConfigured: Boolean(getAiClient()),
    models: VISION_MODEL_CASCADE,
  });
});

app.post('/api/gemini/lookalike-analyze', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error: 'Chiave API Gemini non configurata nel server (verifica Settings > Secrets).',
      code: 'GEMINI_KEY_MISSING',
    });
    return;
  }

  const body = (req.body ?? {}) as AnalyzeRequestBody;
  if (!body.imageBase64 || typeof body.imageBase64 !== 'string') {
    res.status(400).json({ error: 'Immagine mancante.', code: 'BAD_REQUEST' });
    return;
  }

  const stripped = stripDataUrlPrefix(body.imageBase64);
  const mimeType = normalizeMime(body.mimeType || stripped.mimeType || 'image/jpeg');
  if (!stripped.data || stripped.data.length < 100) {
    res.status(400).json({ error: 'Dati immagine non validi.', code: 'BAD_REQUEST' });
    return;
  }

  try {
    const { outputText, modelUsed } = await runVisionCascade(ai, (model) => ({
      model,
      store: false,
      system_instruction:
        'Sei un senior casting director e talent scout di un\'agenzia di moda di Milano. ' +
        'Esegui un\'analisi visiva multi-step estremamente precisa dei tratti somatici, cromatici e stilistici del soggetto ' +
        'nella foto esclusivamente a scopo di casting e ricerca lookalike nel roster. ' +
        'Rispondi esclusivamente in JSON valido rispettando rigorosamente lo schema richiesto.',
      input: [
        {
          type: 'image',
          mime_type: mimeType,
          data: stripped.data,
        },
        {
          type: 'text',
          text:
            'Esegui questa analisi facciale e stilistica step-by-step:\n' +
            '1. INCARNATO & SOTTOTONO: classifica bucket (fair | olive | medium | deep), label italiana precisa scegliendo tra (Porcelain/Very Fair, Fair/Light, Medium/Beige, Olive/Mediterranean, Tan/Golden, Brown/Deep tradotta/abbinata es. "Oliva / Mediterranea"), sottotono (Caldo, Neutro, Freddo) e presenza di lentiggini (true/false).\n' +
            '2. ETHNICITY (macro-categoria di casting per il matching nel roster): scegli ESATTAMENTE una delle seguenti opzioni in base all\'aspetto visivo generale: ' +
            ETHNICITY_OPTIONS.join(' | ') +
            '.\n' +
            '3. CAPELLI (Colore & Hairstyle): colore reale descrittivo in inglese (color), colorIt scegliendo ESATTAMENTE una delle opzioni: ' +
            HAIR_COLOR_OPTIONS.join(' | ') +
            ', style/texture descrittivo (style / styleIt in italiano), e hairstyle scegliendo ESATTAMENTE una delle opzioni: ' +
            HAIRSTYLE_OPTIONS.join(' | ') +
            '.\n' +
            '4. OCCHI: colore reale descrittivo in inglese (color), colorIt scegliendo ESATTAMENTE una delle opzioni: ' +
            EYE_COLOR_OPTIONS.join(' | ') +
            ', e taglio/forma (Almond, Deep-set, Large/Round, Hooded descritti in italiano).\n' +
            '5. STRUTTURA OSSEA & TRATTI SOMATICI: forma del viso (Oval, Angular/Square, Heart, Diamond, Round), faceShapeIt in italiano, prominenza zigomi, linea mandibolare, spessore sopracciglia, pienezza labbra e 3-5 summaryTags brevi in italiano.\n' +
            '6. VIBE / ARCHETIPO MODA: aesthetic scegliendo tra (High-Fashion Editorial, Androgynous/Edgy, Classic Commercial, Natural/Girl-Next-Door, Sensual/Glamour), moodIt in italiano, e 2-4 suggestedTags compatibili da: ' +
            AGENCY_TAGS.join(', ') +
            '.\n' +
            '7. subjectSummary: una frase editoriale sintetica in italiano che riassume il tipo di profilo.\n' +
            '8. Se nella foto non è visibile un volto chiaro, stima il mood editoriale/cromatico e segnalalo in subjectSummary.',
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            skinTone: {
              type: 'object',
              properties: {
                bucket: { type: 'string', enum: ['fair', 'olive', 'medium', 'deep'] },
                label: { type: 'string' },
                undertone: { type: 'string' },
                freckles: { type: 'boolean' },
              },
              required: ['bucket', 'label', 'undertone', 'freckles'],
            },
            ethnicity: {
              type: 'string',
              enum: [...ETHNICITY_OPTIONS],
            },
            hair: {
              type: 'object',
              properties: {
                color: { type: 'string' },
                colorIt: { type: 'string', enum: [...HAIR_COLOR_OPTIONS] },
                style: { type: 'string' },
                styleIt: { type: 'string' },
                hairstyle: { type: 'string', enum: [...HAIRSTYLE_OPTIONS] },
              },
              required: ['color', 'colorIt', 'style', 'styleIt', 'hairstyle'],
            },
            eyes: {
              type: 'object',
              properties: {
                color: { type: 'string' },
                colorIt: { type: 'string', enum: [...EYE_COLOR_OPTIONS] },
                shape: { type: 'string' },
              },
              required: ['color', 'colorIt', 'shape'],
            },
            facialFeatures: {
              type: 'object',
              properties: {
                faceShape: { type: 'string' },
                faceShapeIt: { type: 'string' },
                cheekbones: { type: 'string' },
                lips: { type: 'string' },
                brows: { type: 'string' },
                jawline: { type: 'string' },
                summaryTags: { type: 'array', items: { type: 'string' } },
              },
              required: ['faceShape', 'faceShapeIt', 'cheekbones', 'lips', 'brows', 'jawline', 'summaryTags'],
            },
            vibe: {
              type: 'object',
              properties: {
                aesthetic: { type: 'string' },
                moodIt: { type: 'string' },
                suggestedTags: { type: 'array', items: { type: 'string' } },
              },
              required: ['aesthetic', 'moodIt', 'suggestedTags'],
            },
            subjectSummary: { type: 'string' },
          },
          required: ['skinTone', 'ethnicity', 'hair', 'eyes', 'facialFeatures', 'vibe', 'subjectSummary'],
        },
      },
    }));

    const parsed = safeJsonParse<Record<string, unknown>>(outputText);
    if (!parsed) {
      res.status(502).json({
        error: 'Risposta Gemini non interpretabile come JSON strutturato.',
        code: 'INVALID_JSON',
      });
      return;
    }

    res.json({
      source: 'gemini',
      modelUsed,
      analysis: parsed,
    });
  } catch (err) {
    const info = classifyGeminiError(err);
    res.status(info.status).json({ error: info.message, code: info.code });
  }
});

app.post('/api/gemini/lookalike-rank', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error: 'Chiave API Gemini non configurata nel server.',
      code: 'GEMINI_KEY_MISSING',
    });
    return;
  }

  const body = (req.body ?? {}) as RankRequestBody;
  const models = Array.isArray(body.models) ? body.models.slice(0, 24) : [];
  if (models.length === 0) {
    res.status(400).json({ error: 'Nessuna modella fornita per il confronto.', code: 'BAD_REQUEST' });
    return;
  }

  try {
    // Visual cross-check: fetch up to 12 portfolio cover images concurrently
    const maxVisionModels = Math.min(models.length, 12);
    const fetchedImages = await Promise.all(
      models.slice(0, maxVisionModels).map(async (m) => ({
        id: m.id,
        img: m.coverUrl ? await fetchImageAsBase64(m.coverUrl, 2800) : null,
      })),
    );
    const imageMap = new Map(
      fetchedImages.filter((x) => x.img !== null).map((x) => [x.id, x.img!]),
    );

    const contentBlocks: Array<
      | { type: 'text'; text: string }
      | { type: 'image'; mime_type: string; data: string }
    > = [];

    if (body.referenceImageBase64) {
      const stripped = stripDataUrlPrefix(body.referenceImageBase64);
      const mimeType = normalizeMime(body.referenceMimeType || stripped.mimeType || 'image/jpeg');
      if (stripped.data && stripped.data.length >= 100) {
        contentBlocks.push({ type: 'text', text: 'FOTO DI RIFERIMENTO (TARGET LOOKALIKE):' });
        contentBlocks.push({ type: 'image', mime_type: mimeType, data: stripped.data });
      }
    }

    const activeTraits = Array.isArray(body.activeTraitLabels)
      ? body.activeTraitLabels.join(' • ')
      : '';

    contentBlocks.push({
      type: 'text',
      text:
        `TRATTI CHIAVE SELEZIONATI DAL BOOKER (massima priorità):\n${activeTraits || body.referenceTraitsText || 'Valutazione visiva globale.'}\n\n` +
        'Confronta direttamente la foto di riferimento con ogni modella del roster qui sotto (usando sia la loro foto portfolio allegata sia i metadati strutturati).\n' +
        'Per OGNI modelId restituisci:\n' +
        '- pct: punteggio intero 0-100 realistico e ben differenziato in base a ethnicity, incarnato, colore capelli, hairstyle, occhi, struttura viso (zigomi/mandibola/sopracciglia) e vibe editoriale.\n' +
        '- matchedTraits: 2-3 tratti somatici/stilistici realmente in comune in italiano (includi ethnicity o hairstyle se coincidono).\n' +
        '- why: una frase sintetica e specifica basata sui tratti reali.\n' +
        '- visualConfidence: "vision" se la foto è allegata, altrimenti "metadata".',
    });

    for (const m of models) {
      const img = imageMap.get(m.id);
      const meta =
        `[MODEL_ID=${m.id}] ${m.name} | Div: ${m.division} | Ethnicity: ${m.ethnicity || 'N/D'} | Altezza: ${m.heightCm} cm | Occhi: ${m.eyes} | Capelli: ${m.hair} (Hairstyle: ${m.hairstyle}) | ` +
        `Lentiggini: ${m.freckles ? 'Sì' : 'No'} | Tag: ${m.tags.join(', ')} | Note: ${m.description.slice(0, 140)} | ` +
        `Foto allegata: ${img ? 'Sì' : 'No'}`;
      contentBlocks.push({ type: 'text', text: meta });
      if (img) {
        contentBlocks.push({ type: 'image', mime_type: img.mimeType, data: img.data });
      }
    }

    const { outputText, modelUsed } = await runVisionCascade(ai, (model) => ({
      model,
      store: false,
      system_instruction:
        'Sei un casting director senior. Confronta visivamente ogni modella con il target lookalike in modo critico e differenziato. ' +
        'Rispondi solo con JSON valido secondo lo schema richiesto.',
      input: contentBlocks,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            scores: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  modelId: { type: 'string' },
                  pct: { type: 'integer' },
                  matchedTraits: { type: 'array', items: { type: 'string' } },
                  why: { type: 'string' },
                  visualConfidence: { type: 'string', enum: ['vision', 'metadata'] },
                },
                required: ['modelId', 'pct', 'matchedTraits', 'why', 'visualConfidence'],
              },
            },
          },
          required: ['scores'],
        },
      },
    }));

    const parsed = safeJsonParse<{
      scores: Array<{
        modelId: string;
        pct: number;
        matchedTraits: string[];
        why: string;
        visualConfidence: 'vision' | 'metadata';
      }>;
    }>(outputText);

    if (!parsed || !Array.isArray(parsed.scores)) {
      res.status(502).json({
        error: 'Risposta di ranking Gemini non valida.',
        code: 'INVALID_JSON',
      });
      return;
    }

    res.json({
      source: 'gemini',
      modelUsed,
      visionModelsAnalyzed: imageMap.size,
      scores: parsed.scores,
    });
  } catch (err) {
    const info = classifyGeminiError(err);
    res.status(info.status).json({ error: info.message, code: info.code });
  }
});

interface CommandRequestBody {
  query?: string;
  today?: string;
  lang?: 'it' | 'en';
  context?: {
    models?: Array<{
      id: string;
      name: string;
      division: string;
      status: string;
      city: string;
      heightCm: number;
      eyes: string;
      hair: string;
      hairstyle: string;
      ethnicity?: string;
      tags: string[];
      motherAgency: string;
      booker: string;
      passportExpiry: string | null;
      visaExpiry: string | null;
      notes?: string;
      traits?: string[];
      busyDates?: string[];
      weekBusyDates?: string[];
    }>;
    projects?: Array<{
      id: string;
      title: string;
      client: string;
      category: string;
      booker: string;
      estimatedFee: number;
      notes?: string;
    }>;
    events?: Array<{
      id: string;
      projectId: string;
      title: string;
      client?: string;
      type: string;
      startDate: string;
      endDate: string;
      location: string;
      canceled?: boolean;
      modelIds: string[];
      statuses: string[];
    }>;
    clients?: Array<{
      id: string;
      name: string;
      category: string;
      email: string;
      city?: string;
      vatNumber?: string;
    }>;
    contacts?: Array<{
      id: string;
      name: string;
      role: string;
      email: string;
      clientId?: string;
      clientName?: string;
    }>;
    packages?: Array<{
      id: string;
      title: string;
      client: string;
      status: string;
      modelCount: number;
      booker: string;
    }>;
    invoices?: Array<{
      id: string;
      invoiceNumber: string;
      client: string;
      status: string;
      currency: string;
      total: number;
      issueDate: string;
      dueDate: string;
      daysOverdue: number;
    }>;
    clientBillingSummary?: Array<{
      client: string;
      clientBilledEur: number;
      modelNetEur: number;
      expensesEur: number;
      agencyProfitEur: number;
      unpaidEur: number;
    }>;
    usageRights?: Array<{
      id: string;
      modelId: string;
      modelName: string;
      client: string;
      campaignTitle: string;
      expirationDate: string | null;
      daysRemaining: number | null;
      exclusivityCategory?: string;
      status: string;
    }>;
  };
}

app.post('/api/gemini/command', async (req: Request<unknown, unknown, CommandRequestBody>, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error: 'Chiave API Gemini non configurata sul server.',
      code: 'API_KEY_MISSING',
    });
    return;
  }

  const query = typeof req.body?.query === 'string' ? req.body.query.trim().slice(0, 600) : '';
  if (!query) {
    res.status(400).json({ error: 'Richiesta vuota.', code: 'BAD_REQUEST' });
    return;
  }

  const today = typeof req.body?.today === 'string' && req.body.today ? req.body.today : '2026-12-26';
  const lang = req.body?.lang === 'en' ? 'en' : 'it';
  const ctx = req.body?.context ?? {};

  // Compact context snapshot to stay fast and token-efficient
  const compactContext = JSON.stringify({
    today,
    models: (ctx.models ?? []).slice(0, 100),
    projects: (ctx.projects ?? []).slice(0, 60),
    events: (ctx.events ?? []).slice(0, 90),
    clients: (ctx.clients ?? []).slice(0, 60),
    contacts: (ctx.contacts ?? []).slice(0, 60),
    packages: (ctx.packages ?? []).slice(0, 40),
    invoices: (ctx.invoices ?? []).slice(0, 60),
    clientBillingSummary: (ctx.clientBillingSummary ?? []).slice(0, 40),
    usageRights: (ctx.usageRights ?? []).slice(0, 50),
  });

  const systemInstruction = lang === 'en'
    ? `You are the senior AI assistant of a luxury fashion modeling agency (Maison Nova).
Today is ${today}. ALWAYS reply in natural, direct, professional English.
You have access to a real JSON snapshot of the agency database (models with traits, city, measurements, busy dates and passport/visa expiries; projects; calendar events; clients and contacts; packages; invoices; 4-pillar client billing summary; usage rights/exclusivities).

Mandatory rules:
1. Use ONLY data present in the provided JSON. Never invent names, invoices, or figures.
2. Carefully verify availability on requested dates by checking busyDates / weekBusyDates / events (ignoring canceled=true events).
3. For questions about client billing/expenses/margin, use clientBillingSummary and invoices quoting real Euro amounts (distinguishing Client Billed vs Agency Net Margin when relevant).
4. In "answer", provide a concise yet precise reply (1-3 sentences) citing concrete results.
5. Always return exact IDs in matched*Ids arrays.
6. Populate "actions" with 1-5 direct actionable items allowed by the app:
   - "open_models_browser" (with modelIds[])
   - "create_package_from_models" (with modelIds[], label)
   - "open_model" (with modelId)
   - "open_project" (with projectId)
   - "open_booking_date" (with date YYYY-MM-DD, eventId?)
   - "create_option" (with modelId?, clientName?, date YYYY-MM-DD, label)
   - "confirm_option" (with eventId)
   - "open_client" (with clientId, clientName?)
   - "open_invoice" (with invoiceId)
   - "open_package" (with packageId)
   - "open_accounting_tab" (with tab: "billing" | "invoices" | "statements" | "reports")
   - "open_compliance"
   - "open_usage_radar"
   - "open_client_requests"
   - "open_ai_package_builder" (with brief)
   - "navigate" (with view: "dashboard" | "browser" | "booking" | "packages" | "contacts" | "accounting" | "management" | "settings")`
    : `Sei l'assistente AI senior di un'agenzia di moda di lusso (Maison Nova).
Oggi è ${today}. Rispondi SEMPRE in italiano naturale, diretto e professionale.
Hai accesso a uno snapshot JSON reale del gestionale dell'agenzia (modelle con tratti, città, misure, date occupate e scadenze passaporti/visti; progetti; eventi calendario; clienti e contatti; packages; fatture; riepilogo contabile 4 pilastri per cliente; diritti d'uso/esclusive).

Regole obbligatorie:
1. Usa SOLO dati presenti nel JSON fornito. Non inventare mai nomi, fatture o cifre.
2. Verifica attentamente le disponibilità sulle date richieste controllando busyDates / weekBusyDates / events (ignorando eventi con canceled=true).
3. Per domande su fatturato/spese/guadagno di un cliente, usa clientBillingSummary e invoices citando importi reali in Euro (distinguendo Totale Fatturato Cliente da Guadagno Reale Agenzia quando rilevante).
4. Nel campo "answer", dai una risposta sintetica ma precisa (1-3 frasi) citando i risultati concreti trovati.
5. Restituisci sempre gli ID esatti negli array matched*Ids (es. matchedModelIds, matchedInvoiceIds, ecc.).
6. Popola "actions" con 1-5 azioni dirette e utili eseguibili subito dal gestionale. Tipi consentiti:
   - "open_models_browser" (con modelIds[])
   - "create_package_from_models" (con modelIds[], label)
   - "open_model" (con modelId)
   - "open_project" (con projectId)
   - "open_booking_date" (con date YYYY-MM-DD, eventId?)
   - "create_option" (con modelId?, clientName?, date YYYY-MM-DD, label)
   - "confirm_option" (con eventId)
   - "open_client" (con clientId, clientName?)
   - "open_invoice" (con invoiceId)
   - "open_package" (con packageId)
   - "open_accounting_tab" (con tab: "billing" | "invoices" | "statements" | "reports")
   - "open_compliance"
   - "open_usage_radar"
   - "open_client_requests"
   - "open_ai_package_builder" (con brief)
   - "navigate" (con view: "dashboard" | "browser" | "booking" | "packages" | "contacts" | "accounting" | "management" | "settings")`;

  try {
    const { outputText, modelUsed } = await runVisionCascade(ai, (model) => ({
      model,
      store: false,
      system_instruction: systemInstruction,
      input: [
        {
          type: 'text',
          text: `DATABASE AGENZIA:\n${compactContext}\n\nRICHIESTA UTENTE:\n"${query}"\n\nAnalizza e rispondi in JSON.`,
        },
      ],
      generation_config: {
        temperature: 0.15,
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            answer: { type: 'string' },
            matchedModelIds: { type: 'array', items: { type: 'string' } },
            matchedProjectIds: { type: 'array', items: { type: 'string' } },
            matchedEventIds: { type: 'array', items: { type: 'string' } },
            matchedClientIds: { type: 'array', items: { type: 'string' } },
            matchedInvoiceIds: { type: 'array', items: { type: 'string' } },
            matchedPackageIds: { type: 'array', items: { type: 'string' } },
            actions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  type: { type: 'string' },
                  label: { type: 'string' },
                  description: { type: 'string' },
                  modelIds: { type: 'array', items: { type: 'string' } },
                  modelId: { type: 'string' },
                  projectId: { type: 'string' },
                  eventId: { type: 'string' },
                  clientId: { type: 'string' },
                  clientName: { type: 'string' },
                  invoiceId: { type: 'string' },
                  packageId: { type: 'string' },
                  date: { type: 'string' },
                  tab: { type: 'string' },
                  view: { type: 'string' },
                  brief: { type: 'string' },
                },
                required: ['type', 'label'],
              },
            },
          },
          required: ['answer', 'actions'],
        },
      },
    }));

    const parsed = safeJsonParse<Record<string, unknown>>(outputText);
    if (!parsed || typeof parsed.answer !== 'string') {
      res.status(502).json({
        error: 'Risposta AI non valida.',
        code: 'INVALID_JSON',
      });
      return;
    }

    res.json({
      source: 'gemini',
      modelUsed,
      result: {
        answer: parsed.answer,
        matchedModelIds: Array.isArray(parsed.matchedModelIds) ? parsed.matchedModelIds : [],
        matchedProjectIds: Array.isArray(parsed.matchedProjectIds) ? parsed.matchedProjectIds : [],
        matchedEventIds: Array.isArray(parsed.matchedEventIds) ? parsed.matchedEventIds : [],
        matchedClientIds: Array.isArray(parsed.matchedClientIds) ? parsed.matchedClientIds : [],
        matchedInvoiceIds: Array.isArray(parsed.matchedInvoiceIds) ? parsed.matchedInvoiceIds : [],
        matchedPackageIds: Array.isArray(parsed.matchedPackageIds) ? parsed.matchedPackageIds : [],
        actions: Array.isArray(parsed.actions) ? parsed.actions : [],
      },
    });
  } catch (err) {
    const info = classifyGeminiError(err);
    res.status(info.status).json({ error: info.message, code: info.code });
  }
});

interface ImportModelUrlRequestBody {
  url?: string;
  rawContent?: string;
  board?: 'Women' | 'Men';
  department?: 'Image' | 'Main' | 'New Faces';
  lang?: 'it' | 'en';
}

function isSafePublicHttpUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl.trim());
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    const host = u.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.startsWith('127.') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      return false;
    }
    if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return false;
    return true;
  } catch {
    return false;
  }
}

function resolveMaybeRelativeUrl(candidate: string, baseUrl?: string): string | null {
  const cleaned = candidate.trim().replace(/&amp;/g, '&');
  if (!cleaned || cleaned.startsWith('data:') || cleaned.startsWith('javascript:')) return null;
  try {
    const resolved = baseUrl ? new URL(cleaned, baseUrl) : new URL(cleaned);
    if (resolved.protocol !== 'https:' && resolved.protocol !== 'http:') return null;
    return resolved.toString();
  } catch {
    return null;
  }
}

function looksLikeJunkImage(imgUrl: string): boolean {
  const lower = imgUrl.toLowerCase();
  if (lower.endsWith('.svg') || lower.includes('.svg?') || lower.endsWith('.ico')) return true;
  if (/favicon|sprite|pixel|tracking|analytics|spacer|blank\.|placeholder|logo[-_./]|icon[-_./]|badge|flag[-_./]|avatar[-_./]16|avatar[-_./]32/.test(lower)) {
    return true;
  }
  return false;
}

function extractHtmlHints(html: string, baseUrl?: string): {
  cleanedText: string;
  imageCandidates: string[];
  instagramCandidates: string[];
  title: string;
} {
  const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  const title = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : '';

  const imgSet = new Set<string>();
  const addImg = (raw: string) => {
    const abs = resolveMaybeRelativeUrl(raw, baseUrl);
    if (!abs || looksLikeJunkImage(abs)) return;
    imgSet.add(abs);
  };

  // og:image / twitter:image
  const metaRegex = /<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image|og:image:url)["'][^>]+content=["']([^"']+)["']/gi;
  for (const m of html.matchAll(metaRegex)) addImg(m[1]);
  const metaRevRegex = /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:image|twitter:image|og:image:url)["']/gi;
  for (const m of html.matchAll(metaRevRegex)) addImg(m[1]);

  // JSON-LD image fields
  const ldImgRegex = /"image"\s*:\s*(?:"(https?:\/\/[^"]+)"|\[([\s\S]*?)\])/gi;
  for (const m of html.matchAll(ldImgRegex)) {
    if (m[1]) addImg(m[1]);
    if (m[2]) {
      for (const sm of m[2].matchAll(/"(https?:\/\/[^"]+)"/g)) addImg(sm[1]);
    }
  }

  // img src / data-src / data-lazy-src / srcset
  const imgAttrRegex = /<(?:img|source)[^>]+(?:data-original|data-lazy-src|data-src|src)=["']([^"']+)["']/gi;
  for (const m of html.matchAll(imgAttrRegex)) addImg(m[1]);

  const srcsetRegex = /srcset=["']([^"']+)["']/gi;
  for (const m of html.matchAll(srcsetRegex)) {
    const parts = m[1].split(',');
    const best = parts[parts.length - 1]?.trim().split(/\s+/)[0];
    if (best) addImg(best);
  }

  // Raw image URLs in pasted text/JSON
  const rawImgUrlRegex = /https?:\/\/[^\s"'<>()]+\.(?:jpe?g|png|webp)(?:\?[^\s"'<>()]*)?/gi;
  for (const m of html.matchAll(rawImgUrlRegex)) addImg(m[0]);

  // Instagram links
  const igSet = new Set<string>();
  const igRegex = /https?:\/\/(?:www\.)?instagram\.com\/([A-Za-z0-9._]+)/gi;
  for (const m of html.matchAll(igRegex)) {
    const handle = m[1].toLowerCase();
    if (!['p', 'reel', 'reels', 'stories', 'explore', 'accounts', 'share'].includes(handle)) {
      igSet.add(`https://www.instagram.com/${m[1].replace(/\/$/, '')}/`);
    }
  }

  // Strip scripts, styles, comments, tags to keep compact readable text
  const cleanedText = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(?:br|\/p|\/div|\/li|\/tr|\/h[1-6]|\/td|\/th)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim()
    .slice(0, 14000);

  return {
    cleanedText,
    imageCandidates: Array.from(imgSet).slice(0, 45),
    instagramCandidates: Array.from(igSet).slice(0, 5),
    title,
  };
}

function normalizeFromList(value: unknown, allowed: readonly string[]): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  const exact = allowed.find((opt) => opt.toLowerCase() === trimmed.toLowerCase());
  if (exact) return exact;
  const lower = trimmed.toLowerCase();
  if (allowed === EYE_COLOR_OPTIONS) {
    if (/blue|azzurr|celest|light blue/.test(lower)) return 'Azzurri';
    if (/green|verd/.test(lower)) return 'Verdi';
    if (/hazel|nocciol|amber|ambr/.test(lower)) return 'Hazel';
    if (/gr[ae]y|grig/.test(lower)) return 'Grigi';
    if (/black|ner|dark/.test(lower)) return 'Neri';
    if (/brown|marron|castan/.test(lower)) return 'Marroni';
  }
  if (allowed === HAIR_COLOR_OPTIONS) {
    if (/platinum|platino/.test(lower)) return 'Platino';
    if (/ash|cener/.test(lower)) return 'Cenere';
    if (/dark blond|biondo scur/.test(lower)) return 'Biondo scuro';
    if (/blond|biond/.test(lower)) return 'Biondo';
    if (/light brown|castano chiar|chestnut|ramat|auburn|red|ross/.test(lower)) return 'Castano chiaro';
    if (/dark brown|castano scur|brunette/.test(lower)) return 'Castano scuro';
    if (/brown|castan/.test(lower)) return 'Castano scuro';
    if (/black|ner/.test(lower)) return 'Neri';
  }
  if (allowed === HAIRSTYLE_OPTIONS) {
    if (/buzz|shav|rasat|bald/.test(lower)) return 'Rasati';
    if (/braid|trecc/.test(lower)) return 'Treccine';
    if (/afro|coily/.test(lower)) return 'Afro';
    if (/short|cort|pixie/.test(lower)) return 'Corti';
    if (/med|shoulder|medi|bob|lob/.test(lower)) return 'Medi';
    if (/long|lungh/.test(lower)) return 'Lunghi';
  }
  return '';
}

function toPositiveNumber(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val) && val > 0) return Math.round(val);
  if (typeof val === 'string') {
    const m = val.replace(',', '.').match(/\d+(?:\.\d+)?/);
    if (m) {
      const n = Number(m[0]);
      if (Number.isFinite(n) && n > 0) return Math.round(n);
    }
  }
  return 0;
}

function sanitizeImageArray(arr: unknown, baseUrl?: string): string[] {
  if (!Array.isArray(arr)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of arr) {
    if (typeof item !== 'string') continue;
    const abs = resolveMaybeRelativeUrl(item, baseUrl);
    if (!abs || looksLikeJunkImage(abs) || seen.has(abs)) continue;
    seen.add(abs);
    out.push(abs);
  }
  return out;
}

app.post(
  '/api/gemini/import-model-url',
  async (req: Request<unknown, unknown, ImportModelUrlRequestBody>, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Chiave API Gemini non configurata sul server (verifica Settings > Secrets).',
        code: 'GEMINI_KEY_MISSING',
      });
      return;
    }

    const body = req.body ?? {};
    const rawUrl = typeof body.url === 'string' ? body.url.trim() : '';
    const rawContent = typeof body.rawContent === 'string' ? body.rawContent.trim().slice(0, 60000) : '';
    const board: 'Women' | 'Men' = body.board === 'Men' ? 'Men' : 'Women';
    const department: 'Image' | 'Main' | 'New Faces' =
      body.department === 'Image' || body.department === 'New Faces' ? body.department : 'Main';
    const lang = body.lang === 'en' ? 'en' : 'it';

    if (!rawUrl && !rawContent) {
      res.status(400).json({
        error: lang === 'en' ? 'Provide a public profile URL or paste the page content.' : 'Inserisci un URL pubblico o incolla il testo/HTML della pagina.',
        code: 'BAD_REQUEST',
      });
      return;
    }

    if (rawUrl && !isSafePublicHttpUrl(rawUrl)) {
      res.status(400).json({
        error: lang === 'en' ? 'Invalid URL. Use a public http(s) address.' : 'URL non valido. Inserisci un indirizzo pubblico http:// o https://.',
        code: 'INVALID_URL',
      });
      return;
    }

    let htmlHints: ReturnType<typeof extractHtmlHints> | null = null;
    let fetchMode: 'html+gemini' | 'gemini_tools' | 'pasted_content' = 'gemini_tools';
    let directFetchBlocked = false;

    if (rawContent) {
      fetchMode = 'pasted_content';
      htmlHints = extractHtmlHints(rawContent, rawUrl || undefined);
    } else if (rawUrl) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5500);
      try {
        const pageRes = await fetch(rawUrl, {
          signal: controller.signal,
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
            Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.9,it;q=0.8',
          },
          redirect: 'follow',
        });
        if (pageRes.ok) {
          const contentType = (pageRes.headers.get('content-type') || '').toLowerCase();
          if (contentType.includes('text/html') || contentType.includes('text/plain') || contentType.includes('xhtml')) {
            const html = (await pageRes.text()).slice(0, 180000);
            const extracted = extractHtmlHints(html, pageRes.url || rawUrl);
            if (extracted.cleanedText.length > 80 || extracted.imageCandidates.length > 0) {
              htmlHints = extracted;
              fetchMode = 'html+gemini';
            } else {
              directFetchBlocked = true;
            }
          } else {
            directFetchBlocked = true;
          }
        } else {
          directFetchBlocked = true;
        }
      } catch {
        directFetchBlocked = true;
      } finally {
        clearTimeout(timer);
      }
    }

    const baseUrl = rawUrl || undefined;
    const responseSchema = {
      type: 'object',
      properties: {
        accessible: { type: 'boolean' },
        fullName: { type: 'string' },
        firstName: { type: 'string' },
        lastName: { type: 'string' },
        city: { type: 'string' },
        nationality: { type: 'string' },
        description: { type: 'string' },
        heightCm: { type: 'integer' },
        bust: { type: 'integer' },
        waist: { type: 'integer' },
        hips: { type: 'integer' },
        sizeEu: { type: 'string' },
        shoeEu: { type: 'string' },
        cup: { type: 'string' },
        eyes: { type: 'string' },
        hair: { type: 'string' },
        hairstyle: { type: 'string' },
        ethnicity: { type: 'string' },
        instagram: { type: 'string' },
        modelsComUrl: { type: 'string' },
        portfolioImages: { type: 'array', items: { type: 'string' } },
        digitalImages: { type: 'array', items: { type: 'string' } },
      },
      required: ['accessible', 'fullName', 'portfolioImages', 'digitalImages'],
    };

    const sysPrompt =
      'You are an expert fashion modeling agency data extraction engine. ' +
      'Extract ONLY verified public facts present in the provided model profile page, HTML hints, or retrieved URL/search context. ' +
      'NEVER invent measurements, names, social links, or image URLs that do not appear in the source. ' +
      'Convert imperial measurements (feet/inches like 5\'10" or 32-24-35") accurately to centimeters (heightCm, bust, waist, hips) when present. ' +
      'Normalize eyes strictly to one of: ' + EYE_COLOR_OPTIONS.join(' | ') + ' (or empty string). ' +
      'Normalize hair strictly to one of: ' + HAIR_COLOR_OPTIONS.join(' | ') + ' (or empty string). ' +
      'Normalize hairstyle strictly to one of: ' + HAIRSTYLE_OPTIONS.join(' | ') + ' (or empty string). ' +
      'Normalize ethnicity strictly to one of: ' + ETHNICITY_OPTIONS.join(' | ') + ' (or empty string). ' +
      'Separate polaroids/digitals image URLs into digitalImages and editorial/book/portfolio photos into portfolioImages. ' +
      'Exclude logos, icons, navigation thumbnails, and SVG/favicon files. ' +
      'If the page cannot be accessed or contains no model profile information, set accessible=false and leave unknown fields empty. ' +
      'Return ONLY valid JSON matching the requested schema (no markdown commentary).';

    const userParts: string[] = [
      `Target Board: ${board} | Target Department: ${department}`,
    ];
    if (rawUrl) {
      userParts.push(`Public Model Profile URL: ${rawUrl}`);
    }
    if (htmlHints) {
      if (htmlHints.title) userParts.push(`HTML Title: ${htmlHints.title}`);
      if (htmlHints.instagramCandidates.length > 0) {
        userParts.push(`Detected Instagram URLs:\n${htmlHints.instagramCandidates.join('\n')}`);
      }
      if (htmlHints.imageCandidates.length > 0) {
        userParts.push(
          `Detected Image URLs from page markup (prefer selecting real model photos from this list):\n${htmlHints.imageCandidates.join('\n')}`,
        );
      }
      if (htmlHints.cleanedText) {
        userParts.push(`Extracted Page Text:\n${htmlHints.cleanedText}`);
      }
    } else if (rawUrl) {
      userParts.push(
        'Direct server fetch was blocked or empty. Use url_context and google_search to inspect the public model profile at the URL above and extract all verifiable public measurements, traits, Instagram link, and portfolio/digitals image URLs.',
      );
    }

    const promptText = userParts.join('\n\n');
    const useTools = fetchMode !== 'pasted_content';

    try {
      let outputText = '';
      let modelUsed = '';
      const citations: Array<{ url: string; title?: string }> = [];
      let lastError: unknown = new Error('Nessuna risposta da Gemini.');

      for (const model of VISION_MODEL_CASCADE) {
        const attempts: Array<{ withTools: boolean; withSchema: boolean }> = useTools
          ? [
              { withTools: true, withSchema: true },
              { withTools: true, withSchema: false },
              { withTools: false, withSchema: true },
            ]
          : [{ withTools: false, withSchema: true }];

        for (const attempt of attempts) {
          if (!attempt.withTools && fetchMode === 'gemini_tools') {
            // Skip plain text extraction when we have neither fetched HTML nor pasted text
            continue;
          }
          try {
            const reqParams: Parameters<typeof ai.interactions.create>[0] = {
              model,
              store: false,
              system_instruction: sysPrompt,
              input: promptText,
              ...(attempt.withTools
                ? { tools: [{ type: 'url_context' as const }, { type: 'google_search' as const }] }
                : {}),
              ...(attempt.withSchema
                ? {
                    response_format: {
                      type: 'text' as const,
                      mime_type: 'application/json',
                      schema: responseSchema,
                    },
                  }
                : {}),
            };
            const interaction = await ai.interactions.create({ ...reqParams, stream: false });
            const text = 'output_text' in interaction ? interaction.output_text : undefined;
            if (text && text.trim()) {
              outputText = text;
              modelUsed = model;
              // Extract url_citation annotations if present
              const steps = 'steps' in interaction && Array.isArray(interaction.steps) ? interaction.steps : [];
              for (const step of steps) {
                if (step && typeof step === 'object' && 'type' in step && step.type === 'model_output' && 'content' in step && Array.isArray(step.content)) {
                  for (const block of step.content) {
                    if (block && typeof block === 'object' && 'type' in block && block.type === 'text' && 'annotations' in block && Array.isArray(block.annotations)) {
                      for (const ann of block.annotations) {
                        if (ann && typeof ann === 'object' && 'type' in ann && ann.type === 'url_citation' && 'url' in ann && typeof ann.url === 'string') {
                          citations.push({
                            url: ann.url,
                            title: 'title' in ann && typeof ann.title === 'string' ? ann.title : undefined,
                          });
                        }
                      }
                    }
                  }
                }
              }
              break;
            }
          } catch (err) {
            lastError = err;
            const info = classifyGeminiError(err);
            if (!info.retryable && info.code === 'API_KEY_INVALID') {
              throw err;
            }
            console.warn(`[URL Import] ${model} (tools=${attempt.withTools}, schema=${attempt.withSchema}) failed: ${info.code}`);
          }
        }
        if (outputText) break;
      }

      if (!outputText) {
        throw lastError;
      }

      // Extract JSON even if model wrapped it in prose/fences
      let parsed = safeJsonParse<Record<string, unknown>>(outputText);
      if (!parsed) {
        const jsonMatch = /\{[\s\S]*\}/.exec(outputText);
        if (jsonMatch) {
          parsed = safeJsonParse<Record<string, unknown>>(jsonMatch[0]);
        }
      }

      if (!parsed) {
        res.status(502).json({
          error:
            lang === 'en'
              ? 'Could not parse structured model data. Try pasting the page text/HTML instead.'
              : 'Impossibile interpretare i dati estratti. Prova a incollare il testo o HTML della pagina.',
          code: 'INVALID_JSON',
          suggestPasteFallback: true,
        });
        return;
      }

      const fullName = typeof parsed.fullName === 'string' ? parsed.fullName.trim() : '';
      let firstName = typeof parsed.firstName === 'string' ? parsed.firstName.trim() : '';
      let lastName = typeof parsed.lastName === 'string' ? parsed.lastName.trim() : '';
      if (!firstName && fullName) {
        const parts = fullName.split(/\s+/).filter(Boolean);
        firstName = parts[0] ?? '';
        lastName = parts.slice(1).join(' ');
      }

      let portfolioImages = sanitizeImageArray(parsed.portfolioImages, baseUrl);
      const digitalImages = sanitizeImageArray(parsed.digitalImages, baseUrl);

      // If Gemini didn't pick images but HTML had clear candidates, expose up to 12 for user review
      if (portfolioImages.length === 0 && digitalImages.length === 0 && htmlHints && htmlHints.imageCandidates.length > 0) {
        portfolioImages = htmlHints.imageCandidates.slice(0, 12);
      }

      const igRaw =
        typeof parsed.instagram === 'string' && parsed.instagram.trim()
          ? parsed.instagram.trim()
          : htmlHints?.instagramCandidates[0] ?? '';

      const profile = {
        accessible: parsed.accessible !== false && Boolean(fullName || firstName || portfolioImages.length > 0),
        fullName: fullName || `${firstName} ${lastName}`.trim(),
        firstName,
        lastName,
        city: typeof parsed.city === 'string' ? parsed.city.trim() : '',
        nationality: typeof parsed.nationality === 'string' ? parsed.nationality.trim() : '',
        description: typeof parsed.description === 'string' ? parsed.description.trim().slice(0, 500) : '',
        heightCm: toPositiveNumber(parsed.heightCm),
        bust: toPositiveNumber(parsed.bust),
        waist: toPositiveNumber(parsed.waist),
        hips: toPositiveNumber(parsed.hips),
        sizeEu: typeof parsed.sizeEu === 'string' ? parsed.sizeEu.replace(/[^\d]/g, '').slice(0, 3) : String(toPositiveNumber(parsed.sizeEu) || ''),
        shoeEu: typeof parsed.shoeEu === 'string' ? parsed.shoeEu.replace(/[^\d.,]/g, '').slice(0, 5) : String(toPositiveNumber(parsed.shoeEu) || ''),
        cup: typeof parsed.cup === 'string' ? parsed.cup.trim().toUpperCase().slice(0, 2) : '',
        eyes: normalizeFromList(parsed.eyes, EYE_COLOR_OPTIONS),
        hair: normalizeFromList(parsed.hair, HAIR_COLOR_OPTIONS),
        hairstyle: normalizeFromList(parsed.hairstyle, HAIRSTYLE_OPTIONS),
        ethnicity: normalizeFromList(parsed.ethnicity, ETHNICITY_OPTIONS),
        instagram: igRaw,
        modelsComUrl: typeof parsed.modelsComUrl === 'string' ? parsed.modelsComUrl.trim() : '',
        websiteUrl: rawUrl,
        portfolioImages,
        digitalImages,
        board,
        department,
        sourceUrl: rawUrl,
      };

      const uniqueCitations = Array.from(
        new Map(citations.map((c) => [c.url, c])).values(),
      ).slice(0, 6);

      res.json({
        source: 'gemini',
        modelUsed,
        fetchMode,
        directFetchBlocked,
        profile,
        citations: uniqueCitations,
      });
    } catch (err) {
      const info = classifyGeminiError(err);
      res.status(info.status).json({
        error: info.message,
        code: info.code,
        suggestPasteFallback: true,
      });
    }
  },
);

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(import.meta.dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, HOST, () => {
    console.log(`Maison Nova server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

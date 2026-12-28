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

  const systemInstruction = `Sei l'assistente AI senior di un'agenzia di moda di lusso (Maison Nova).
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

import {
  getTodayIso,
  type BookingEvent,
  type BookingEventType,
  type ModelDayStatus,
  getDateRange,
} from './bookingTypes';
import type { PackageModelItem } from './packageTypes';
import type { Model } from './types';
import type { RightsChannel, RightsDuration, RightsTerritory } from './usageRightsTypes';
import { isSeedDisabled } from './seedControl';

export type ClientRequestKind = 'booking_option';
export type ClientOptionType = '1st Option' | '2nd Option' | 'Direct Booking' | 'Casting Request';
export type ClientRequestStatus = 'pending' | 'approved' | 'declined';

export type UsageChannel = RightsChannel;
export type Territory = RightsTerritory;
export type DurationOption = '3 mesi' | '6 mesi' | '12 mesi' | '24 mesi' | 'Buyout';

export const ALL_USAGE_CHANNELS: UsageChannel[] = [
  'Social/Web',
  'E-commerce',
  'Print',
  'TV',
  'Billboard',
];

export const ALL_TERRITORIES: Territory[] = ['Italia', 'Europa', 'Worldwide'];
export const ALL_DURATIONS: DurationOption[] = [
  '3 mesi',
  '6 mesi',
  '12 mesi',
  '24 mesi',
  'Buyout',
];
export const ALL_OPTION_TYPES: ClientOptionType[] = [
  '1st Option',
  '2nd Option',
  'Direct Booking',
  'Casting Request',
];

export const OPTION_TYPE_LABELS: Record<ClientOptionType, string> = {
  '1st Option': '1st Option',
  '2nd Option': '2nd Option',
  'Direct Booking': 'Confirmed Job',
  'Casting Request': 'Casting',
};

export const CLIENT_REQUESTS_STORAGE_KEY = 'maison_nova_client_requests_v1';
export const CASTING_ROOM_ANCHOR_DATE = getTodayIso();

export interface ClientRequest {
  id: string;
  pkgId: string;
  pkgTitle: string;
  projectId?: string;
  client: string;
  recipientName: string;
  recipientEmail: string;
  kind: ClientRequestKind;
  optionType: ClientOptionType;
  modelIds: string[];
  dates: string[]; // YYYY-MM-DD
  location: string;
  offeredFeeEur?: number;
  requestedChannels?: string[];
  requestedUsageText?: string;
  requestedTerritory?: string;
  requestedDuration?: string;
  notes: string;
  status: ClientRequestStatus;
  createdAt: string;
  resolvedAt?: string;
}

export type AnonymizedDayAvailability = 'available' | 'optioned' | 'unavailable';

export function getAnonymizedDayAvailability(
  modelId: string,
  dateIso: string,
  events: BookingEvent[],
): AnonymizedDayAvailability {
  let hasOptionOrCasting = false;
  for (const ev of events) {
    if (ev.canceled) continue;
    const range = getDateRange(ev.startDate, ev.endDate);
    if (!range.includes(dateIso)) continue;
    const assignment = ev.assignments.find((a) => a.modelId === modelId);
    if (!assignment) continue;
    const status = assignment.dayStatuses[dateIso];
    if (!status || status === 'canceled') continue;
    if (
      ev.type === 'travel' ||
      ev.type === 'accommodation' ||
      status === 'confirmed' ||
      status === 'external' ||
      status === 'travel' ||
      status === 'accommodation'
    ) {
      return 'unavailable';
    }
    if (status.startsWith('option-') || status === 'casting' || status === 'fitting') {
      hasOptionOrCasting = true;
    }
  }
  return hasOptionOrCasting ? 'optioned' : 'available';
}

export function optionTypeToBookingMapping(optionType: ClientOptionType): {
  type: BookingEventType;
  dayStatus: ModelDayStatus;
} {
  switch (optionType) {
    case '1st Option':
      return { type: 'option', dayStatus: 'option-1' };
    case '2nd Option':
      return { type: 'option', dayStatus: 'option-2' };
    case 'Direct Booking':
      return { type: 'job', dayStatus: 'confirmed' };
    case 'Casting Request':
      return { type: 'casting', dayStatus: 'casting' };
  }
}

export function formatCurrencyEur(amount: number): string {
  return new Intl.NumberFormat('it-IT', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatRequestedUsageSummary(req: Pick<
  ClientRequest,
  'requestedChannels' | 'requestedUsageText' | 'requestedDuration' | 'requestedTerritory'
>): string {
  const parts: string[] = [];
  const channelParts: string[] = [];
  if (req.requestedChannels?.length) channelParts.push(...req.requestedChannels);
  if (req.requestedUsageText?.trim()) channelParts.push(req.requestedUsageText.trim());
  if (channelParts.length) parts.push(channelParts.join(', '));
  if (req.requestedDuration?.trim()) parts.push(req.requestedDuration.trim());
  if (req.requestedTerritory?.trim()) parts.push(req.requestedTerritory.trim());
  return parts.join(' · ');
}

export function mapRequestedDurationToRightsDuration(raw?: string): RightsDuration | undefined {
  if (!raw) return undefined;
  const s = raw.toLowerCase();
  if (s.includes('buyout') || s.includes('illimit') || s.includes('unlimited')) return 'buyout';
  if (s.includes('24')) return '24m';
  if (s.includes('12') || s.includes('1 ann')) return '12m';
  if (s.includes('6')) return '6m';
  if (s.includes('3')) return '3m';
  return undefined;
}

export function mapRequestedTerritoryToRightsTerritory(raw?: string): RightsTerritory | undefined {
  if (!raw) return undefined;
  const s = raw.toLowerCase();
  if (s.includes('world') || s.includes('mond')) return 'Worldwide';
  if (s.includes('europ') || s === 'eu') return 'Europa';
  if (s.includes('ital') || s === 'it') return 'Italia';
  return undefined;
}

export function mapRequestedChannelsToRightsChannels(channels?: string[]): RightsChannel[] {
  if (!channels?.length) return [];
  const valid = new Set<RightsChannel>(ALL_USAGE_CHANNELS);
  const mapped: RightsChannel[] = [];
  for (const ch of channels) {
    if (valid.has(ch as RightsChannel) && !mapped.includes(ch as RightsChannel)) {
      mapped.push(ch as RightsChannel);
      continue;
    }
    const low = ch.toLowerCase();
    if ((low.includes('social') || low.includes('web') || low.includes('digital') || low.includes('ads')) && !mapped.includes('Social/Web')) {
      mapped.push('Social/Web');
    } else if (low.includes('e-comm') || low.includes('ecom')) {
      if (!mapped.includes('E-commerce')) mapped.push('E-commerce');
    } else if (low.includes('print') || low.includes('lookbook')) {
      if (!mapped.includes('Print')) mapped.push('Print');
    } else if (low.includes('billboard') || low.includes('affission') || low.includes('ooh')) {
      if (!mapped.includes('Billboard')) mapped.push('Billboard');
    } else if (low.includes('tv')) {
      if (!mapped.includes('TV')) mapped.push('TV');
    }
  }
  return mapped;
}

export interface CastingCopilotResult {
  summary: string;
  matchedModelIds: string[];
  suggestedAction: 'highlight' | 'compare' | 'option';
  reasoning: string[];
}

export function runClientCastingCopilot(
  query: string,
  packageItems: PackageModelItem[],
  models: Model[],
): CastingCopilotResult {
  const q = query.trim().toLowerCase();
  const modelMap = new Map(models.map((m) => [m.id, m]));
  const pkgModels = packageItems
    .map((it) => modelMap.get(it.modelId))
    .filter((m): m is Model => Boolean(m));

  if (!pkgModels.length) {
    return {
      summary: 'Nessun talento presente in questo package.',
      matchedModelIds: [],
      suggestedAction: 'highlight',
      reasoning: [],
    };
  }

  // Intent: compare tallest
  if (/(più alt|tallest|altezz|confronta)/.test(q) && /(alt|tallest|2|due|tre|3)/.test(q)) {
    const count = /(tre|3)/.test(q) ? 3 : 2;
    const sorted = [...pkgModels].sort((a, b) => b.heightCm - a.heightCm).slice(0, count);
    return {
      summary: `Ho selezionato le ${sorted.length} modelle più alte del package per un confronto affiancato.`,
      matchedModelIds: sorted.map((m) => m.id),
      suggestedAction: 'compare',
      reasoning: sorted.map((m) => `${m.name}: ${m.heightCm} cm · ${m.bust}-${m.waist}-${m.hips}`),
    };
  }

  // Scoring loop for keyword/tag/attribute matching
  const scored = pkgModels.map((m) => {
    let score = 0;
    const reasons: string[] = [];
    const blob = `${m.name} ${m.division} ${m.city} ${m.eyes} ${m.hair} ${m.tags.join(' ')} ${m.description}`.toLowerCase();

    if (/(beauty|close-up|closeup|viso|skincare|trucco)/.test(q)) {
      if (m.tags.some((t) => t.toLowerCase() === 'beauty')) {
        score += 4;
        reasons.push('Tag Beauty');
      }
      if (m.traits.freckles) {
        score += 1;
        reasons.push('Skin texture naturale');
      }
      if (/(milano|milan)/.test(q) && m.city.toLowerCase().includes('milan')) {
        score += 2;
        reasons.push('Base a Milano');
      }
    }

    if (/(milano|milan)/.test(q) && m.city.toLowerCase().includes('milan')) {
      score += 2;
      reasons.push('In città: Milano');
    }
    if (/(parigi|paris)/.test(q) && m.city.toLowerCase().includes('par')) {
      score += 2;
      reasons.push('Base Parigi');
    }
    if (/(runway|sfilata|passerella)/.test(q) && m.tags.some((t) => t.toLowerCase() === 'runway')) {
      score += 4;
      reasons.push('Tag Runway');
    }
    if (/(editorial|rivista|magazine|moda)/.test(q) && m.tags.some((t) => t.toLowerCase() === 'editorial')) {
      score += 4;
      reasons.push('Tag Editorial');
    }
    if (/(commercial|e-?commerce|campagna|ads)/.test(q) && m.tags.some((t) => t.toLowerCase() === 'commercial')) {
      score += 4;
      reasons.push('Tag Commercial');
    }
    if (/(swimwear|mare|costum|estate|lingerie)/.test(q) && m.tags.some((t) => t.toLowerCase() === 'swimwear')) {
      score += 4;
      reasons.push('Tag Swimwear');
    }
    if (/(biond|blonde)/.test(q) && m.hair.toLowerCase().includes('biond')) {
      score += 3;
      reasons.push(`Capelli ${m.hair}`);
    }
    if (/(castan|brunett|scur|ner)/.test(q) && (m.hair.toLowerCase().includes('castan') || m.hair.toLowerCase().includes('ner'))) {
      score += 3;
      reasons.push(`Capelli ${m.hair}`);
    }
    if (/(azzurr|blu|verd|green|chiar)/.test(q) && /(azzurr|verd|grig)/.test(m.eyes.toLowerCase())) {
      score += 3;
      reasons.push(`Occhi ${m.eyes}`);
    }
    if (/(disponibil|in town|subito|domani|urg)/.test(q) && (m.status === 'in-town' || m.status === 'available')) {
      score += 3;
      reasons.push('Disponibile / In Town');
    }
    if (/(new face|nuov|giovan|fresh)/.test(q) && (m.departments ?? []).includes('New Faces')) {
      score += 3;
      reasons.push('New Face');
    }

    // Generic word overlap fallback
    const tokens = q.split(/\s+/).filter((w) => w.length >= 4);
    for (const tok of tokens) {
      if (blob.includes(tok) && !reasons.some((r) => r.toLowerCase().includes(tok))) {
        score += 1;
      }
    }

    return { model: m, score, reasons };
  });

  const matched = scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  if (!matched.length) {
    const top = pkgModels.slice(0, 3);
    return {
      summary: `Non ho trovato vincoli rigidi nella richiesta: ecco i ${top.length} profili più versatili da confrontare.`,
      matchedModelIds: top.map((m) => m.id),
      suggestedAction: 'compare',
      reasoning: top.map((m) => `${m.name}: ${m.heightCm} cm · ${m.tags.slice(0, 2).join(', ')}`),
    };
  }

  const wantsCompare = /(confronta|compare|vs|scelta)/.test(q) || matched.length >= 2;
  const wantsOption = /(opzion|book|prenot|conferm)/.test(q);

  return {
    summary: `Individuat${matched.length === 1 ? 'o 1 profilo ideale' : `i ${matched.length} profili più affini`} alla richiesta "${query.trim()}".`,
    matchedModelIds: matched.map((x) => x.model.id),
    suggestedAction: wantsOption ? 'option' : wantsCompare ? 'compare' : 'highlight',
    reasoning: matched.map(
      (x) =>
        `${x.model.name}: ${x.reasons.length ? x.reasons.join(' · ') : `${x.model.heightCm} cm · ${x.model.city}`}`,
    ),
  };
}

export function createInitialClientRequests(): ClientRequest[] {
  return [
    {
      id: 'creq-seed-prada-1',
      pkgId: 'pkg-prada-fw27',
      pkgTitle: 'Prada FW27 Editorial Casting',
      projectId: 'proj-prada-fw27',
      client: 'Prada',
      recipientName: 'Lucia Ferri',
      recipientEmail: 'casting@prada.com',
      kind: 'booking_option',
      optionType: '1st Option',
      modelIds: ['seed-sofia-lindqvist', 'seed-maja-novak'],
      dates: ['2026-12-27', '2026-12-28'],
      location: 'Milano — Via Bergognone Studio 4',
      offeredFeeEur: 8500,
      requestedChannels: ['Social/Web', 'E-commerce', 'Print'],
      requestedTerritory: 'Europa',
      requestedDuration: '12 mesi',
      notes: 'Richiesta opzione prioritaria per lookbook FW27. Fitting previsto la mattina del 27.',
      status: 'pending',
      createdAt: '2026-12-24T08:40:00.000Z',
    },
    {
      id: 'creq-seed-dior-2',
      pkgId: 'pkg-dior-beauty',
      pkgTitle: 'Dior Beauty Digital Campaign',
      projectId: 'proj-dior-beauty',
      client: 'Dior',
      recipientName: 'Claire Beaumont',
      recipientEmail: 'talent@dior.com',
      kind: 'booking_option',
      optionType: '1st Option',
      modelIds: ['seed-camila-reyes', 'seed-alessia-moretti'],
      dates: ['2026-12-29', '2026-12-30'],
      location: 'Parigi / Milano',
      offeredFeeEur: 6500,
      requestedChannels: ['Social/Web', 'E-commerce'],
      requestedTerritory: 'Europa',
      requestedDuration: '12 mesi',
      notes: 'Gradiremmo conferma disponibilità e diritti digital Europa per 12 mesi (budget all-in indicato per la produzione).',
      status: 'pending',
      createdAt: '2026-12-24T09:15:00.000Z',
    },
  ];
}

export function loadClientRequests(): ClientRequest[] {
  try {
    const raw = localStorage.getItem(CLIENT_REQUESTS_STORAGE_KEY);
    if (!raw) return isSeedDisabled() ? [] : createInitialClientRequests();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return isSeedDisabled() ? [] : createInitialClientRequests();
    // Migrate legacy budget_quote entries safely without exposing quote breakdowns
    return parsed
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item) => {
        const legacyBreakdown = item.budgetBreakdown as
          | { channels?: string[]; territory?: string; duration?: string }
          | undefined;
        return {
          ...(item as unknown as ClientRequest),
          kind: 'booking_option' as const,
          optionType: (item.optionType as ClientOptionType) || '1st Option',
          requestedChannels:
            (item.requestedChannels as string[] | undefined) ??
            (legacyBreakdown?.channels
              ? mapRequestedChannelsToRightsChannels(legacyBreakdown.channels)
              : undefined),
          requestedTerritory:
            (item.requestedTerritory as string | undefined) ?? legacyBreakdown?.territory,
          requestedDuration:
            (item.requestedDuration as string | undefined) ?? legacyBreakdown?.duration,
        };
      });
  } catch {
    return isSeedDisabled() ? [] : createInitialClientRequests();
  }
}

export function saveClientRequests(requests: ClientRequest[]): void {
  try {
    localStorage.setItem(CLIENT_REQUESTS_STORAGE_KEY, JSON.stringify(requests));
  } catch {
    // Ignore storage quota errors
  }
}

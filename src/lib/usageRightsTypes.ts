import type { Model } from './types';
import { getTodayIso } from './bookingTypes';
import { isSeedDisabled } from './seedControl';

export const USAGE_RIGHTS_STORAGE_KEY = 'maison_nova_usage_rights_v1';
export const RIGHTS_TODAY = getTodayIso();

export type RightsDuration = '3m' | '6m' | '12m' | '24m' | 'buyout';
export type RightsChannel = string;
export type RightsTerritory = 'Italia' | 'Europa' | 'Worldwide';
export type ProductCategory = string;

export const RIGHTS_DURATION_OPTIONS: Array<{ id: RightsDuration; label: string; months: number | null }> = [
  { id: '3m', label: '3 Mesi', months: 3 },
  { id: '6m', label: '6 Mesi', months: 6 },
  { id: '12m', label: '12 Mesi', months: 12 },
  { id: '24m', label: '24 Mesi', months: 24 },
  { id: 'buyout', label: 'Illimitati / Buyout', months: null },
];

export const ALL_RIGHTS_CHANNELS: RightsChannel[] = [
  'Social & Organic',
  'Paid Digital Ads',
  'E-commerce',
  'Print / Magazine',
  'Billboard / OOH',
  'TV / Cinema',
  'All Media / Buyout',
];

export const ALL_RIGHTS_TERRITORIES: RightsTerritory[] = ['Italia', 'Europa', 'Worldwide'];

export const ALL_PRODUCT_CATEGORIES: ProductCategory[] = [
  'Cosmetica / Skincare',
  'Eyewear',
  'Luxury Fashion',
  'Gioielleria',
  'Automotive',
  'Beverage',
];

export interface RenewalProposalRecord {
  sentAt: string; // ISO timestamp
  via: 'Email' | 'WhatsApp';
  extensionMonths: 6 | 12;
  proposedFeeEur: number;
}

export interface UsageRightsContract {
  id: string;
  modelId: string;
  projectId?: string;
  client: string;
  campaignTitle: string;
  shootingDate: string; // YYYY-MM-DD
  rightsStartDate: string; // YYYY-MM-DD
  duration: RightsDuration;
  expirationDate: string | null; // YYYY-MM-DD or null for buyout
  channels: RightsChannel[];
  territory: RightsTerritory;
  exclusivityEnabled: boolean;
  exclusivityCategory?: ProductCategory;
  estimatedValueEur: number;
  notes?: string;
  status?: 'active' | 'renewal_sent' | 'dismissed';
  renewalProposal?: RenewalProposalRecord;
  reminderDismissed?: boolean;
  createdAt: string;
}

export interface ExclusivityConflict {
  contract: UsageRightsContract;
  modelId: string;
  modelName: string;
  conflictingClient: string;
  category: ProductCategory;
  message: string;
}

export function computeExpirationDate(startIso: string, duration: RightsDuration): string | null {
  if (duration === 'buyout') return null;
  const opt = RIGHTS_DURATION_OPTIONS.find((o) => o.id === duration);
  if (!opt || opt.months === null) return null;
  const [y, m, d] = startIso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setMonth(dt.getMonth() + opt.months);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function formatItalianShortDate(iso: string | null): string {
  if (!iso) return 'Illimitati (Buyout)';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

export function getDaysUntilExpiration(
  contract: UsageRightsContract,
  todayIso = RIGHTS_TODAY,
): number | null {
  if (!contract.expirationDate) return null;
  const a = new Date(`${todayIso}T00:00:00`).getTime();
  const b = new Date(`${contract.expirationDate}T00:00:00`).getTime();
  return Math.round((b - a) / 86400000);
}

export function getContractStatus(
  contract: UsageRightsContract,
  todayIso = RIGHTS_TODAY,
): 'active' | 'expiring' | 'expired' {
  const days = getDaysUntilExpiration(contract, todayIso);
  if (days === null) return 'active';
  if (days < 0) return 'expired';
  if (days <= 30) return 'expiring';
  return 'active';
}

export function getRightsProgressPct(
  contract: UsageRightsContract,
  todayIso = RIGHTS_TODAY,
): number {
  if (!contract.expirationDate) return 15;
  const start = new Date(`${contract.rightsStartDate}T00:00:00`).getTime();
  const end = new Date(`${contract.expirationDate}T00:00:00`).getTime();
  const now = new Date(`${todayIso}T00:00:00`).getTime();
  if (end <= start) return 100;
  return Math.max(0, Math.min(100, Math.round(((now - start) / (end - start)) * 100)));
}

export function inferClientCategory(text: string): ProductCategory | null {
  const q = text.trim().toLowerCase();
  if (!q) return null;
  if (/(apria|skincare|cosmet|beauty|dior beauty|sephora|loreal|l'oréal|makeup|profum|crem|shiseido|estee)/.test(q)) {
    return 'Cosmetica / Skincare';
  }
  if (/(eyewear|occhial|luxottica|ray-?ban|persol|gap multimedia|sunglass|ottic)/.test(q)) {
    return 'Eyewear';
  }
  if (/(gioiell|jewel|cartier|bulgari|bvlgari|tiffany|pomellato|orolog|watch)/.test(q)) {
    return 'Gioielleria';
  }
  if (/(auto|ferrari|porsche|bmw|audi|mercedes|maserati|lamborghini|automotive)/.test(q)) {
    return 'Automotive';
  }
  if (/(beverage|drink|campari|aperol|wine|champagne|moet|spirits|birra)/.test(q)) {
    return 'Beverage';
  }
  if (/(prada|gucci|armani|ferragamo|max mara|bottega|dior|vogue|fashion|moda|luxury|fw\d+|ss\d+|lookbook|runway)/.test(q)) {
    return 'Luxury Fashion';
  }
  return null;
}

export function getActiveExclusivitiesForModel(
  modelId: string,
  contracts: UsageRightsContract[],
  todayIso = RIGHTS_TODAY,
): UsageRightsContract[] {
  return contracts.filter((c) => {
    if (c.modelId !== modelId || !c.exclusivityEnabled || !c.exclusivityCategory) return false;
    const st = getContractStatus(c, todayIso);
    return st === 'active' || st === 'expiring';
  });
}

export function checkExclusivityConflict(params: {
  model: Model;
  clientName: string;
  explicitCategory?: ProductCategory | null;
  contracts: UsageRightsContract[];
  targetDate?: string;
}): ExclusivityConflict | null {
  const { model, clientName, explicitCategory, contracts, targetDate = RIGHTS_TODAY } = params;
  const targetCat = explicitCategory ?? inferClientCategory(clientName);
  if (!targetCat) return null;

  const clientNorm = clientName.trim().toLowerCase();

  for (const c of contracts) {
    if (c.modelId !== model.id || !c.exclusivityEnabled || !c.exclusivityCategory) continue;
    if (c.exclusivityCategory !== targetCat) continue;
    if (clientNorm && c.client.trim().toLowerCase() === clientNorm) continue; // Same client is allowed

    const startOk = !c.rightsStartDate || targetDate >= c.rightsStartDate || targetDate >= RIGHTS_TODAY;
    const endOk = !c.expirationDate || targetDate <= c.expirationDate;
    if (startOk && endOk) {
      return {
        contract: c,
        modelId: model.id,
        modelName: model.name,
        conflictingClient: c.client,
        category: c.exclusivityCategory,
        message: `Conflitto Esclusiva: ${model.name} ha un'esclusiva ${c.exclusivityCategory} attiva con ${c.client} fino al ${formatItalianShortDate(c.expirationDate)}`,
      };
    }
  }
  return null;
}

function getCurrentRightsTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getExpiringRightsAlerts(
  contracts: UsageRightsContract[],
  windowDays = 30,
  todayIso = getCurrentRightsTodayIso(),
): Array<{ contract: UsageRightsContract; daysRemaining: number }> {
  return contracts
    .filter((contract) => {
      if (contract.reminderDismissed) return false;
      if (contract.renewalProposal) return false;
      if (contract.status === 'renewal_sent' || contract.status === 'dismissed') return false;
      return true;
    })
    .map((contract) => {
      const daysRemaining = getDaysUntilExpiration(contract, todayIso);
      return { contract, daysRemaining };
    })
    .filter(
      (x): x is { contract: UsageRightsContract; daysRemaining: number } =>
        x.daysRemaining !== null && x.daysRemaining >= 0 && x.daysRemaining <= windowDays,
    )
    .sort((a, b) => a.daysRemaining - b.daysRemaining);
}

export function generateRenewalEmail(params: {
  contract: UsageRightsContract;
  model?: Model;
  extensionMonths: 6 | 12;
  agencyName: string;
  bookerName: string;
  emailSignature?: string;
  lang?: 'it' | 'en';
}): {
  subject: string;
  body: string;
  proposedFeeEur: number;
  whatsappText: string;
} {
  const { contract, model, extensionMonths, agencyName, bookerName, emailSignature, lang = 'it' } = params;
  const sigFooter = emailSignature?.trim() || `${agencyName} — Usage Rights & Licensing`;
  const modelName = model?.name ?? (lang === 'en' ? 'our talent' : 'la nostra modella');
  const expFormatted = formatItalianShortDate(contract.expirationDate);
  const ratio = extensionMonths === 6 ? 0.55 : 0.85;
  const proposedFeeEur = Math.max(
    1800,
    Math.round(((contract.estimatedValueEur || 8000) * ratio) / 100) * 100,
  );
  const feeFormatted = new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'it-IT', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(proposedFeeEur);

  if (lang === 'en') {
    const exclLine = contract.exclusivityEnabled && contract.exclusivityCategory
      ? `• Category exclusivity maintained: ${contract.exclusivityCategory}`
      : '• No additional category exclusivity (available on request)';
    const subject = `Usage Rights Renewal — ${contract.campaignTitle} (${modelName})`;
    const body = `Dear ${contract.client} Team,

We are writing regarding the usage rights for the "${contract.campaignTitle}" campaign featuring ${modelName}, expiring on ${expFormatted}.

To ensure seamless continuity of your active assets, we are pleased to offer a rights extension under the following preferred terms:

• Extension duration: +${extensionMonths} months from the expiration date
• Channels included: ${contract.channels.join(', ')}
• Territory: ${contract.territory}
${exclLine}
• Proposed renewal fee: ${feeFormatted} (+ VAT)

Should you wish to expand channels or extend the territory worldwide, we would be happy to send a tailored quote today.

We look forward to hearing from you.

Warm regards,
${bookerName}
${sigFooter}`;
    const whatsappText = `Hi ${contract.client} Team! Usage rights for "${contract.campaignTitle}" (${modelName}) expire on ${expFormatted}. We can renew for +${extensionMonths} months (${contract.territory}) at ${feeFormatted} + VAT. Shall I send the formal confirmation by email? — ${bookerName}, ${agencyName}`;
    return { subject, body, proposedFeeEur, whatsappText };
  }

  const exclLine = contract.exclusivityEnabled && contract.exclusivityCategory
    ? `• Esclusiva merceologica mantenuta: ${contract.exclusivityCategory}`
    : '• Nessuna esclusiva merceologica aggiuntiva (opzionabile su richiesta)';

  const subject = `Rinnovo Diritti d'Uso — ${contract.campaignTitle} (${modelName})`;
  const body = `Gentile Team ${contract.client},

vi scriviamo in merito ai diritti d'uso della campagna "${contract.campaignTitle}" con ${modelName}, in scadenza il ${expFormatted}.

Per garantire la continuità dei vostri materiali attivi senza interruzioni, siamo lieti di proporvi un'estensione dei diritti alle seguenti condizioni agevolate:

• Durata estensione: +${extensionMonths} mesi dalla data di scadenza
• Canali inclusi: ${contract.channels.join(', ')}
• Territorio: ${contract.territory}
${exclLine}
• Fee di rinnovo proposta: ${feeFormatted} (+ IVA)

Qualora desideriate ampliare i canali o estendere il territorio a Worldwide, restiamo a disposizione per inviarvi un preventivo su misura in giornata.

In attesa di un vostro riscontro, porgiamo cordiali saluti.

${bookerName}
${sigFooter}`;

  const whatsappText = `Ciao Team ${contract.client}! I diritti di "${contract.campaignTitle}" (${modelName}) scadono il ${expFormatted}. Possiamo rinnovarli per +${extensionMonths} mesi (${contract.territory}) a ${feeFormatted} + IVA. Vi invio conferma formale via mail? — ${bookerName}, ${agencyName}`;

  return { subject, body, proposedFeeEur, whatsappText };
}

export function createInitialUsageRights(): UsageRightsContract[] {
  return [
    {
      id: 'ur-seed-apria-cosmetica',
      modelId: 'seed-alessia-moretti',
      client: 'Apria Healthcare',
      campaignTitle: 'Campagna Skincare Luminance 2027',
      shootingDate: '2026-09-20',
      rightsStartDate: '2026-10-01',
      duration: '12m',
      expirationDate: '2027-10-01',
      channels: ['Social/Web', 'E-commerce', 'Print'],
      territory: 'Europa',
      exclusivityEnabled: true,
      exclusivityCategory: 'Cosmetica / Skincare',
      estimatedValueEur: 12000,
      notes: 'Esclusiva attiva per tutti i brand Cosmetica / Skincare concorrenti in Europa.',
      createdAt: '2026-09-20T10:00:00.000Z',
    },
    {
      id: 'ur-seed-gap-eyewear-expiring',
      modelId: 'seed-camila-reyes',
      client: 'Gap Multimedia',
      campaignTitle: 'Campagna Eyewear Winter',
      shootingDate: '2026-06-28',
      rightsStartDate: '2026-07-05',
      duration: '6m',
      expirationDate: '2027-01-05', // Exactly 12 days from 2026-12-24!
      channels: ['Social/Web', 'E-commerce', 'Billboard'],
      territory: 'Italia',
      exclusivityEnabled: true,
      exclusivityCategory: 'Eyewear',
      estimatedValueEur: 8500,
      notes: 'Rinnovo consigliato prima della scadenza (alta performance su ads digital).',
      createdAt: '2026-06-28T11:30:00.000Z',
    },
    {
      id: 'ur-seed-prada-longterm',
      modelId: 'seed-sofia-lindqvist',
      projectId: 'proj-prada-fw27',
      client: 'Prada',
      campaignTitle: 'FW27 Luxury Global Campaign',
      shootingDate: '2026-11-10',
      rightsStartDate: '2026-11-15',
      duration: '24m',
      expirationDate: '2028-11-15',
      channels: ['Social/Web', 'Print', 'TV', 'Billboard'],
      territory: 'Worldwide',
      exclusivityEnabled: true,
      exclusivityCategory: 'Luxury Fashion',
      estimatedValueEur: 28000,
      notes: 'Contratto globale biennale con esclusiva Luxury Fashion.',
      createdAt: '2026-11-10T09:00:00.000Z',
    },
  ];
}

export function loadUsageRights(): UsageRightsContract[] {
  try {
    const raw = localStorage.getItem(USAGE_RIGHTS_STORAGE_KEY);
    if (!raw) return isSeedDisabled() ? [] : createInitialUsageRights();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : isSeedDisabled() ? [] : createInitialUsageRights();
  } catch {
    return isSeedDisabled() ? [] : createInitialUsageRights();
  }
}

export function saveUsageRights(contracts: UsageRightsContract[]): void {
  try {
    localStorage.setItem(USAGE_RIGHTS_STORAGE_KEY, JSON.stringify(contracts));
  } catch {
    // Ignore storage quota errors
  }
}

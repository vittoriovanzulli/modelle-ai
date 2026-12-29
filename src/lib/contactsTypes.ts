import type { PaymentTerms } from './accountingTypes';
import type { ProductCategory } from './usageRightsTypes';
import { isSeedDisabled } from './seedControl';

export const CONTACTS_STORAGE_KEY = 'maison_nova_contacts_v1';

export type ContactRole =
  | 'Casting Director'
  | 'Art Director'
  | 'Producer'
  | 'Amministrazione'
  | 'PR / Brand Manager'
  | 'Altro';

export const ALL_CONTACT_ROLES: ContactRole[] = [
  'Casting Director',
  'Art Director',
  'Producer',
  'Amministrazione',
  'PR / Brand Manager',
  'Altro',
];

export type FiscalArea = 'IT' | 'EU' | 'EXTRA_EU';

export type ClientVatRegime =
  | 'IT_22'
  | 'IT_SPLIT'
  | 'IT_ART8'
  | 'EU_REVERSE_CHARGE'
  | 'EXTRA_EU_OUT_OF_SCOPE';

export type ClientCurrency = 'EUR' | 'USD' | 'GBP' | 'CHF';

export const CLIENT_CURRENCIES: ReadonlyArray<{ value: ClientCurrency; label: string }> = [
  { value: 'EUR', label: 'EUR (€)' },
  { value: 'USD', label: 'USD ($)' },
  { value: 'GBP', label: 'GBP (£)' },
  { value: 'CHF', label: 'CHF' },
];

export const FISCAL_AREA_LABELS: Record<FiscalArea, string> = {
  IT: 'Italia (IT)',
  EU: 'Unione Europea (UE)',
  EXTRA_EU: 'Extra-UE (es. USA, UK, Svizzera)',
};

export const FISCAL_AREA_SHORT_LABELS: Record<FiscalArea, string> = {
  IT: 'IT',
  EU: 'UE',
  EXTRA_EU: 'Extra-UE',
};

export const CLIENT_VAT_REGIME_LABELS: Record<ClientVatRegime, string> = {
  IT_22: 'IVA Ordinaria 22%',
  IT_SPLIT: 'Split Payment (Scissione dei Pagamenti)',
  IT_ART8: "Dichiarazione d'Intento — Non Imponibile Art. 8",
  EU_REVERSE_CHARGE: 'Reverse Charge (IVA 0% - Art. 7-ter DPR 633/72)',
  EXTRA_EU_OUT_OF_SCOPE: 'Fuori Campo IVA (IVA 0% - Art. 7-ter)',
};

export const CLIENT_VAT_REGIME_SHORT_LABELS: Record<ClientVatRegime, string> = {
  IT_22: 'IVA 22%',
  IT_SPLIT: 'Split Payment',
  IT_ART8: 'Art. 8',
  EU_REVERSE_CHARGE: 'Reverse Charge 0%',
  EXTRA_EU_OUT_OF_SCOPE: 'Fuori Campo IVA 0%',
};

export const CLIENT_VAT_REGIMES_BY_AREA: Record<FiscalArea, ClientVatRegime[]> = {
  IT: ['IT_22', 'IT_SPLIT', 'IT_ART8'],
  EU: ['EU_REVERSE_CHARGE'],
  EXTRA_EU: ['EXTRA_EU_OUT_OF_SCOPE'],
};

const EU_COUNTRY_KEYWORDS = [
  'francia', 'france', 'germania', 'germany', 'spagna', 'spain', 'olanda', 'netherlands', 'paesi bassi',
  'belgio', 'belgium', 'austria', 'portogallo', 'portugal', 'irlanda', 'ireland', 'grecia', 'greece',
  'svezia', 'sweden', 'danimarca', 'denmark', 'finlandia', 'finland', 'polonia', 'poland',
  'repubblica ceca', 'czech', 'ungheria', 'hungary', 'romania', 'bulgaria', 'croazia', 'croatia',
  'slovenia', 'slovacchia', 'slovakia', 'lussemburgo', 'luxembourg', 'estonia', 'lettonia', 'latvia',
  'lituania', 'lithuania', 'malta', 'cipro', 'cyprus',
];

const EU_VAT_PREFIXES = new Set([
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'EL', 'GR',
  'HU', 'IE', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE',
]);

export function inferFiscalAreaFromCountry(country?: string | null): FiscalArea | null {
  const key = (country ?? '').trim().toLowerCase();
  if (!key) return null;
  if (key === 'it' || key === 'italia' || key === 'italy') return 'IT';
  if (EU_COUNTRY_KEYWORDS.some((kw) => key.includes(kw))) return 'EU';
  return 'EXTRA_EU';
}

export function inferClientFiscalArea(client?: Partial<ClientBrand> | null): FiscalArea {
  if (!client) return 'IT';
  if (client.fiscalArea === 'IT' || client.fiscalArea === 'EU' || client.fiscalArea === 'EXTRA_EU') {
    return client.fiscalArea;
  }
  const vat = (client.vatNumber ?? '').trim().toUpperCase();
  if (vat.startsWith('IT')) return 'IT';
  const prefix2 = vat.slice(0, 2);
  if (vat.length >= 4 && EU_VAT_PREFIXES.has(prefix2)) return 'EU';
  const fromCountry = inferFiscalAreaFromCountry(client.country);
  if (fromCountry) return fromCountry;
  return 'IT';
}

export function getDefaultVatRegimeForArea(area: FiscalArea): ClientVatRegime {
  if (area === 'EU') return 'EU_REVERSE_CHARGE';
  if (area === 'EXTRA_EU') return 'EXTRA_EU_OUT_OF_SCOPE';
  return 'IT_22';
}

export function getClientVatRegime(client?: Partial<ClientBrand> | null): ClientVatRegime {
  if (client?.vatRegime) return client.vatRegime;
  return getDefaultVatRegimeForArea(inferClientFiscalArea(client));
}

export function getClientVatRate(regime: ClientVatRegime): number {
  return regime === 'IT_22' || regime === 'IT_SPLIT' ? 22 : 0;
}

export interface ClientBrand {
  id: string;
  name: string;
  legalName?: string;
  clientType: string;
  fiscalArea?: FiscalArea;
  vatRegime?: ClientVatRegime;
  vatNumber: string;
  sdiOrPec?: string;
  billingAddress: string;
  city?: string;
  country?: string;
  defaultPaymentTerms: PaymentTerms;
  currency?: ClientCurrency;
  bankName?: string;
  iban?: string;
  email: string;
  phone: string;
  website?: string;
  notes?: string;
  createdAt: string;
}

export interface ContactPerson {
  id: string;
  clientId?: string;
  name: string;
  role: ContactRole;
  email: string;
  phone: string;
  whatsapp?: string;
  isPrimary?: boolean;
  notes?: string;
  createdAt: string;
}

export interface MotherAgency {
  id: string;
  name: string;
  city: string;
  country: string;
  contactName: string;
  email: string;
  phone: string;
  defaultSplitPct: number;
  notes?: string;
  createdAt: string;
}

export interface ContactsState {
  clients: ClientBrand[];
  contacts: ContactPerson[];
  motherAgencies: MotherAgency[];
}

export function createInitialContactsState(): ContactsState {
  const now = '2026-12-20T09:00:00.000Z';
  return {
    clients: [
      {
        id: 'cli-prada',
        name: 'Prada',
        clientType: 'Brand',
        fiscalArea: 'IT',
        vatRegime: 'IT_22',
        country: 'Italia',
        currency: 'EUR',
        vatNumber: 'IT10115350158',
        billingAddress: 'Via Antonio Fogazzaro 28, 20135 Milano MI',
        defaultPaymentTerms: 'NET 30',
        email: 'billing@prada.com',
        phone: '+39 02 550281',
        website: 'https://www.prada.com',
        notes: 'Cliente tier-1. Richiede fattura elettronica con codice progetto PO.',
        createdAt: now,
      },
      {
        id: 'cli-dior',
        name: 'Dior',
        clientType: 'Brand',
        fiscalArea: 'EU',
        vatRegime: 'EU_REVERSE_CHARGE',
        country: 'Francia',
        currency: 'EUR',
        vatNumber: 'FR12552016552',
        sdiOrPec: 'XXXXXXX',
        billingAddress: '30 Avenue Montaigne, 75008 Paris, France',
        defaultPaymentTerms: 'NET 30',
        email: 'ap@christiandior.com',
        phone: '+33 1 40 73 73 73',
        website: 'https://www.dior.com',
        notes: 'Cliente UE esente IVA (Reverse Charge Art. 7-ter DPR 633/72).',
        createdAt: now,
      },
      {
        id: 'cli-apria',
        name: 'Apria Healthcare',
        clientType: 'Brand',
        fiscalArea: 'IT',
        vatRegime: 'IT_22',
        country: 'Italia',
        currency: 'EUR',
        vatNumber: 'IT09812340961',
        billingAddress: 'Corso Buenos Aires 54, 20124 Milano MI',
        defaultPaymentTerms: 'NET 60',
        email: 'fatture@apriahealthcare.it',
        phone: '+39 02 8812 4400',
        website: '',
        notes: 'Esclusiva attiva su campagne skincare/cosmetica.',
        createdAt: now,
      },
      {
        id: 'cli-gap',
        name: 'Gap Multimedia',
        clientType: 'Casa di produzione',
        fiscalArea: 'IT',
        vatRegime: 'IT_22',
        country: 'Italia',
        currency: 'EUR',
        vatNumber: 'IT07245610964',
        billingAddress: 'Via Tortona 37, 20144 Milano MI',
        defaultPaymentTerms: 'NET 30',
        email: 'admin@gapmultimedia.it',
        phone: '+39 02 4590 1122',
        notes: 'Alta frequenza di campagne Eyewear digital & OOH.',
        createdAt: now,
      },
    ],
    contacts: [
      {
        id: 'cnt-prada-1',
        clientId: 'cli-prada',
        name: 'Elena Ferretti',
        role: 'Casting Director',
        email: 'e.ferretti@prada.com',
        phone: '+39 02 55028 412',
        whatsapp: '+39 335 771 2201',
        notes: 'Preferisce ricevere Smart Packages con Polaroids incluse.',
        createdAt: now,
      },
      {
        id: 'cnt-dior-1',
        clientId: 'cli-dior',
        name: 'Marc Beaumont',
        role: 'Producer',
        email: 'm.beaumont@christiandior.com',
        phone: '+33 1 40 73 74 10',
        whatsapp: '+33 6 12 44 88 90',
        notes: 'Referente principale per call sheet Parigi e Milano.',
        createdAt: now,
      },
      {
        id: 'cnt-apria-1',
        clientId: 'cli-apria',
        name: 'Chiara Baldi',
        role: 'Art Director',
        email: 'chiara.baldi@apriahealthcare.it',
        phone: '+39 02 8812 4421',
        whatsapp: '+39 340 998 1120',
        notes: 'Molto attenta ai termini di esclusiva merceologica.',
        createdAt: now,
      },
      {
        id: 'cnt-gap-1',
        clientId: 'cli-gap',
        name: 'Luca Serra',
        role: 'Amministrazione',
        email: 'l.serra@gapmultimedia.it',
        phone: '+39 02 4590 1190',
        notes: 'Contattare per solleciti fatture e rinnovi diritti.',
        createdAt: now,
      },
    ],
    motherAgencies: [
      {
        id: 'ma-stockholm',
        name: 'Stockholm Elite Mgmt',
        city: 'Stockholm',
        country: 'Svezia',
        contactName: 'Astrid Lind',
        email: 'bookings@stockholmelite.se',
        phone: '+46 8 505 22 10',
        defaultSplitPct: 10,
        notes: 'Mother agency storica per talenti Nord Europe.',
        createdAt: now,
      },
      {
        id: 'ma-paris',
        name: 'Atelier Talent Paris',
        city: 'Paris',
        country: 'Francia',
        contactName: 'Julien Moreau',
        email: 'desk@ateliertalent.fr',
        phone: '+33 1 42 77 18 90',
        defaultSplitPct: 10,
        notes: 'Ottimo roster runway e beauty.',
        createdAt: now,
      },
      {
        id: 'ma-spain',
        name: 'Madrid Model Bureau',
        city: 'Madrid',
        country: 'Spagna',
        contactName: 'Carmen Ruiz',
        email: 'international@madridbureau.es',
        phone: '+34 91 555 43 21',
        defaultSplitPct: 10,
        notes: 'Disponibilità rapida su voli diretti Milano.',
        createdAt: now,
      },
    ],
  };
}

export function createEmptyContactsState(): ContactsState {
  return {
    clients: [],
    contacts: [],
    motherAgencies: [],
  };
}

export function loadContactsState(): ContactsState {
  try {
    const raw = localStorage.getItem(CONTACTS_STORAGE_KEY);
    if (!raw) return isSeedDisabled() ? createEmptyContactsState() : createInitialContactsState();
    const parsed = JSON.parse(raw) as Partial<ContactsState>;
    return {
      clients: Array.isArray(parsed.clients) ? parsed.clients : [],
      contacts: Array.isArray(parsed.contacts) ? parsed.contacts : [],
      motherAgencies: Array.isArray(parsed.motherAgencies) ? parsed.motherAgencies : [],
    };
  } catch {
    return isSeedDisabled() ? createEmptyContactsState() : createInitialContactsState();
  }
}

export function saveContactsState(state: ContactsState): void {
  try {
    localStorage.setItem(CONTACTS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export interface BillingClientValidationResult {
  valid: boolean;
  reason?: string;
  missingFields: string[];
  client?: ClientBrand;
}

const FISCAL_PLACEHOLDERS = new Set([
  'da completare',
  'indirizzo cliente',
  'n/a',
  'na',
  '-',
  '—',
  'tbd',
]);

function hasValidFiscalValue(value?: string | null): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  return !FISCAL_PLACEHOLDERS.has(trimmed.toLowerCase());
}

/**
 * Finds a real ClientBrand record in CRM Contacts by ID first,
 * then by case-insensitive exact match on legalName or name.
 */
export function findClientInCrm(
  clients: ClientBrand[],
  params: { clientId?: string | null; clientName?: string | null },
): ClientBrand | undefined {
  const id = params.clientId?.trim();
  if (id) {
    const byId = clients.find((c) => c.id === id);
    if (byId) return byId;
  }
  const nameKey = (params.clientName ?? '').trim().toLowerCase();
  if (nameKey) {
    return clients.find(
      (c) =>
        (c.legalName?.trim().toLowerCase() === nameKey) ||
        c.name.trim().toLowerCase() === nameKey,
    );
  }
  if (id) {
    const idAsName = id.toLowerCase();
    return clients.find(
      (c) =>
        (c.legalName?.trim().toLowerCase() === idAsName) ||
        c.name.trim().toLowerCase() === idAsName,
    );
  }
  return undefined;
}

/**
 * Helper computing missing fiscal fields according to the client's territorial area:
 * - IT: Ragione Sociale, Partita IVA, Indirizzo, Codice SDI / PEC
 * - EU: Ragione Sociale, Partita IVA, Indirizzo (SDI estero XXXXXXX non bloccante)
 * - EXTRA_EU: Ragione Sociale, Indirizzo (SDI/PEC e P.IVA italiana non richiesti)
 */
export function getMissingFiscalFieldsForClient(client: Partial<ClientBrand>): string[] {
  const area = inferClientFiscalArea(client);
  const missing: string[] = [];
  if (!hasValidFiscalValue(client.legalName)) missing.push('Ragione Sociale');
  if ((area === 'IT' || area === 'EU') && !hasValidFiscalValue(client.vatNumber)) {
    missing.push(area === 'EU' ? 'VAT Number UE' : 'Partita IVA');
  }
  if (!hasValidFiscalValue(client.billingAddress)) missing.push('Indirizzo');
  if (area === 'IT' && !hasValidFiscalValue(client.sdiOrPec)) {
    missing.push('Codice SDI / PEC');
  }
  return missing;
}

/**
 * Single centralized validation gate checking the REAL Contacts CRM array.
 * Checks mandatory fiscal fields dynamically based on fiscal area (IT / EU / Extra-UE).
 */
export function isBillingClientValid(params: {
  clientName?: string | null;
  clientId?: string | null;
  clients: ClientBrand[];
}): BillingClientValidationResult {
  const display = (params.clientName || params.clientId || '').trim();
  if (!display) {
    return {
      valid: false,
      reason: 'Nessun cliente intestatario fattura associato.',
      missingFields: ['Anagrafica Cliente'],
    };
  }

  const record = findClientInCrm(params.clients, {
    clientId: params.clientId,
    clientName: params.clientName,
  });

  if (!record) {
    return {
      valid: false,
      reason: `Anagrafica cliente "${display}" non trovata nel CRM Contacts.`,
      missingFields: [
        'Anagrafica Cliente',
        'Ragione Sociale',
        'Partita IVA',
        'Indirizzo',
        'Codice SDI / PEC',
      ],
    };
  }

  const missingFields = getMissingFiscalFieldsForClient(record);

  if (missingFields.length > 0) {
    return {
      valid: false,
      reason: `Dati fiscali incompleti per "${record.name}" nel CRM Contacts.`,
      missingFields,
      client: record,
    };
  }

  return {
    valid: true,
    missingFields: [],
    client: record,
  };
}

export interface ClientCompletenessReport {
  billingReady: boolean;
  fullComplete: boolean;
  missingFiscal: string[];
  missingBanking: string[];
  missingContacts: string[];
  allMissing: string[];
}

/**
 * Computes full CRM completeness for a ClientBrand + its linked ContactPerson list.
 * - billingReady: matches isBillingClientValid (area-aware mandatory fiscal fields).
 * - fullComplete: fiscal + banking/payment + at least one contact person.
 */
export function getClientCompletenessReport(
  client: ClientBrand,
  clientContacts: ContactPerson[] = [],
): ClientCompletenessReport {
  const missingFiscal = getMissingFiscalFieldsForClient(client);

  const missingBanking: string[] = [];
  if (!hasValidFiscalValue(client.iban)) missingBanking.push('IBAN');
  if (!hasValidFiscalValue(client.defaultPaymentTerms)) missingBanking.push('Termini di pagamento');

  const missingContacts: string[] = [];
  const hasNamedContact = clientContacts.some((ct) => Boolean(ct.name?.trim()));
  if (!hasNamedContact) missingContacts.push('Referente principale');

  const allMissing = [...missingFiscal, ...missingBanking, ...missingContacts];
  const billingReady = missingFiscal.length === 0;
  const fullComplete = allMissing.length === 0;

  return {
    billingReady,
    fullComplete,
    missingFiscal,
    missingBanking,
    missingContacts,
    allMissing,
  };
}



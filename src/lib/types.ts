export type Board = 'Women' | 'Men';
export type RosterDepartment = 'Image' | 'Main' | 'New Faces';
export type Division = Board;
export type Status = 'in-town' | 'on-option' | 'travelling' | 'available';
export type Verdict = 'shortlist' | 'maybe' | 'reject';
export type TraitKey = 'tattoos' | 'piercings' | 'scars' | 'freckles' | 'teeth' | 'sport';
export type TraitFilter = 'any' | 'yes' | 'no';

export type PreferredCurrency = 'EUR' | 'USD' | 'GBP' | 'CHF';

export type TaxResidenceArea = 'IT' | 'EU' | 'EXTRA_EU';

export type ModelTaxRegimeCode =
  | 'PIVA_ORD'
  | 'PIVA_FORF'
  | 'OCC_20'
  | 'FOREIGN_NON_RES';

export type ForeignWithholdingMode = '30%' | '0%_TREATY';

export const TAX_RESIDENCE_AREA_LABELS: Record<TaxResidenceArea, string> = {
  IT: 'Italia (IT)',
  EU: 'Unione Europea (UE)',
  EXTRA_EU: 'Extra-UE',
};

export const MODEL_TAX_REGIME_META: Record<
  ModelTaxRegimeCode,
  {
    label: string;
    shortLabel: string;
    description: string;
    vatPct: number;
    defaultWithholdingPct: number;
  }
> = {
  PIVA_ORD: {
    label: 'Partita IVA Ordinaria',
    shortLabel: 'P.IVA Ordinaria',
    description: 'IVA 22%, ritenuta 0%',
    vatPct: 22,
    defaultWithholdingPct: 0,
  },
  PIVA_FORF: {
    label: 'Partita IVA Regime Forfettario',
    shortLabel: 'P.IVA Forfettario',
    description: 'IVA 0%, marca da bollo €2 sopra €77,47, ritenuta 0%',
    vatPct: 0,
    defaultWithholdingPct: 0,
  },
  OCC_20: {
    label: "Prestazione Occasionale / Ritenuta d'Acconto 20%",
    shortLabel: "Ritenuta d'Acconto 20%",
    description: 'Per residenti in Italia senza P.IVA (ritenuta 20%)',
    vatPct: 0,
    defaultWithholdingPct: 20,
  },
  FOREIGN_NON_RES: {
    label: 'Talento Estero Non Residente',
    shortLabel: 'Estero Non Residente',
    description: 'Ritenuta estero 30% oppure esenzione 0% con convenzione doppie imposizioni',
    vatPct: 0,
    defaultWithholdingPct: 30,
  },
};

export function formatModelTaxRegimeLabel(taxBank?: ModelTaxBankInfo): string {
  if (!taxBank) return '';
  if (taxBank.regimeCode === 'FOREIGN_NON_RES') {
    const mode = taxBank.foreignWithholdingMode ?? '30%';
    if (mode === '0%_TREATY') {
      return 'Talento Estero Non Residente (Esenzione Convenzione Doppie Imposizioni — 0%)';
    }
    return 'Talento Estero Non Residente (Ritenuta Estero 30%)';
  }
  if (taxBank.regimeCode && MODEL_TAX_REGIME_META[taxBank.regimeCode]) {
    return MODEL_TAX_REGIME_META[taxBank.regimeCode].label;
  }
  return taxBank.taxRegime ?? '';
}

export type RepresentationStatus = 'Placed' | 'Presented' | 'Pending' | 'Exclusive';

export type ModelDocumentType = 'passport' | 'id_card' | 'visa' | 'medical' | 'contract';

export type ModelDocumentStatus = 'Valido' | 'Scaduto' | 'Mancante';

export interface ModelTaxBankInfo {
  fiscalArea?: TaxResidenceArea;
  regimeCode?: ModelTaxRegimeCode;
  foreignWithholdingMode?: ForeignWithholdingMode;
  taxResidencyCertUploaded?: boolean;
  taxId?: string;
  vatNumber?: string;
  taxRegime?: string;
  withholdingPct?: number;
  accountHolder?: string;
  bankName?: string;
  iban?: string;
  bicSwift?: string;
  preferredCurrency?: PreferredCurrency;
}

export interface ModelMotherAgencyDetails {
  name?: string;
  fiscalArea?: TaxResidenceArea;
  contactName?: string;
  email?: string;
  commissionPct?: number;
}

export interface ModelRepresentation {
  id: string;
  cityMarket: string;
  agencyName: string;
  status: RepresentationStatus;
  startDate: string;
  endDate: string;
  commissionSplitPct: number;
}

export interface ModelDocumentRecord {
  id: string;
  type: ModelDocumentType;
  number: string;
  issuingCountry: string;
  issueDate: string;
  expiryDate: string;
  status: ModelDocumentStatus;
  attachmentUrl?: string;
  attachmentName?: string;
  notes?: string;
}

export interface Model {
  id: string;
  slug: string;
  name: string;
  firstName?: string;
  lastName?: string;
  stageName?: string;
  birthPlace?: string;
  division: Board;
  departments?: RosterDepartment[];
  status: Status;
  statusNote: string;
  city: string;
  address?: string;
  inTownAddress?: string;
  motherAgency: string;
  motherAgencyDetails?: ModelMotherAgencyDetails;
  representations?: ModelRepresentation[];
  heightCm: number;
  bust: number;
  waist: number;
  hips: number;
  shoe: string;
  eyes: string;
  hair: string;
  ethnicity?: string;
  skinTone?: string;
  tattoosDesc?: string;
  teethDesc?: string;
  sportDesc?: string;
  languages?: string[];
  skills?: string[];
  tags: string[];
  description: string;
  cover: string;
  photos: string[];
  polaroids: string[];
  polaroidCategories?: Record<string, string>;
  videoUrl: string;
  videos?: string[];
  instagram: string;
  instagramFollowers?: string;
  tiktok: string;
  tiktokFollowers?: string;
  youtubeUrl?: string;
  websiteUrl?: string;
  modelsComUrl?: string;
  socialNotes?: string;
  whatsapp?: string;
  passportExpiry: string | null;
  visaExpiry: string | null;
  documentsList?: ModelDocumentRecord[];
  taxBank?: ModelTaxBankInfo;
  sizes: { it: string; us: string; uk: string };
  castings: Casting[];
  options: Option[];
  booker: string;
  bookerId?: string;
  bookerName?: string;
  lastUpdated: string;
  weightKg: number;
  cup: string;
  hairstyle: Hairstyle;
  traits: { tattoos: boolean; piercings: boolean; scars: boolean; freckles: boolean; teeth: boolean; sport: boolean };
  email?: string;
  phone?: string;
  nationality?: string;
  birthDate?: string;
  notes?: string;
  customBookLabels?: { portfolio?: string; digitals?: string; video?: string };
}

export interface Casting {
  client: string;
  type: string;
  date: string;
  outcome: 'confirmed' | 'option' | 'canceled';
}

export interface Option {
  rank: 1 | 2 | 3;
  client: string;
  project: string;
  date: string;
}

export interface Package {
  id: string;
  title: string;
  clientNote: string;
  modelIds: string[];
  createdAt: string;
}

export interface PackageVote {
  id: string;
  packageId: string;
  modelId: string;
  verdict: Verdict;
  note: string;
}

export const AGENCY_PROFILE_STORAGE_KEY = 'agencyProfile';

export interface AgencySettings {
  name: string;
  city: string;
  logoText: string;
  logoUrl?: string;
  logoNegativeUrl?: string;
  accentColor: string;
  // Branding & General Contacts
  website?: string;
  email?: string;
  phone?: string;
  // Dati Societari & Fiscali
  legalName?: string;
  vatNumber?: string;
  taxCode?: string;
  legalAddress?: string;
  postalCode?: string;
  country?: string;
  sdiCode?: string;
  pec?: string;
  // Coordinate Bancarie Agenzia
  bankName?: string;
  accountHolder?: string;
  iban?: string;
  bic?: string;
  // Firma Email Predefinita
  emailSignature?: string;
  // URL Pubblico del Gestionale (per link esterni Clienti & Call Sheet)
  publicAppUrl?: string;
}

export function normalizePublicAppUrl(raw?: string | null): string {
  if (!raw) return '';
  let cleaned = raw.trim().split('#')[0].split('?')[0].trim().replace(/\/+$/, '');
  if (!cleaned) return '';
  if (!/^https?:\/\//i.test(cleaned)) {
    cleaned = `https://${cleaned}`;
  }
  return cleaned;
}

/**
 * Returns the base URL (always ending with `/` when non-empty) used for external
 * shareable links (Digital Call Sheets & Smart Packages). Prefers `settings.publicAppUrl`
 * (or saved `agencyProfile.publicAppUrl` in localStorage) and falls back to `window.location`.
 */
export function getPublicAppBaseUrl(
  settings?: Pick<AgencySettings, 'publicAppUrl'> | null,
): string {
  let raw = settings?.publicAppUrl?.trim() || '';
  if (!raw && typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem(AGENCY_PROFILE_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as Partial<AgencySettings>;
        if (typeof parsed?.publicAppUrl === 'string' && parsed.publicAppUrl.trim()) {
          raw = parsed.publicAppUrl.trim();
        }
      }
    } catch {
      // Ignore storage errors
    }
  }
  const normalized = normalizePublicAppUrl(raw);
  if (normalized) {
    return `${normalized}/`;
  }
  if (typeof window !== 'undefined') {
    const pathname = window.location.pathname || '/';
    return `${window.location.origin}${pathname}`;
  }
  return '';
}

export function getAgencyDisplayName(s: AgencySettings): string {
  return (s.name || s.logoText || 'Agenzia').trim();
}

export function getAgencyLegalName(s: AgencySettings): string {
  return (s.legalName || s.name || s.logoText || 'Agenzia').trim();
}

export function formatAgencyFullAddress(s: AgencySettings): string {
  const street = s.legalAddress?.trim();
  const cityLine = [s.postalCode?.trim(), s.city?.trim()].filter(Boolean).join(' ');
  const country = s.country?.trim();
  return [street, cityLine, country].filter(Boolean).join(', ');
}

export function formatAgencyContactLine(s: AgencySettings): string {
  return [s.email?.trim(), s.phone?.trim(), s.website?.trim()].filter(Boolean).join(' · ');
}

export interface FilterState {
  query: string;
  divisions: Board[];
  departments: RosterDepartment[];
  statuses: Status[];
  heightMin: number;
  heightMax: number;
  bustMin: number;
  bustMax: number;
  waistMin: number;
  waistMax: number;
  hipsMin: number;
  hipsMax: number;
  weightMin: number;
  weightMax: number;
  sizeMin: number;
  sizeMax: number;
  cupMin: number;
  cupMax: number;
  shoeMin: number;
  shoeMax: number;
  eyes: string[];
  hair: string[];
  hairstyles: string[];
  ethnicities: string[];
  tags: string[];
  traits: Record<TraitKey, TraitFilter>;
  mineOnly: boolean;
  inTownOnly: boolean;
}

export const DEFAULT_FILTERS: FilterState = {
  query: '',
  divisions: [],
  departments: [],
  statuses: [],
  heightMin: 165,
  heightMax: 195,
  bustMin: 70,
  bustMax: 105,
  waistMin: 50,
  waistMax: 85,
  hipsMin: 80,
  hipsMax: 105,
  weightMin: 45,
  weightMax: 90,
  sizeMin: 34,
  sizeMax: 52,
  cupMin: 0,
  cupMax: 3,
  shoeMin: 36,
  shoeMax: 46,
  eyes: [],
  hair: [],
  hairstyles: [],
  ethnicities: [],
  tags: [],
  traits: { tattoos: 'any', piercings: 'any', scars: 'any', freckles: 'any', teeth: 'any', sport: 'any' },
  mineOnly: false,
  inTownOnly: false,
};

export const BOARDS: Board[] = ['Women', 'Men'];
export const ROSTER_DEPARTMENTS: RosterDepartment[] = ['Image', 'Main', 'New Faces'];
export const DIVISIONS: Board[] = BOARDS;
export const STATUSES: Status[] = ['in-town', 'on-option', 'travelling', 'available'];
export const ALL_TAGS = ['Runway', 'Editorial', 'Commercial', 'Beauty', 'Swimwear', 'Luxury', 'Digital'];

export function isValidBoard(value: unknown): value is Board {
  return value === 'Women' || value === 'Men';
}

export function isValidRosterDepartment(value: unknown): value is RosterDepartment {
  return value === 'Image' || value === 'Main' || value === 'New Faces';
}

export function normalizeRosterDepartments(raw: unknown): RosterDepartment[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<RosterDepartment>();
  for (const item of raw) {
    if (isValidRosterDepartment(item)) seen.add(item);
  }
  return ROSTER_DEPARTMENTS.filter((d) => seen.has(d));
}

export function getModelBoard(model: Pick<Model, 'division'>): Board {
  return model.division === 'Men' ? 'Men' : 'Women';
}

export function getModelDepartments(model: Pick<Model, 'departments'>): RosterDepartment[] {
  return normalizeRosterDepartments(model.departments);
}

export function formatBoardDepartmentBadge(
  model: Pick<Model, 'division' | 'departments'>,
): string {
  const board = getModelBoard(model).toUpperCase();
  const depts = getModelDepartments(model);
  if (depts.length === 0) return board;
  return `${board} • ${depts.map((d) => d.toUpperCase()).join(' / ')}`;
}

export function rosterDepartmentNameToId(dept: RosterDepartment): string {
  if (dept === 'Image') return 'dept-image';
  if (dept === 'New Faces') return 'dept-newfaces';
  return 'dept-main';
}

export function rosterDepartmentIdToName(id: string): RosterDepartment | null {
  if (id === 'dept-image') return 'Image';
  if (id === 'dept-newfaces') return 'New Faces';
  if (id === 'dept-main') return 'Main';
  return null;
}
export const EYE_COLORS = ['Neri', 'Marroni', 'Verdi', 'Azzurri', 'Blu/Verdi', 'Grigi', 'Hazel'] as const;
export type EyeColor = (typeof EYE_COLORS)[number];
export const HAIR_COLORS = [
  'Neri',
  'Castano scuro',
  'Castano chiaro',
  'Biondo scuro',
  'Biondo',
  'Cenere',
  'Platino',
] as const;
export type HairColor = (typeof HAIR_COLORS)[number];
export const HAIRSTYLES = ['Lunghi', 'Medi', 'Corti', 'Rasati', 'Treccine', 'Afro'] as const;
export type Hairstyle = (typeof HAIRSTYLES)[number];

export function normalizeHairColor(raw?: string): string {
  const s = (raw ?? '').trim().toLowerCase();
  if (!s) return 'Castano scuro';
  if ((HAIR_COLORS as readonly string[]).some((c) => c.toLowerCase() === s)) {
    return (HAIR_COLORS as readonly string[]).find((c) => c.toLowerCase() === s)!;
  }
  if (s === 'nero' || s === 'black') return 'Neri';
  if (s.includes('platino') || s.includes('platinum')) return 'Platino';
  if (s.includes('cenere') || s.includes('ash')) return 'Cenere';
  if (s.includes('biondo scuro') || s.includes('dark blonde')) return 'Biondo scuro';
  if (s.includes('biond') || s.includes('blond')) return 'Biondo';
  if (s.includes('castano scuro') || s.includes('dark brown') || s.includes('brunette')) return 'Castano scuro';
  if (s.includes('castano') || s.includes('light brown') || s.includes('brown') || s.includes('ross') || s.includes('red')) {
    return 'Castano chiaro';
  }
  return 'Castano scuro';
}

export function normalizeEyeColor(raw?: string): string {
  const s = (raw ?? '').trim().toLowerCase();
  if (!s) return 'Marroni';
  if ((EYE_COLORS as readonly string[]).some((c) => c.toLowerCase() === s)) {
    return (EYE_COLORS as readonly string[]).find((c) => c.toLowerCase() === s)!;
  }
  if (s === 'nero' || s === 'black' || s === 'neri') return 'Neri';
  if (s.includes('nocciol') || s.includes('hazel') || s.includes('ambra')) return 'Hazel';
  if (s.includes('marron') || s.includes('brown')) return 'Marroni';
  if (
    ((s.includes('blu') || s.includes('azzurr') || s.includes('blue')) &&
      (s.includes('verd') || s.includes('green')))
  ) {
    return 'Blu/Verdi';
  }
  if (s.includes('verd') || s.includes('green')) return 'Verdi';
  if (s.includes('azzurr') || s.includes('blue') || s.includes('blu')) return 'Azzurri';
  if (s.includes('grig') || s.includes('grey') || s.includes('gray')) return 'Grigi';
  return 'Marroni';
}

export function normalizeHairstyle(raw?: string): Hairstyle {
  const s = (raw ?? '').trim().toLowerCase();
  if (!s) return 'Lunghi';
  const exact = (HAIRSTYLES as readonly string[]).find((h) => h.toLowerCase() === s);
  if (exact) return exact as Hairstyle;
  if (s.includes('lung')) return 'Lunghi';
  if (s.includes('rasat') || s.includes('buzz') || s.includes('shaved')) return 'Rasati';
  if (s.includes('trecc') || s.includes('braid') || s.includes('box')) return 'Treccine';
  if (s.includes('afro') || s.includes('coily')) return 'Afro';
  if (s.includes('cort') || s.includes('short') || s.includes('pixie')) return 'Corti';
  if (s.includes('med') || s.includes('bob') || s.includes('shoulder')) return 'Medi';
  return 'Lunghi';
}
export const ETHNICITIES = [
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
export type Ethnicity = (typeof ETHNICITIES)[number];
export const CUPS = ['A', 'B', 'C', 'D'];
export const TRAIT_LABELS: Record<TraitKey, string> = {
  tattoos: 'Tatuaggi',
  piercings: 'Piercing',
  scars: 'Cicatrici',
  freckles: 'Lentiggini (Skin)',
  teeth: 'Denti perfetti',
  sport: 'Sport / Skill',
};

export interface SavedSearch {
  id: string;
  name: string;
  filters: FilterState;
}

export interface ModelSet {
  id: string;
  name: string;
  modelIds: string[];
}

export interface LookalikeResult {
  presetName: string;
  scores: Record<string, { pct: number; why: string }>;
}

export const STATUS_LABELS: Record<Status, string> = {
  'in-town': 'In Town',
  'on-option': 'On Option',
  travelling: 'Travelling',
  available: 'Available',
};

export const CURRENT_USER = 'Giulia Sartori';

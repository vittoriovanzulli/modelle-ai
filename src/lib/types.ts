export type Division = 'Women' | 'Men' | 'New Faces' | 'Direct';
export type Status = 'in-town' | 'on-option' | 'travelling' | 'available';
export type Verdict = 'shortlist' | 'maybe' | 'reject';
export type TraitKey = 'tattoos' | 'piercings' | 'scars' | 'freckles' | 'teeth' | 'sport';
export type TraitFilter = 'any' | 'yes' | 'no';

export type PreferredCurrency = 'EUR' | 'USD' | 'GBP';

export type RepresentationStatus = 'Placed' | 'Presented' | 'Pending' | 'Exclusive';

export type ModelDocumentType = 'passport' | 'id_card' | 'visa' | 'medical' | 'contract';

export type ModelDocumentStatus = 'Valido' | 'Scaduto' | 'Mancante';

export interface ModelTaxBankInfo {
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
  division: Division;
  status: Status;
  statusNote: string;
  city: string;
  address?: string;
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
  videoUrl: string;
  videos?: string[];
  instagram: string;
  tiktok: string;
  whatsapp?: string;
  passportExpiry: string | null;
  visaExpiry: string | null;
  documentsList?: ModelDocumentRecord[];
  taxBank?: ModelTaxBankInfo;
  sizes: { it: string; us: string; uk: string };
  castings: Casting[];
  options: Option[];
  booker: string;
  lastUpdated: string;
  weightKg: number;
  cup: string;
  hairLength: 'Corti' | 'Medi' | 'Lunghe';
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

export interface AgencySettings {
  name: string;
  city: string;
  logoText: string;
  logoUrl?: string;
  accentColor: string;
}

export interface FilterState {
  query: string;
  divisions: Division[];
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
  hairLengths: string[];
  ethnicities: string[];
  tags: string[];
  traits: Record<TraitKey, TraitFilter>;
  mineOnly: boolean;
  inTownOnly: boolean;
}

export const DEFAULT_FILTERS: FilterState = {
  query: '',
  divisions: [],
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
  hairLengths: [],
  ethnicities: [],
  tags: [],
  traits: { tattoos: 'any', piercings: 'any', scars: 'any', freckles: 'any', teeth: 'any', sport: 'any' },
  mineOnly: false,
  inTownOnly: false,
};

export const DIVISIONS: Division[] = ['Women', 'Men', 'New Faces', 'Direct'];
export const STATUSES: Status[] = ['in-town', 'on-option', 'travelling', 'available'];
export const ALL_TAGS = ['Runway', 'Editorial', 'Commercial', 'Beauty', 'Swimwear', 'New Faces'];
export const EYE_COLORS = ['Verdi', 'Azzurri', 'Marroni', 'Neri', 'Grigi'];
export const HAIR_COLORS = ['Castano', 'Biondo', 'Nero', 'Rossi', 'Castano scuro', 'Biondo cenere'];
export const HAIR_LENGTHS = ['Corti', 'Medi', 'Lunghe'];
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

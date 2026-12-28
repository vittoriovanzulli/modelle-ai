import type { Board, RosterDepartment } from './types';

export type ManagementTab = 'roster' | 'website' | 'config' | 'rbac';
export type ConfigSection = 'tags' | 'categories' | 'charts' | 'features';

export type UserRole = 'Agency Manager' | 'Senior Booker' | 'Junior Booker';
export type PermissionLevel = 'ALL' | 'PERSONAL' | 'NO_ACCESS';

export type PermissionPolicyKey =
  | 'AccessAccounting'
  | 'ChangeModelCommission'
  | 'CreateInvoices'
  | 'DeleteModels'
  | 'EditWebsite'
  | 'ManageUsers';

export const PERMISSION_LABELS: Record<PermissionPolicyKey, { title: string; desc: string }> = {
  AccessAccounting: {
    title: 'AccessAccounting',
    desc: 'Accesso al modulo Accounting, Billing, fatture e report finanziari',
  },
  ChangeModelCommission: {
    title: 'ChangeModelCommission',
    desc: 'Modifica percentuale commissione agenzia individuale delle modelle',
  },
  CreateInvoices: {
    title: 'CreateInvoices',
    desc: 'Creazione ed emissione nuove fatture clienti',
  },
  DeleteModels: {
    title: 'DeleteModels',
    desc: 'Rimozione o disattivazione definitiva di profili dal roster',
  },
  EditWebsite: {
    title: 'EditWebsite',
    desc: 'Gestione divisioni, ordini e pubblicazione sito web pubblico',
  },
  ManageUsers: {
    title: 'ManageUsers',
    desc: 'Gestione team, ruoli e matrice permessi RBAC',
  },
};

export const ALL_PERMISSION_KEYS: PermissionPolicyKey[] = [
  'AccessAccounting',
  'ChangeModelCommission',
  'CreateInvoices',
  'DeleteModels',
  'EditWebsite',
  'ManageUsers',
];

export interface Department {
  id: string;
  name: string;
  color: string;
  description: string;
}

export interface AgencyUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  departmentIds: string[];
  color: string;
  maxCapacityModels: number;
  permissions: Record<PermissionPolicyKey, PermissionLevel>;
}

export interface ModelGovernanceRecord {
  modelId: string;
  departmentId: string;
  departmentIds?: string[];
  commissionPct: number;
  bookerIds: string[];
  scouterName: string;
  active: boolean;
  checklist: Record<string, boolean>;
  docExpiries: {
    contract?: string | null;
    medical?: string | null;
  };
}

export interface WebsiteDivision {
  id: string;
  name: string;
  slug: string;
  board?: Board;
  department?: RosterDepartment;
  published: boolean;
  modelIds: string[];
  coverBook: 'portfolio' | 'digitals';
  tagline?: string;
}

export interface ChecklistItemDef {
  id: string;
  label: string;
  required: boolean;
  urgent?: boolean;
}

export type FeatureSetField =
  | 'heightCm'
  | 'bust'
  | 'waist'
  | 'hips'
  | 'shoe'
  | 'eyes'
  | 'hair'
  | 'hairstyle'
  | 'ethnicity'
  | 'weightKg'
  | 'cup'
  | 'sizes'
  | 'instagram'
  | 'tiktok';

export const FEATURE_SET_LABELS: Record<FeatureSetField, string> = {
  heightCm: 'Altezza (cm)',
  bust: 'Busto',
  waist: 'Vita',
  hips: 'Fianchi',
  shoe: 'Scarpe',
  eyes: 'Occhi',
  hair: 'Capelli',
  hairstyle: 'Hairstyle',
  ethnicity: 'Ethnicity / Etnia',
  weightKg: 'Peso (kg)',
  cup: 'Coppa',
  sizes: 'Taglie (EU/US/UK)',
  instagram: 'Instagram',
  tiktok: 'TikTok',
};

export const ALL_FEATURE_FIELDS: FeatureSetField[] = [
  'heightCm',
  'bust',
  'waist',
  'hips',
  'shoe',
  'eyes',
  'hair',
  'hairstyle',
  'ethnicity',
  'weightKg',
  'cup',
  'sizes',
  'instagram',
  'tiktok',
];

export const DEFAULT_PROJECT_CATEGORIES: string[] = [
  'Campaign',
  'Editorial',
  'E-commerce',
  'Lookbook',
  'Runway/Show',
  'Showroom',
  'Commercial/TV',
  'Social',
];

export const DEFAULT_EXPENSE_CATEGORIES: string[] = [
  'Travel',
  'Taxi',
  'Manicure',
  'Lunch',
  'Hotel',
  'Others',
];

export const DEFAULT_USAGE_TYPES: string[] = [
  'Social & Organic',
  'Paid Digital Ads',
  'E-commerce',
  'Print / Magazine',
  'Billboard / OOH',
  'TV / Cinema',
  'All Media / Buyout',
];

export const DEFAULT_PAYMENT_TERMS: string[] = [
  'Rimessa Diretta / Immediate',
  'NET 15',
  'NET 30',
  'NET 60',
  '50% Anticipo + 50% Consegna',
];

export const DEFAULT_EXCLUSIVITY_SECTORS: string[] = [
  'Cosmetica / Skincare',
  'Eyewear',
  'Luxury Fashion',
  'Gioielleria',
  'Automotive',
  'Beverage',
];

export const DEFAULT_CLIENT_TYPES: string[] = [
  'Brand',
  'Casa di produzione',
  'Casting Director',
  'Fotografo',
];

export type ManagedConfigListKey =
  | 'projectCategories'
  | 'expenseCategories'
  | 'usageTypes'
  | 'paymentTerms'
  | 'exclusivitySectors'
  | 'clientTypes';

export interface AgencyConfig {
  tags: string[];
  checklistItems: ChecklistItemDef[];
  projectCategories: string[];
  expenseCategories: string[];
  usageTypes: string[];
  paymentTerms: string[];
  exclusivitySectors: string[];
  clientTypes: string[];
  callsheetRoles: string[];
  featureSets: {
    models: FeatureSetField[];
    talent: FeatureSetField[];
  };
}

export interface ManagementState {
  departments: Department[];
  users: AgencyUser[];
  activeUserId: string;
  modelGovernance: Record<string, ModelGovernanceRecord>;
  websiteDivisions: WebsiteDivision[];
  config: AgencyConfig;
}

export const QUICK_EXTRA_DEPARTMENTS: Omit<Department, 'id'>[] = [];

export function computeChecklistProgress(
  record: ModelGovernanceRecord | undefined,
  checklistItems: ChecklistItemDef[],
): { done: number; total: number; pct: number; missingLabels: string[] } {
  const required = checklistItems.filter((i) => i.required);
  if (required.length === 0) return { done: 0, total: 0, pct: 100, missingLabels: [] };
  const missingLabels: string[] = [];
  let done = 0;
  for (const item of required) {
    if (record?.checklist[item.id]) done += 1;
    else missingLabels.push(item.label);
  }
  return {
    done,
    total: required.length,
    pct: Math.round((done / required.length) * 100),
    missingLabels,
  };
}

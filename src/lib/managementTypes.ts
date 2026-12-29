import type { Board, RosterDepartment } from './types';

export type ManagementTab = 'roster' | 'website' | 'config' | 'rbac';
export type ConfigSection = 'tags' | 'categories' | 'charts' | 'features';

export type UserRole = string;
export type UserStatus = 'active' | 'suspended';
export type ModelsAccessScope = 'all' | 'assigned' | 'none';
export type PermissionLevel = 'ALL' | 'PERSONAL' | 'NO_ACCESS';

export type PermissionPolicyKey =
  | 'AccessAccounting'
  | 'ChangeModelCommission'
  | 'CreateInvoices'
  | 'DeleteModels'
  | 'EditWebsite'
  | 'ManageUsers';

export interface ModuleAccessConfig {
  dashboard: boolean;
  booking: boolean;
  models: ModelsAccessScope;
  packages: boolean;
  contacts: boolean;
  accounting: boolean;
  management: boolean;
  settings: boolean;
}

export interface ActionPermissionsConfig {
  editModels: boolean;
  deleteRecords: boolean;
  viewModelBankDetails: boolean;
  confirmJobsAndInvoice: boolean;
  exportData: boolean;
}

export interface GranularPermissions {
  moduleAccess: ModuleAccessConfig;
  actions: ActionPermissionsConfig;
}

export interface AgencyRoleDefinition {
  id: string;
  name: string;
  description: string;
  color: string;
  isSystem?: boolean;
  isAdmin?: boolean;
  moduleAccess: ModuleAccessConfig;
  actions: ActionPermissionsConfig;
}

export interface EffectiveUserPermissions {
  isAdmin: boolean;
  isSuspended: boolean;
  roleId: string;
  roleName: string;
  moduleAccess: ModuleAccessConfig;
  actions: ActionPermissionsConfig;
  isCustomOverride: boolean;
}

export const MODULE_ACCESS_ITEMS: Array<{
  key: Exclude<keyof ModuleAccessConfig, 'models'>;
  label: string;
  desc: string;
}> = [
  { key: 'dashboard', label: 'Dashboard & KPI', desc: 'Panoramica agenzia, utilizzo roster e metriche principali' },
  { key: 'booking', label: 'Booking & Calendario', desc: 'Calendario eventi, opzioni, casting, job e progetti' },
  { key: 'packages', label: 'Smart Packages', desc: 'Creazione, curatela e invio package clienti' },
  { key: 'contacts', label: 'Contacts / CRM', desc: 'Anagrafiche clienti, brand, referenti e dati fatturazione' },
  { key: 'accounting', label: 'Accounting (Fatture, Compensi & Reports)', desc: 'Fatturazione, incassi, estratti conto modelle e report finanziari' },
  { key: 'management', label: 'Management & Governance', desc: 'Governance roster, Website CMS, configurazioni e team RBAC' },
  { key: 'settings', label: 'Settings & Configurazioni Agenzia', desc: 'Brand agenzia, logo, tabelle taglie e backup database (solo Admin)' },
];

export const ACTION_PERMISSION_ITEMS: Array<{
  key: keyof ActionPermissionsConfig;
  label: string;
  desc: string;
}> = [
  { key: 'editModels', label: 'Può creare/modificare schede Modelle', desc: 'Aggiunta nuovi talenti e modifica profilo completo' },
  { key: 'deleteRecords', label: 'Può eliminare Modelle, Progetti o Fatture', desc: 'Cancellazione definitiva di record operativi o contabili' },
  { key: 'viewModelBankDetails', label: 'Può visualizzare IBAN e Dati Bancari delle Modelle', desc: 'Accesso alle coordinate bancarie e fiscali riservate' },
  { key: 'confirmJobsAndInvoice', label: 'Può confermare Job ed emettere Fatture', desc: 'Passaggio ad opzione confermata ed emissione fatture clienti' },
  { key: 'exportData', label: 'Può esportare Database / Reports', desc: 'Esportazione CSV, report finanziari e backup completo JSON' },
];

export const DEFAULT_ROLES: AgencyRoleDefinition[] = [
  {
    id: 'role-admin',
    name: 'Admin / Direzione',
    description: 'Accesso completo a tutti i moduli, dati bancari, impostazioni agenzia e gestione team.',
    color: '#111111',
    isSystem: true,
    isAdmin: true,
    moduleAccess: {
      dashboard: true,
      booking: true,
      models: 'all',
      packages: true,
      contacts: true,
      accounting: true,
      management: true,
      settings: true,
    },
    actions: {
      editModels: true,
      deleteRecords: true,
      viewModelBankDetails: true,
      confirmJobsAndInvoice: true,
      exportData: true,
    },
  },
  {
    id: 'role-head-booker',
    name: 'Head Booker',
    description: 'Coordinamento booking, roster completo, pacchetti clienti e gestione operativa senior.',
    color: '#1D4ED8',
    isSystem: true,
    moduleAccess: {
      dashboard: true,
      booking: true,
      models: 'all',
      packages: true,
      contacts: true,
      accounting: true,
      management: true,
      settings: false,
    },
    actions: {
      editModels: true,
      deleteRecords: false,
      viewModelBankDetails: false,
      confirmJobsAndInvoice: true,
      exportData: true,
    },
  },
  {
    id: 'role-booker',
    name: 'Booker',
    description: 'Gestione quotidiana di booking, modelle, smart packages e contatti clienti senza accesso contabile.',
    color: '#0369A1',
    isSystem: true,
    moduleAccess: {
      dashboard: true,
      booking: true,
      models: 'all',
      packages: true,
      contacts: true,
      accounting: false,
      management: false,
      settings: false,
    },
    actions: {
      editModels: true,
      deleteRecords: false,
      viewModelBankDetails: false,
      confirmJobsAndInvoice: false,
      exportData: false,
    },
  },
  {
    id: 'role-junior-booker',
    name: 'Junior Booker / Assistant',
    description: 'Supporto operativo con visibilità limitata alle sole modelle assegnate e nessun dato sensibile.',
    color: '#059669',
    isSystem: true,
    moduleAccess: {
      dashboard: true,
      booking: true,
      models: 'assigned',
      packages: true,
      contacts: true,
      accounting: false,
      management: false,
      settings: false,
    },
    actions: {
      editModels: false,
      deleteRecords: false,
      viewModelBankDetails: false,
      confirmJobsAndInvoice: false,
      exportData: false,
    },
  },
  {
    id: 'role-accounting',
    name: 'Accounting / Amministrazione',
    description: 'Gestione fatturazione, incassi, compensi modelle, IBAN e reportistica finanziaria.',
    color: '#7C3AED',
    isSystem: true,
    moduleAccess: {
      dashboard: true,
      booking: false,
      models: 'all',
      packages: false,
      contacts: true,
      accounting: true,
      management: false,
      settings: false,
    },
    actions: {
      editModels: false,
      deleteRecords: false,
      viewModelBankDetails: true,
      confirmJobsAndInvoice: true,
      exportData: true,
    },
  },
  {
    id: 'role-scouting',
    name: 'Scouting & Image',
    description: 'Inserimento e aggiornamento schede talenti, portfolio e selezioni casting.',
    color: '#D97706',
    isSystem: true,
    moduleAccess: {
      dashboard: true,
      booking: false,
      models: 'all',
      packages: true,
      contacts: false,
      accounting: false,
      management: false,
      settings: false,
    },
    actions: {
      editModels: true,
      deleteRecords: false,
      viewModelBankDetails: false,
      confirmJobsAndInvoice: false,
      exportData: false,
    },
  },
];

export function cloneRolePermissions(role: Pick<AgencyRoleDefinition, 'moduleAccess' | 'actions'>): GranularPermissions {
  return {
    moduleAccess: { ...role.moduleAccess },
    actions: { ...role.actions },
  };
}

export function resolveLegacyRoleId(roleName: string | undefined, roles: AgencyRoleDefinition[] = DEFAULT_ROLES): string {
  const clean = (roleName ?? '').trim().toLowerCase();
  const exact = roles.find((r) => r.name.toLowerCase() === clean || r.id.toLowerCase() === clean);
  if (exact) return exact.id;
  if (clean.includes('admin') || clean.includes('manager') || clean.includes('direzione')) return 'role-admin';
  if (clean.includes('head')) return 'role-head-booker';
  if (clean.includes('accounting') || clean.includes('amministra') || clean.includes('finance')) return 'role-accounting';
  if (clean.includes('junior') || clean.includes('assistant')) return 'role-junior-booker';
  if (clean.includes('scout') || clean.includes('image')) return 'role-scouting';
  if (clean.includes('senior') || clean.includes('booker')) return 'role-booker';
  return roles[0]?.id ?? 'role-booker';
}

export function syncLegacyPermissionsFromGranular(
  perms: GranularPermissions,
  isAdmin: boolean,
): Record<PermissionPolicyKey, PermissionLevel> {
  if (isAdmin) {
    return {
      AccessAccounting: 'ALL',
      ChangeModelCommission: 'ALL',
      CreateInvoices: 'ALL',
      DeleteModels: 'ALL',
      EditWebsite: 'ALL',
      ManageUsers: 'ALL',
    };
  }
  return {
    AccessAccounting: perms.moduleAccess.accounting ? 'ALL' : 'NO_ACCESS',
    ChangeModelCommission: perms.actions.confirmJobsAndInvoice ? 'ALL' : 'NO_ACCESS',
    CreateInvoices: perms.actions.confirmJobsAndInvoice ? 'ALL' : 'NO_ACCESS',
    DeleteModels: perms.actions.deleteRecords ? 'ALL' : 'NO_ACCESS',
    EditWebsite: perms.actions.editModels ? 'ALL' : 'NO_ACCESS',
    ManageUsers: perms.moduleAccess.management && perms.moduleAccess.settings ? 'ALL' : 'NO_ACCESS',
  };
}

export function getEffectiveUserPermissions(
  user: AgencyUser | undefined | null,
  roles: AgencyRoleDefinition[] = DEFAULT_ROLES,
): EffectiveUserPermissions {
  const safeRoles = roles.length > 0 ? roles : DEFAULT_ROLES;
  if (!user) {
    const admin = safeRoles.find((r) => r.isAdmin) ?? DEFAULT_ROLES[0];
    return {
      isAdmin: true,
      isSuspended: false,
      roleId: admin.id,
      roleName: admin.name,
      moduleAccess: { ...admin.moduleAccess },
      actions: { ...admin.actions },
      isCustomOverride: false,
    };
  }

  const matchedRole =
    safeRoles.find((r) => r.id === user.roleId) ??
    safeRoles.find((r) => r.id === resolveLegacyRoleId(user.role, safeRoles)) ??
    safeRoles[0];

  const isAdmin = Boolean(matchedRole.isAdmin);
  const base = user.customPermissions ?? {
    moduleAccess: matchedRole.moduleAccess,
    actions: matchedRole.actions,
  };

  return {
    isAdmin,
    isSuspended: user.status === 'suspended',
    roleId: matchedRole.id,
    roleName: user.role || matchedRole.name,
    moduleAccess: isAdmin
      ? {
          dashboard: true,
          booking: true,
          models: 'all',
          packages: true,
          contacts: true,
          accounting: true,
          management: true,
          settings: true,
        }
      : { ...base.moduleAccess },
    actions: isAdmin
      ? {
          editModels: true,
          deleteRecords: true,
          viewModelBankDetails: true,
          confirmJobsAndInvoice: true,
          exportData: true,
        }
      : { ...base.actions },
    isCustomOverride: !isAdmin && Boolean(user.customPermissions),
  };
}

export function canUserAccessView(
  perms: EffectiveUserPermissions,
  view: string,
): boolean {
  if (perms.isAdmin) return true;
  switch (view) {
    case 'dashboard':
      return perms.moduleAccess.dashboard;
    case 'browser':
      return perms.moduleAccess.models !== 'none';
    case 'packages':
      return perms.moduleAccess.packages;
    case 'contacts':
      return perms.moduleAccess.contacts;
    case 'booking':
    case 'projects':
      return perms.moduleAccess.booking;
    case 'accounting':
      return perms.moduleAccess.accounting;
    case 'management':
      return perms.moduleAccess.management;
    case 'settings':
      return perms.moduleAccess.settings;
    default:
      return true;
  }
}

export function getFirstAllowedRoute(
  perms: EffectiveUserPermissions,
): { view: string; appMode: 'booking' | 'accounting' | 'management' } {
  if (perms.moduleAccess.dashboard) return { view: 'dashboard', appMode: 'booking' };
  if (perms.moduleAccess.booking) return { view: 'booking', appMode: 'booking' };
  if (perms.moduleAccess.models !== 'none') return { view: 'browser', appMode: 'booking' };
  if (perms.moduleAccess.packages) return { view: 'packages', appMode: 'booking' };
  if (perms.moduleAccess.contacts) return { view: 'contacts', appMode: 'booking' };
  if (perms.moduleAccess.accounting) return { view: 'accounting', appMode: 'accounting' };
  if (perms.moduleAccess.management) return { view: 'management', appMode: 'management' };
  if (perms.moduleAccess.settings) return { view: 'settings', appMode: 'booking' };
  return { view: 'dashboard', appMode: 'booking' };
}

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
  phone?: string;
  avatarUrl?: string;
  role: UserRole;
  roleId?: string;
  status?: UserStatus;
  departmentIds: string[];
  color: string;
  maxCapacityModels: number;
  permissions: Record<PermissionPolicyKey, PermissionLevel>;
  /** Override individuale opzionale dei permessi rispetto al ruolo assegnato */
  customPermissions?: GranularPermissions;
  /** Hash SHA-256 salato della password personale (formato salt:hash) */
  passwordHash?: string;
  /** Codice invito univoco per il primo accesso del dipendente */
  inviteCode?: string;
  /** Vero se l'account è stato invitato ma non ha ancora completato l'attivazione */
  invitePending?: boolean;
  inviteActivatedAt?: string;
  lastLoginAt?: string;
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
  roles?: AgencyRoleDefinition[];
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

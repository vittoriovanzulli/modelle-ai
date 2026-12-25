import { BOOKING_STORAGE_KEY } from './bookingSeed';
import { PACKAGES_STORAGE_KEY } from './packageSeed';
import { ACCOUNTING_STORAGE_KEY } from './accountingSeed';
import { MANAGEMENT_STORAGE_KEY } from './managementSeed';
import { CLIENT_REQUESTS_STORAGE_KEY } from './clientRequestsTypes';
import { USAGE_RIGHTS_STORAGE_KEY } from './usageRightsTypes';
import { CONTACTS_STORAGE_KEY, createEmptyContactsState } from './contactsTypes';
import type { AgencySettings, Model, ModelSet, SavedSearch } from './types';
import type { BookingState } from './bookingTypes';
import type { CuratedPackage } from './packageTypes';
import type { AccountingState } from './accountingTypes';
import type { ManagementState } from './managementTypes';
import type { ClientRequest } from './clientRequestsTypes';
import type { UsageRightsContract } from './usageRightsTypes';
import type { ContactsState } from './contactsTypes';

export const MODELS_LOCAL_KEY = 'maison_nova_local_db_v1_models';
export const SETTINGS_LOCAL_KEY = 'maison_nova_local_db_v1_agency_settings';
export const LEGACY_PACKAGES_KEY = 'maison_nova_local_db_v1_packages';
export const LEGACY_VOTES_KEY = 'maison_nova_local_db_v1_package_votes';
export const SAVED_SEARCHES_STORAGE_KEY = 'maison_nova_saved_searches_v1';
export const SETS_STORAGE_KEY_REF = 'maison_nova_sets_v1';

export interface FullDatabaseBackup {
  app: 'maison-nova';
  version: 1;
  exportedAt: string;
  agencySettings: AgencySettings;
  models: Model[];
  booking: BookingState;
  curatedPackages: CuratedPackage[];
  accounting: AccountingState;
  management: ManagementState;
  contacts: ContactsState;
  clientRequests: ClientRequest[];
  usageRights: UsageRightsContract[];
  savedSearches: SavedSearch[];
  sets: ModelSet[];
}

export function buildDatabaseBackupPayload(params: {
  agencySettings: AgencySettings;
  models: Model[];
  booking: BookingState;
  curatedPackages: CuratedPackage[];
  accounting: AccountingState;
  management: ManagementState;
  contacts: ContactsState;
  clientRequests: ClientRequest[];
  usageRights: UsageRightsContract[];
  savedSearches: SavedSearch[];
  sets: ModelSet[];
}): FullDatabaseBackup {
  return {
    app: 'maison-nova',
    version: 1,
    exportedAt: new Date().toISOString(),
    ...params,
  };
}

export function downloadDatabaseJson(backup: FullDatabaseBackup): void {
  const json = JSON.stringify(backup, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStr = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `agency-database-backup-${dateStr}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseDatabaseBackupJson(rawText: string): FullDatabaseBackup {
  const parsed = JSON.parse(rawText) as Partial<FullDatabaseBackup>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Il file JSON non è valido.');
  }
  if (!Array.isArray(parsed.models) || !parsed.booking || !parsed.accounting) {
    throw new Error('Struttura backup non riconosciuta (mancano models, booking o accounting).');
  }
  return {
    app: 'maison-nova',
    version: 1,
    exportedAt: parsed.exportedAt ?? new Date().toISOString(),
    agencySettings: parsed.agencySettings ?? {
      name: 'MAISON NOVA Management',
      city: 'Milano',
      logoText: 'NOVA',
      accentColor: '#111111',
    },
    models: parsed.models,
    booking: parsed.booking,
    curatedPackages: Array.isArray(parsed.curatedPackages) ? parsed.curatedPackages : [],
    accounting: parsed.accounting,
    management: parsed.management ?? {
      departments: [],
      modelGovernance: {},
      websiteDivisions: [],
      config: {
        tags: [],
        checklistItems: [],
        projectCategories: [],
        usageTypes: [],
        callsheetRoles: [],
        featureSets: { models: [], talent: [] },
      },
      users: [],
      activeUserId: '',
    },
    contacts: parsed.contacts ?? createEmptyContactsState(),
    clientRequests: Array.isArray(parsed.clientRequests) ? parsed.clientRequests : [],
    usageRights: Array.isArray(parsed.usageRights) ? parsed.usageRights : [],
    savedSearches: Array.isArray(parsed.savedSearches) ? parsed.savedSearches : [],
    sets: Array.isArray(parsed.sets) ? parsed.sets : [],
  };
}

export function clearDemoStorageKeepSettings(params: {
  booking: BookingState;
  accounting: AccountingState;
  management: ManagementState;
}): {
  booking: BookingState;
  accounting: AccountingState;
  management: ManagementState;
} {
  try {
    // Persist empty array explicitly so reload does NOT re-seed demo models!
    localStorage.setItem(MODELS_LOCAL_KEY, JSON.stringify([]));
    localStorage.setItem(LEGACY_PACKAGES_KEY, JSON.stringify([]));
    localStorage.setItem(LEGACY_VOTES_KEY, JSON.stringify([]));
    localStorage.setItem(PACKAGES_STORAGE_KEY, JSON.stringify([]));
    localStorage.setItem(CLIENT_REQUESTS_STORAGE_KEY, JSON.stringify([]));
    localStorage.setItem(USAGE_RIGHTS_STORAGE_KEY, JSON.stringify([]));
    localStorage.setItem(CONTACTS_STORAGE_KEY, JSON.stringify(createEmptyContactsState()));
    localStorage.setItem(SAVED_SEARCHES_STORAGE_KEY, JSON.stringify([]));
    localStorage.setItem(SETS_STORAGE_KEY_REF, JSON.stringify([{ id: 'set-default', name: 'My List', modelIds: [] }]));

    const cleanBooking: BookingState = {
      projects: [],
      events: [],
      subtypes: params.booking.subtypes,
    };
    const cleanAccounting: AccountingState = {
      transactions: [],
      invoices: [],
      modelPayments: [],
      bankAccounts: params.accounting.bankAccounts,
    };
    const cleanManagement: ManagementState = {
      ...params.management,
      modelGovernance: {},
      websiteDivisions: params.management.websiteDivisions.map((d) => ({ ...d, modelIds: [] })),
    };

    localStorage.setItem(BOOKING_STORAGE_KEY, JSON.stringify(cleanBooking));
    localStorage.setItem(ACCOUNTING_STORAGE_KEY, JSON.stringify(cleanAccounting));
    localStorage.setItem(MANAGEMENT_STORAGE_KEY, JSON.stringify(cleanManagement));

    return { booking: cleanBooking, accounting: cleanAccounting, management: cleanManagement };
  } catch {
    return params;
  }
}

export function resetAllStorageToDemoSeeds(): void {
  const keys = [
    MODELS_LOCAL_KEY,
    LEGACY_PACKAGES_KEY,
    LEGACY_VOTES_KEY,
    BOOKING_STORAGE_KEY,
    PACKAGES_STORAGE_KEY,
    ACCOUNTING_STORAGE_KEY,
    MANAGEMENT_STORAGE_KEY,
    CLIENT_REQUESTS_STORAGE_KEY,
    USAGE_RIGHTS_STORAGE_KEY,
    CONTACTS_STORAGE_KEY,
    SAVED_SEARCHES_STORAGE_KEY,
    SETS_STORAGE_KEY_REF,
  ];
  for (const k of keys) {
    try {
      localStorage.removeItem(k);
    } catch {
      // ignore
    }
  }
}

import { BOOKING_STORAGE_KEY } from './bookingSeed';
import { PACKAGES_STORAGE_KEY } from './packageSeed';
import { ACCOUNTING_SCHEMA_VERSION, ACCOUNTING_STORAGE_KEY } from './accountingSeed';
import { MANAGEMENT_STORAGE_KEY } from './managementSeed';
import { CLIENT_REQUESTS_STORAGE_KEY } from './clientRequestsTypes';
import { USAGE_RIGHTS_STORAGE_KEY } from './usageRightsTypes';
import { CONTACTS_STORAGE_KEY, createEmptyContactsState } from './contactsTypes';
import { TODOS_STORAGE_KEY, createEmptyTodosState, type TodosState } from './todosStore';
import {
  DISMISSED_INSIGHTS_STORAGE_KEY,
  DISMISSED_URGENT_STORAGE_KEY,
  MODEL_LOCATIONS_STORAGE_KEY,
  MODELS_LOCAL_KEY,
  SETTINGS_LOCAL_KEY,
  LEGACY_PACKAGES_KEY,
  LEGACY_VOTES_KEY,
  SAVED_SEARCHES_STORAGE_KEY,
  SETS_STORAGE_KEY_REF,
  setSeedDisabled,
} from './seedControl';
import type { AgencySettings, Model, ModelSet, SavedSearch } from './types';
import type { BookingState } from './bookingTypes';
import type { CuratedPackage } from './packageTypes';
import type { AccountingState } from './accountingTypes';
import type { ManagementState } from './managementTypes';
import type { ClientRequest } from './clientRequestsTypes';
import type { UsageRightsContract } from './usageRightsTypes';
import type { ContactsState } from './contactsTypes';

export {
  MODELS_LOCAL_KEY,
  SETTINGS_LOCAL_KEY,
  LEGACY_PACKAGES_KEY,
  LEGACY_VOTES_KEY,
  SAVED_SEARCHES_STORAGE_KEY,
  SETS_STORAGE_KEY_REF,
};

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
  todos?: TodosState;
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
  todos: TodosState;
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
        expenseCategories: [],
        usageTypes: [],
        paymentTerms: [],
        exclusivitySectors: [],
        clientTypes: [],
        callsheetRoles: [],
        featureSets: { models: [], talent: [] },
      },
      users: [],
      activeUserId: '',
    },
    contacts: parsed.contacts ?? createEmptyContactsState(),
    clientRequests: Array.isArray(parsed.clientRequests) ? parsed.clientRequests : [],
    usageRights: Array.isArray(parsed.usageRights) ? parsed.usageRights : [],
    todos:
      parsed.todos && typeof parsed.todos === 'object'
        ? {
            byModel: parsed.todos.byModel ?? {},
            byProject: parsed.todos.byProject ?? {},
            agency: Array.isArray(parsed.todos.agency) ? parsed.todos.agency : [],
          }
        : createEmptyTodosState(),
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
  todos: TodosState;
} {
  try {
    // Explicit flag prevents demo re-seeding on any reload or fresh tab
    setSeedDisabled(true);

    localStorage.setItem(MODELS_LOCAL_KEY, JSON.stringify([]));
    localStorage.setItem(LEGACY_PACKAGES_KEY, JSON.stringify([]));
    localStorage.setItem(LEGACY_VOTES_KEY, JSON.stringify([]));
    localStorage.setItem(PACKAGES_STORAGE_KEY, JSON.stringify([]));
    localStorage.setItem(CLIENT_REQUESTS_STORAGE_KEY, JSON.stringify([]));
    localStorage.setItem(USAGE_RIGHTS_STORAGE_KEY, JSON.stringify([]));
    localStorage.setItem(CONTACTS_STORAGE_KEY, JSON.stringify(createEmptyContactsState()));
    localStorage.setItem(SAVED_SEARCHES_STORAGE_KEY, JSON.stringify([]));
    localStorage.setItem(SETS_STORAGE_KEY_REF, JSON.stringify([{ id: 'set-default', name: 'My List', modelIds: [] }]));
    localStorage.setItem(MODEL_LOCATIONS_STORAGE_KEY, JSON.stringify({}));
    localStorage.removeItem(DISMISSED_URGENT_STORAGE_KEY);
    localStorage.removeItem(DISMISSED_INSIGHTS_STORAGE_KEY);

    const cleanBooking: BookingState = {
      projects: [],
      events: [],
      subtypes: params.booking.subtypes,
    };
    const cleanAccounting: AccountingState = {
      schemaVersion: ACCOUNTING_SCHEMA_VERSION,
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
    const cleanTodos = createEmptyTodosState();

    localStorage.setItem(BOOKING_STORAGE_KEY, JSON.stringify(cleanBooking));
    localStorage.setItem(ACCOUNTING_STORAGE_KEY, JSON.stringify(cleanAccounting));
    localStorage.setItem(MANAGEMENT_STORAGE_KEY, JSON.stringify(cleanManagement));
    localStorage.setItem(TODOS_STORAGE_KEY, JSON.stringify(cleanTodos));

    return { booking: cleanBooking, accounting: cleanAccounting, management: cleanManagement, todos: cleanTodos };
  } catch {
    return { ...params, todos: createEmptyTodosState() };
  }
}

export function resetAllStorageToDemoSeeds(): void {
  setSeedDisabled(false);
  const keys = [
    MODELS_LOCAL_KEY,
    LEGACY_PACKAGES_KEY,
    LEGACY_VOTES_KEY,
    BOOKING_STORAGE_KEY,
    PACKAGES_STORAGE_KEY,
    ACCOUNTING_STORAGE_KEY,
    MANAGEMENT_STORAGE_KEY,
    TODOS_STORAGE_KEY,
    CLIENT_REQUESTS_STORAGE_KEY,
    USAGE_RIGHTS_STORAGE_KEY,
    CONTACTS_STORAGE_KEY,
    SAVED_SEARCHES_STORAGE_KEY,
    SETS_STORAGE_KEY_REF,
    MODEL_LOCATIONS_STORAGE_KEY,
    DISMISSED_URGENT_STORAGE_KEY,
    DISMISSED_INSIGHTS_STORAGE_KEY,
  ];
  for (const k of keys) {
    try {
      localStorage.removeItem(k);
    } catch {
      // ignore
    }
  }
}

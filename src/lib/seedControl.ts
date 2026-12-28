export const SEED_DISABLED_KEY = 'app_seed_disabled';

export const MODELS_LOCAL_KEY = 'maison_nova_local_db_v1_models';
export const SETTINGS_LOCAL_KEY = 'maison_nova_local_db_v1_agency_settings';
export const LEGACY_PACKAGES_KEY = 'maison_nova_local_db_v1_packages';
export const LEGACY_VOTES_KEY = 'maison_nova_local_db_v1_package_votes';
export const SAVED_SEARCHES_STORAGE_KEY = 'maison_nova_saved_searches_v1';
export const SETS_STORAGE_KEY_REF = 'maison_nova_sets_v1';
export const BOOKING_STORAGE_KEY_REF = 'maison_nova_booking_v1';
export const PACKAGES_STORAGE_KEY_REF = 'maison_nova_packages_v1';
export const ACCOUNTING_STORAGE_KEY_REF = 'maison_nova_accounting_v1';
export const MANAGEMENT_STORAGE_KEY_REF = 'maison_nova_management_v1';
export const TODOS_STORAGE_KEY_REF = 'maison_nova_todos_v1';
export const CLIENT_REQUESTS_STORAGE_KEY_REF = 'maison_nova_client_requests_v1';
export const USAGE_RIGHTS_STORAGE_KEY_REF = 'maison_nova_usage_rights_v1';
export const CONTACTS_STORAGE_KEY_REF = 'maison_nova_contacts_v1';
export const DISMISSED_URGENT_STORAGE_KEY = 'dismissedUrgentActions';
export const DISMISSED_INSIGHTS_STORAGE_KEY = 'maison_nova_dismissed_roster_insights_v1';
export const MODEL_LOCATIONS_STORAGE_KEY = 'maison_nova_model_locations_v1';

export function isSeedDisabled(): boolean {
  try {
    return localStorage.getItem(SEED_DISABLED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setSeedDisabled(disabled: boolean): void {
  try {
    if (disabled) {
      localStorage.setItem(SEED_DISABLED_KEY, 'true');
    } else {
      localStorage.removeItem(SEED_DISABLED_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function writeEmptyDataStorageKeys(): void {
  try {
    localStorage.setItem(MODELS_LOCAL_KEY, JSON.stringify([]));
    localStorage.setItem(LEGACY_PACKAGES_KEY, JSON.stringify([]));
    localStorage.setItem(LEGACY_VOTES_KEY, JSON.stringify([]));
    localStorage.setItem(PACKAGES_STORAGE_KEY_REF, JSON.stringify([]));
    localStorage.setItem(CLIENT_REQUESTS_STORAGE_KEY_REF, JSON.stringify([]));
    localStorage.setItem(USAGE_RIGHTS_STORAGE_KEY_REF, JSON.stringify([]));
    localStorage.setItem(
      CONTACTS_STORAGE_KEY_REF,
      JSON.stringify({ clients: [], contacts: [], motherAgencies: [] }),
    );
    localStorage.setItem(
      TODOS_STORAGE_KEY_REF,
      JSON.stringify({ byModel: {}, byProject: {}, agency: [] }),
    );
    localStorage.setItem(SAVED_SEARCHES_STORAGE_KEY, JSON.stringify([]));
    localStorage.setItem(
      SETS_STORAGE_KEY_REF,
      JSON.stringify([{ id: 'set-default', name: 'My List', modelIds: [] }]),
    );
    localStorage.setItem(MODEL_LOCATIONS_STORAGE_KEY, JSON.stringify({}));
    localStorage.removeItem(DISMISSED_URGENT_STORAGE_KEY);
    localStorage.removeItem(DISMISSED_INSIGHTS_STORAGE_KEY);
    localStorage.removeItem(BOOKING_STORAGE_KEY_REF);
    localStorage.removeItem(ACCOUNTING_STORAGE_KEY_REF);
    localStorage.removeItem(MANAGEMENT_STORAGE_KEY_REF);
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Checks if URL has `?clean=1`.
 * When present and clean mode wasn't already enabled, activates `app_seed_disabled = 'true'`
 * and initializes empty storage so the app boots completely clean without demo data.
 * Strips `?clean=1` from the address bar via replaceState so subsequent reloads preserve
 * any real data the user creates.
 */
export function applyCleanUrlParamIfPresent(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.get('clean') !== '1') return false;

    const alreadyClean = isSeedDisabled();
    if (!alreadyClean) {
      setSeedDisabled(true);
      writeEmptyDataStorageKeys();
    }

    url.searchParams.delete('clean');
    const cleanUrl = `${url.pathname}${url.search}${url.hash}`;
    window.history.replaceState(null, '', cleanUrl);
    return true;
  } catch {
    return false;
  }
}

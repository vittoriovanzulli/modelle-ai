import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { SEED_AGENCY_SETTINGS, SEED_MODELS } from './seedData';
import { isSeedDisabled } from './seedControl';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

type Row = Record<string, any>;

const STORAGE_PREFIX = 'maison_nova_local_db_v1_';

const DEFAULT_TABLES: Record<string, Row[]> = {
  models: SEED_MODELS.map((m) => ({ ...m })),
  agency_settings: [{ ...SEED_AGENCY_SETTINGS }],
  packages: [],
  package_votes: [],
};

function readTable(table: string): Row[] {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + table);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fallback to default seed data if storage is unavailable
  }
  if (isSeedDisabled() && table !== 'agency_settings') {
    return [];
  }
  return (DEFAULT_TABLES[table] ?? []).map((r) => ({ ...r }));
}

function writeTable(table: string, rows: Row[]): void {
  try {
    localStorage.setItem(STORAGE_PREFIX + table, JSON.stringify(rows));
  } catch {
    // Ignore storage quota errors
  }
}

function normalizeAgencySettings(payload: Row): Row {
  const hasLogoUrlProp =
    Object.prototype.hasOwnProperty.call(payload, 'logoUrl') ||
    Object.prototype.hasOwnProperty.call(payload, 'logo_url');
  const nextLogoUrl = hasLogoUrlProp
    ? (payload.logoUrl ?? payload.logo_url ?? null)
    : (payload.logo_url ?? null);
  const hasLogoNegUrlProp =
    Object.prototype.hasOwnProperty.call(payload, 'logoNegativeUrl') ||
    Object.prototype.hasOwnProperty.call(payload, 'logo_negative_url');
  const nextLogoNegUrl = hasLogoNegUrlProp
    ? (payload.logoNegativeUrl ?? payload.logo_negative_url ?? null)
    : (payload.logo_negative_url ?? null);
  const hasPublicAppUrlProp =
    Object.prototype.hasOwnProperty.call(payload, 'publicAppUrl') ||
    Object.prototype.hasOwnProperty.call(payload, 'public_app_url');
  const nextPublicAppUrl = hasPublicAppUrlProp
    ? (payload.publicAppUrl ?? payload.public_app_url ?? null)
    : (payload.public_app_url ?? null);
  return {
    ...SEED_AGENCY_SETTINGS,
    ...payload,
    id: payload.id ?? 1,
    name: payload.name ?? SEED_AGENCY_SETTINGS.name,
    city: payload.city ?? SEED_AGENCY_SETTINGS.city,
    logo_text: payload.logo_text ?? payload.logoText ?? SEED_AGENCY_SETTINGS.logo_text,
    logo_url: nextLogoUrl || null,
    logo_negative_url: nextLogoNegUrl || null,
    public_app_url: nextPublicAppUrl || null,
    accent_color: payload.accent_color ?? payload.accentColor ?? SEED_AGENCY_SETTINGS.accent_color,
    updated_at: payload.updated_at ?? new Date().toISOString(),
  };
}

class LocalQueryBuilder {
  private table: string;
  private op: 'select' | 'insert' | 'upsert' = 'select';
  private payload: Row | Row[] | null = null;
  private upsertConflict: string[] = [];
  private filters: Array<(row: Row) => boolean> = [];
  private orderBy: { col: string; ascending: boolean } | null = null;
  private singleMode: 'none' | 'maybeSingle' = 'none';

  constructor(table: string) {
    this.table = table;
  }

  select(_cols = '*') {
    return this;
  }

  eq(col: string, val: unknown) {
    this.filters.push((row) => row[col] === val);
    return this;
  }

  order(col: string, opts?: { ascending?: boolean }) {
    this.orderBy = { col, ascending: opts?.ascending !== false };
    return this;
  }

  insert(values: Row | Row[]) {
    this.op = 'insert';
    this.payload = values;
    return this;
  }

  upsert(values: Row | Row[], opts?: { onConflict?: string }) {
    this.op = 'upsert';
    this.payload = values;
    this.upsertConflict = opts?.onConflict
      ? opts.onConflict.split(',').map((s) => s.trim())
      : ['id'];
    return this;
  }

  maybeSingle() {
    this.singleMode = 'maybeSingle';
    return this.execute();
  }

  then<TResult1 = any, TResult2 = never>(
    onfulfilled?: ((value: { data: any; error: null }) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null,
  ): Promise<TResult1 | TResult2> {
    return this.execute().then(onfulfilled, onrejected);
  }

  private async execute(): Promise<{ data: any; error: null }> {
    const rows = readTable(this.table);

    if (this.op === 'insert' && this.payload) {
      const incoming = Array.isArray(this.payload) ? this.payload : [this.payload];
      const inserted = incoming.map((item) => ({
        id: item.id ?? (crypto.randomUUID ? crypto.randomUUID() : `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`),
        created_at: item.created_at ?? new Date().toISOString(),
        ...item,
      }));
      writeTable(this.table, [...rows, ...inserted]);
      const data = this.singleMode === 'maybeSingle' ? inserted[0] ?? null : inserted;
      return { data, error: null };
    }

    if (this.op === 'upsert' && this.payload) {
      const incoming = Array.isArray(this.payload) ? this.payload : [this.payload];
      const nextRows = [...rows];
      const upserted: Row[] = [];
      for (const rawItem of incoming) {
        const item = this.table === 'agency_settings' ? normalizeAgencySettings(rawItem) : { ...rawItem };
        const idx = nextRows.findIndex((existing) =>
          this.upsertConflict.every((key) => existing[key] === item[key]),
        );
        if (idx >= 0) {
          nextRows[idx] = { ...nextRows[idx], ...item };
          upserted.push(nextRows[idx]);
        } else {
          const created = {
            id: item.id ?? (crypto.randomUUID ? crypto.randomUUID() : `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`),
            created_at: item.created_at ?? new Date().toISOString(),
            ...item,
          };
          nextRows.push(created);
          upserted.push(created);
        }
      }
      writeTable(this.table, nextRows);
      const data = this.singleMode === 'maybeSingle' ? upserted[0] ?? null : upserted;
      return { data, error: null };
    }

    let result = rows.filter((row) => this.filters.every((fn) => fn(row)));
    if (this.orderBy) {
      const { col, ascending } = this.orderBy;
      result = [...result].sort((a, b) => {
        const av = a[col] ?? '';
        const bv = b[col] ?? '';
        if (av < bv) return ascending ? -1 : 1;
        if (av > bv) return ascending ? 1 : -1;
        return 0;
      });
    }

    const data = this.singleMode === 'maybeSingle' ? result[0] ?? null : result;
    return { data, error: null };
  }
}

function createLocalSupabaseFallback(): SupabaseClient {
  return {
    from(table: string) {
      return new LocalQueryBuilder(table);
    },
  } as unknown as SupabaseClient;
}
function isValidHttpUrl(value: string | undefined): value is string {
  if (!value) return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const cleanUrl = url?.trim();
const cleanAnonKey = anonKey?.trim();

function createSupabaseClientSafe(): { client: SupabaseClient; configured: boolean } {
  if (!isValidHttpUrl(cleanUrl) || !cleanAnonKey) {
    return { client: createLocalSupabaseFallback(), configured: false };
  }
  try {
    return { client: createClient(cleanUrl, cleanAnonKey), configured: true };
  } catch {
    return { client: createLocalSupabaseFallback(), configured: false };
  }
}

const initialized = createSupabaseClientSafe();

export const isSupabaseConfigured = initialized.configured;
export const supabase: SupabaseClient = initialized.client;

import { useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from './supabase';
import { SEED_AGENCY_SETTINGS } from './seedData';
import {
  AGENCY_PROFILE_STORAGE_KEY,
  EYE_COLORS,
  HAIR_COLORS,
  HAIRSTYLES,
  isValidBoard,
  normalizeEyeColor,
  normalizeHairColor,
  normalizeHairstyle,
  normalizeRosterDepartments,
  type AgencySettings,
  type Board,
  type Model,
  type Package,
  type PackageVote,
  type RosterDepartment,
} from './types';
import { decorate } from './lookalike';
import { SEED_MODELS } from './seedData';

const SEED_BY_ID = new Map(SEED_MODELS.map((m) => [m.id, m]));
const SEED_ETHNICITY_BY_ID = new Map(
  SEED_MODELS.map((m) => [m.id, m.ethnicity ?? '']),
);
const VALID_HAIR_SET = new Set<string>(HAIR_COLORS);
const VALID_EYE_SET = new Set<string>(EYE_COLORS);
const VALID_HAIRSTYLE_SET = new Set<string>(HAIRSTYLES);

const EMPTY_TRAITS: Model['traits'] = {
  tattoos: false,
  piercings: false,
  scars: false,
  freckles: false,
  teeth: false,
  sport: false,
};

function modelToRaw(m: Model): RawModel {
  return {
    id: m.id,
    slug: m.slug,
    name: m.name,
    division: m.division,
    departments: normalizeRosterDepartments(m.departments),
    status: m.status,
    status_note: m.statusNote,
    city: m.city,
    mother_agency: m.motherAgency,
    height_cm: m.heightCm,
    bust: m.bust,
    waist: m.waist,
    hips: m.hips,
    shoe: m.shoe,
    eyes: m.eyes,
    hair: m.hair,
    tags: m.tags,
    description: m.description,
    cover: m.cover,
    photos: m.photos,
    polaroids: m.polaroids,
    polaroid_categories: m.polaroidCategories,
    video_url: m.videoUrl,
    instagram: m.instagram,
    instagram_followers: m.instagramFollowers,
    tiktok: m.tiktok,
    tiktok_followers: m.tiktokFollowers,
    youtube_url: m.youtubeUrl,
    website_url: m.websiteUrl,
    models_com_url: m.modelsComUrl,
    social_notes: m.socialNotes,
    passport_expiry: m.passportExpiry,
    visa_expiry: m.visaExpiry,
    sizes: m.sizes,
    castings: m.castings,
    options: m.options,
    booker: m.booker,
    booker_id: m.bookerId,
    booker_name: m.bookerName ?? m.booker,
    weight_kg: m.weightKg,
    cup: m.cup,
    hairstyle: m.hairstyle,
    traits: m.traits,
    email: m.email,
    phone: m.phone,
    whatsapp: m.whatsapp,
    address: m.address,
    first_name: m.firstName,
    last_name: m.lastName,
    stage_name: m.stageName,
    birth_place: m.birthPlace,
    nationality: m.nationality,
    birth_date: m.birthDate,
    ethnicity: m.ethnicity,
    skin_tone: m.skinTone,
    tattoos_desc: m.tattoosDesc,
    teeth_desc: m.teethDesc,
    sport_desc: m.sportDesc,
    languages: m.languages,
    skills: m.skills,
    videos: m.videos,
    tax_bank: m.taxBank,
    mother_agency_details: m.motherAgencyDetails,
    representations: m.representations,
    documents_list: m.documentsList,
    notes: m.notes,
    custom_book_labels: m.customBookLabels,
    last_updated: m.lastUpdated,
  };
}

function rawToModel(r: RawModel, i: number): Model {
  const seed = SEED_BY_ID.get(r.id);
  const rawDivisionStr = String(r.division ?? '');
  const seedBoard: Board = seed && isValidBoard(seed.division) ? seed.division : 'Women';
  const resolvedBoard: Board = isValidBoard(rawDivisionStr)
    ? rawDivisionStr
    : seed
      ? seedBoard
      : 'Women';
  const rawDepts = normalizeRosterDepartments(r.departments);
  let resolvedDepartments: RosterDepartment[] = rawDepts;
  if (resolvedDepartments.length === 0) {
    if (rawDivisionStr === 'New Faces') {
      resolvedDepartments = ['New Faces'];
    } else if (rawDivisionStr === 'Direct') {
      resolvedDepartments = ['Image'];
    } else if (seed && Array.isArray(seed.departments) && seed.departments.length > 0) {
      resolvedDepartments = normalizeRosterDepartments(seed.departments);
    } else if (seed) {
      resolvedDepartments = ['Main'];
    }
  }
  const cleanedTags = Array.isArray(r.tags)
    ? r.tags.filter((t) => t !== 'New Faces')
    : [];

  const rawBase = {
    ...r,
    division: resolvedBoard,
    departments: resolvedDepartments,
    statusNote: r.status_note ?? '',
    heightCm: typeof r.height_cm === 'number' ? r.height_cm : (seed ? 175 : 0),
    bust: typeof r.bust === 'number' ? r.bust : 0,
    waist: typeof r.waist === 'number' ? r.waist : 0,
    hips: typeof r.hips === 'number' ? r.hips : 0,
    shoe: r.shoe ?? '',
    motherAgency: r.mother_agency ?? '',
    videoUrl: r.video_url ?? '',
    passportExpiry: r.passport_expiry ?? null,
    visaExpiry: r.visa_expiry ?? null,
    photos: Array.isArray(r.photos) ? (r.photos as string[]) : [],
    polaroids: Array.isArray(r.polaroids) ? (r.polaroids as string[]) : [],
    polaroidCategories:
      r.polaroid_categories && typeof r.polaroid_categories === 'object'
        ? { ...r.polaroid_categories }
        : r.polaroidCategories && typeof r.polaroidCategories === 'object'
          ? { ...r.polaroidCategories }
          : {},
    sizes: (r.sizes as Model['sizes']) ?? (seed ? { it: '40', us: '4', uk: '8' } : { it: '', us: '', uk: '' }),
    castings: Array.isArray(r.castings) ? r.castings : [],
    options: Array.isArray(r.options) ? r.options : [],
    tags: cleanedTags,
    description: r.description ?? '',
    cover: r.cover ?? '',
    city: r.city ?? '',
  } as unknown as Model;

  const base = seed ? decorate(rawBase, i) : rawBase;
  const rawHair = r.hair ?? '';
  const rawEyes = r.eyes ?? '';
  const rawStyle = r.hairstyle ?? r.hair_length ?? '';
  const nextHair = seed
    ? (VALID_HAIR_SET.has(rawHair) ? rawHair : seed.hair ?? normalizeHairColor(rawHair))
    : rawHair;
  const nextEyes = seed
    ? (VALID_EYE_SET.has(rawEyes) ? rawEyes : seed.eyes ?? normalizeEyeColor(rawEyes))
    : rawEyes;
  const nextHairstyle = seed
    ? (VALID_HAIRSTYLE_SET.has(rawStyle)
        ? normalizeHairstyle(rawStyle)
        : seed.hairstyle
          ? normalizeHairstyle(seed.hairstyle)
          : normalizeHairstyle(rawStyle || base.hairstyle))
    : (rawStyle as Model['hairstyle']);

  const resolvedBooker =
    typeof r.booker === 'string'
      ? r.booker
      : typeof r.booker_name === 'string'
        ? r.booker_name
        : (seed ? base.booker : '');

  return {
    ...base,
    hair: nextHair,
    eyes: nextEyes,
    booker: resolvedBooker,
    bookerId: r.booker_id ?? r.bookerId ?? '',
    bookerName: r.booker_name ?? resolvedBooker,
    weightKg: typeof r.weight_kg === 'number' ? r.weight_kg : (seed ? base.weightKg : 0),
    cup: r.cup ?? (seed ? base.cup : ''),
    hairstyle: nextHairstyle,
    traits: (r.traits as Model['traits']) ?? (seed ? base.traits : { ...EMPTY_TRAITS }),
    email: r.email ?? '',
    phone: r.phone ?? '',
    whatsapp: r.whatsapp ?? '',
    address: r.address ?? '',
    firstName: r.first_name,
    lastName: r.last_name,
    stageName: r.stage_name,
    birthPlace: r.birth_place ?? '',
    nationality: r.nationality ?? '',
    birthDate: r.birth_date ?? '',
    ethnicity: r.ethnicity || (seed ? (SEED_ETHNICITY_BY_ID.get(r.id) || '') : ''),
    skinTone: r.skin_tone ?? '',
    tattoosDesc: r.tattoos_desc ?? '',
    teethDesc: r.teeth_desc ?? '',
    sportDesc: r.sport_desc ?? '',
    languages: Array.isArray(r.languages) ? r.languages : [],
    skills: Array.isArray(r.skills) ? r.skills : [],
    videos: Array.isArray(r.videos) ? r.videos : r.video_url ? [r.video_url] : [],
    taxBank: r.tax_bank,
    motherAgencyDetails: r.mother_agency_details,
    representations: Array.isArray(r.representations) ? r.representations : [],
    documentsList: Array.isArray(r.documents_list) ? r.documents_list : [],
    instagram: r.instagram ?? '',
    instagramFollowers: r.instagram_followers ?? '',
    tiktok: r.tiktok ?? '',
    tiktokFollowers: r.tiktok_followers ?? '',
    youtubeUrl: r.youtube_url ?? '',
    websiteUrl: r.website_url ?? '',
    modelsComUrl: r.models_com_url ?? '',
    socialNotes: r.social_notes ?? '',
    notes: r.notes ?? '',
    customBookLabels: r.custom_book_labels,
    lastUpdated: r.last_updated ?? (seed ? base.lastUpdated : new Date().toISOString().slice(0, 10)),
  };
}

const MODELS_STORAGE_KEY = 'maison_nova_local_db_v1_models';

function persistModelsList(nextModels: Model[]): void {
  try {
    localStorage.setItem(MODELS_STORAGE_KEY, JSON.stringify(nextModels.map(modelToRaw)));
  } catch {
    // Ignore storage quota errors
  }
}

export function useModels() {
  const [models, setModels] = useState<Model[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error: err } = await supabase.from('models').select('*').order('name');
      if (cancelled) return;
      if (err) {
        setError('Impossibile caricare le modelle dal database.');
        setLoading(false);
        return;
      }
      const rows = (data ?? []) as RawModel[];
      const mapped = rows.map((r, i) => rawToModel(r, i));
      const needsBackfill = rows.some(
        (r) =>
          !isValidBoard(r.division) ||
          (Array.isArray(r.tags) && r.tags.includes('New Faces')) ||
          (SEED_BY_ID.has(r.id) &&
            ((!Array.isArray(r.departments) || r.departments.length === 0) ||
              (!r.ethnicity && Boolean(SEED_ETHNICITY_BY_ID.get(r.id))) ||
              !VALID_HAIR_SET.has(r.hair ?? '') ||
              !VALID_EYE_SET.has(r.eyes ?? '') ||
              !VALID_HAIRSTYLE_SET.has(r.hairstyle ?? '') ||
              Boolean(r.hair_length))),
      );
      if (needsBackfill) {
        persistModelsList(mapped);
      }
      setModels(mapped);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const addModel = (model: Model) => {
    setModels((prev) => {
      const next = [model, ...prev];
      persistModelsList(next);
      return next;
    });
    if (isSupabaseConfigured) {
      try {
        void supabase.from('models').upsert(modelToRaw(model), { onConflict: 'id' });
      } catch {
        // Keep local persistence as authoritative fallback
      }
    }
  };

  const updateModel = (model: Model) => {
    setModels((prev) => {
      const next = prev.map((m) => (m.id === model.id ? model : m));
      persistModelsList(next);
      return next;
    });
    if (isSupabaseConfigured) {
      try {
        void supabase.from('models').upsert(modelToRaw(model), { onConflict: 'id' });
      } catch {
        // Keep local persistence as authoritative fallback
      }
    }
  };

  const deleteModel = (modelId: string) => {
    setModels((prev) => {
      const next = prev.filter((m) => m.id !== modelId);
      persistModelsList(next);
      return next;
    });
    if (isSupabaseConfigured) {
      try {
        void supabase.from('models').delete().eq('id', modelId);
      } catch {
        // Ignore if remote delete is unavailable
      }
    }
  };

  const replaceModels = (nextModels: Model[]) => {
    setModels(nextModels);
    persistModelsList(nextModels);
  };

  return { models, loading, error, addModel, updateModel, deleteModel, replaceModels };
}

interface RawModel {
  id: string;
  slug: string;
  name: string;
  division: string;
  departments?: RosterDepartment[];
  status: Model['status'];
  status_note: string;
  city: string;
  mother_agency: string;
  height_cm: number;
  bust: number;
  waist: number;
  hips: number;
  shoe: string;
  eyes: string;
  hair: string;
  tags: string[];
  description: string;
  cover: string;
  photos: unknown;
  polaroids: unknown;
  polaroid_categories?: Record<string, string>;
  polaroidCategories?: Record<string, string>;
  video_url: string;
  instagram: string;
  instagram_followers?: string;
  tiktok: string;
  tiktok_followers?: string;
  youtube_url?: string;
  website_url?: string;
  models_com_url?: string;
  social_notes?: string;
  passport_expiry: string | null;
  visa_expiry: string | null;
  sizes: unknown;
  castings?: Model['castings'];
  options?: Model['options'];
  booker?: string;
  booker_id?: string;
  bookerId?: string;
  booker_name?: string;
  weight_kg?: number;
  cup?: string;
  hairstyle?: string;
  hair_length?: string;
  traits?: Model['traits'];
  email?: string;
  phone?: string;
  whatsapp?: string;
  address?: string;
  first_name?: string;
  last_name?: string;
  stage_name?: string;
  birth_place?: string;
  nationality?: string;
  birth_date?: string;
  ethnicity?: string;
  skin_tone?: string;
  tattoos_desc?: string;
  teeth_desc?: string;
  sport_desc?: string;
  languages?: string[];
  skills?: string[];
  videos?: string[];
  tax_bank?: Model['taxBank'];
  mother_agency_details?: Model['motherAgencyDetails'];
  representations?: Model['representations'];
  documents_list?: Model['documentsList'];
  notes?: string;
  custom_book_labels?: { portfolio?: string; digitals?: string; video?: string };
  last_updated?: string;
}

const DEFAULT_AGENCY_SETTINGS: AgencySettings = {
  name: SEED_AGENCY_SETTINGS.name,
  city: SEED_AGENCY_SETTINGS.city,
  logoText: SEED_AGENCY_SETTINGS.logo_text,
  logoUrl: undefined,
  logoNegativeUrl: undefined,
  accentColor: SEED_AGENCY_SETTINGS.accent_color,
  website: SEED_AGENCY_SETTINGS.website,
  email: SEED_AGENCY_SETTINGS.email,
  phone: SEED_AGENCY_SETTINGS.phone,
  legalName: SEED_AGENCY_SETTINGS.legalName,
  vatNumber: SEED_AGENCY_SETTINGS.vatNumber,
  taxCode: SEED_AGENCY_SETTINGS.taxCode,
  legalAddress: SEED_AGENCY_SETTINGS.legalAddress,
  postalCode: SEED_AGENCY_SETTINGS.postalCode,
  country: SEED_AGENCY_SETTINGS.country,
  sdiCode: SEED_AGENCY_SETTINGS.sdiCode,
  pec: SEED_AGENCY_SETTINGS.pec,
  bankName: SEED_AGENCY_SETTINGS.bankName,
  accountHolder: SEED_AGENCY_SETTINGS.accountHolder,
  iban: SEED_AGENCY_SETTINGS.iban,
  bic: SEED_AGENCY_SETTINGS.bic,
  emailSignature: SEED_AGENCY_SETTINGS.emailSignature,
};

function mergeAgencySettings(raw?: Record<string, any> | null): AgencySettings {
  if (!raw) return { ...DEFAULT_AGENCY_SETTINGS };
  return {
    ...DEFAULT_AGENCY_SETTINGS,
    ...raw,
    name: raw.name ?? DEFAULT_AGENCY_SETTINGS.name,
    city: raw.city ?? DEFAULT_AGENCY_SETTINGS.city,
    logoText: raw.logoText ?? raw.logo_text ?? DEFAULT_AGENCY_SETTINGS.logoText,
    logoUrl: (raw.logoUrl ?? raw.logo_url) || undefined,
    logoNegativeUrl: (raw.logoNegativeUrl ?? raw.logo_negative_url) || undefined,
    publicAppUrl: (raw.publicAppUrl ?? raw.public_app_url) || undefined,
    accentColor: raw.accentColor ?? raw.accent_color ?? DEFAULT_AGENCY_SETTINGS.accentColor,
  };
}

function readLocalAgencyProfile(): AgencySettings | null {
  try {
    const raw = localStorage.getItem(AGENCY_PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return mergeAgencySettings(parsed);
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

function writeLocalAgencyProfile(settings: AgencySettings): void {
  try {
    localStorage.setItem(AGENCY_PROFILE_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore quota errors
  }
}

export function useAgencySettings() {
  const [settings, setSettings] = useState<AgencySettings>(
    () => readLocalAgencyProfile() ?? { ...DEFAULT_AGENCY_SETTINGS },
  );
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const localProfile = readLocalAgencyProfile();
      if (localProfile) {
        if (!cancelled) {
          setSettings(localProfile);
          setLoading(false);
        }
        return;
      }
      const { data } = await supabase.from('agency_settings').select('*').eq('id', 1).maybeSingle();
      if (!cancelled && data) {
        const merged = mergeAgencySettings(data);
        setSettings(merged);
        writeLocalAgencyProfile(merged);
      }
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const save = async (next: AgencySettings) => {
    const cleaned: AgencySettings = {
      ...next,
      name: next.name.trim() || DEFAULT_AGENCY_SETTINGS.name,
      city: next.city.trim(),
      logoText: (next.logoText || next.name || DEFAULT_AGENCY_SETTINGS.logoText).trim(),
      logoUrl: next.logoUrl || undefined,
      logoNegativeUrl: next.logoNegativeUrl || undefined,
      publicAppUrl: next.publicAppUrl?.trim() || undefined,
      accentColor: next.accentColor || '#111111',
    };
    setSettings(cleaned);
    writeLocalAgencyProfile(cleaned);
    await supabase.from('agency_settings').upsert({
      ...cleaned,
      id: 1,
      logo_text: cleaned.logoText,
      logoUrl: cleaned.logoUrl ?? null,
      logo_url: cleaned.logoUrl ?? null,
      logoNegativeUrl: cleaned.logoNegativeUrl ?? null,
      logo_negative_url: cleaned.logoNegativeUrl ?? null,
      publicAppUrl: cleaned.publicAppUrl ?? null,
      public_app_url: cleaned.publicAppUrl ?? null,
      accent_color: cleaned.accentColor,
      updated_at: new Date().toISOString(),
    });
  };

  return { settings, save, loading };
}

export async function fetchPackages(): Promise<Package[]> {
  const { data, error } = await supabase.from('packages').select('*').order('created_at', { ascending: false });
  if (error) return [];
  return (data ?? []).map((r: any) => ({
    id: r.id,
    title: r.title,
    clientNote: r.client_note,
    modelIds: (r.model_ids as string[]) ?? [],
    createdAt: r.created_at,
  }));
}

export async function createPackage(p: Omit<Package, 'id' | 'createdAt'>): Promise<Package | null> {
  const { data, error } = await supabase
    .from('packages')
    .insert({ title: p.title, client_note: p.clientNote, model_ids: p.modelIds })
    .select()
    .maybeSingle();
  if (error || !data) return null;
  return {
    id: data.id,
    title: data.title,
    clientNote: data.client_note,
    modelIds: (data.model_ids as string[]) ?? [],
    createdAt: data.created_at,
  };
}

export async function fetchVotes(packageId: string): Promise<PackageVote[]> {
  const { data, error } = await supabase.from('package_votes').select('*').eq('package_id', packageId);
  if (error) return [];
  return (data ?? []).map((r: any) => ({
    id: r.id,
    packageId: r.package_id,
    modelId: r.model_id,
    verdict: r.verdict,
    note: r.note,
  }));
}

export async function upsertVote(packageId: string, modelId: string, verdict: string, note: string): Promise<void> {
  await supabase
    .from('package_votes')
    .upsert(
      { package_id: packageId, model_id: modelId, verdict, note },
      { onConflict: 'package_id,model_id' },
    );
}

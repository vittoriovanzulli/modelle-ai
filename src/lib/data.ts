import { useEffect, useState } from 'react';
import { supabase } from './supabase';
import type { AgencySettings, Model, Package, PackageVote } from './types';
import { buildCastings, buildOptions } from './mock';
import { decorate } from './lookalike';
import { SEED_MODELS } from './seedData';

const SEED_ETHNICITY_BY_ID = new Map(
  SEED_MODELS.map((m) => [m.id, m.ethnicity ?? '']),
);

function modelToRaw(m: Model): RawModel {
  return {
    id: m.id,
    slug: m.slug,
    name: m.name,
    division: m.division,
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
    video_url: m.videoUrl,
    instagram: m.instagram,
    tiktok: m.tiktok,
    passport_expiry: m.passportExpiry,
    visa_expiry: m.visaExpiry,
    sizes: m.sizes,
    booker: m.booker,
    weight_kg: m.weightKg,
    cup: m.cup,
    hair_length: m.hairLength,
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
  const base = decorate(
    {
      ...r,
      statusNote: r.status_note ?? '',
      heightCm: r.height_cm ?? 175,
      motherAgency: r.mother_agency ?? '',
      videoUrl: r.video_url ?? '',
      passportExpiry: r.passport_expiry ?? null,
      visaExpiry: r.visa_expiry ?? null,
      photos: Array.isArray(r.photos) ? (r.photos as string[]) : [],
      polaroids: Array.isArray(r.polaroids) ? (r.polaroids as string[]) : [],
      sizes: (r.sizes as Model['sizes']) ?? { it: '40', us: '4', uk: '8' },
      castings: buildCastings(r as unknown as Model),
      options: buildOptions(r as unknown as Model),
    } as unknown as Model,
    i,
  );
  return {
    ...base,
    booker: r.booker ?? base.booker,
    weightKg: typeof r.weight_kg === 'number' ? r.weight_kg : base.weightKg,
    cup: r.cup ?? base.cup,
    hairLength: (r.hair_length as Model['hairLength']) ?? base.hairLength,
    traits: (r.traits as Model['traits']) ?? base.traits,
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
    ethnicity: r.ethnicity || SEED_ETHNICITY_BY_ID.get(r.id) || '',
    skinTone: r.skin_tone ?? '',
    tattoosDesc: r.tattoos_desc ?? '',
    teethDesc: r.teeth_desc ?? '',
    sportDesc: r.sport_desc ?? '',
    languages: Array.isArray(r.languages) ? r.languages : undefined,
    skills: Array.isArray(r.skills) ? r.skills : undefined,
    videos: Array.isArray(r.videos) ? r.videos : r.video_url ? [r.video_url] : undefined,
    taxBank: r.tax_bank,
    motherAgencyDetails: r.mother_agency_details,
    representations: Array.isArray(r.representations) ? r.representations : undefined,
    documentsList: Array.isArray(r.documents_list) ? r.documents_list : undefined,
    notes: r.notes ?? '',
    customBookLabels: r.custom_book_labels,
    lastUpdated: r.last_updated ?? base.lastUpdated,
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
        (r) => !r.ethnicity && Boolean(SEED_ETHNICITY_BY_ID.get(r.id)),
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
  };

  const updateModel = (model: Model) => {
    setModels((prev) => {
      const next = prev.map((m) => (m.id === model.id ? model : m));
      persistModelsList(next);
      return next;
    });
  };

  const deleteModel = (modelId: string) => {
    setModels((prev) => {
      const next = prev.filter((m) => m.id !== modelId);
      persistModelsList(next);
      return next;
    });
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
  division: Model['division'];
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
  video_url: string;
  instagram: string;
  tiktok: string;
  passport_expiry: string | null;
  visa_expiry: string | null;
  sizes: unknown;
  booker?: string;
  weight_kg?: number;
  cup?: string;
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

export function useAgencySettings() {
  const [settings, setSettings] = useState<AgencySettings>({
    name: 'MAISON NOVA Management',
    city: 'Milano',
    logoText: 'NOVA',
    logoUrl: undefined,
    accentColor: '#111111',
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase.from('agency_settings').select('*').eq('id', 1).maybeSingle();
      if (!cancelled && data) {
        setSettings({
          name: data.name,
          city: data.city,
          logoText: data.logo_text,
          logoUrl: data.logo_url || undefined,
          accentColor: data.accent_color,
        });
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
      logoUrl: next.logoUrl || undefined,
    };
    setSettings(cleaned);
    await supabase.from('agency_settings').upsert({
      id: 1,
      name: cleaned.name,
      city: cleaned.city,
      logoText: cleaned.logoText,
      logo_text: cleaned.logoText,
      logoUrl: cleaned.logoUrl ?? null,
      logo_url: cleaned.logoUrl ?? null,
      accentColor: cleaned.accentColor,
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

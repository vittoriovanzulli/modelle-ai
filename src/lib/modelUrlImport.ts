import { convertClothingSize } from './sizeCharts';
import type { Board, Hairstyle, Model, RosterDepartment } from './types';

export interface ExtractedModelProfile {
  accessible: boolean;
  fullName: string;
  firstName: string;
  lastName: string;
  city: string;
  nationality: string;
  description: string;
  heightCm: number;
  bust: number;
  waist: number;
  hips: number;
  sizeEu: string;
  shoeEu: string;
  cup: string;
  eyes: string;
  hair: string;
  hairstyle: string;
  ethnicity: string;
  instagram: string;
  modelsComUrl: string;
  websiteUrl: string;
  portfolioImages: string[];
  digitalImages: string[];
  board: Board;
  department: RosterDepartment;
  sourceUrl: string;
}

export interface ImportModelUrlResponse {
  source: 'gemini';
  modelUsed: string;
  fetchMode: 'html+gemini' | 'gemini_tools' | 'pasted_content';
  directFetchBlocked: boolean;
  profile: ExtractedModelProfile;
  citations: Array<{ url: string; title?: string }>;
}

export async function importModelFromUrl(params: {
  url?: string;
  rawContent?: string;
  board: Board;
  department: RosterDepartment;
  lang: 'it' | 'en';
}): Promise<ImportModelUrlResponse> {
  const res = await fetch('/api/gemini/import-model-url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = (await res.json().catch(() => ({}))) as Partial<ImportModelUrlResponse> & {
    error?: string;
    code?: string;
    suggestPasteFallback?: boolean;
  };
  if (!res.ok || !data.profile) {
    const err = new Error(
      data.error ||
        (params.lang === 'en'
          ? 'Unable to extract model data from this URL.'
          : 'Impossibile estrarre i dati della modella da questo URL.'),
    ) as Error & { suggestPasteFallback?: boolean; code?: string };
    err.suggestPasteFallback = Boolean(data.suggestPasteFallback);
    err.code = data.code;
    throw err;
  }
  return data as ImportModelUrlResponse;
}

export function normalizeInstagramHandleOrUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  const clean = trimmed.replace(/^@/, '').replace(/\/+$/, '');
  return clean ? `https://www.instagram.com/${clean}/` : '';
}

export function buildDraftFromImportedProfile(
  profile: ExtractedModelProfile,
  selectedPortfolio: string[],
  selectedDigitals: string[],
): Partial<Model> {
  const cleanFirst = profile.firstName.trim();
  const cleanLast = profile.lastName.trim();
  const fullName = profile.fullName.trim() || `${cleanFirst} ${cleanLast}`.trim();
  const parts = fullName.split(/\s+/).filter(Boolean);
  const firstName = cleanFirst || parts[0] || '';
  const lastName = cleanLast || parts.slice(1).join(' ') || '';

  const cover = selectedPortfolio[0] || selectedDigitals[0] || '';
  const conv = profile.sizeEu ? convertClothingSize(profile.sizeEu, profile.board) : null;

  return {
    name: fullName,
    firstName,
    lastName,
    division: profile.board,
    departments: [profile.department],
    city: profile.city || '',
    nationality: profile.nationality || '',
    description: profile.description || '',
    heightCm: profile.heightCm || 0,
    bust: profile.bust || 0,
    waist: profile.waist || 0,
    hips: profile.hips || 0,
    shoe: profile.shoeEu || '',
    cup: profile.cup || '',
    sizes: {
      it: conv?.eu ?? profile.sizeEu ?? '',
      us: conv?.us ?? '',
      uk: conv?.uk ?? '',
    },
    eyes: profile.eyes || '',
    hair: profile.hair || '',
    hairstyle: (profile.hairstyle || '') as Hairstyle,
    ethnicity: profile.ethnicity || '',
    instagram: normalizeInstagramHandleOrUrl(profile.instagram),
    websiteUrl: profile.websiteUrl || profile.sourceUrl || '',
    modelsComUrl: profile.modelsComUrl || '',
    cover,
    photos: selectedPortfolio,
    polaroids: selectedDigitals,
  };
}

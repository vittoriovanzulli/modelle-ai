import type { Model } from './types';

export type EventType = 'job' | 'option' | 'casting' | 'external' | 'travel' | 'accommodation' | 'fitting' | 'booked-out';

export interface CalendarEvent {
  id: string;
  date: string; // yyyy-mm-dd
  type: EventType;
  title: string;
  client: string;
  project: string;
  city: string;
  startTime?: string;
  endTime?: string;
  statusLabel?: string;
  optionRank?: 1 | 2 | 3 | 4;
  options?: string[];
  notes?: string;
}

export const EVENT_META: Record<EventType, { label: string; chip: string }> = {
  job: { label: 'Job', chip: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  option: { label: 'Option', chip: 'bg-amber-50 text-amber-700 border-amber-200' },
  casting: { label: 'Casting', chip: 'bg-sky-50 text-sky-700 border-sky-200' },
  external: { label: 'Direct Job', chip: 'bg-violet-50 text-violet-700 border-violet-200' },
  travel: { label: 'Travel', chip: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  accommodation: { label: 'Accommodation', chip: 'bg-teal-50 text-teal-700 border-teal-200' },
  fitting: { label: 'Fitting', chip: 'bg-rose-50 text-rose-700 border-rose-200' },
  'booked-out': { label: 'Booked Out', chip: 'bg-red-50 text-red-600 border-red-200' },
};

export interface ChecklistItem {
  id: string;
  label: string;
  done: boolean;
  urgent: boolean;
}

export interface TodoTask {
  id: string;
  label: string;
  dueDate: string;
  visibility: 'personal' | 'team';
  done: boolean;
}

export function makeChecklist(): ChecklistItem[] {
  return [];
}

export function makeTodos(): TodoTask[] {
  return [];
}

export function makeEvents(_model: Model): CalendarEvent[] {
  return [];
}

export interface MediaItem {
  id: string;
  url: string;
  kind: 'photo' | 'video';
  section: 'portfolio' | 'digitals';
  polaroidCategory?: string;
  shotDate: string;
  uploadedBy: string;
  rating: number;
}

export function makeMedia(model: Model): MediaItem[] {
  const photos: MediaItem[] = (model.photos ?? []).map((url, i) => ({
    id: `p${i}`,
    url,
    kind: 'photo',
    section: 'portfolio',
    shotDate: '',
    uploadedBy: '',
    rating: 0,
  }));
  const digitals: MediaItem[] = (model.polaroids ?? []).map((url, i) => ({
    id: `d${i}`,
    url,
    kind: 'photo',
    section: 'digitals',
    polaroidCategory: model.polaroidCategories?.[url]?.trim() || 'Polas Standard',
    shotDate: '',
    uploadedBy: '',
    rating: 0,
  }));
  const videoUrls =
    Array.isArray(model.videos) && model.videos.length > 0
      ? model.videos.filter(Boolean)
      : model.videoUrl
        ? [model.videoUrl]
        : [];
  const videos: MediaItem[] = videoUrls.map((url, i) => ({
    id: `v${i}`,
    url,
    kind: 'video',
    section: 'portfolio',
    shotDate: '',
    uploadedBy: '',
    rating: 0,
  }));
  return [...photos, ...digitals, ...videos];
}

export interface Book {
  id: string;
  name: string;
  isPublic: boolean;
  photoIds: string[];
}

export function makeBooks(): Book[] {
  return [];
}

export interface LocationPeriod {
  id: string;
  city: string;
  from: string;
  to: string | null;
  kind: 'current' | 'upcoming' | 'past';
}

export function makeLocations(_model: Model): LocationPeriod[] {
  return [];
}

export interface AgencyRep {
  id: string;
  name: string;
  role: 'mother' | 'placement';
  contractFrom: string;
  contractTo: string;
  contact: string;
}

export function makeAgencies(_model: Model): AgencyRep[] {
  return [];
}

export interface PhysicalDetails {
  hairstyle: string;
  teeth: string;
  skin: string;
  piercings: string;
  tattoos: string;
  scars: string;
  sports: string;
}

export function makePhysical(): PhysicalDetails {
  return {
    hairstyle: '',
    teeth: '',
    skin: '',
    piercings: '',
    tattoos: '',
    scars: '',
    sports: '',
  };
}

export interface LegalDoc {
  id: string;
  type: string;
  number: string;
  country: string;
  expiry: string | null;
}

export function makeDocs(_model: Model): LegalDoc[] {
  return [];
}

export interface Contact {
  id: string;
  kind: 'personale' | 'estero' | 'emergenza' | 'agente';
  name: string;
  detail: string;
  phone: string;
  email: string;
}

export function makeContacts(): Contact[] {
  return [];
}

export interface BillingProfile {
  id: string;
  label: string;
  country: string;
  vat: string;
  address: string;
  terms: 'NET 30' | 'NET 60';
}

export function makeBilling(): BillingProfile[] {
  return [];
}

export type StatementType = 'work-day' | 'commission' | 'expense';

export interface StatementRow {
  id: string;
  date: string;
  type: StatementType;
  client: string;
  project: string;
  gross: number;
  commission: number;
  net: number;
  clientPaid: boolean;
  modelPaid: boolean;
}

export function makeStatement(): StatementRow[] {
  return [];
}

export function fmtEuro(n: number): string {
  return new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(n);
}

export function daysUntil(date: string | null): number | null {
  if (!date) return null;
  return Math.round((new Date(date).getTime() - Date.now()) / 86400000);
}

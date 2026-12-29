import { getPublicAppBaseUrl, type AgencySettings } from './types';
import { findClientInCrm, type ClientBrand, type ContactPerson } from './contactsTypes';
import { getDateRange, type BookingEvent, type BookingProject } from './bookingTypes';

export type PackageStatus = 'draft' | 'sent' | 'active' | 'expired' | 'archived';
export type PackageBucket = 'draft' | 'sent' | 'archived';
export type ClientFeedbackState = 'none' | 'shortlist' | 'request_option';

export const DEFAULT_PACKAGE_ROLES = ['MODELS', 'ACTRESS', 'INFLUENCERS', 'NEW FACES'] as const;

export interface PackageModelBooks {
  portfolio: boolean;
  digitals: boolean;
  video: boolean;
}

export interface PackageModelItem {
  modelId: string;
  role: string;
  books: PackageModelBooks;
  selectedPhotos: string[];
  selectedPolasCategories?: string[];
  note: string;
  aiMicroNote?: string;
}

export interface RecipientModelViewStats {
  portfolioOpens: number;
  digitalsOpens: number;
  videoOpens: number;
}

export interface PackageRecipient {
  id: string;
  name: string;
  email: string;
  company: string;
  token: string;
  status: 'not_visited' | 'visited';
  lastVisitedAt: string | null;
  openCount: number;
  modelViews: Record<string, RecipientModelViewStats>;
}

export interface ClientFeedback {
  recipientId: string;
  modelId: string;
  state: ClientFeedbackState;
  comment: string;
  updatedAt: string;
}

export interface CuratedPackage {
  id: string;
  title: string;
  client: string;
  projectId?: string;
  status: PackageStatus;
  expiresAt: string; // YYYY-MM-DD
  /** Data inizio lavoro / shooting di riferimento per il calcolo disponibilità */
  shootStartDate?: string; // YYYY-MM-DD
  /** Data fine lavoro / shooting di riferimento (opzionale; uguale a start se singolo giorno) */
  shootEndDate?: string; // YYYY-MM-DD
  /** Mostra i badge di disponibilità anonimizzati nel Client Portal (default: true) */
  showAvailabilityToClient?: boolean;
  booker: string;
  emailSubject: string;
  emailBody: string;
  items: PackageModelItem[];
  recipients: PackageRecipient[];
  feedbacks: ClientFeedback[];
  showSocialLinks?: boolean;
  /** Token diretto generato quando il booker sceglie di copiare il link per una mail esterna */
  shareToken?: string;
  /** Modalità scelta alla creazione: copia link esterno o invio email dal gestionale */
  shareMode?: 'link' | 'email';
  /** Timestamp dell'ultimo invio email registrato dal gestionale */
  lastSentAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DirectoryContact {
  name: string;
  email: string;
  company: string;
}

export const CONTACT_DIRECTORY: DirectoryContact[] = [
  { name: 'Lucia Ferri', email: 'casting@prada.com', company: 'Prada' },
  { name: 'Marco De Luca', email: 'show.production@prada.com', company: 'Prada' },
  { name: 'Claire Beaumont', email: 'talent@dior.com', company: 'Dior' },
  { name: 'Antoine Girard', email: 'artbuying@dior.com', company: 'Dior' },
  { name: 'Chiara Morelli', email: 'casting@vogue.it', company: 'Vogue Italia' },
  { name: 'Beatrice Conti', email: 'showroom@maxmara.it', company: 'Max Mara' },
  { name: 'Lorenzo Neri', email: 'lookbook@ferragamo.com', company: 'Ferragamo' },
  { name: 'Elena Rossi', email: 'casting@armani.com', company: 'Armani' },
  { name: 'Sofia Marchetti', email: 'talent@bottegaveneta.com', company: 'Bottega Veneta' },
];

export const PACKAGE_STATUS_LABELS: Record<PackageStatus, string> = {
  draft: 'Bozza',
  sent: 'Inviato',
  active: 'Attivo',
  expired: 'Scaduto',
  archived: 'Archiviato',
};

export const PACKAGE_STATUS_STYLES: Record<PackageStatus, string> = {
  draft: 'bg-neutral-100 text-neutral-700 border-neutral-200',
  sent: 'bg-sky-50 text-sky-800 border-sky-200',
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  expired: 'bg-red-50 text-red-700 border-red-200',
  archived: 'bg-stone-100 text-stone-600 border-stone-200',
};

export const PACKAGE_BUCKET_LABELS: Record<PackageBucket, string> = {
  draft: 'Bozze',
  sent: 'Inviati',
  archived: 'Archiviati',
};

export function isPackageExpired(expiresAt: string): boolean {
  if (!expiresAt) return false;
  const todayIso = new Date().toISOString().slice(0, 10);
  return expiresAt.slice(0, 10) < todayIso;
}

export function getPackageBucket(pkg: Pick<CuratedPackage, 'status' | 'expiresAt'>): PackageBucket {
  if (pkg.status === 'archived' || pkg.status === 'expired') return 'archived';
  if (pkg.status === 'draft') return 'draft';
  if (isPackageExpired(pkg.expiresAt)) return 'archived';
  return 'sent';
}

export function buildArchiveTogglePatch(pkg: CuratedPackage): Partial<CuratedPackage> {
  const bucket = getPackageBucket(pkg);
  const now = new Date().toISOString();
  if (bucket === 'archived') {
    const nextExpiry = isPackageExpired(pkg.expiresAt)
      ? new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)
      : pkg.expiresAt;
    return { status: 'draft', expiresAt: nextExpiry, updatedAt: now };
  }
  return { status: 'archived', updatedAt: now };
}

export function createTrackingToken(): string {
  return `trk_${Math.random().toString(36).slice(2, 10)}`;
}

export function buildPackageShareUrl(
  pkg: Pick<CuratedPackage, 'id' | 'shareToken' | 'recipients'>,
  explicitToken?: string,
  settings?: Pick<AgencySettings, 'publicAppUrl'> | null,
): string {
  const token = explicitToken ?? pkg.recipients[0]?.token ?? pkg.shareToken;
  const base = getPublicAppBaseUrl(settings);
  return `${base}#/package/${encodeURIComponent(pkg.id)}${token ? `?t=${encodeURIComponent(token)}` : ''}`;
}

export function buildPackageMailtoUrl(params: {
  emails: string[];
  subject: string;
  body: string;
  url: string;
}): string {
  const to = params.emails.map((e) => e.trim()).filter(Boolean).join(',');
  const fullBody = params.body.includes(params.url)
    ? params.body
    : `${params.body.trim()}\n\nLink riservato al package:\n${params.url}`;
  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(params.subject)}&body=${encodeURIComponent(fullBody)}`;
}

export interface SuggestedProjectEmail {
  email: string;
  name: string;
  source: 'project' | 'client' | 'contact';
}

/**
 * Raccoglie tutte le email associate a un progetto (destinatari salvati sul progetto,
 * referenti CRM collegati al cliente e email aziendale del cliente), senza duplicati.
 */
export function collectSuggestedProjectEmails(
  project?: BookingProject | null,
  clients: ClientBrand[] = [],
  contacts: ContactPerson[] = [],
): SuggestedProjectEmail[] {
  if (!project) return [];
  const result: SuggestedProjectEmail[] = [];
  const seen = new Set<string>();

  const push = (email: string | undefined, name: string, source: SuggestedProjectEmail['source']) => {
    const clean = (email ?? '').trim();
    if (!clean || !clean.includes('@')) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    result.push({ email: clean, name: name.trim() || clean.split('@')[0], source });
  };

  for (const em of project.recipients ?? []) {
    push(em, em.split('@')[0].replace(/[._-]+/g, ' '), 'project');
  }

  const matchedClient = findClientInCrm(clients, {
    clientId: project.billingClientId,
    clientName: project.client,
  });

  if (matchedClient) {
    const linkedContacts = contacts
      .filter((c) => c.clientId === matchedClient.id)
      .sort((a, b) => Number(Boolean(b.isPrimary)) - Number(Boolean(a.isPrimary)));
    for (const ct of linkedContacts) {
      push(ct.email, ct.name, 'contact');
    }
    push(matchedClient.email, matchedClient.name, 'client');
  }

  return result;
}

export type PackageAvailabilityStatus = 'available' | 'optioned' | 'booked';

export interface PackageAvailabilityDay {
  date: string; // YYYY-MM-DD
  shortLabel: string; // es. "15 Gen"
  weekday: string; // es. "Gio"
  status: PackageAvailabilityStatus;
}

export interface PackageModelAvailability {
  overall: PackageAvailabilityStatus;
  days: PackageAvailabilityDay[];
  isMixed: boolean;
  /** Es. "15 Gen: Disponibile • 16 Gen: Opzionata" */
  breakdownText: string;
}

export const PACKAGE_AVAILABILITY_META: Record<
  PackageAvailabilityStatus,
  {
    label: string;
    shortLabel: string;
    enLabel: string;
    symbol: string;
    badgeClass: string;
    dotClass: string;
    dayCardClass: string;
    hintText: string;
  }
> = {
  available: {
    label: 'Disponibile',
    shortLabel: 'Disponibile',
    enLabel: 'Available',
    symbol: '✓',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dotClass: 'bg-emerald-500',
    dayCardClass: 'bg-emerald-50/75 border-emerald-200 text-emerald-900',
    hintText: 'Nessun impegno sovrapposto in queste date: confermabile direttamente.',
  },
  optioned: {
    label: 'Opzionata',
    shortLabel: 'Opzionata',
    enLabel: 'On Option',
    symbol: '⏳',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    dotClass: 'bg-amber-500',
    dayCardClass: 'bg-amber-50/80 border-amber-200 text-amber-900',
    hintText: 'È già presente un’opzione in corso su una o più date: puoi richiedere una 2ª opzione.',
  },
  booked: {
    label: 'Non Disponibile',
    shortLabel: 'Non Disponibile',
    enLabel: 'Booked',
    symbol: '✕',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
    dotClass: 'bg-rose-500',
    dayCardClass: 'bg-rose-50/80 border-rose-200 text-rose-900',
    hintText: 'La modella ha un impegno confermato su una o più date richieste.',
  },
};

const IT_MONTHS_SHORT = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'];
const IT_WEEKDAYS_SHORT = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];

export function formatShortItalianDay(iso: string): string {
  if (!iso || iso.length < 10) return iso;
  const dt = new Date(`${iso.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return iso;
  return `${dt.getDate()} ${IT_MONTHS_SHORT[dt.getMonth()]}`;
}

export function formatItalianWeekday(iso: string): string {
  if (!iso || iso.length < 10) return '';
  const dt = new Date(`${iso.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return '';
  return IT_WEEKDAYS_SHORT[dt.getDay()];
}

export function formatPackageDateRangeLabel(startDate?: string, endDate?: string): string {
  const start = (startDate ?? '').trim().slice(0, 10);
  if (!start) return '';
  const rawEnd = (endDate ?? '').trim().slice(0, 10);
  const end = rawEnd && rawEnd >= start ? rawEnd : start;
  const startDt = new Date(`${start}T00:00:00`);
  const endDt = new Date(`${end}T00:00:00`);
  if (Number.isNaN(startDt.getTime())) return start;
  if (end === start || Number.isNaN(endDt.getTime())) {
    return `${formatShortItalianDay(start)} ${startDt.getFullYear()}`;
  }
  const sameYear = startDt.getFullYear() === endDt.getFullYear();
  if (sameYear) {
    return `${formatShortItalianDay(start)} – ${formatShortItalianDay(end)} ${endDt.getFullYear()}`;
  }
  return `${formatShortItalianDay(start)} ${startDt.getFullYear()} – ${formatShortItalianDay(end)} ${endDt.getFullYear()}`;
}

/**
 * Estrae l'intervallo date min/max dagli eventi non cancellati associati a un progetto.
 */
export function getProjectDateRangeFromEvents(
  projectId: string | undefined,
  events: BookingEvent[],
): { startDate: string; endDate: string } | null {
  if (!projectId) return null;
  let minStart = '';
  let maxEnd = '';
  for (const ev of events) {
    if (ev.canceled || ev.projectId !== projectId) continue;
    const s = (ev.startDate || '').slice(0, 10);
    const e = (ev.endDate || ev.startDate || '').slice(0, 10);
    if (!s) continue;
    if (!minStart || s < minStart) minStart = s;
    if (!maxEnd || e > maxEnd) maxEnd = e;
  }
  if (!minStart) return null;
  return { startDate: minStart, endDate: maxEnd >= minStart ? maxEnd : minStart };
}

/**
 * Restituisce l'elenco ordinato delle date ISO coperte dal package (max 31 giorni).
 */
export function getPackageShootDates(
  pkg: Pick<CuratedPackage, 'shootStartDate' | 'shootEndDate'>,
): string[] {
  const start = (pkg.shootStartDate ?? '').trim().slice(0, 10);
  if (!start) return [];
  const rawEnd = (pkg.shootEndDate ?? '').trim().slice(0, 10);
  const end = rawEnd && rawEnd >= start ? rawEnd : start;
  return getDateRange(start, end).slice(0, 31);
}

/**
 * Calcola la disponibilità anonimizzata di una modella sulle date di riferimento del package,
 * escludendo rigorosamente gli eventi cancellati e il progetto corrente (pkg.projectId).
 * Non espone MAI nomi di altri clienti, titoli evento o note interne.
 */
export function computePackageModelAvailability(
  modelId: string,
  pkg: Pick<CuratedPackage, 'projectId' | 'shootStartDate' | 'shootEndDate'>,
  bookingEvents: BookingEvent[],
): PackageModelAvailability | null {
  const dates = getPackageShootDates(pkg);
  if (dates.length === 0) return null;

  const relevantEvents = bookingEvents.filter((ev) => {
    if (ev.canceled) return false;
    if (pkg.projectId && ev.projectId === pkg.projectId) return false;
    return ev.assignments.some((a) => a.modelId === modelId);
  });

  const days: PackageAvailabilityDay[] = dates.map((dateIso) => {
    let hasOption = false;
    let isBooked = false;

    for (const ev of relevantEvents) {
      const assign = ev.assignments.find((a) => a.modelId === modelId);
      if (!assign) continue;
      const status = assign.dayStatuses[dateIso];
      if (!status || status === 'canceled') continue;
      if (
        ev.type === 'travel' ||
        ev.type === 'accommodation' ||
        status === 'confirmed' ||
        status === 'external' ||
        status === 'travel' ||
        status === 'accommodation'
      ) {
        isBooked = true;
        break;
      }
      if (status.startsWith('option-') || status === 'casting' || status === 'fitting') {
        hasOption = true;
      }
    }

    const dayStatus: PackageAvailabilityStatus = isBooked
      ? 'booked'
      : hasOption
        ? 'optioned'
        : 'available';

    return {
      date: dateIso,
      shortLabel: formatShortItalianDay(dateIso),
      weekday: formatItalianWeekday(dateIso),
      status: dayStatus,
    };
  });

  const hasBooked = days.some((d) => d.status === 'booked');
  const hasOptioned = days.some((d) => d.status === 'optioned');
  const overall: PackageAvailabilityStatus = hasBooked
    ? 'booked'
    : hasOptioned
      ? 'optioned'
      : 'available';

  const uniqueStatuses = new Set(days.map((d) => d.status));
  const isMixed = days.length > 1 && uniqueStatuses.size > 1;
  const breakdownText = days
    .map((d) => `${d.shortLabel}: ${PACKAGE_AVAILABILITY_META[d.status].shortLabel}`)
    .join(' • ');

  return {
    overall,
    days,
    isMixed,
    breakdownText,
  };
}



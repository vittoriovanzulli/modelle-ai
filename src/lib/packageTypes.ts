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
  booker: string;
  emailSubject: string;
  emailBody: string;
  items: PackageModelItem[];
  recipients: PackageRecipient[];
  feedbacks: ClientFeedback[];
  showSocialLinks?: boolean;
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

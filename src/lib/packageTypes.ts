export type PackageStatus = 'draft' | 'sent' | 'active' | 'expired';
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
};

export const PACKAGE_STATUS_STYLES: Record<PackageStatus, string> = {
  draft: 'bg-neutral-100 text-neutral-700 border-neutral-200',
  sent: 'bg-sky-50 text-sky-800 border-sky-200',
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  expired: 'bg-red-50 text-red-700 border-red-200',
};

export function createTrackingToken(): string {
  return `trk_${Math.random().toString(36).slice(2, 10)}`;
}

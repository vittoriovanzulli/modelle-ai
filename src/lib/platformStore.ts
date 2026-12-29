export type SubscriptionPlan = 'Starter' | 'Pro' | 'Enterprise';
export type SubscriptionStatus = 'active' | 'suspended';

export const PLATFORM_AGENCIES_STORAGE_KEY = 'maison_nova_platform_agencies_v1';
export const PLATFORM_OWNER_STORAGE_KEY = 'maison_nova_platform_owner_v1';

export interface AgencySubscription {
  id: string;
  agencyName: string;
  ownerEmail: string;
  ownerName?: string;
  plan: SubscriptionPlan;
  status: SubscriptionStatus;
  expiresAt: string;
  inviteCode: string;
  invitePending: boolean;
  createdAt: string;
  activatedAt?: string;
  adminUserId?: string;
  /** True for the primary seeded workspace (Maison Nova) */
  isCurrentDefault?: boolean;
}

export interface PlatformOwnerAccount {
  email: string;
  passwordHash: string;
  createdAt: string;
}

function randomChars(length: number): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const arr = new Uint8Array(length);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < length; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(arr)
    .map((b) => alphabet[b % alphabet.length])
    .join('');
}

export function generateAgencyInviteCode(): string {
  return `AGENCY-${randomChars(4)}`;
}

export function buildInviteQueryUrl(code: string): string {
  if (typeof window === 'undefined') return `?invite=${encodeURIComponent(code)}`;
  return `${window.location.origin}${window.location.pathname}?invite=${encodeURIComponent(code)}`;
}

export function readInviteCodeFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const queryInvite = params.get('invite');
    if (queryInvite && queryInvite.trim()) {
      return queryInvite.trim().toUpperCase();
    }
    const rawHash = window.location.hash.replace(/^#\/?/, '').split('?')[0];
    const hashMatch = rawHash.match(/^invite\/([^/]+)$/);
    if (hashMatch) {
      return decodeURIComponent(hashMatch[1]).trim().toUpperCase();
    }
    // Also support #/path?invite=...
    const hashQueryIdx = window.location.hash.indexOf('?');
    if (hashQueryIdx !== -1) {
      const hashParams = new URLSearchParams(window.location.hash.slice(hashQueryIdx + 1));
      const hashInvite = hashParams.get('invite');
      if (hashInvite && hashInvite.trim()) return hashInvite.trim().toUpperCase();
    }
  } catch {
    // Ignore URL parsing errors
  }
  return null;
}

export function createDefaultAgencies(): AgencySubscription[] {
  return [
    {
      id: 'agency-maison-nova',
      agencyName: 'Maison Nova Milano',
      ownerEmail: 'marco.bianchi@maisonnova.it',
      ownerName: 'Marco Bianchi',
      plan: 'Enterprise',
      status: 'active',
      expiresAt: '2027-12-31',
      inviteCode: 'AGENCY-MN01',
      invitePending: false,
      createdAt: '2026-01-15T09:00:00.000Z',
      activatedAt: '2026-01-15T09:15:00.000Z',
      adminUserId: 'user-marco',
      isCurrentDefault: true,
    },
  ];
}

export function loadPlatformAgencies(): AgencySubscription[] {
  try {
    const raw = localStorage.getItem(PLATFORM_AGENCIES_STORAGE_KEY);
    if (!raw) return createDefaultAgencies();
    const parsed = JSON.parse(raw) as AgencySubscription[];
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // Ignore storage read errors
  }
  return createDefaultAgencies();
}

export function savePlatformAgencies(agencies: AgencySubscription[]): void {
  try {
    localStorage.setItem(PLATFORM_AGENCIES_STORAGE_KEY, JSON.stringify(agencies));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadPlatformOwner(): PlatformOwnerAccount | null {
  try {
    const raw = localStorage.getItem(PLATFORM_OWNER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PlatformOwnerAccount;
    if (parsed && parsed.email && parsed.passwordHash) return parsed;
  } catch {
    // Ignore storage errors
  }
  return null;
}

export function savePlatformOwner(owner: PlatformOwnerAccount): void {
  try {
    localStorage.setItem(PLATFORM_OWNER_STORAGE_KEY, JSON.stringify(owner));
  } catch {
    // Ignore storage quota errors
  }
}

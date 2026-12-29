export const AUTH_SESSION_STORAGE_KEY = 'maison_nova_auth_session_v1';
export const AUTH_AGENCY_META_STORAGE_KEY = 'maison_nova_agency_meta_v1';

export interface AuthSession {
  userId: string;
  email: string;
  loggedInAt: string;
  remember: boolean;
}

export interface AgencyMeta {
  agencyName: string;
  vatNumber: string;
  country: string;
  defaultCurrency: 'EUR' | 'USD' | 'GBP' | 'CHF';
  createdAt: string;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function randomBytes(length: number): Uint8Array {
  const arr = new Uint8Array(length);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < length; i++) {
      arr[i] = Math.floor(Math.random() * 256);
    }
  }
  return arr;
}

/**
 * Computes a salted SHA-256 hash using Web Crypto API.
 * Format returned: "<saltHex>:<hashHex>".
 */
export async function hashPassword(password: string, existingSalt?: string): Promise<string> {
  const salt = existingSalt ?? bytesToHex(randomBytes(16));
  const data = new TextEncoder().encode(`${salt}:${password}`);
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const digest = await window.crypto.subtle.digest('SHA-256', data);
    return `${salt}:${bytesToHex(new Uint8Array(digest))}`;
  }
  // Fallback deterministic mixing only if Web Crypto subtle is unavailable
  let acc = 0x811c9dc5;
  for (let i = 0; i < data.length; i++) {
    acc ^= data[i];
    acc = Math.imul(acc, 0x01000193);
  }
  return `${salt}:${(acc >>> 0).toString(16).padStart(8, '0')}`;
}

/**
 * Verifies a password against a stored "<saltHex>:<hashHex>" string.
 */
export async function verifyPassword(password: string, storedHash: string | undefined): Promise<boolean> {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt] = storedHash.split(':');
  if (!salt) return false;
  const computed = await hashPassword(password, salt);
  if (computed.length !== storedHash.length) return false;
  let diff = 0;
  for (let i = 0; i < computed.length; i++) {
    diff |= computed.charCodeAt(i) ^ storedHash.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Generates an uppercase employee invite code (e.g. "STAFF-7K2P").
 */
export function generateInviteCode(prefix = 'STAFF'): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = randomBytes(4);
  const pick = (i: number) => alphabet[bytes[i] % alphabet.length];
  return `${prefix}-${pick(0)}${pick(1)}${pick(2)}${pick(3)}`;
}

export function buildInviteUrl(code: string): string {
  if (typeof window === 'undefined') return `?invite=${encodeURIComponent(code)}`;
  return `${window.location.origin}${window.location.pathname}?invite=${encodeURIComponent(code)}`;
}

export function loadAuthSession(): AuthSession | null {
  try {
    const rawSession = sessionStorage.getItem(AUTH_SESSION_STORAGE_KEY);
    if (rawSession) {
      const parsed = JSON.parse(rawSession) as AuthSession;
      if (parsed && typeof parsed.userId === 'string' && parsed.userId.trim()) {
        return parsed;
      }
    }
    const rawLocal = localStorage.getItem(AUTH_SESSION_STORAGE_KEY);
    if (rawLocal) {
      const parsed = JSON.parse(rawLocal) as AuthSession;
      if (parsed && typeof parsed.userId === 'string' && parsed.userId.trim()) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

export function saveAuthSession(session: AuthSession): void {
  try {
    localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
    sessionStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
    const serialized = JSON.stringify(session);
    if (session.remember) {
      localStorage.setItem(AUTH_SESSION_STORAGE_KEY, serialized);
    } else {
      sessionStorage.setItem(AUTH_SESSION_STORAGE_KEY, serialized);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function clearAuthSession(): void {
  try {
    localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
    sessionStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function loadAgencyMeta(): AgencyMeta | null {
  try {
    const raw = localStorage.getItem(AUTH_AGENCY_META_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AgencyMeta;
    if (parsed && typeof parsed.agencyName === 'string') return parsed;
  } catch {
    // Ignore errors
  }
  return null;
}

export function saveAgencyMeta(meta: AgencyMeta): void {
  try {
    localStorage.setItem(AUTH_AGENCY_META_STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // Ignore errors
  }
}

export function isSafeAvatarUrl(url: string | undefined): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) return true;
  return false;
}

export function getUserInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

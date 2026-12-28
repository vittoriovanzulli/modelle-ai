import type { Model } from './types';

export type SocialPlatform = 'instagram' | 'tiktok' | 'youtube' | 'website' | 'modelsCom';

export interface ResolvedSocialLink {
  id: SocialPlatform;
  label: string;
  url: string;
  handle?: string;
  followers?: string;
}

export function normalizeSocialHandle(raw?: string | null): string {
  if (!raw) return '';
  let value = raw.trim();
  if (!value) return '';
  // Extract handle if a full Instagram/TikTok URL was pasted
  try {
    if (/^https?:\/\//i.test(value)) {
      const parsed = new URL(value);
      const firstSeg = parsed.pathname.split('/').filter(Boolean)[0] ?? '';
      value = firstSeg;
    }
  } catch {
    // Keep original trimmed string
  }
  return value.replace(/^@+/, '').trim();
}

export function safeExternalUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  // Block dangerous schemes
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function buildSocialLinks(model: Partial<Model>): ResolvedSocialLink[] {
  const links: ResolvedSocialLink[] = [];

  const ig = normalizeSocialHandle(model.instagram);
  if (ig) {
    links.push({
      id: 'instagram',
      label: 'Instagram',
      handle: `@${ig}`,
      followers: model.instagramFollowers?.trim() || undefined,
      url: `https://instagram.com/${encodeURIComponent(ig)}`,
    });
  }

  const tt = normalizeSocialHandle(model.tiktok);
  if (tt) {
    links.push({
      id: 'tiktok',
      label: 'TikTok',
      handle: `@${tt}`,
      followers: model.tiktokFollowers?.trim() || undefined,
      url: `https://tiktok.com/@${encodeURIComponent(tt)}`,
    });
  }

  const yt = safeExternalUrl(model.youtubeUrl);
  if (yt) {
    links.push({
      id: 'youtube',
      label: 'YouTube',
      url: yt,
    });
  }

  const web = safeExternalUrl(model.websiteUrl);
  if (web) {
    links.push({
      id: 'website',
      label: 'Portfolio Website',
      url: web,
    });
  }

  const mcom = safeExternalUrl(model.modelsComUrl);
  if (mcom) {
    links.push({
      id: 'modelsCom',
      label: 'Models.com',
      url: mcom,
    });
  }

  return links;
}

export function isSocialRoleOrDivision(role?: string, division?: string, tags?: string[]): boolean {
  const haystack = `${role ?? ''} ${division ?? ''} ${(tags ?? []).join(' ')}`.toLowerCase();
  return (
    haystack.includes('influencer') ||
    haystack.includes('talent') ||
    haystack.includes('creator') ||
    haystack.includes('digital')
  );
}

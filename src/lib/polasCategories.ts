import { useCallback, useEffect, useState } from 'react';
import type { Model } from './types';

export const DEFAULT_POLAS_CATEGORY = 'Polas Standard';

export const DEFAULT_POLAS_CATEGORIES: readonly string[] = [
  'Polas Standard',
  'Polas Bikini',
  'Polas Mani',
  'Polas Gambe',
  'Polas Piedi',
] as const;

export const POLAS_CATEGORIES_STORAGE_KEY = 'mn_custom_polas_categories_v1';
const POLAS_SYNC_EVENT = 'mn:polas-categories-changed';

export function isDefaultPolasCategory(name: string): boolean {
  return DEFAULT_POLAS_CATEGORIES.some(
    (c) => c.toLowerCase() === name.trim().toLowerCase(),
  );
}

export function loadCustomPolasCategories(): string[] {
  try {
    const raw = window.localStorage.getItem(POLAS_CATEGORIES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set(DEFAULT_POLAS_CATEGORIES.map((c) => c.toLowerCase()));
    const result: string[] = [];
    for (const item of parsed) {
      if (typeof item !== 'string') continue;
      const clean = item.trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      result.push(clean);
    }
    return result;
  } catch {
    return [];
  }
}

export function saveCustomPolasCategories(categories: string[]): void {
  const seen = new Set(DEFAULT_POLAS_CATEGORIES.map((c) => c.toLowerCase()));
  const cleaned: string[] = [];
  for (const item of categories) {
    const clean = item.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    cleaned.push(clean);
  }
  try {
    window.localStorage.setItem(POLAS_CATEGORIES_STORAGE_KEY, JSON.stringify(cleaned));
  } catch {
    // ignore storage quota errors
  }
  try {
    window.dispatchEvent(new CustomEvent(POLAS_SYNC_EVENT, { detail: cleaned }));
  } catch {
    // ignore event errors
  }
}

export function getAllPolasCategories(custom?: string[]): string[] {
  const extras = custom ?? loadCustomPolasCategories();
  const seen = new Set<string>();
  const out: string[] = [];
  for (const cat of [...DEFAULT_POLAS_CATEGORIES, ...extras]) {
    const clean = cat.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
  }
  return out;
}

export function addCustomPolasCategory(rawName: string): {
  added: boolean;
  name: string;
  customCategories: string[];
} {
  const clean = rawName.trim();
  const current = loadCustomPolasCategories();
  if (!clean) return { added: false, name: '', customCategories: current };

  const all = getAllPolasCategories(current);
  const existing = all.find((c) => c.toLowerCase() === clean.toLowerCase());
  if (existing) {
    return { added: false, name: existing, customCategories: current };
  }

  const next = [...current, clean];
  saveCustomPolasCategories(next);
  return { added: true, name: clean, customCategories: next };
}

export function removeCustomPolasCategory(rawName: string): string[] {
  const key = rawName.trim().toLowerCase();
  const current = loadCustomPolasCategories();
  const next = current.filter((c) => c.toLowerCase() !== key);
  saveCustomPolasCategories(next);
  return next;
}

export function getPolaroidCategory(
  model: Pick<Model, 'polaroidCategories'>,
  url: string,
): string {
  const assigned = model.polaroidCategories?.[url]?.trim();
  return assigned || DEFAULT_POLAS_CATEGORY;
}

export function getPolaroidsForCategories(
  model: Pick<Model, 'polaroids' | 'polaroidCategories'>,
  selectedCategories?: string[],
): string[] {
  const all = (model.polaroids ?? []).filter(Boolean);
  if (!selectedCategories || selectedCategories.length === 0) return all;
  const allowed = new Set(selectedCategories.map((c) => c.trim().toLowerCase()));
  return all.filter((url) => allowed.has(getPolaroidCategory(model, url).toLowerCase()));
}

/**
 * React hook returning default + custom Polas subcategories, synced live across
 * all mounted components via custom window events and localStorage.
 */
export function usePolasCategories() {
  const [customCategories, setCustomCategories] = useState<string[]>(() =>
    loadCustomPolasCategories(),
  );

  useEffect(() => {
    const onLocalSync = (e: Event) => {
      const detail = (e as CustomEvent<string[]>).detail;
      if (Array.isArray(detail)) setCustomCategories(detail);
      else setCustomCategories(loadCustomPolasCategories());
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === POLAS_CATEGORIES_STORAGE_KEY) {
        setCustomCategories(loadCustomPolasCategories());
      }
    };
    window.addEventListener(POLAS_SYNC_EVENT, onLocalSync);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(POLAS_SYNC_EVENT, onLocalSync);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const addCategory = useCallback((name: string) => {
    const res = addCustomPolasCategory(name);
    setCustomCategories(res.customCategories);
    return res;
  }, []);

  const removeCategory = useCallback((name: string) => {
    const next = removeCustomPolasCategory(name);
    setCustomCategories(next);
    return next;
  }, []);

  const categories = getAllPolasCategories(customCategories);

  return {
    categories,
    customCategories,
    addCategory,
    removeCategory,
  };
}

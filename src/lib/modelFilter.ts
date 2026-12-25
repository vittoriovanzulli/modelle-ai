import {
  CURRENT_USER,
  DEFAULT_FILTERS,
  type FilterState,
  type Model,
  type ModelSet,
} from './types';

export type SmartListId = 'today' | 'intown' | 'mine';

export function getWorkingTodayIds(models: Model[]): string[] {
  return models
    .filter(
      (m) =>
        m.status === 'in-town' ||
        m.castings.some((c) => c.outcome === 'confirmed' && c.date === '2026-12-26'),
    )
    .map((m) => m.id);
}

export function getSmartListCounts(models: Model[]): Record<SmartListId, number> {
  return {
    today: getWorkingTodayIds(models).length,
    intown: models.filter((m) => m.status === 'in-town').length,
    mine: models.filter((m) => m.booker === CURRENT_USER).length,
  };
}

export function countActiveFilters(filters: FilterState): number {
  return (
    filters.divisions.length +
    filters.statuses.length +
    filters.eyes.length +
    filters.hair.length +
    filters.hairLengths.length +
    (filters.ethnicities?.length ?? 0) +
    filters.tags.length +
    (filters.mineOnly ? 1 : 0) +
    (filters.inTownOnly ? 1 : 0) +
    Object.values(filters.traits).filter((v) => v !== 'any').length +
    (filters.heightMin !== DEFAULT_FILTERS.heightMin || filters.heightMax !== DEFAULT_FILTERS.heightMax ? 1 : 0) +
    (filters.bustMin !== DEFAULT_FILTERS.bustMin || filters.bustMax !== DEFAULT_FILTERS.bustMax ? 1 : 0) +
    (filters.waistMin !== DEFAULT_FILTERS.waistMin || filters.waistMax !== DEFAULT_FILTERS.waistMax ? 1 : 0) +
    (filters.hipsMin !== DEFAULT_FILTERS.hipsMin || filters.hipsMax !== DEFAULT_FILTERS.hipsMax ? 1 : 0) +
    (filters.weightMin !== DEFAULT_FILTERS.weightMin || filters.weightMax !== DEFAULT_FILTERS.weightMax ? 1 : 0) +
    (filters.sizeMin !== DEFAULT_FILTERS.sizeMin || filters.sizeMax !== DEFAULT_FILTERS.sizeMax ? 1 : 0) +
    (filters.cupMin !== DEFAULT_FILTERS.cupMin || filters.cupMax !== DEFAULT_FILTERS.cupMax ? 1 : 0) +
    (filters.shoeMin !== DEFAULT_FILTERS.shoeMin || filters.shoeMax !== DEFAULT_FILTERS.shoeMax ? 1 : 0)
  );
}

export function filterModels(
  models: Model[],
  filters: FilterState,
  options?: {
    sets?: ModelSet[];
    activeSetId?: string | null;
    activeSmartList?: SmartListId | null;
    workingTodayIds?: string[];
  },
): Model[] {
  const q = filters.query.trim().toLowerCase();
  const sets = options?.sets ?? [];
  const activeSetId = options?.activeSetId ?? null;
  const activeSmartList = options?.activeSmartList ?? null;
  const workingTodayIds = options?.workingTodayIds ?? getWorkingTodayIds(models);

  return models.filter((m) => {
    if (activeSetId) {
      const set = sets.find((s) => s.id === activeSetId);
      if (set && !set.modelIds.includes(m.id)) return false;
    }
    if (activeSmartList === 'today' && !workingTodayIds.includes(m.id)) return false;
    if (activeSmartList === 'intown' && m.status !== 'in-town') return false;
    if (activeSmartList === 'mine' && m.booker !== CURRENT_USER) return false;
    if (
      q &&
      !(
        m.name.toLowerCase().includes(q) ||
        m.tags.some((t) => t.toLowerCase().includes(q)) ||
        m.description.toLowerCase().includes(q) ||
        m.booker.toLowerCase().includes(q) ||
        m.motherAgency.toLowerCase().includes(q) ||
        m.city.toLowerCase().includes(q) ||
        (m.ethnicity ?? '').toLowerCase().includes(q)
      )
    ) {
      return false;
    }
    if (filters.divisions.length && !filters.divisions.includes(m.division)) return false;
    if (filters.statuses.length && !filters.statuses.includes(m.status)) return false;
    if (filters.mineOnly && m.booker !== CURRENT_USER) return false;
    if (filters.inTownOnly && m.status !== 'in-town') return false;
    if (m.heightCm < filters.heightMin || m.heightCm > filters.heightMax) return false;
    if (m.bust < filters.bustMin || m.bust > filters.bustMax) return false;
    if (m.waist < filters.waistMin || m.waist > filters.waistMax) return false;
    if (m.hips < filters.hipsMin || m.hips > filters.hipsMax) return false;
    if (m.weightKg < filters.weightMin || m.weightKg > filters.weightMax) return false;
    const sizeIt = parseInt(m.sizes.it, 10);
    if (!Number.isNaN(sizeIt) && (sizeIt < filters.sizeMin || sizeIt > filters.sizeMax)) return false;
    const cupIdx = ['A', 'B', 'C', 'D'].indexOf(m.cup);
    if (cupIdx !== -1 && (cupIdx < filters.cupMin || cupIdx > filters.cupMax)) return false;
    const shoe = parseInt(m.shoe, 10);
    if (!Number.isNaN(shoe) && (shoe < filters.shoeMin || shoe > filters.shoeMax)) return false;
    if (
      filters.eyes.length &&
      !filters.eyes.some((e) => (e === 'Marroni' ? m.eyes.startsWith('Marron') : m.eyes === e))
    ) {
      return false;
    }
    if (filters.hair.length && !filters.hair.includes(m.hair)) return false;
    if (filters.hairLengths.length && !filters.hairLengths.includes(m.hairLength)) return false;
    if (filters.ethnicities?.length && !filters.ethnicities.includes(m.ethnicity ?? '')) return false;
    if (filters.tags.length && !filters.tags.some((t) => m.tags.includes(t))) return false;
    for (const [key, val] of Object.entries(filters.traits)) {
      if (val === 'any') continue;
      const bool = val === 'yes';
      if (m.traits[key as keyof Model['traits']] !== bool) return false;
    }
    return true;
  });
}

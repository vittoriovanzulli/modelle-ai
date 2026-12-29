import {
  CURRENT_USER,
  DEFAULT_FILTERS,
  type FilterState,
  type Model,
  type ModelSet,
} from './types';
import { getTodayIso, type BookingEvent } from './bookingTypes';

export type SmartListId = 'today' | 'intown' | 'mine';

export interface RangeBound {
  min: number;
  max: number;
}

export interface MeasurementBounds {
  height: RangeBound;
  bust: RangeBound;
  waist: RangeBound;
  hips: RangeBound;
  size: RangeBound;
  shoe: RangeBound;
  weight: RangeBound;
}

export const FALLBACK_MEASUREMENT_BOUNDS: MeasurementBounds = {
  height: { min: DEFAULT_FILTERS.heightMin, max: DEFAULT_FILTERS.heightMax },
  bust: { min: DEFAULT_FILTERS.bustMin, max: DEFAULT_FILTERS.bustMax },
  waist: { min: DEFAULT_FILTERS.waistMin, max: DEFAULT_FILTERS.waistMax },
  hips: { min: DEFAULT_FILTERS.hipsMin, max: DEFAULT_FILTERS.hipsMax },
  size: { min: DEFAULT_FILTERS.sizeMin, max: DEFAULT_FILTERS.sizeMax },
  shoe: { min: DEFAULT_FILTERS.shoeMin, max: DEFAULT_FILTERS.shoeMax },
  weight: { min: DEFAULT_FILTERS.weightMin, max: DEFAULT_FILTERS.weightMax },
};

function computeSingleBound(rawValues: number[], fallback: RangeBound): RangeBound {
  const valid = rawValues.filter((v) => typeof v === 'number' && Number.isFinite(v) && v > 0);
  if (valid.length === 0) return { ...fallback };
  const lo = Math.floor(Math.min(...valid));
  const hi = Math.ceil(Math.max(...valid));
  if (lo === hi) return { min: lo, max: lo + 1 };
  return { min: lo, max: hi };
}

export function computeMeasurementBounds(models: Model[]): MeasurementBounds {
  return {
    height: computeSingleBound(models.map((m) => Number(m.heightCm)), FALLBACK_MEASUREMENT_BOUNDS.height),
    bust: computeSingleBound(models.map((m) => Number(m.bust)), FALLBACK_MEASUREMENT_BOUNDS.bust),
    waist: computeSingleBound(models.map((m) => Number(m.waist)), FALLBACK_MEASUREMENT_BOUNDS.waist),
    hips: computeSingleBound(models.map((m) => Number(m.hips)), FALLBACK_MEASUREMENT_BOUNDS.hips),
    size: computeSingleBound(models.map((m) => parseInt(m.sizes?.it ?? '', 10)), FALLBACK_MEASUREMENT_BOUNDS.size),
    shoe: computeSingleBound(models.map((m) => parseInt(m.shoe ?? '', 10)), FALLBACK_MEASUREMENT_BOUNDS.shoe),
    weight: computeSingleBound(models.map((m) => Number(m.weightKg)), FALLBACK_MEASUREMENT_BOUNDS.weight),
  };
}

export function buildDefaultFilters(bounds: MeasurementBounds = FALLBACK_MEASUREMENT_BOUNDS): FilterState {
  return {
    ...DEFAULT_FILTERS,
    divisions: [],
    departments: [],
    statuses: [],
    eyes: [],
    hair: [],
    hairstyles: [],
    ethnicities: [],
    tags: [],
    traits: { ...DEFAULT_FILTERS.traits },
    heightMin: bounds.height.min,
    heightMax: bounds.height.max,
    bustMin: bounds.bust.min,
    bustMax: bounds.bust.max,
    waistMin: bounds.waist.min,
    waistMax: bounds.waist.max,
    hipsMin: bounds.hips.min,
    hipsMax: bounds.hips.max,
    sizeMin: bounds.size.min,
    sizeMax: bounds.size.max,
    shoeMin: bounds.shoe.min,
    shoeMax: bounds.shoe.max,
    weightMin: bounds.weight.min,
    weightMax: bounds.weight.max,
  };
}

function clampPair(
  rawMin: number,
  rawMax: number,
  bound: RangeBound,
): [number, number] {
  const safeMin = Number.isFinite(rawMin) ? rawMin : bound.min;
  const safeMax = Number.isFinite(rawMax) ? rawMax : bound.max;
  let nextMin = Math.max(bound.min, Math.min(safeMin, bound.max));
  let nextMax = Math.max(bound.min, Math.min(safeMax, bound.max));
  if (nextMin >= nextMax) {
    if (bound.max - bound.min >= 1) {
      if (nextMin >= bound.max) {
        nextMin = bound.max - 1;
        nextMax = bound.max;
      } else {
        nextMax = nextMin + 1;
      }
    } else {
      nextMin = bound.min;
      nextMax = bound.max;
    }
  }
  return [nextMin, nextMax];
}

export function clampFiltersToBounds(filters: FilterState, bounds: MeasurementBounds): FilterState {
  const [heightMin, heightMax] = clampPair(filters.heightMin, filters.heightMax, bounds.height);
  const [bustMin, bustMax] = clampPair(filters.bustMin, filters.bustMax, bounds.bust);
  const [waistMin, waistMax] = clampPair(filters.waistMin, filters.waistMax, bounds.waist);
  const [hipsMin, hipsMax] = clampPair(filters.hipsMin, filters.hipsMax, bounds.hips);
  const [sizeMin, sizeMax] = clampPair(filters.sizeMin, filters.sizeMax, bounds.size);
  const [shoeMin, shoeMax] = clampPair(filters.shoeMin, filters.shoeMax, bounds.shoe);
  const [weightMin, weightMax] = clampPair(filters.weightMin, filters.weightMax, bounds.weight);
  return {
    ...filters,
    heightMin,
    heightMax,
    bustMin,
    bustMax,
    waistMin,
    waistMax,
    hipsMin,
    hipsMax,
    sizeMin,
    sizeMax,
    shoeMin,
    shoeMax,
    weightMin,
    weightMax,
  };
}

function syncSinglePair(
  currentMin: number,
  currentMax: number,
  prevBound: RangeBound,
  nextBound: RangeBound,
): [number, number] {
  const minWasFull = currentMin <= prevBound.min;
  const maxWasFull = currentMax >= prevBound.max;
  const candidateMin = minWasFull ? nextBound.min : currentMin;
  const candidateMax = maxWasFull ? nextBound.max : currentMax;
  return clampPair(candidateMin, candidateMax, nextBound);
}

export function areBoundsEqual(a: MeasurementBounds, b: MeasurementBounds): boolean {
  return (
    a.height.min === b.height.min && a.height.max === b.height.max &&
    a.bust.min === b.bust.min && a.bust.max === b.bust.max &&
    a.waist.min === b.waist.min && a.waist.max === b.waist.max &&
    a.hips.min === b.hips.min && a.hips.max === b.hips.max &&
    a.size.min === b.size.min && a.size.max === b.size.max &&
    a.shoe.min === b.shoe.min && a.shoe.max === b.shoe.max &&
    a.weight.min === b.weight.min && a.weight.max === b.weight.max
  );
}

export function syncFiltersWithBounds(
  filters: FilterState,
  prevBounds: MeasurementBounds,
  nextBounds: MeasurementBounds,
): FilterState {
  const [heightMin, heightMax] = syncSinglePair(filters.heightMin, filters.heightMax, prevBounds.height, nextBounds.height);
  const [bustMin, bustMax] = syncSinglePair(filters.bustMin, filters.bustMax, prevBounds.bust, nextBounds.bust);
  const [waistMin, waistMax] = syncSinglePair(filters.waistMin, filters.waistMax, prevBounds.waist, nextBounds.waist);
  const [hipsMin, hipsMax] = syncSinglePair(filters.hipsMin, filters.hipsMax, prevBounds.hips, nextBounds.hips);
  const [sizeMin, sizeMax] = syncSinglePair(filters.sizeMin, filters.sizeMax, prevBounds.size, nextBounds.size);
  const [shoeMin, shoeMax] = syncSinglePair(filters.shoeMin, filters.shoeMax, prevBounds.shoe, nextBounds.shoe);
  const [weightMin, weightMax] = syncSinglePair(filters.weightMin, filters.weightMax, prevBounds.weight, nextBounds.weight);
  if (
    heightMin === filters.heightMin && heightMax === filters.heightMax &&
    bustMin === filters.bustMin && bustMax === filters.bustMax &&
    waistMin === filters.waistMin && waistMax === filters.waistMax &&
    hipsMin === filters.hipsMin && hipsMax === filters.hipsMax &&
    sizeMin === filters.sizeMin && sizeMax === filters.sizeMax &&
    shoeMin === filters.shoeMin && shoeMax === filters.shoeMax &&
    weightMin === filters.weightMin && weightMax === filters.weightMax
  ) {
    return filters;
  }
  return {
    ...filters,
    heightMin,
    heightMax,
    bustMin,
    bustMax,
    waistMin,
    waistMax,
    hipsMin,
    hipsMax,
    sizeMin,
    sizeMax,
    shoeMin,
    shoeMax,
    weightMin,
    weightMax,
  };
}

export function isRangeFilterActive(min: number, max: number, bound: RangeBound): boolean {
  return min > bound.min || max < bound.max;
}

export function getWorkingTodayIds(models: Model[], bookingEvents?: BookingEvent[]): string[] {
  const todayIso = getTodayIso();
  const activeTodayModelIds = new Set<string>();
  if (bookingEvents && bookingEvents.length > 0) {
    for (const ev of bookingEvents) {
      if (ev.canceled) continue;
      for (const a of ev.assignments) {
        const st = a.dayStatuses[todayIso];
        if (st && st !== 'canceled') {
          activeTodayModelIds.add(a.modelId);
        }
      }
    }
  }
  return models
    .filter((m) => m.status === 'in-town' || activeTodayModelIds.has(m.id))
    .map((m) => m.id);
}

export function getSmartListCounts(models: Model[], bookingEvents?: BookingEvent[]): Record<SmartListId, number> {
  return {
    today: getWorkingTodayIds(models, bookingEvents).length,
    intown: models.filter((m) => m.status === 'in-town').length,
    mine: models.filter((m) => m.booker === CURRENT_USER).length,
  };
}

export function countActiveFilters(
  filters: FilterState,
  bounds: MeasurementBounds = FALLBACK_MEASUREMENT_BOUNDS,
): number {
  return (
    filters.divisions.length +
    (filters.departments?.length ?? 0) +
    filters.statuses.length +
    filters.eyes.length +
    filters.hair.length +
    (filters.hairstyles?.length ?? 0) +
    (filters.ethnicities?.length ?? 0) +
    filters.tags.length +
    (filters.mineOnly ? 1 : 0) +
    (filters.inTownOnly ? 1 : 0) +
    Object.values(filters.traits).filter((v) => v !== 'any').length +
    (isRangeFilterActive(filters.heightMin, filters.heightMax, bounds.height) ? 1 : 0) +
    (isRangeFilterActive(filters.bustMin, filters.bustMax, bounds.bust) ? 1 : 0) +
    (isRangeFilterActive(filters.waistMin, filters.waistMax, bounds.waist) ? 1 : 0) +
    (isRangeFilterActive(filters.hipsMin, filters.hipsMax, bounds.hips) ? 1 : 0) +
    (isRangeFilterActive(filters.weightMin, filters.weightMax, bounds.weight) ? 1 : 0) +
    (isRangeFilterActive(filters.sizeMin, filters.sizeMax, bounds.size) ? 1 : 0) +
    (filters.cupMin !== DEFAULT_FILTERS.cupMin || filters.cupMax !== DEFAULT_FILTERS.cupMax ? 1 : 0) +
    (isRangeFilterActive(filters.shoeMin, filters.shoeMax, bounds.shoe) ? 1 : 0)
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
    bounds?: MeasurementBounds;
  },
): Model[] {
  const q = filters.query.trim().toLowerCase();
  const sets = options?.sets ?? [];
  const activeSetId = options?.activeSetId ?? null;
  const activeSmartList = options?.activeSmartList ?? null;
  const workingTodayIds = options?.workingTodayIds ?? getWorkingTodayIds(models);
  const bounds = options?.bounds ?? computeMeasurementBounds(models);

  const heightActive = isRangeFilterActive(filters.heightMin, filters.heightMax, bounds.height);
  const bustActive = isRangeFilterActive(filters.bustMin, filters.bustMax, bounds.bust);
  const waistActive = isRangeFilterActive(filters.waistMin, filters.waistMax, bounds.waist);
  const hipsActive = isRangeFilterActive(filters.hipsMin, filters.hipsMax, bounds.hips);
  const weightActive = isRangeFilterActive(filters.weightMin, filters.weightMax, bounds.weight);
  const sizeActive = isRangeFilterActive(filters.sizeMin, filters.sizeMax, bounds.size);
  const shoeActive = isRangeFilterActive(filters.shoeMin, filters.shoeMax, bounds.shoe);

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
        m.hair.toLowerCase().includes(q) ||
        m.eyes.toLowerCase().includes(q) ||
        m.hairstyle.toLowerCase().includes(q) ||
        (m.ethnicity ?? '').toLowerCase().includes(q) ||
        m.division.toLowerCase().includes(q) ||
        (m.departments ?? []).some((d) => d.toLowerCase().includes(q))
      )
    ) {
      return false;
    }
    if (filters.divisions.length && !filters.divisions.includes(m.division)) return false;
    if (filters.departments?.length) {
      const mDepts = m.departments ?? [];
      if (!filters.departments.some((d) => mDepts.includes(d))) return false;
    }
    if (filters.statuses.length && !filters.statuses.includes(m.status)) return false;
    if (filters.mineOnly && m.booker !== CURRENT_USER) return false;
    if (filters.inTownOnly && m.status !== 'in-town') return false;
    if (heightActive && (m.heightCm < filters.heightMin || m.heightCm > filters.heightMax)) return false;
    if (bustActive && (m.bust < filters.bustMin || m.bust > filters.bustMax)) return false;
    if (waistActive && (m.waist < filters.waistMin || m.waist > filters.waistMax)) return false;
    if (hipsActive && (m.hips < filters.hipsMin || m.hips > filters.hipsMax)) return false;
    if (weightActive && (m.weightKg < filters.weightMin || m.weightKg > filters.weightMax)) return false;
    if (sizeActive) {
      const sizeIt = parseInt(m.sizes.it, 10);
      if (!Number.isNaN(sizeIt) && (sizeIt < filters.sizeMin || sizeIt > filters.sizeMax)) return false;
    }
    const cupIdx = ['A', 'B', 'C', 'D'].indexOf(m.cup);
    if (cupIdx !== -1 && (cupIdx < filters.cupMin || cupIdx > filters.cupMax)) return false;
    if (shoeActive) {
      const shoe = parseInt(m.shoe, 10);
      if (!Number.isNaN(shoe) && (shoe < filters.shoeMin || shoe > filters.shoeMax)) return false;
    }
    if (
      filters.eyes.length &&
      !filters.eyes.some((e) => (e === 'Marroni' ? m.eyes.startsWith('Marron') : m.eyes === e))
    ) {
      return false;
    }
    if (filters.hair.length && !filters.hair.includes(m.hair)) return false;
    if (filters.hairstyles?.length && !filters.hairstyles.includes(m.hairstyle)) return false;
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

import type { Board } from './types';

export interface ClothingSizeEntry {
  eu: string;
  us: string;
  uk: string;
}

export interface ShoeSizeEntry {
  eu: string;
  us: string;
  uk: string;
}

/**
 * Single source of truth for clothing size conversions.
 * Matches the Italian/EU fashion scale used across agency profiles and filters
 * (e.g. EU 38 -> US 2 / UK 6, EU 40 -> US 4 / UK 8, EU 42 -> US 6 / UK 10).
 */
export const WOMEN_SIZE_CHART: ClothingSizeEntry[] = [
  { eu: '34', us: '00', uk: '2' },
  { eu: '36', us: '0', uk: '4' },
  { eu: '38', us: '2', uk: '6' },
  { eu: '40', us: '4', uk: '8' },
  { eu: '42', us: '6', uk: '10' },
  { eu: '44', us: '8', uk: '12' },
  { eu: '46', us: '10', uk: '14' },
  { eu: '48', us: '12', uk: '16' },
  { eu: '50', us: '14', uk: '18' },
  { eu: '52', us: '16', uk: '20' },
];

export const MEN_SIZE_CHART: ClothingSizeEntry[] = [
  { eu: '44', us: '34', uk: '34' },
  { eu: '46', us: '36', uk: '36' },
  { eu: '48', us: '38', uk: '38' },
  { eu: '50', us: '40', uk: '40' },
  { eu: '52', us: '42', uk: '42' },
  { eu: '54', us: '44', uk: '44' },
];

/** Default women clothing chart exported for Settings / Conversion Tables. */
export const SIZE_CHART: ClothingSizeEntry[] = WOMEN_SIZE_CHART;

/** Single source of truth for shoe size conversions (EU 36–46). */
export const SHOE_CHART: ShoeSizeEntry[] = [
  { eu: '36', us: '6', uk: '3.5' },
  { eu: '37', us: '6.5', uk: '4' },
  { eu: '38', us: '7.5', uk: '5' },
  { eu: '39', us: '8.5', uk: '6' },
  { eu: '40', us: '9', uk: '6.5' },
  { eu: '41', us: '9.5', uk: '7.5' },
  { eu: '42', us: '10.5', uk: '8' },
  { eu: '43', us: '11', uk: '9' },
  { eu: '44', us: '12', uk: '10' },
  { eu: '45', us: '12.5', uk: '10.5' },
  { eu: '46', us: '13', uk: '11' },
];

export const CLOTHING_EU_OPTIONS: string[] = [
  '36', '38', '40', '42', '44', '46', '48', '50', '52',
];

export const SHOE_EU_OPTIONS: string[] = SHOE_CHART.map((r) => r.eu);

function cleanEuToken(raw?: string | number | null): string {
  if (raw === null || raw === undefined) return '';
  return String(raw).trim().replace(/^EU\s*/i, '').replace(/^IT\s*/i, '').trim();
}

function getClothingChart(division?: Board | string): ClothingSizeEntry[] {
  return division === 'Men' ? MEN_SIZE_CHART : WOMEN_SIZE_CHART;
}

export function convertClothingSize(
  euRaw?: string | number | null,
  division?: Board | string,
): { eu: string; us?: string; uk?: string } | null {
  const eu = cleanEuToken(euRaw);
  if (!eu) return null;

  const chart = getClothingChart(division);
  const exact = chart.find((r) => r.eu === eu);
  if (exact) return { ...exact };

  // Fallback across the opposite table so values like 48/50/52 or 34 always resolve cleanly
  const otherChart = division === 'Men' ? WOMEN_SIZE_CHART : MEN_SIZE_CHART;
  const otherMatch = otherChart.find((r) => r.eu === eu);
  if (otherMatch) return { ...otherMatch };

  const num = parseFloat(eu.replace(',', '.'));
  if (Number.isFinite(num) && num > 0) {
    // Interpolate even/odd sizes against the nearest chart step
    const nearest = chart.reduce((best, curr) => {
      const diffCurr = Math.abs(parseFloat(curr.eu) - num);
      const diffBest = Math.abs(parseFloat(best.eu) - num);
      return diffCurr < diffBest ? curr : best;
    });
    if (Math.abs(parseFloat(nearest.eu) - num) <= 1) {
      return { eu, us: nearest.us, uk: nearest.uk };
    }
  }

  return { eu };
}

export function convertShoeSize(
  euRaw?: string | number | null,
): { eu: string; us?: string; uk?: string } | null {
  const eu = cleanEuToken(euRaw);
  if (!eu) return null;

  const exact = SHOE_CHART.find((r) => r.eu === eu);
  if (exact) return { ...exact };

  const num = parseFloat(eu.replace(',', '.'));
  if (Number.isFinite(num) && num > 0) {
    const normalized = String(Math.round(num));
    const roundedMatch = SHOE_CHART.find((r) => r.eu === normalized);
    if (roundedMatch) {
      return { eu, us: roundedMatch.us, uk: roundedMatch.uk };
    }
  }

  return { eu };
}

export function formatClothingSizeFull(
  euRaw?: string | number | null,
  division?: Board | string,
): string {
  const converted = convertClothingSize(euRaw, division);
  if (!converted) return '';
  const parts = [`EU ${converted.eu}`];
  if (converted.us) parts.push(`US ${converted.us}`);
  if (converted.uk) parts.push(`UK ${converted.uk}`);
  return parts.join(' / ');
}

export function formatShoeSizeFull(euRaw?: string | number | null): string {
  const converted = convertShoeSize(euRaw);
  if (!converted) return '';
  const parts = [`EU ${converted.eu}`];
  if (converted.us) parts.push(`US ${converted.us}`);
  if (converted.uk) parts.push(`UK ${converted.uk}`);
  return parts.join(' / ');
}

export function formatClothingRangeLabel(minEu: number, maxEu: number): string {
  const lo = convertClothingSize(minEu, 'Women');
  const hi = convertClothingSize(maxEu, 'Women');
  const usRange = lo?.us && hi?.us ? `US ${lo.us}–${hi.us}` : '';
  const ukRange = lo?.uk && hi?.uk ? `UK ${lo.uk}–${hi.uk}` : '';
  const extra = [usRange, ukRange].filter(Boolean).join(' · ');
  return extra ? `EU ${minEu}–${maxEu} (${extra})` : `EU ${minEu}–${maxEu}`;
}

export function formatShoeRangeLabel(minEu: number, maxEu: number): string {
  const lo = convertShoeSize(minEu);
  const hi = convertShoeSize(maxEu);
  const usRange = lo?.us && hi?.us ? `US ${lo.us}–${hi.us}` : '';
  const ukRange = lo?.uk && hi?.uk ? `UK ${lo.uk}–${hi.uk}` : '';
  const extra = [usRange, ukRange].filter(Boolean).join(' · ');
  return extra ? `EU ${minEu}–${maxEu} (${extra})` : `EU ${minEu}–${maxEu}`;
}

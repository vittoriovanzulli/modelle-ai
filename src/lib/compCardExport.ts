import {
  getAgencyDisplayName,
  type AgencySettings,
  type Model,
} from './types';
import { convertClothingSize, convertShoeSize } from './sizeCharts';
import { translateEyeColor, translateHairColor, type Language } from './i18n';

export type CompCardStyle = 'editorial-classic' | 'full-bleed-modern';
export type CompCardExportMode = 'spread' | 'front' | 'back';
export type CompCardLogoVariant = 'standard' | 'negative' | 'none';

export interface CompCardOptions {
  style: CompCardStyle;
  frontLogoVariant: CompCardLogoVariant;
  backLogoVariant: CompCardLogoVariant;
  showUsUk: boolean;
  showInstagram: boolean;
  showEyesHair: boolean;
  showContacts: boolean;
}

/** Resolve which logo asset to render and whether a CSS/Canvas invert fallback is needed. */
export function resolveAgencyLogo(
  agency: AgencySettings,
  variant: CompCardLogoVariant,
): { src?: string; cssInvert: boolean } {
  if (variant === 'none') {
    return { src: undefined, cssInvert: false };
  }
  if (variant === 'standard') {
    return { src: agency.logoUrl || undefined, cssInvert: false };
  }
  // Negative (white/inverse): prefer dedicated logoNegativeUrl without double-inverting
  if (agency.logoNegativeUrl) {
    return { src: agency.logoNegativeUrl, cssInvert: false };
  }
  if (agency.logoUrl) {
    return { src: agency.logoUrl, cssInvert: true };
  }
  return { src: undefined, cssInvert: false };
}

export interface CompCardPhotoCandidate {
  url: string;
  source: 'cover' | 'portfolio' | 'digitals';
  label: string;
}

export interface FormattedMeasureItem {
  key: string;
  label: string;
  value: string;
}

export interface CompCardLayoutSlot {
  url: string;
  /** Relative coordinates (0..1) inside the back photo zone */
  x: number;
  y: number;
  w: number;
  h: number;
  isLandscape: boolean;
}

/** Collect all unique usable images for a model, preserving source categorization. */
export function getModelPhotoCandidates(model: Model): CompCardPhotoCandidate[] {
  const seen = new Set<string>();
  const out: CompCardPhotoCandidate[] = [];

  const push = (url: string | undefined, source: CompCardPhotoCandidate['source'], label: string) => {
    const clean = (url ?? '').trim();
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    out.push({ url: clean, source, label });
  };

  push(model.cover, 'cover', 'Cover');
  (model.photos ?? []).forEach((url, idx) => push(url, 'portfolio', `Portfolio ${idx + 1}`));
  (model.polaroids ?? []).forEach((url, idx) => push(url, 'digitals', `Polaroid ${idx + 1}`));

  return out;
}

/** Pick sensible default cover + 3–4 back photos when opening the studio. */
export function getDefaultCompCardSelection(model: Model): {
  coverUrl: string;
  backUrls: string[];
} {
  const candidates = getModelPhotoCandidates(model);
  const coverUrl = model.cover?.trim() || candidates[0]?.url || '';
  const nonCover = candidates.filter((c) => c.url !== coverUrl).map((c) => c.url);
  const backUrls = nonCover.slice(0, 4);
  // If model has fewer than 3 distinct other photos, keep what exists without duplicating
  return { coverUrl, backUrls };
}

export function normalizeInstagramHandle(raw?: string): string {
  const clean = (raw ?? '').trim();
  if (!clean) return '';
  const fromUrl = clean
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, '')
    .replace(/\/.*$/, '')
    .replace(/^@+/, '')
    .trim();
  return fromUrl ? `@${fromUrl}` : '';
}

export function cmToFeetInches(cm: number): string {
  if (!Number.isFinite(cm) || cm <= 0) return '';
  const totalInches = cm / 2.54;
  let feet = Math.floor(totalInches / 12);
  let inches = Math.round(totalInches - feet * 12);
  if (inches === 12) {
    feet += 1;
    inches = 0;
  }
  return `${feet}'${inches}"`;
}

export function cmToInches(cm: number): string {
  if (!Number.isFinite(cm) || cm <= 0) return '';
  const rounded = Math.round(cm / 2.54);
  return `${rounded}"`;
}

/** Format full measurement rows for both the live DOM preview and Canvas exporter. */
export function buildCompCardMeasures(
  model: Model,
  options: Pick<CompCardOptions, 'showUsUk' | 'showEyesHair'>,
  lang: Language = 'it',
): FormattedMeasureItem[] {
  const items: FormattedMeasureItem[] = [];

  if (model.heightCm > 0) {
    const heightVal = options.showUsUk
      ? `${model.heightCm} cm / ${cmToFeetInches(model.heightCm)}`
      : `${model.heightCm} cm`;
    items.push({ key: 'height', label: lang === 'it' ? 'Altezza' : 'Height', value: heightVal });
  }

  if (model.bust > 0) {
    const v = options.showUsUk ? `${model.bust} / ${cmToInches(model.bust)}` : `${model.bust}`;
    items.push({
      key: 'bust',
      label: model.division === 'Men' ? (lang === 'it' ? 'Torace' : 'Chest') : lang === 'it' ? 'Busto' : 'Bust',
      value: v,
    });
  }

  if (model.waist > 0) {
    const v = options.showUsUk ? `${model.waist} / ${cmToInches(model.waist)}` : `${model.waist}`;
    items.push({ key: 'waist', label: lang === 'it' ? 'Vita' : 'Waist', value: v });
  }

  if (model.hips > 0) {
    const v = options.showUsUk ? `${model.hips} / ${cmToInches(model.hips)}` : `${model.hips}`;
    items.push({ key: 'hips', label: lang === 'it' ? 'Fianchi' : 'Hips', value: v });
  }

  if (model.sizes?.it) {
    const converted = convertClothingSize(model.sizes.it, model.division);
    if (converted) {
      const sizeParts = [`EU ${converted.eu}`];
      if (options.showUsUk) {
        if (converted.us) sizeParts.push(`US ${converted.us}`);
        if (converted.uk) sizeParts.push(`UK ${converted.uk}`);
      }
      items.push({
        key: 'size',
        label: lang === 'it' ? 'Taglia' : 'Size',
        value: sizeParts.join(' / '),
      });
    }
  }

  if (model.shoe) {
    const converted = convertShoeSize(model.shoe);
    if (converted) {
      const shoeParts = [`EU ${converted.eu}`];
      if (options.showUsUk) {
        if (converted.us) shoeParts.push(`US ${converted.us}`);
        if (converted.uk) shoeParts.push(`UK ${converted.uk}`);
      }
      items.push({
        key: 'shoe',
        label: lang === 'it' ? 'Scarpe' : 'Shoes',
        value: shoeParts.join(' / '),
      });
    }
  }

  if (options.showEyesHair) {
    if (model.eyes) {
      items.push({
        key: 'eyes',
        label: lang === 'it' ? 'Occhi' : 'Eyes',
        value: translateEyeColor(model.eyes, lang),
      });
    }
    if (model.hair) {
      items.push({
        key: 'hair',
        label: lang === 'it' ? 'Capelli' : 'Hair',
        value: translateHairColor(model.hair, lang),
      });
    }
  }

  return items;
}

/**
 * Compute harmonious editorial back-grid slot geometry (normalized 0..1 coordinates)
 * respecting landscape vs portrait image orientations so shots never suffer ugly crops.
 */
export function computeBackGridSlots(
  urls: string[],
  orientations: Record<string, boolean>,
  gapNormX = 0.022,
  gapNormY = 0.016,
): CompCardLayoutSlot[] {
  const clean = urls.filter(Boolean).slice(0, 4);
  if (clean.length === 0) return [];

  const isLand = (u: string) => Boolean(orientations[u]);
  const lands = clean.filter(isLand);
  const ports = clean.filter((u) => !isLand(u));

  if (clean.length === 1) {
    return [{ url: clean[0], x: 0, y: 0, w: 1, h: 1, isLandscape: isLand(clean[0]) }];
  }

  if (clean.length === 2) {
    if (lands.length >= 1) {
      // Stacked horizontally so landscape breathes cleanly
      const h = (1 - gapNormY) / 2;
      return [
        { url: clean[0], x: 0, y: 0, w: 1, h, isLandscape: isLand(clean[0]) },
        { url: clean[1], x: 0, y: h + gapNormY, w: 1, h, isLandscape: isLand(clean[1]) },
      ];
    }
    const w = (1 - gapNormX) / 2;
    return [
      { url: clean[0], x: 0, y: 0, w, h: 1, isLandscape: false },
      { url: clean[1], x: w + gapNormX, y: 0, w, h: 1, isLandscape: false },
    ];
  }

  if (clean.length === 3) {
    if (lands.length === 1) {
      // Full-width top landscape + 2 portraits below
      const topH = 0.44;
      const botY = topH + gapNormY;
      const botH = 1 - botY;
      const colW = (1 - gapNormX) / 2;
      return [
        { url: lands[0], x: 0, y: 0, w: 1, h: topH, isLandscape: true },
        { url: ports[0], x: 0, y: botY, w: colW, h: botH, isLandscape: false },
        { url: ports[1], x: colW + gapNormX, y: botY, w: colW, h: botH, isLandscape: false },
      ];
    }
    if (lands.length === 2) {
      // 2 wide landscape bands + 1 horizontal/portrait bottom band (or balanced)
      const h1 = 0.34;
      const h2 = 0.34;
      const h3 = 1 - h1 - h2 - gapNormY * 2;
      return [
        { url: lands[0], x: 0, y: 0, w: 1, h: h1, isLandscape: true },
        { url: lands[1], x: 0, y: h1 + gapNormY, w: 1, h: h2, isLandscape: true },
        { url: ports[0], x: 0, y: h1 + h2 + gapNormY * 2, w: 1, h: h3, isLandscape: false },
      ];
    }
    if (lands.length === 3) {
      const h = (1 - gapNormY * 2) / 3;
      return clean.map((u, i) => ({
        url: u,
        x: 0,
        y: i * (h + gapNormY),
        w: 1,
        h,
        isLandscape: true,
      }));
    }
    // 3 portrait shots -> classic editorial feature left (56%) + 2 stacked right (44%)
    const leftW = 0.56 - gapNormX / 2;
    const rightX = leftW + gapNormX;
    const rightW = 1 - rightX;
    const rightH = (1 - gapNormY) / 2;
    return [
      { url: clean[0], x: 0, y: 0, w: leftW, h: 1, isLandscape: false },
      { url: clean[1], x: rightX, y: 0, w: rightW, h: rightH, isLandscape: false },
      { url: clean[2], x: rightX, y: rightH + gapNormY, w: rightW, h: rightH, isLandscape: false },
    ];
  }

  // 4 photos
  if (lands.length === 1) {
    // Wide landscape hero top + 3 balanced portrait columns bottom (or 2 portraits + 1 portrait)
    const topH = 0.42;
    const botY = topH + gapNormY;
    const botH = 1 - botY;
    const colW = (1 - gapNormX * 2) / 3;
    return [
      { url: lands[0], x: 0, y: 0, w: 1, h: topH, isLandscape: true },
      { url: ports[0], x: 0, y: botY, w: colW, h: botH, isLandscape: false },
      { url: ports[1], x: colW + gapNormX, y: botY, w: colW, h: botH, isLandscape: false },
      { url: ports[2], x: (colW + gapNormX) * 2, y: botY, w: colW, h: botH, isLandscape: false },
    ];
  }

  if (lands.length === 2) {
    // Landscape top, 2 portraits middle, landscape bottom — super balanced magazine spread!
    const topH = 0.285;
    const botH = 0.285;
    const midY = topH + gapNormY;
    const midH = 1 - topH - botH - gapNormY * 2;
    const colW = (1 - gapNormX) / 2;
    return [
      { url: lands[0], x: 0, y: 0, w: 1, h: topH, isLandscape: true },
      { url: ports[0], x: 0, y: midY, w: colW, h: midH, isLandscape: false },
      { url: ports[1], x: colW + gapNormX, y: midY, w: colW, h: midH, isLandscape: false },
      { url: lands[1], x: 0, y: midY + midH + gapNormY, w: 1, h: botH, isLandscape: true },
    ];
  }

  if (lands.length >= 3) {
    // 2×2 landscape-friendly stacked rows
    const rowH = (1 - gapNormY) / 2;
    const colW = (1 - gapNormX) / 2;
    return [
      { url: clean[0], x: 0, y: 0, w: colW, h: rowH, isLandscape: isLand(clean[0]) },
      { url: clean[1], x: colW + gapNormX, y: 0, w: colW, h: rowH, isLandscape: isLand(clean[1]) },
      { url: clean[2], x: 0, y: rowH + gapNormY, w: colW, h: rowH, isLandscape: isLand(clean[2]) },
      { url: clean[3], x: colW + gapNormX, y: rowH + gapNormY, w: colW, h: rowH, isLandscape: isLand(clean[3]) },
    ];
  }

  // 4 portrait/square shots -> razor-sharp 2×2 editorial grid
  const colW = (1 - gapNormX) / 2;
  const rowH = (1 - gapNormY) / 2;
  return [
    { url: clean[0], x: 0, y: 0, w: colW, h: rowH, isLandscape: false },
    { url: clean[1], x: colW + gapNormX, y: 0, w: colW, h: rowH, isLandscape: false },
    { url: clean[2], x: 0, y: rowH + gapNormY, w: colW, h: rowH, isLandscape: false },
    { url: clean[3], x: colW + gapNormX, y: rowH + gapNormY, w: colW, h: rowH, isLandscape: false },
  ];
}

// ---------------------------------------------------------------------------
// Canvas 2D High-Resolution PNG Export
// ---------------------------------------------------------------------------

async function loadImageCorsSafe(url: string): Promise<{ img: HTMLImageElement; revoke?: () => void } | null> {
  if (!url) return null;

  // Attempt 1: direct load with crossOrigin anonymous (works for data URLs, same-origin, Pexels, etc.)
  const direct = await new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    if (!url.startsWith('data:') && !url.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
      img.referrerPolicy = 'no-referrer';
    }
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
  if (direct && direct.naturalWidth > 0) {
    return { img: direct };
  }

  // Attempt 2: fetch as blob to bypass picky image element CORS caching
  if (/^https?:\/\//i.test(url)) {
    try {
      const resp = await fetch(url, { mode: 'cors', credentials: 'omit' });
      if (!resp.ok) return null;
      const blob = await resp.blob();
      const objUrl = URL.createObjectURL(blob);
      const fromBlob = await new Promise<HTMLImageElement | null>((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = objUrl;
      });
      if (fromBlob && fromBlob.naturalWidth > 0) {
        return { img: fromBlob, revoke: () => URL.revokeObjectURL(objUrl) };
      }
      URL.revokeObjectURL(objUrl);
    } catch {
      return null;
    }
  }

  return null;
}

/**
 * Draws an image into a target box.
 * Uses smart cover (anchored higher for portraits so faces never crop) when ratios are compatible,
 * or clean contain on a quiet neutral ground when a landscape shot lands in a tall slot (or vice versa).
 */
function drawSmartImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  x: number,
  y: number,
  w: number,
  h: number,
  opts?: { bg?: string; forceCover?: boolean; anchorY?: number },
) {
  const bg = opts?.bg ?? '#EFECE6';
  ctx.save();
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);

  if (!img || img.naturalWidth <= 0 || img.naturalHeight <= 0) {
    ctx.strokeStyle = 'rgba(0,0,0,0.08)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    ctx.restore();
    return;
  }

  const natRatio = img.naturalWidth / img.naturalHeight;
  const boxRatio = w / h;
  const ratioMismatch = Math.max(natRatio / boxRatio, boxRatio / natRatio);
  const useContain = !opts?.forceCover && ratioMismatch > 1.78;

  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  if (useContain) {
    let drawW = w;
    let drawH = w / natRatio;
    if (drawH > h) {
      drawH = h;
      drawW = h * natRatio;
    }
    const dx = x + (w - drawW) / 2;
    const dy = y + (h - drawH) / 2;
    ctx.drawImage(img, dx, dy, drawW, drawH);
  } else {
    let drawW = w;
    let drawH = w / natRatio;
    if (drawH < h) {
      drawH = h;
      drawW = h * natRatio;
    }
    const anchorY = opts?.anchorY ?? (natRatio < 1 ? 0.18 : 0.5);
    const dx = x + (w - drawW) / 2;
    const dy = y + (h - drawH) * anchorY;
    ctx.drawImage(img, dx, dy, drawW, drawH);
  }

  ctx.restore();
}

function drawSpacedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  y: number,
  letterSpacing: number,
  align: CanvasTextAlign = 'center',
) {
  if (!text) return;
  const chars = Array.from(text);
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalW = widths.reduce((a, b) => a + b, 0) + Math.max(0, chars.length - 1) * letterSpacing;

  let startX = cx;
  if (align === 'center') startX = cx - totalW / 2;
  else if (align === 'right') startX = cx - totalW;

  ctx.textAlign = 'left';
  let cursor = startX;
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], cursor, y);
    cursor += widths[i] + letterSpacing;
  }
}

function fitFontSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  family: string,
  weight: string,
  initialPx: number,
  minPx: number,
  letterSpacingPx = 0,
): number {
  let size = initialPx;
  while (size > minPx) {
    ctx.font = `${weight} ${size}px ${family}`;
    const w = ctx.measureText(text).width + Math.max(0, text.length - 1) * letterSpacingPx;
    if (w <= maxWidth) return size;
    size -= 2;
  }
  return minPx;
}

function drawAgencyMark(
  ctx: CanvasRenderingContext2D,
  agency: AgencySettings,
  logoImg: HTMLImageElement | null,
  cx: number,
  cy: number,
  maxW: number,
  maxH: number,
  color: string,
  fontPx: number,
  invertLight?: boolean,
) {
  if (logoImg && logoImg.naturalWidth > 0 && logoImg.naturalHeight > 0) {
    const ratio = logoImg.naturalWidth / logoImg.naturalHeight;
    let dw = maxW;
    let dh = dw / ratio;
    if (dh > maxH) {
      dh = maxH;
      dw = dh * ratio;
    }
    ctx.save();
    if (invertLight) {
      ctx.filter = 'brightness(0) invert(1)';
    }
    ctx.drawImage(logoImg, cx - dw / 2, cy - dh / 2, dw, dh);
    ctx.restore();
    return;
  }

  const name = getAgencyDisplayName(agency).toUpperCase();
  ctx.save();
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  const fitted = fitFontSize(ctx, name, maxW, "'Playfair Display', Georgia, serif", '500', fontPx, 16, fontPx * 0.22);
  ctx.font = `500 ${fitted}px 'Playfair Display', Georgia, serif`;
  drawSpacedText(ctx, name, cx, cy, fitted * 0.22, 'center');
  ctx.restore();
}

function renderFrontCard(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  cardW: number,
  cardH: number,
  model: Model,
  agency: AgencySettings,
  coverImg: HTMLImageElement | null,
  logoImg: HTMLImageElement | null,
  invertLogo: boolean,
  options: CompCardOptions,
) {
  const isClassic = options.style === 'editorial-classic';
  const frontVariant = options.frontLogoVariant;
  const displayName = model.name.trim();

  ctx.save();
  ctx.translate(ox, oy);

  if (isClassic) {
    // Warm ivory gallery paper
    ctx.fillStyle = '#FAF9F6';
    ctx.fillRect(0, 0, cardW, cardH);

    // Subtle inner gallery rule with vertical 3:4 portrait framing
    const padX = Math.round(cardW * 0.1);
    const topBand = Math.round(cardH * 0.074);
    const botBand = Math.round(cardH * 0.138);

    // Top Agency logo / wordmark
    if (frontVariant !== 'none') {
      if (frontVariant === 'negative') {
        const badgeW = Math.round(cardW * 0.5);
        const badgeH = Math.round(topBand * 0.68);
        const badgeX = (cardW - badgeW) / 2;
        const badgeY = topBand * 0.45 - badgeH / 2;
        ctx.fillStyle = '#111111';
        ctx.fillRect(badgeX, badgeY, badgeW, badgeH);
        drawAgencyMark(
          ctx,
          agency,
          logoImg,
          cardW / 2,
          topBand * 0.45,
          badgeW * 0.84,
          Math.round(badgeH * 0.72),
          '#FFFFFF',
          Math.round(cardW * 0.024),
          invertLogo,
        );
      } else {
        drawAgencyMark(
          ctx,
          agency,
          logoImg,
          cardW / 2,
          topBand * 0.5,
          cardW * 0.46,
          Math.round(topBand * 0.5),
          '#111111',
          Math.round(cardW * 0.025),
          invertLogo,
        );
      }
    }

    // Thin divider rule below agency mark
    ctx.fillStyle = '#D8D4CB';
    ctx.fillRect(padX, topBand * 0.88, cardW - padX * 2, 1.5);

    // Framed editorial portrait (~0.73 vertical ratio)
    const imgX = padX;
    const imgY = topBand + Math.round(cardH * 0.015);
    const imgW = cardW - padX * 2;
    const imgH = cardH - imgY - botBand;
    drawSmartImage(ctx, coverImg, imgX, imgY, imgW, imgH, { bg: '#EFECE5', anchorY: 0.18 });

    // Subtle frame outline
    ctx.strokeStyle = 'rgba(17,17,17,0.08)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(imgX, imgY, imgW, imgH);

    // Editorial Model Name underneath portrait
    const footerCenterY = cardH - botBand * 0.5;
    ctx.fillStyle = '#111111';
    ctx.textBaseline = 'middle';
    const nameSize = fitFontSize(
      ctx,
      displayName,
      cardW - padX * 2,
      "'Playfair Display', Georgia, serif",
      '500',
      Math.round(cardW * 0.072),
      32,
      2,
    );
    ctx.font = `500 ${nameSize}px 'Playfair Display', Georgia, serif`;
    drawSpacedText(ctx, displayName, cardW / 2, footerCenterY - cardH * 0.014, 2, 'center');

    // Subtle city / agency kicker underneath name
    const subParts = [agency.city?.trim(), model.division].filter(Boolean).join('  ·  ').toUpperCase();
    ctx.fillStyle = '#6E6B63';
    ctx.font = `500 ${Math.round(cardW * 0.017)}px 'Inter', system-ui, sans-serif`;
    drawSpacedText(ctx, subParts, cardW / 2, footerCenterY + cardH * 0.032, 3.2, 'center');
  } else {
    // Full-Bleed Modern
    ctx.fillStyle = '#0D0D0D';
    ctx.fillRect(0, 0, cardW, cardH);

    drawSmartImage(ctx, coverImg, 0, 0, cardW, cardH, {
      bg: '#161616',
      forceCover: true,
      anchorY: 0.18,
    });

    // Top scrim tailored to selected logo contrast
    if (frontVariant === 'negative') {
      const topGrad = ctx.createLinearGradient(0, 0, 0, cardH * 0.22);
      topGrad.addColorStop(0, 'rgba(0,0,0,0.62)');
      topGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = topGrad;
      ctx.fillRect(0, 0, cardW, cardH * 0.22);
    } else if (frontVariant === 'standard') {
      const topGrad = ctx.createLinearGradient(0, 0, 0, cardH * 0.18);
      topGrad.addColorStop(0, 'rgba(255,255,255,0.82)');
      topGrad.addColorStop(0.55, 'rgba(255,255,255,0.42)');
      topGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = topGrad;
      ctx.fillRect(0, 0, cardW, cardH * 0.18);
    }

    // Bottom measured scrim for monumental white model name
    const botGrad = ctx.createLinearGradient(0, cardH * 0.62, 0, cardH);
    botGrad.addColorStop(0, 'rgba(0,0,0,0)');
    botGrad.addColorStop(0.55, 'rgba(0,0,0,0.42)');
    botGrad.addColorStop(1, 'rgba(0,0,0,0.82)');
    ctx.fillStyle = botGrad;
    ctx.fillRect(0, cardH * 0.62, cardW, cardH * 0.38);

    // Top agency mark
    if (frontVariant !== 'none') {
      drawAgencyMark(
        ctx,
        agency,
        logoImg,
        cardW / 2,
        Math.round(cardH * 0.068),
        cardW * 0.44,
        Math.round(cardH * 0.044),
        frontVariant === 'negative' ? '#FFFFFF' : '#111111',
        Math.round(cardW * 0.025),
        invertLogo,
      );
    }

    // Monumental bottom white name
    const namePadX = Math.round(cardW * 0.075);
    ctx.fillStyle = '#FFFFFF';
    ctx.textBaseline = 'alphabetic';
    const nameSize = fitFontSize(
      ctx,
      displayName,
      cardW - namePadX * 2,
      "'Playfair Display', Georgia, serif",
      '500',
      Math.round(cardW * 0.088),
      36,
      2,
    );
    ctx.font = `500 ${nameSize}px 'Playfair Display', Georgia, serif`;
    drawSpacedText(ctx, displayName, cardW / 2, cardH - Math.round(cardH * 0.082), 2, 'center');

    // Fine white underline rule + city/division subtitle
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    const ruleW = Math.round(cardW * 0.14);
    ctx.fillRect(cardW / 2 - ruleW / 2, cardH - Math.round(cardH * 0.061), ruleW, 1.5);

    const sub = [getAgencyDisplayName(agency), agency.city?.trim(), model.division].filter(Boolean).join('  ·  ').toUpperCase();
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.font = `500 ${Math.round(cardW * 0.0165)}px 'Inter', system-ui, sans-serif`;
    drawSpacedText(ctx, sub, cardW / 2, cardH - Math.round(cardH * 0.036), 3, 'center');
  }

  ctx.restore();
}

function renderBackCard(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  cardW: number,
  cardH: number,
  model: Model,
  agency: AgencySettings,
  backUrls: string[],
  backImgs: Record<string, HTMLImageElement | null>,
  orientations: Record<string, boolean>,
  logoImg: HTMLImageElement | null,
  invertLogo: boolean,
  options: CompCardOptions,
  lang: Language,
) {
  const isClassic = options.style === 'editorial-classic';
  const backVariant = options.backLogoVariant;
  const backFooterDark = backVariant === 'negative';
  const measures = buildCompCardMeasures(model, options, lang);
  const igHandle = options.showInstagram ? normalizeInstagramHandle(model.instagram) : '';
  const contactDirectLine = options.showContacts
    ? [agency.email?.trim(), agency.phone?.trim()].filter(Boolean).join('  ·  ')
    : '';
  const websiteLine = options.showContacts ? (agency.website?.trim() ?? '') : '';

  ctx.save();
  ctx.translate(ox, oy);

  // Canvas background
  ctx.fillStyle = isClassic ? '#FAF9F6' : '#FFFFFF';
  ctx.fillRect(0, 0, cardW, cardH);

  // Outer margin for header, measurements and footer; narrower inner column for vertical 3:4 photo grid
  const padX = Math.round(cardW * 0.065);
  const gridPadX = Math.round(cardW * 0.115);
  const topPad = Math.round(cardH * 0.028);
  const headerH = Math.round(cardH * 0.048);
  const footerH = Math.round(cardH * 0.104);
  const measureZoneH = Math.round(cardH * (measures.length > 4 ? 0.092 : 0.072));

  // Header: Model name on left, subtle Agency / City on right
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isClassic ? '#111111' : '#0A0A0A';
  const hdrNameSize = fitFontSize(
    ctx,
    model.name,
    cardW * 0.56,
    "'Playfair Display', Georgia, serif",
    '500',
    Math.round(cardW * 0.04),
    20,
    1,
  );
  ctx.font = `500 ${hdrNameSize}px 'Playfair Display', Georgia, serif`;
  ctx.textAlign = 'left';
  ctx.fillText(model.name, padX, topPad + headerH * 0.36);

  const rightLabel = (isClassic ? getAgencyDisplayName(agency) : model.division).toUpperCase();
  ctx.fillStyle = isClassic ? '#6E6B63' : '#111111';
  ctx.font = `600 ${Math.round(cardW * 0.0165)}px 'Inter', system-ui, sans-serif`;
  drawSpacedText(ctx, rightLabel, cardW - padX, topPad + headerH * 0.38, 2.6, 'right');

  // Hairline under header
  ctx.fillStyle = isClassic ? '#D8D4CB' : '#111111';
  ctx.fillRect(padX, topPad + headerH * 0.78, cardW - padX * 2, isClassic ? 1.5 : 2);

  // Photo grid zone — centered vertical column so 2×2 shots stay true 3:4 portrait
  const gridX = gridPadX;
  const gridY = topPad + headerH + Math.round(cardH * 0.012);
  const gridW = cardW - gridPadX * 2;
  const gridH = cardH - gridY - measureZoneH - footerH - Math.round(cardH * 0.022);

  const slots = computeBackGridSlots(backUrls, orientations, 0.024, 0.018);
  for (const s of slots) {
    drawSmartImage(
      ctx,
      backImgs[s.url] ?? null,
      gridX + s.x * gridW,
      gridY + s.y * gridH,
      s.w * gridW,
      s.h * gridH,
      {
        bg: isClassic ? '#EFECE5' : '#F3F3F1',
        anchorY: s.isLandscape ? 0.5 : 0.18,
      },
    );
  }

  // Measurements bar
  const mTop = gridY + gridH + Math.round(cardH * 0.022);
  ctx.fillStyle = isClassic ? '#D8D4CB' : '#111111';
  ctx.fillRect(padX, mTop, cardW - padX * 2, isClassic ? 1.5 : 2);

  const mInnerY = mTop + Math.round(cardH * 0.014);
  const mInnerH = measureZoneH - Math.round(cardH * 0.028);

  if (measures.length > 0) {
    const cols = measures.length <= 4 ? measures.length : Math.ceil(measures.length / 2);
    const rows = measures.length <= 4 ? 1 : 2;
    const cellW = (cardW - padX * 2) / cols;
    const rowH = mInnerH / rows;

    measures.forEach((item, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const cx = padX + c * cellW + cellW / 2;
      const cy = mInnerY + r * rowH + rowH / 2;

      ctx.fillStyle = isClassic ? '#7A766E' : '#555555';
      ctx.font = `600 ${Math.round(cardW * 0.0135)}px 'Inter', system-ui, sans-serif`;
      ctx.textBaseline = 'middle';
      drawSpacedText(ctx, item.label.toUpperCase(), cx, cy - rowH * 0.2, 1.8, 'center');

      ctx.fillStyle = '#111111';
      const valFontPx = fitFontSize(
        ctx,
        item.value,
        cellW - 14,
        "'Inter', system-ui, sans-serif",
        '600',
        Math.round(cardW * (options.showUsUk ? 0.0175 : 0.021)),
        13,
      );
      ctx.font = `600 ${valFontPx}px 'Inter', system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(item.value, cx, cy + rowH * 0.19);
    });
  }

  // Bottom divider / background matching selected back logo variant
  const footTop = cardH - footerH;
  if (backFooterDark) {
    ctx.fillStyle = '#0D0D0D';
    ctx.fillRect(0, footTop, cardW, footerH);
  } else if (isClassic) {
    ctx.fillStyle = '#D8D4CB';
    ctx.fillRect(padX, footTop, cardW - padX * 2, 1.5);
  } else {
    ctx.fillStyle = '#111111';
    ctx.fillRect(padX, footTop, cardW - padX * 2, 2);
  }

  // Footer content: Agency Logo on left, contacts + IG on right
  const footCenterY = footTop + footerH * 0.5;
  const footTextPrimary = backFooterDark ? '#FFFFFF' : '#111111';
  const footTextMuted = backFooterDark ? 'rgba(255,255,255,0.78)' : '#6E6B63';

  if (backVariant !== 'none') {
    if (logoImg && logoImg.naturalWidth > 0 && logoImg.naturalHeight > 0) {
      const ratio = logoImg.naturalWidth / logoImg.naturalHeight;
      let dw = cardW * 0.2;
      let dh = dw / ratio;
      if (dh > footerH * 0.44) {
        dh = footerH * 0.44;
        dw = dh * ratio;
      }
      ctx.save();
      if (invertLogo) ctx.filter = 'brightness(0) invert(1)';
      ctx.drawImage(logoImg, padX, footCenterY - dh / 2, dw, dh);
      ctx.restore();
    } else {
      ctx.fillStyle = footTextPrimary;
      ctx.textBaseline = 'middle';
      const agencyName = getAgencyDisplayName(agency).toUpperCase();
      const fitted = fitFontSize(
        ctx,
        agencyName,
        cardW * 0.34,
        "'Playfair Display', Georgia, serif",
        '500',
        Math.round(cardW * 0.023),
        15,
        3,
      );
      ctx.font = `500 ${fitted}px 'Playfair Display', Georgia, serif`;
      drawSpacedText(ctx, agencyName, padX, footCenterY, 3, 'left');
    }
  }

  // Right-aligned multi-line contact + website + Instagram stack (website always on its own line)
  const stackLines: Array<{ text: string; color: string; weight: string; sizePx: number }> = [];
  if (contactDirectLine) {
    stackLines.push({
      text: contactDirectLine,
      color: footTextMuted,
      weight: '500',
      sizePx: Math.round(cardW * 0.0145),
    });
  }
  if (websiteLine) {
    stackLines.push({
      text: websiteLine,
      color: footTextMuted,
      weight: '500',
      sizePx: Math.round(cardW * 0.0145),
    });
  }
  if (igHandle) {
    stackLines.push({
      text: `Instagram ${igHandle}`,
      color: footTextPrimary,
      weight: '600',
      sizePx: Math.round(cardW * 0.0148),
    });
  }

  const maxContactW = cardW * 0.6;
  const lineStep = Math.round(cardH * 0.0215);
  const startY = footCenterY - ((stackLines.length - 1) * lineStep) / 2;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'right';
  stackLines.forEach((ln, idx) => {
    const fitted = fitFontSize(
      ctx,
      ln.text,
      maxContactW,
      "'Inter', system-ui, sans-serif",
      ln.weight,
      ln.sizePx,
      11,
    );
    ctx.fillStyle = ln.color;
    ctx.font = `${ln.weight} ${fitted}px 'Inter', system-ui, sans-serif`;
    ctx.fillText(ln.text, cardW - padX, startY + idx * lineStep);
  });

  ctx.restore();
}

export async function exportCompCardPng(params: {
  model: Model;
  agency: AgencySettings;
  coverUrl: string;
  backUrls: string[];
  options: CompCardOptions;
  mode: CompCardExportMode;
  lang?: Language;
}): Promise<{ downloaded: boolean; skippedRemoteImages: number }> {
  const { model, agency, coverUrl, backUrls, options, mode, lang = 'it' } = params;

  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await document.fonts.ready;
    } catch {
      // ignore
    }
  }

  const cardW = 1240; // ~A5 @ 210+ DPI crispness, light enough for WhatsApp/email
  const cardH = 1754;
  const gap = mode === 'spread' ? 48 : 0;
  const pad = mode === 'spread' ? 48 : 0;

  const canvasW = mode === 'spread' ? cardW * 2 + gap + pad * 2 : cardW;
  const canvasH = mode === 'spread' ? cardH + pad * 2 : cardH;

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas context unavailable');

  // Load all images in parallel
  const revokers: Array<() => void> = [];
  let skippedRemoteImages = 0;

  const uniqueBack = backUrls.filter(Boolean).slice(0, 4);
  const frontLogoResolved = resolveAgencyLogo(agency, options.frontLogoVariant);
  const backLogoResolved = resolveAgencyLogo(agency, options.backLogoVariant);
  const sameLogoUrl =
    Boolean(frontLogoResolved.src) && frontLogoResolved.src === backLogoResolved.src;

  const [coverLoaded, frontLogoLoaded, backLogoLoaded, ...backLoadedList] = await Promise.all([
    mode !== 'back' ? loadImageCorsSafe(coverUrl) : Promise.resolve(null),
    mode !== 'back' && frontLogoResolved.src
      ? loadImageCorsSafe(frontLogoResolved.src)
      : Promise.resolve(null),
    mode !== 'front' && backLogoResolved.src && !(mode !== 'back' && sameLogoUrl)
      ? loadImageCorsSafe(backLogoResolved.src)
      : Promise.resolve(null),
    ...(mode !== 'front' ? uniqueBack.map((u) => loadImageCorsSafe(u)) : []),
  ]);

  const effectiveBackLogoLoaded =
    mode !== 'back' && sameLogoUrl ? frontLogoLoaded : backLogoLoaded;

  if (coverLoaded?.revoke) revokers.push(coverLoaded.revoke);
  if (frontLogoLoaded?.revoke) revokers.push(frontLogoLoaded.revoke);
  if (backLogoLoaded?.revoke) revokers.push(backLogoLoaded.revoke);
  if (mode !== 'back' && coverUrl && !coverLoaded) skippedRemoteImages += 1;

  const backImgs: Record<string, HTMLImageElement | null> = {};
  const orientations: Record<string, boolean> = {};
  uniqueBack.forEach((u, idx) => {
    const res = backLoadedList[idx];
    if (res?.revoke) revokers.push(res.revoke);
    if (res?.img) {
      backImgs[u] = res.img;
      orientations[u] = res.img.naturalWidth > res.img.naturalHeight;
    } else {
      backImgs[u] = null;
      orientations[u] = false;
      if (mode !== 'front') skippedRemoteImages += 1;
    }
  });

  // Outer studio mat background for spread
  if (mode === 'spread') {
    ctx.fillStyle = '#EAE8E2';
    ctx.fillRect(0, 0, canvasW, canvasH);
    // Subtle hairline shadow behind both A5 sheets
    ctx.fillStyle = 'rgba(0,0,0,0.06)';
    ctx.fillRect(pad + 6, pad + 10, cardW, cardH);
    ctx.fillRect(pad + cardW + gap + 6, pad + 10, cardW, cardH);
  }

  if (mode === 'spread' || mode === 'front') {
    renderFrontCard(
      ctx,
      pad,
      pad,
      cardW,
      cardH,
      model,
      agency,
      coverLoaded?.img ?? null,
      frontLogoLoaded?.img ?? null,
      frontLogoResolved.cssInvert,
      options,
    );
  }

  if (mode === 'spread' || mode === 'back') {
    renderBackCard(
      ctx,
      mode === 'spread' ? pad + cardW + gap : 0,
      pad,
      cardW,
      cardH,
      model,
      agency,
      uniqueBack,
      backImgs,
      orientations,
      effectiveBackLogoLoaded?.img ?? null,
      backLogoResolved.cssInvert,
      options,
      lang,
    );
  }

  const slug = (model.slug || model.name || 'comp-card')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const suffix = mode === 'spread' ? 'front-back' : mode;
  const filename = `${slug}-comp-card-${suffix}.png`;

  await new Promise<void>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('PNG export failed'));
          return;
        }
        const dlUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = dlUrl;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(dlUrl), 1500);
        resolve();
      },
      'image/png',
      1,
    );
  });

  revokers.forEach((fn) => fn());
  return { downloaded: true, skippedRemoteImages };
}

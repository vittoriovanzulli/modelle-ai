import type { Model, LookalikeResult, Casting, Option } from './types';

const BOOKERS = ['Giulia Sartori', 'Marco Bellini', 'Elena Vitale', 'Tommaso Riva'];
const UPDATED = ['2026-12-22', '2026-12-19', '2026-12-15', '2026-12-10', '2026-11-28'];
const WEIGHTS = [55, 58, 54, 50, 57, 62, 49, 59, 74, 78, 72, 76];
const CUPS = [1, 1, 2, 0, 1, 1, 0, 2, 0, 0, 1, 0]; // index into ['A','B','C','D']
const CUP_NAMES = ['A', 'B', 'C', 'D'];
const HAIRSTYLES_SEED: Model['hairstyle'][] = [
  'Lunghi', 'Lunghi', 'Treccine', 'Medi', 'Lunghi', 'Medi',
  'Lunghi', 'Lunghi', 'Corti', 'Afro', 'Corti', 'Rasati',
];
const TRAITS: Model['traits'][] = [
  { tattoos: true, piercings: false, scars: false, freckles: false, teeth: true, sport: true },
  { tattoos: false, piercings: false, scars: false, freckles: false, teeth: true, sport: true },
  { tattoos: true, piercings: true, scars: false, freckles: false, teeth: true, sport: false },
  { tattoos: false, piercings: false, scars: false, freckles: true, teeth: true, sport: true },
  { tattoos: false, piercings: false, scars: false, freckles: false, teeth: true, sport: true },
  { tattoos: true, piercings: false, scars: true, freckles: true, teeth: false, sport: false },
  { tattoos: false, piercings: false, scars: false, freckles: false, teeth: true, sport: true },
  { tattoos: false, piercings: true, scars: false, freckles: false, teeth: true, sport: true },
  { tattoos: false, piercings: false, scars: false, freckles: false, teeth: true, sport: true },
  { tattoos: true, piercings: false, scars: false, freckles: false, teeth: true, sport: true },
  { tattoos: false, piercings: false, scars: false, freckles: false, teeth: true, sport: true },
  { tattoos: false, piercings: false, scars: false, freckles: false, teeth: true, sport: false },
];

export function decorate(model: Model, index: number): Model {
  return {
    ...model,
    booker: BOOKERS[index % BOOKERS.length],
    lastUpdated: UPDATED[index % UPDATED.length],
    weightKg: WEIGHTS[index % WEIGHTS.length],
    cup: CUP_NAMES[CUPS[index % CUPS.length]],
    hairstyle: HAIRSTYLES_SEED[index % HAIRSTYLES_SEED.length],
    traits: TRAITS[index % TRAITS.length],
  };
}

export function buildCastings(_model: Model): Casting[] {
  return [
    { client: 'Gucci', type: 'Sfilata SS26', date: '2026-11-12', outcome: 'confirmed' },
    { client: 'Prada', type: 'Casting show', date: '2026-10-30', outcome: 'option' },
    { client: 'Max Mara', type: 'Campagna FW26', date: '2026-10-14', outcome: 'confirmed' },
    { client: 'Bottega Veneta', type: 'Casting editoriale', date: '2026-09-28', outcome: 'canceled' },
    { client: 'Ferragamo', type: 'Showroom', date: '2026-09-10', outcome: 'option' },
    { client: 'Armani', type: 'Sfilata MS26', date: '2026-08-22', outcome: 'confirmed' },
  ];
}

export function buildOptions(_model: Model): Option[] {
  return [
    { rank: 1, client: 'Dior', project: 'Campagna Croisière', date: '2027-01-15' },
    { rank: 2, client: 'Vogue Italia', project: 'Editoriale Natale', date: '2026-12-28' },
    { rank: 3, client: 'Cosmopolitan', project: 'Copertina Febbraio', date: '2027-02-02' },
  ];
}

export type VisualTraitCategory = 'skin' | 'ethnicity' | 'hair' | 'eyes' | 'face' | 'vibe';

export interface EditableVisualTrait {
  id: string;
  category: VisualTraitCategory;
  label: string;
  value: string;
  enabled: boolean;
  weight: number; // 1 = standard, 2 = prioritario
}

export interface RawVisionAnalysis {
  skinTone: {
    bucket: 'fair' | 'olive' | 'medium' | 'deep';
    label: string;
    undertone: string;
    freckles: boolean;
  };
  ethnicity?: string;
  hair: {
    color: string;
    colorIt: string;
    style: string;
    styleIt: string;
    hairstyle: Model['hairstyle'];
  };
  eyes: {
    color: string;
    colorIt: string;
    shape: string;
  };
  facialFeatures: {
    faceShape: string;
    faceShapeIt: string;
    cheekbones: string;
    lips: string;
    brows: string;
    jawline: string;
    summaryTags: string[];
  };
  vibe: {
    aesthetic: string;
    moodIt: string;
    suggestedTags: string[];
  };
  subjectSummary: string;
}

export interface VisualAnalysisResult {
  title: string;
  source: 'gemini' | 'preset' | 'offline';
  modelUsed?: string;
  errorNotice?: string;
  raw: RawVisionAnalysis;
  editableTraits: EditableVisualTrait[];
}

export interface LookalikeScoreEntry {
  pct: number;
  why: string;
  matchedTraits: string[];
  visualMatch?: boolean;
}

export interface LookalikeConstraints {
  minHeight: boolean;
  inTownOnly: boolean;
  availableTomorrow: boolean;
}

export interface LookalikePreset {
  name: string;
  emoji: string;
  whyFor: (m: Model) => string;
  scoreFor: (m: Model) => number;
}

export const LOOKALIKE_PRESETS: LookalikePreset[] = [
  {
    name: 'Look Editoriale Androgino',
    emoji: '◆',
    scoreFor: (m) => {
      let s = 58;
      if (m.tags.includes('Editorial')) s += 22;
      if (m.tags.includes('Runway')) s += 12;
      if (['Corti', 'Medi', 'Rasati'].includes(m.hairstyle)) s += 8;
      if (['Neri', 'Grigi'].includes(m.eyes)) s += 6;
      return Math.min(98, s);
    },
    whyFor: (m) =>
      `Lineamenti ${m.tags.includes('Editorial') ? 'spigolosi e contemporanei' : 'morbidi ma versatili'}, sguardo ${m.eyes.toLowerCase()} intenso e proporzioni ${m.tags.includes('Runway') ? 'da passerella' : 'editoriali'}.`,
  },
  {
    name: 'Bellezza Mediterranea Classica',
    emoji: '●',
    scoreFor: (m) => {
      let s = 55;
      if (['Marroni', 'Neri', 'Hazel'].includes(m.eyes)) s += 20;
      if (['Castano chiaro', 'Castano scuro', 'Neri'].includes(m.hair)) s += 15;
      if (m.tags.includes('Beauty')) s += 12;
      return Math.min(98, s);
    },
    whyFor: (m) =>
      `Carnagione calda, capelli ${m.hair.toLowerCase()} e occhi ${m.eyes.toLowerCase()}: armonia classica da beauty e campagna.`,
  },
  {
    name: 'Viso Commercial Fresco',
    emoji: '○',
    scoreFor: (m) => {
      let s = 56;
      if (m.tags.includes('Commercial')) s += 24;
      if (m.traits.teeth) s += 10;
      if (m.traits.freckles) s += 8;
      if (m.tags.includes('Swimwear')) s += 5;
      return Math.min(98, s);
    },
    whyFor: (m) =>
      `Sorriso ${m.traits.teeth ? 'fresco e aperto' : 'discreto'}, ${m.traits.freckles ? 'lentiggini carismatiche' : 'pelle pulita'} e energia ${m.tags.includes('Commercial') ? 'commerciale autentica' : 'naturale'}.`,
  },
];

export function computeLookalike(preset: LookalikePreset, models: Model[]): LookalikeResult {
  const scores: LookalikeResult['scores'] = {};
  for (const m of models) {
    scores[m.id] = { pct: preset.scoreFor(m), why: preset.whyFor(m) };
  }
  return { presetName: preset.name, scores };
}

export function buildEditableTraits(raw: RawVisionAnalysis): EditableVisualTrait[] {
  const traits: EditableVisualTrait[] = [
    {
      id: 'skin-tone',
      category: 'skin',
      label: 'Pelle',
      value: `${raw.skinTone.label}${raw.skinTone.undertone ? ` · ${raw.skinTone.undertone}` : ''}${raw.skinTone.freckles ? ' / Lentiggini' : ''}`,
      enabled: true,
      weight: 1,
    },
    ...(raw.ethnicity
      ? [
          {
            id: 'ethnicity',
            category: 'ethnicity' as const,
            label: 'Ethnicity',
            value: raw.ethnicity,
            enabled: true,
            weight: 1,
          },
        ]
      : []),
    {
      id: 'hair-color',
      category: 'hair',
      label: 'Capelli',
      value: `${raw.hair.colorIt}, ${raw.hair.styleIt}`,
      enabled: true,
      weight: 1,
    },
    {
      id: 'hairstyle',
      category: 'hair',
      label: 'Hairstyle',
      value: raw.hair.hairstyle,
      enabled: true,
      weight: 1,
    },
    {
      id: 'eyes',
      category: 'eyes',
      label: 'Occhi',
      value: `${raw.eyes.colorIt}${raw.eyes.shape ? ` · ${raw.eyes.shape}` : ''}`,
      enabled: true,
      weight: 1,
    },
    {
      id: 'face-shape',
      category: 'face',
      label: 'Viso',
      value: raw.facialFeatures.faceShapeIt || raw.facialFeatures.faceShape,
      enabled: true,
      weight: 1,
    },
  ];

  const detailParts = [
    raw.facialFeatures.cheekbones ? `Zigomi: ${raw.facialFeatures.cheekbones}` : '',
    raw.facialFeatures.brows ? `Sopracciglia: ${raw.facialFeatures.brows}` : '',
    raw.facialFeatures.jawline ? `Mascellare: ${raw.facialFeatures.jawline}` : '',
  ].filter(Boolean);

  if (detailParts.length > 0) {
    traits.push({
      id: 'face-details',
      category: 'face',
      label: 'Tratti',
      value: raw.facialFeatures.summaryTags.length > 0
        ? raw.facialFeatures.summaryTags.slice(0, 3).join(', ')
        : detailParts[0],
      enabled: true,
      weight: 1,
    });
  }

  traits.push({
    id: 'vibe',
    category: 'vibe',
    label: 'Vibe',
    value: raw.vibe.moodIt || raw.vibe.aesthetic,
    enabled: true,
    weight: 1,
  });

  if (raw.vibe.suggestedTags.length > 0) {
    traits.push({
      id: 'vibe-tags',
      category: 'vibe',
      label: 'Casting',
      value: raw.vibe.suggestedTags.slice(0, 3).join(', '),
      enabled: true,
      weight: 1,
    });
  }

  return traits;
}

export function presetToVisualAnalysis(preset: LookalikePreset): VisualAnalysisResult {
  if (preset.name.includes('Androgino')) {
    const raw: RawVisionAnalysis = {
      skinTone: { bucket: 'fair', label: 'Chiara / Porcellana', undertone: 'Neutro-freddo', freckles: false },
      ethnicity: 'European / White',
      hair: { color: 'Black', colorIt: 'Neri', style: 'Short / Sharp', styleIt: 'Corto o scalato', hairstyle: 'Corti' },
      eyes: { color: 'Grey', colorIt: 'Grigi', shape: 'Intensi e allungati' },
      facialFeatures: {
        faceShape: 'Angular/Square',
        faceShapeIt: 'Angoloso',
        cheekbones: 'Alti e scolpiti',
        lips: 'Naturali definite',
        brows: 'Dritte e marcate',
        jawline: 'Definita',
        summaryTags: ['Zigomi alti', 'Sguardo intenso', 'Lineamenti spigolosi'],
      },
      vibe: {
        aesthetic: 'High-fashion androgynous',
        moodIt: 'Editoriale Androgino',
        suggestedTags: ['Editorial', 'Runway', 'Luxury'],
      },
      subjectSummary: 'Profilo high-fashion dai lineamenti scolpiti, perfetto per editoriale avanguardia e passerella.',
    };
    return { title: preset.name, source: 'preset', raw, editableTraits: buildEditableTraits(raw) };
  }
  if (preset.name.includes('Mediterranea')) {
    const raw: RawVisionAnalysis = {
      skinTone: { bucket: 'olive', label: 'Oliva / Mediterranea', undertone: 'Caldo', freckles: false },
      ethnicity: 'European / White',
      hair: { color: 'Dark Brown', colorIt: 'Castano scuro', style: 'Wavy', styleIt: 'Mosso naturale', hairstyle: 'Lunghi' },
      eyes: { color: 'Brown', colorIt: 'Marroni', shape: 'A mandorla' },
      facialFeatures: {
        faceShape: 'Oval',
        faceShapeIt: 'Ovale',
        cheekbones: 'Morbide e pronunciate',
        lips: 'Piene naturali',
        brows: 'Folte ad arco',
        jawline: 'Armonica',
        summaryTags: ['Armonia classica', 'Labbra piene', 'Sguardo caldo'],
      },
      vibe: {
        aesthetic: 'Sensual Mediterranean',
        moodIt: 'Bellezza Mediterranea',
        suggestedTags: ['Beauty', 'Luxury', 'Editorial'],
      },
      subjectSummary: 'Estetica calda e sensuale dal fascino mediterraneo, ideale per campagne beauty e luxury.',
    };
    return { title: preset.name, source: 'preset', raw, editableTraits: buildEditableTraits(raw) };
  }
  const raw: RawVisionAnalysis = {
    skinTone: { bucket: 'fair', label: 'Chiara / Luminosa', undertone: 'Caldo', freckles: true },
    ethnicity: 'European / White',
    hair: { color: 'Blonde', colorIt: 'Biondo', style: 'Wavy', styleIt: 'Naturale mosso', hairstyle: 'Medi' },
    eyes: { color: 'Hazel', colorIt: 'Hazel', shape: 'Aperti e luminosi' },
    facialFeatures: {
      faceShape: 'Heart',
      faceShapeIt: 'A cuore',
      cheekbones: 'Sorriso aperto',
      lips: 'Naturali fresche',
      brows: 'Naturali leggere',
      jawline: 'Delicata',
      summaryTags: ['Sorriso fresco', 'Lentiggini naturali', 'Energia spontanea'],
    },
    vibe: {
      aesthetic: 'Classic commercial',
      moodIt: 'Commercial Fresco',
      suggestedTags: ['Commercial', 'Swimwear', 'Beauty'],
    },
    subjectSummary: 'Viso luminoso e autentico con forte appealing commerciale per e-commerce, lifestyle e skincare.',
  };
  return { title: preset.name, source: 'preset', raw, editableTraits: buildEditableTraits(raw) };
}

export function offlineImageFallbackAnalysis(
  dataUrl: string,
  fileName: string,
  errorNotice?: string,
): Promise<VisualAnalysisResult> {
  return new Promise((resolve) => {
    const label = fileName.replace(/\.[^.]+$/, '').slice(0, 28) || 'Foto caricata';
    const buildFromPreset = (p: LookalikePreset): VisualAnalysisResult => {
      const converted = presetToVisualAnalysis(p);
      return {
        ...converted,
        title: `Foto: ${label}`,
        source: 'offline',
        errorNotice:
          errorNotice || 'Modalità offline locale: stima cromatica di fallback (riconnettiti per Gemini Vision).',
      };
    };

    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 24;
        canvas.height = 24;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('no ctx');
        ctx.drawImage(img, 0, 0, 24, 24);
        const { data } = ctx.getImageData(0, 0, 24, 24);
        let r = 0;
        let g = 0;
        let b = 0;
        const count = data.length / 4;
        for (let i = 0; i < data.length; i += 4) {
          r += data[i];
          g += data[i + 1];
          b += data[i + 2];
        }
        r /= count;
        g /= count;
        b /= count;
        const brightness = (r + g + b) / 3;
        const warmth = r - b;
        const base =
          brightness < 115
            ? LOOKALIKE_PRESETS[0]
            : warmth > 18
              ? LOOKALIKE_PRESETS[1]
              : LOOKALIKE_PRESETS[2];
        resolve(buildFromPreset(base));
      } catch {
        resolve(buildFromPreset(LOOKALIKE_PRESETS[0]));
      }
    };
    img.onerror = () => resolve(buildFromPreset(LOOKALIKE_PRESETS[0]));
    img.src = dataUrl;
  });
}

function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

const HAIR_SYNONYMS: Array<{ keys: string[]; modelKeys: string[]; label: string }> = [
  { keys: ['platino', 'platinum'], modelKeys: ['platino', 'biondo'], label: 'Capelli platino' },
  { keys: ['cenere', 'ash'], modelKeys: ['cenere', 'biondo'], label: 'Capelli cenere' },
  { keys: ['biondo scuro', 'dark blonde'], modelKeys: ['biondo scuro', 'biondo'], label: 'Capelli biondo scuro' },
  { keys: ['biond', 'blonde', 'mie', 'dorat'], modelKeys: ['biondo', 'platino', 'cenere'], label: 'Capelli biondi' },
  { keys: ['neri', 'nero', 'black', 'corvin'], modelKeys: ['neri', 'castano scuro'], label: 'Capelli neri' },
  { keys: ['castano scuro', 'dark brown', 'brunette', 'mora'], modelKeys: ['castano scuro', 'neri'], label: 'Capelli castano scuro' },
  { keys: ['castano chiaro', 'light brown', 'castano', 'brown', 'cioccolat'], modelKeys: ['castano chiaro', 'castano scuro'], label: 'Capelli castano chiaro' },
];

const EYE_SYNONYMS: Array<{ keys: string[]; modelKeys: string[]; label: string }> = [
  { keys: ['azzurr', 'blue', 'celest', 'ghiacc'], modelKeys: ['azzurri', 'grigi'], label: 'Occhi azzurri' },
  { keys: ['verd', 'green', 'smerald'], modelKeys: ['verdi', 'hazel'], label: 'Occhi verdi' },
  { keys: ['hazel', 'nocciol', 'ambra'], modelKeys: ['hazel', 'marroni', 'verdi'], label: 'Occhi Hazel' },
  { keys: ['neri', 'nero', 'black'], modelKeys: ['neri', 'marroni'], label: 'Occhi neri' },
  { keys: ['marron', 'brown', 'scur', 'dark'], modelKeys: ['marroni', 'neri', 'hazel'], label: 'Occhi marroni' },
  { keys: ['grig', 'grey', 'gray'], modelKeys: ['grigi', 'azzurri'], label: 'Occhi grigi' },
];

export function computeWeightedTraitMatch(
  analysis: VisualAnalysisResult,
  models: Model[],
): Record<string, LookalikeScoreEntry> {
  const activeTraits = analysis.editableTraits.filter((t) => t.enabled);
  const scores: Record<string, LookalikeScoreEntry> = {};

  const skinTrait = activeTraits.find((t) => t.id === 'skin-tone');
  const ethnicityTrait = activeTraits.find((t) => t.id === 'ethnicity');
  const hairColorTrait = activeTraits.find((t) => t.id === 'hair-color');
  const hairstyleTrait = activeTraits.find((t) => t.id === 'hairstyle');
  const eyesTrait = activeTraits.find((t) => t.id === 'eyes');
  const faceTraits = activeTraits.filter((t) => t.category === 'face');
  const vibeTraits = activeTraits.filter((t) => t.category === 'vibe');

  const combinedEthnicityText = normalizeText(ethnicityTrait?.value ?? analysis.raw.ethnicity ?? '');

  const combinedHairText = normalizeText(`${hairColorTrait?.value ?? ''} ${analysis.raw.hair.color}`);
  const combinedEyesText = normalizeText(`${eyesTrait?.value ?? ''} ${analysis.raw.eyes.color}`);
  const combinedSkinText = normalizeText(skinTrait?.value ?? '');
  const combinedVibeText = normalizeText(
    `${vibeTraits.map((v) => v.value).join(' ')} ${analysis.raw.vibe.suggestedTags.join(' ')}`,
  );
  const combinedFaceText = normalizeText(faceTraits.map((f) => f.value).join(' '));

  for (const m of models) {
    let earned = 42;
    let maxBonus = 0;
    const matchedTraits: string[] = [];
    const mHair = normalizeText(m.hair);
    const mEyes = normalizeText(m.eyes);
    const mDesc = normalizeText(`${m.description} ${m.notes ?? ''} ${m.tags.join(' ')}`);

    // Skin / freckles
    if (skinTrait) {
      const w = 10 * skinTrait.weight;
      maxBonus += w;
      const wantsFreckles = combinedSkinText.includes('lentiggin');
      if (wantsFreckles && m.traits.freckles) {
        earned += w;
        matchedTraits.push('Lentiggini naturali');
      } else if (
        (combinedSkinText.includes('mediterran') || combinedSkinText.includes('oliva')) &&
        (mHair.includes('castan') || mHair.includes('ner')) &&
        (mEyes.includes('marron') || mEyes.includes('ner'))
      ) {
        earned += w * 0.9;
        matchedTraits.push('Incarnato mediterraneo');
      } else if (combinedSkinText.includes('chiar') || combinedSkinText.includes('porcellan')) {
        if (mHair.includes('biond') || mEyes.includes('azzurr') || mEyes.includes('verd') || m.traits.freckles) {
          earned += w * 0.85;
          matchedTraits.push('Tono chiaro luminoso');
        } else {
          earned += w * 0.35;
        }
      } else {
        earned += w * 0.55;
        matchedTraits.push(`Incarnato armonico`);
      }
    }

    // Ethnicity cross-match
    if (ethnicityTrait && combinedEthnicityText) {
      const w = 14 * ethnicityTrait.weight;
      maxBonus += w;
      const mEth = normalizeText(m.ethnicity ?? '');
      if (mEth && (mEth === combinedEthnicityText || mEth.includes(combinedEthnicityText) || combinedEthnicityText.includes(mEth))) {
        earned += w;
        matchedTraits.unshift(`Ethnicity: ${m.ethnicity}`);
      } else if (mEth) {
        const ethTokens = combinedEthnicityText.split(/[\s/]+/).filter((tok) => tok.length >= 4);
        const partialHit = ethTokens.some((tok) => mEth.includes(tok));
        if (partialHit) {
          earned += w * 0.65;
          matchedTraits.push(`Ethnicity affine: ${m.ethnicity}`);
        } else {
          earned += w * 0.1;
        }
      } else {
        earned += w * 0.25;
      }
    }

    // Hair color
    if (hairColorTrait) {
      const w = 16 * hairColorTrait.weight;
      maxBonus += w;
      const syn = HAIR_SYNONYMS.find((s) => s.keys.some((k) => combinedHairText.includes(k)));
      if (syn && syn.modelKeys.some((mk) => mHair.includes(mk))) {
        earned += w;
        matchedTraits.push(syn.label);
      } else if (combinedHairText.includes(mHair.split(' ')[0]) && mHair.length > 2) {
        earned += w * 0.95;
        matchedTraits.push(`Capelli ${m.hair.toLowerCase()}`);
      } else {
        earned += w * 0.2;
      }
    }

    // Hairstyle
    if (hairstyleTrait) {
      const w = 10 * hairstyleTrait.weight;
      maxBonus += w;
      const targetStyle = normalizeText(hairstyleTrait.value);
      const modelStyle = normalizeText(m.hairstyle);
      if (targetStyle && modelStyle && (targetStyle === modelStyle || targetStyle.includes(modelStyle) || modelStyle.includes(targetStyle))) {
        earned += w;
        matchedTraits.push(`Hairstyle: ${m.hairstyle}`);
      } else if (
        (targetStyle === 'corti' && modelStyle === 'rasati') ||
        (targetStyle === 'rasati' && modelStyle === 'corti') ||
        (targetStyle === 'afro' && modelStyle === 'treccine') ||
        (targetStyle === 'treccine' && modelStyle === 'afro')
      ) {
        earned += w * 0.65;
        matchedTraits.push(`Hairstyle affine: ${m.hairstyle}`);
      } else if (modelStyle === 'medi') {
        earned += w * 0.35;
      }
    }

    // Eyes
    if (eyesTrait) {
      const w = 15 * eyesTrait.weight;
      maxBonus += w;
      const syn = EYE_SYNONYMS.find((s) => s.keys.some((k) => combinedEyesText.includes(k)));
      if (syn && syn.modelKeys.some((mk) => mEyes.includes(mk))) {
        earned += w;
        matchedTraits.push(syn.label);
      } else {
        earned += w * 0.2;
      }
    }

    // Face structure & features
    if (faceTraits.length > 0) {
      const w = 8;
      maxBonus += w;
      const keywords = ['zigom', 'intenso', 'angolos', 'scolpit', 'sorris', 'fresc', 'class', 'armonic', 'labbr'];
      const hit = keywords.some((kw) => combinedFaceText.includes(kw) && mDesc.includes(kw));
      if (hit) {
        earned += w;
        matchedTraits.push(analysis.raw.facialFeatures.summaryTags[0] || 'Lineamenti affini');
      } else if (
        (combinedFaceText.includes('zigom') || combinedFaceText.includes('angolos')) &&
        (m.tags.includes('Editorial') || m.tags.includes('Runway'))
      ) {
        earned += w * 0.85;
        matchedTraits.push('Zigomi / struttura editoriale');
      } else if (combinedFaceText.includes('sorris') && m.traits.teeth) {
        earned += w * 0.85;
        matchedTraits.push('Sorriso fotogenico');
      } else {
        earned += w * 0.4;
      }
    }

    // Vibe & agency tags
    if (vibeTraits.length > 0) {
      const w = 16;
      maxBonus += w;
      const tagHits = m.tags.filter((tag) => combinedVibeText.includes(normalizeText(tag)));
      if (tagHits.length > 0) {
        const ratio = Math.min(1, tagHits.length / 2);
        earned += w * (0.55 + ratio * 0.45);
        matchedTraits.push(`Mood ${tagHits.slice(0, 2).join(' / ')}`);
      } else {
        earned += w * 0.25;
      }
    }

    const normalizedPct =
      maxBonus > 0
        ? Math.max(40, Math.min(97, Math.round(42 + ((earned - 42) / maxBonus) * 54)))
        : 65;

    const topTraits = matchedTraits.slice(0, 3);
    const why =
      topTraits.length > 0
        ? topTraits.map((t) => `✓ ${t}`).join(' • ')
        : `Affinità generale con il mood ${analysis.raw.vibe.moodIt || analysis.title}`;

    scores[m.id] = {
      pct: normalizedPct,
      why,
      matchedTraits: topTraits,
      visualMatch: false,
    };
  }

  return scores;
}

export async function callGeminiLookalikeAnalyze(
  imageDataUrl: string,
  mimeType: string,
): Promise<VisualAnalysisResult> {
  const res = await fetch('/api/gemini/lookalike-analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ imageBase64: imageDataUrl, mimeType }),
  });

  const payload = (await res.json().catch(() => ({}))) as {
    error?: string;
    code?: string;
    modelUsed?: string;
    analysis?: RawVisionAnalysis;
  };

  if (!res.ok || !payload.analysis) {
    throw new Error(payload.error || `Analisi Gemini non disponibile (HTTP ${res.status})`);
  }

  const raw = payload.analysis;
  const moodLabel = raw.vibe?.moodIt || raw.vibe?.aesthetic || 'Riferimento Visivo';
  return {
    title: moodLabel,
    source: 'gemini',
    modelUsed: payload.modelUsed || 'gemini-helium',
    raw,
    editableTraits: buildEditableTraits(raw),
  };
}

export async function callGeminiLookalikeRank(params: {
  referenceImageDataUrl?: string | null;
  referenceMimeType?: string;
  analysis: VisualAnalysisResult;
  models: Model[];
}): Promise<{
  scores: Record<string, LookalikeScoreEntry>;
  visionModelsAnalyzed: number;
}> {
  const activeTraitLabels = params.analysis.editableTraits
    .filter((t) => t.enabled)
    .map((t) => `${t.label}: ${t.value}`);

  const res = await fetch('/api/gemini/lookalike-rank', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      referenceImageBase64: params.referenceImageDataUrl || undefined,
      referenceMimeType: params.referenceMimeType || 'image/jpeg',
      referenceTraitsText: params.analysis.raw.subjectSummary,
      activeTraitLabels,
      models: params.models.slice(0, 20).map((m) => ({
        id: m.id,
        name: m.name,
        division: m.division,
        ethnicity: m.ethnicity,
        eyes: m.eyes,
        hair: m.hair,
        hairstyle: m.hairstyle,
        heightCm: m.heightCm,
        tags: m.tags,
        description: m.description,
        freckles: m.traits.freckles,
        coverUrl: m.cover,
      })),
    }),
  });

  const payload = (await res.json().catch(() => ({}))) as {
    error?: string;
    visionModelsAnalyzed?: number;
    scores?: Array<{
      modelId: string;
      pct: number;
      matchedTraits: string[];
      why: string;
      visualConfidence: 'vision' | 'metadata';
    }>;
  };

  if (!res.ok || !Array.isArray(payload.scores)) {
    throw new Error(payload.error || `Ranking Gemini non disponibile (HTTP ${res.status})`);
  }

  const localBaseline = computeWeightedTraitMatch(params.analysis, params.models);
  const merged: Record<string, LookalikeScoreEntry> = { ...localBaseline };

  for (const s of payload.scores) {
    const cleanPct = Math.max(35, Math.min(99, Math.round(Number(s.pct) || 50)));
    const traits = Array.isArray(s.matchedTraits) ? s.matchedTraits.filter(Boolean).slice(0, 3) : [];
    const fallbackWhy = merged[s.modelId]?.why || s.why;
    merged[s.modelId] = {
      pct: cleanPct,
      matchedTraits: traits.length > 0 ? traits : merged[s.modelId]?.matchedTraits ?? [],
      why: traits.length > 0 ? traits.map((t) => `✓ ${t}`).join(' • ') : s.why || fallbackWhy,
      visualMatch: s.visualConfidence === 'vision',
    };
  }

  return {
    scores: merged,
    visionModelsAnalyzed: payload.visionModelsAnalyzed ?? 0,
  };
}

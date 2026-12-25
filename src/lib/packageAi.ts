import type { AgencySettings, Model } from './types';
import type { BookingProject } from './bookingTypes';
import type { CuratedPackage, PackageModelItem } from './packageTypes';

export interface BriefBuildResult {
  title: string;
  client: string;
  projectId?: string;
  emailSubject: string;
  emailBody: string;
  items: PackageModelItem[];
  matchedReasons: string[];
}

export interface EngagementRadarInsight {
  id: string;
  recipientName: string;
  company: string;
  level: 'hot' | 'warm' | 'cold';
  headline: string;
  detail: string;
  suggestedAction: string;
  topModelId?: string;
}

export const SAMPLE_BRIEFS: Array<{ label: string; text: string }> = [
  {
    label: 'Eyewear Milano',
    text: 'Cerchiamo 4 volti editoriali per campagna eyewear a Milano settimana prossima, budget medio, almeno una con taglio corto o medio.',
  },
  {
    label: 'Runway Luxury',
    text: 'Casting sfilata Prada a Milano: servono 5 modelle/i runway alte oltre 178 cm con disponibilità in town e presenza forte.',
  },
  {
    label: 'Beauty & Social',
    text: 'Brief Dior Beauty: vogliamo 3 volti commercial e beauty luminosi per digital campaign e video social, meglio influencer.',
  },
];

function buildMicroNoteForBrand(model: Model, client: string, brief = ''): string {
  const b = brief.toLowerCase();
  const bits: string[] = [];
  if (model.tags.includes('Editorial') && (b.includes('editorial') || b.includes('eyewear') || !b)) {
    bits.push('forte attitudine editoriale');
  }
  if (model.tags.includes('Runway') && (b.includes('sfilat') || b.includes('runway') || model.heightCm >= 179)) {
    bits.push(`${model.heightCm} cm da passerella`);
  }
  if (model.tags.includes('Beauty') && (b.includes('beauty') || b.includes('eyewear'))) {
    bits.push(`primo piano ideale (occhi ${model.eyes.toLowerCase()})`);
  }
  if (model.hairLength === 'Corti' || model.hairLength === 'Medi') {
    bits.push(`taglio ${model.hairLength.toLowerCase()} contemporaneo`);
  }
  if (model.status === 'in-town') {
    bits.push(`già in town a ${model.city}`);
  }
  if (bits.length === 0) {
    bits.push(`${model.heightCm} cm, ${model.tags.slice(0, 2).join(' / ')}`);
  }
  return `In target per ${client || 'il brief'}: ${bits.slice(0, 2).join(', ')}.`;
}

export function buildPackageFromBrief(
  briefText: string,
  models: Model[],
  projects: BookingProject[],
  settings: AgencySettings,
): BriefBuildResult {
  const lower = briefText.toLowerCase();
  const reasons: string[] = [];

  // Extract requested count (default 4)
  const countMatch = lower.match(/\b([2-8])\b/);
  const count = countMatch ? Number(countMatch[1]) : 4;

  // Detect client or match known project
  const matchedProject = projects.find((p) => lower.includes(p.client.toLowerCase()));
  let client = matchedProject?.client ?? 'Nuovo Cliente';
  if (!matchedProject) {
    if (lower.includes('eyewear')) client = 'Eyewear Campaign';
    else if (lower.includes('beauty')) client = 'Beauty Client';
    else if (lower.includes('sfilat') || lower.includes('runway')) client = 'Runway Client';
  }

  const wantsShortHair = lower.includes('corto') || lower.includes('corti');
  const wantsEditorial = lower.includes('editorial') || lower.includes('eyewear');
  const wantsRunway = lower.includes('runway') || lower.includes('sfilat');
  const wantsCommercial = lower.includes('commercial') || lower.includes('social') || lower.includes('influencer');
  const wantsBeauty = lower.includes('beauty');
  const wantsInTown = lower.includes('in town') || lower.includes('milano') || lower.includes('settimana prossima');
  const wantsTall = lower.includes('178') || lower.includes('180') || lower.includes('alte');

  if (wantsEditorial) reasons.push('Tag Editorial prioritario');
  if (wantsRunway) reasons.push('Focus Runway / altezza passerella');
  if (wantsCommercial) reasons.push('Inclinazione Commercial / Social');
  if (wantsBeauty) reasons.push('Profili Beauty & close-up');
  if (wantsShortHair) reasons.push('Incluso almeno un profilo con capelli corti/medi');
  if (wantsInTown) reasons.push('Priorità talenti In Town / Milano');

  const scored = models
    .map((m) => {
      let s = 50;
      if (wantsEditorial && m.tags.includes('Editorial')) s += 20;
      if (wantsRunway && m.tags.includes('Runway')) s += 20;
      if (wantsCommercial && m.tags.includes('Commercial')) s += 20;
      if (wantsBeauty && m.tags.includes('Beauty')) s += 20;
      if (wantsShortHair && (m.hairLength === 'Corti' || m.hairLength === 'Medi')) s += 22;
      if (wantsInTown && m.status === 'in-town') s += 14;
      if (wantsTall && m.heightCm >= 178) s += 12;
      if (m.city === 'Milano') s += 6;
      return { model: m, score: s };
    })
    .sort((a, b) => b.score - a.score);

  const selected = scored.slice(0, count).map((x) => x.model);

  // Guarantee at least one short/medium hair if explicitly requested
  if (wantsShortHair && !selected.some((m) => m.hairLength === 'Corti' || m.hairLength === 'Medi')) {
    const fallback = scored.find((x) => x.model.hairLength === 'Corti' || x.model.hairLength === 'Medi')?.model;
    if (fallback) selected[selected.length - 1] = fallback;
  }

  const items: PackageModelItem[] = selected.map((m, idx) => {
    let role = 'MODELS';
    if (wantsCommercial && (m.tags.includes('Commercial') || m.tags.includes('Swimwear')) && idx >= 1) {
      role = 'INFLUENCERS';
    } else if (m.division === 'New Faces') {
      role = 'NEW FACES';
    } else if (m.division === 'Direct' && idx === selected.length - 1 && selected.length >= 3) {
      role = 'ACTRESS';
    }
    return {
      modelId: m.id,
      role,
      books: { portfolio: true, digitals: true, video: true },
      selectedPhotos: m.photos.slice(0, 3),
      note:
        m.status === 'in-town'
          ? `In town a ${m.city} — pronta per opzioni.`
          : `Stato attuale: ${m.statusNote || m.status}.`,
      aiMicroNote: buildMicroNoteForBrand(m, client, briefText),
    };
  });

  const title = matchedProject
    ? `${matchedProject.client} — ${matchedProject.title} (AI Curated)`
    : `${client} — Selezione AI (${items.length} Talenti)`;

  const emailSubject = `${settings.logoText} × ${client} — Selezione Talenti su Misura`;
  const emailBody = [
    `Gentile Team ${client},`,
    ``,
    `a seguito del vostro brief abbiamo curato una selezione mirata di ${items.length} talenti perfettamente in linea con la direzione creativa richiesta${wantsShortHair ? ', includendo volti con taglio corto/medio dal forte carattere' : ''}.`,
    ``,
    `Ogni profilo include scatti selezionati del Portfolio, Digitals aggiornati e video walk. Potete segnare Shortlist, richiedere Opzione o lasciare un commento direttamente nel portale dedicato.`,
    ``,
    `Restiamo a disposizione per bloccare disponibilità e callback.`,
    ``,
    `Un caro saluto,`,
    `${settings.name} — ${settings.city}`,
  ].join('\n');

  return {
    title,
    client,
    projectId: matchedProject?.id,
    emailSubject,
    emailBody,
    items,
    matchedReasons: reasons.length ? reasons : ['Abbinamento bilanciato su divisione, tag e disponibilità'],
  };
}

export function generateCoverPitch(
  pkg: CuratedPackage,
  models: Model[],
  settings: AgencySettings,
): { emailSubject: string; emailBody: string; microNotes: Record<string, string> } {
  const modelMap = new Map(models.map((m) => [m.id, m]));
  const roles = Array.from(new Set(pkg.items.map((i) => i.role)));
  const microNotes: Record<string, string> = {};

  for (const item of pkg.items) {
    const m = modelMap.get(item.modelId);
    if (!m) continue;
    microNotes[item.modelId] = buildMicroNoteForBrand(m, pkg.client, pkg.title);
  }

  const emailSubject = `${settings.logoText} × ${pkg.client} — ${pkg.title}`;
  const emailBody = [
    `Gentile Team ${pkg.client},`,
    ``,
    `siamo lieti di presentarvi "${pkg.title}", una selezione editoriale di ${pkg.items.length} talenti suddivisa per ruoli (${roles.join(', ')}), curata espressamente per l'identità ${pkg.client}.`,
    ``,
    `Abbiamo scelto per ogni profilo gli scatti più coerenti con il progetto e reso disponibili Portfolio, Digitals e Video. Vi invitiamo a segnalare Shortlist o richieste di Opzione direttamente dal link riservato entro il ${pkg.expiresAt}.`,
    ``,
    `A disposizione per conferme e scheduling,`,
    `${pkg.booker} · ${settings.name} (${settings.city})`,
  ].join('\n');

  return { emailSubject, emailBody, microNotes };
}

export function computeEngagementRadar(
  pkg: CuratedPackage,
  models: Model[],
): EngagementRadarInsight[] {
  const modelMap = new Map(models.map((m) => [m.id, m]));
  const insights: EngagementRadarInsight[] = [];

  for (const rec of pkg.recipients) {
    if (rec.status === 'not_visited' || rec.openCount === 0) {
      insights.push({
        id: `rad-${rec.id}`,
        recipientName: rec.name,
        company: rec.company,
        level: 'cold',
        headline: 'Link non ancora aperto',
        detail: `${rec.name} non ha ancora visualizzato la presentazione.`,
        suggestedAction: 'Invia un rapido promemoria su WhatsApp o email tra 24h.',
      });
      continue;
    }

    const viewEntries = Object.entries(rec.modelViews)
      .map(([modelId, stats]) => ({
        modelId,
        modelName: modelMap.get(modelId)?.name ?? modelId,
        total: stats.portfolioOpens + stats.digitalsOpens + stats.videoOpens,
        stats,
      }))
      .sort((a, b) => b.total - a.total);

    const top = viewEntries[0];
    const recFeedbacks = pkg.feedbacks.filter((f) => f.recipientId === rec.id && f.state !== 'none');
    const hasOptionReq = recFeedbacks.some((f) => f.state === 'request_option');

    if (hasOptionReq || rec.openCount >= 3 || (top && top.stats.portfolioOpens >= 3)) {
      const detail = top
        ? `Ha aperto ${top.stats.portfolioOpens} volte il portfolio di ${top.modelName}${
            top.stats.digitalsOpens > 0 ? ` e confrontato ${top.stats.digitalsOpens} volta/e i Digitals` : ''
          }${top.stats.videoOpens > 0 ? ` (+${top.stats.videoOpens} play video)` : ''}.`
        : `Ha riaperto il package ${rec.openCount} volte di recente.`;

      insights.push({
        id: `rad-${rec.id}`,
        recipientName: rec.name,
        company: rec.company,
        level: 'hot',
        headline: 'Alta attenzione',
        detail,
        suggestedAction: top
          ? `Momento ideale per follow-up: proponi di bloccare un'opzione su ${top.modelName}.`
          : 'Contatta il cliente ora per confermare le preferenze.',
        topModelId: top?.modelId,
      });
    } else {
      insights.push({
        id: `rad-${rec.id}`,
        recipientName: rec.name,
        company: rec.company,
        level: 'warm',
        headline: 'Interesse moderato',
        detail: top
          ? `Ha visionato ${top.modelName} (${top.total} interazioni) su ${rec.openCount} aperture totali.`
          : `Ha aperto la presentazione ${rec.openCount} volta/e.`,
        suggestedAction: 'Attendi eventuali shortlist o chiedi feedback rapido sul casting.',
        topModelId: top?.modelId,
      });
    }
  }

  const weight = { hot: 3, warm: 2, cold: 1 };
  return insights.sort((a, b) => weight[b.level] - weight[a.level]);
}

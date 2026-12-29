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
  if (model.hairstyle && model.hairstyle !== 'Lunghi') {
    bits.push(`hairstyle ${model.hairstyle.toLowerCase()}`);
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
      if (wantsShortHair && ['Corti', 'Medi', 'Rasati'].includes(m.hairstyle)) s += 22;
      if (wantsInTown && m.status === 'in-town') s += 14;
      if (wantsTall && m.heightCm >= 178) s += 12;
      if (m.city === 'Milano') s += 6;
      return { model: m, score: s };
    })
    .sort((a, b) => b.score - a.score);

  const selected = scored.slice(0, count).map((x) => x.model);

  // Guarantee at least one short/medium hair if explicitly requested
  if (wantsShortHair && !selected.some((m) => ['Corti', 'Medi', 'Rasati'].includes(m.hairstyle))) {
    const fallback = scored.find((x) => ['Corti', 'Medi', 'Rasati'].includes(x.model.hairstyle))?.model;
    if (fallback) selected[selected.length - 1] = fallback;
  }

  const items: PackageModelItem[] = selected.map((m, idx) => {
    let role = 'MODELS';
    if (wantsCommercial && (m.tags.includes('Commercial') || m.tags.includes('Swimwear')) && idx >= 1) {
      role = 'INFLUENCERS';
    } else if ((m.departments ?? []).includes('New Faces')) {
      role = 'NEW FACES';
    } else if ((m.departments ?? []).includes('Image') && idx === selected.length - 1 && selected.length >= 3) {
      role = 'IMAGE';
    }
    return {
      modelId: m.id,
      role,
      books: { portfolio: true, digitals: true, video: true },
      selectedPhotos: m.photos.slice(0, 3),
      note: '',
    };
  });

  const title = matchedProject
    ? `${matchedProject.client} — ${matchedProject.title} (AI Curated)`
    : `${client} — Selezione AI (${items.length} Talenti)`;

  const agencyLabel = settings.logoText || settings.name;
  const emailSubject = `${agencyLabel} — Selezione Talenti`;
  const emailBody = [
    client ? `Buongiorno Team ${client},` : 'Buongiorno,',
    ``,
    `con piacere condividiamo di seguito il link per visionare la nostra selezione di talenti.`,
    ``,
    `Restiamo a completa disposizione per qualsiasi informazione o disponibilità.`,
    ``,
    `Un cordiale saluto,`,
    settings.emailSignature?.trim() || `${settings.name}`,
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
  pkg: Pick<CuratedPackage, 'client' | 'booker'>,
  _models: Model[],
  settings: AgencySettings,
  options?: { recipientName?: string; packageLink?: string; lang?: 'it' | 'en' },
): { emailSubject: string; emailBody: string } {
  const lang = options?.lang ?? 'it';
  const agencyName = settings.name || settings.logoText;
  const recipientName = options?.recipientName?.trim();
  const signature = settings.emailSignature?.trim()
    ? [pkg.booker?.trim(), settings.emailSignature.trim()].filter(Boolean).join('\n')
    : [pkg.booker?.trim(), agencyName?.trim()].filter(Boolean).join(' / ');

  if (lang === 'en') {
    const greeting = recipientName
      ? `Dear ${recipientName},`
      : pkg.client?.trim()
        ? `Dear ${pkg.client.trim()} Team,`
        : 'Hello,';
    const linkSentence = options?.packageLink
      ? `we are pleased to share the link below to view our talent selection:\n${options.packageLink}`
      : 'we are pleased to share the link below to view our talent selection.';
    const emailSubject = `${settings.logoText || agencyName} — Talent Selection`;
    const emailBody = [
      greeting,
      ``,
      linkSentence,
      ``,
      `Please feel free to reach out should you need any further information or availability.`,
      ``,
      `Warm regards,`,
      signature,
    ].join('\n');
    return { emailSubject, emailBody };
  }

  const greeting = recipientName
    ? `Buongiorno ${recipientName},`
    : pkg.client?.trim()
      ? `Buongiorno Team ${pkg.client.trim()},`
      : 'Buongiorno,';

  const linkSentence = options?.packageLink
    ? `con piacere condividiamo di seguito il link per visionare la nostra selezione di talenti:\n${options.packageLink}`
    : 'con piacere condividiamo di seguito il link per visionare la nostra selezione di talenti.';

  const emailSubject = `${settings.logoText || agencyName} — Selezione Talenti`;
  const emailBody = [
    greeting,
    ``,
    linkSentence,
    ``,
    `Restiamo a completa disposizione per qualsiasi informazione o disponibilità.`,
    ``,
    `Un cordiale saluto,`,
    signature,
  ].join('\n');

  return { emailSubject, emailBody };
}

export function computeEngagementRadar(
  pkg: CuratedPackage,
  models: Model[],
  lang: 'it' | 'en' = 'it',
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
        headline: lang === 'en' ? 'Link not opened yet' : 'Link non ancora aperto',
        detail:
          lang === 'en'
            ? `${rec.name} has not viewed the presentation yet.`
            : `${rec.name} non ha ancora visualizzato la presentazione.`,
        suggestedAction:
          lang === 'en'
            ? 'Send a quick reminder on WhatsApp or email in 24h.'
            : 'Invia un rapido promemoria su WhatsApp o email tra 24h.',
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
        ? lang === 'en'
          ? `Opened ${top.modelName}'s portfolio ${top.stats.portfolioOpens} time(s)${
              top.stats.digitalsOpens > 0 ? ` and reviewed Digitals ${top.stats.digitalsOpens} time(s)` : ''
            }${top.stats.videoOpens > 0 ? ` (+${top.stats.videoOpens} video plays)` : ''}.`
          : `Ha aperto ${top.stats.portfolioOpens} volte il portfolio di ${top.modelName}${
              top.stats.digitalsOpens > 0 ? ` e confrontato ${top.stats.digitalsOpens} volta/e i Digitals` : ''
            }${top.stats.videoOpens > 0 ? ` (+${top.stats.videoOpens} play video)` : ''}.`
        : lang === 'en'
          ? `Reopened the package ${rec.openCount} times recently.`
          : `Ha riaperto il package ${rec.openCount} volte di recente.`;

      insights.push({
        id: `rad-${rec.id}`,
        recipientName: rec.name,
        company: rec.company,
        level: 'hot',
        headline: lang === 'en' ? 'High attention' : 'Alta attenzione',
        detail,
        suggestedAction: top
          ? lang === 'en'
            ? `Great moment to follow up: suggest placing an option on ${top.modelName}.`
            : `Momento ideale per follow-up: proponi di bloccare un'opzione su ${top.modelName}.`
          : lang === 'en'
            ? 'Reach out now to confirm preferences.'
            : 'Contatta il cliente ora per confermare le preferenze.',
        topModelId: top?.modelId,
      });
    } else {
      insights.push({
        id: `rad-${rec.id}`,
        recipientName: rec.name,
        company: rec.company,
        level: 'warm',
        headline: lang === 'en' ? 'Moderate interest' : 'Interesse moderato',
        detail: top
          ? lang === 'en'
            ? `Viewed ${top.modelName} (${top.total} interactions) across ${rec.openCount} total opens.`
            : `Ha visionato ${top.modelName} (${top.total} interazioni) su ${rec.openCount} aperture totali.`
          : lang === 'en'
            ? `Opened the presentation ${rec.openCount} time(s).`
            : `Ha aperto la presentazione ${rec.openCount} volta/e.`,
        suggestedAction:
          lang === 'en'
            ? 'Wait for shortlist feedback or send a quick casting check-in.'
            : 'Attendi eventuali shortlist o chiedi feedback rapido sul casting.',
        topModelId: top?.modelId,
      });
    }
  }

  const weight = { hot: 3, warm: 2, cold: 1 };
  return insights.sort((a, b) => weight[b.level] - weight[a.level]);
}

import type { AgencySettings, Model } from './types';
import {
  DAY_STATUS_LABELS,
  EVENT_TYPE_LABELS,
  formatShortDay,
  getDateRange,
  type BookingEvent,
  type BookingProject,
  type ModelDayStatus,
} from './bookingTypes';

export interface BookingConflict {
  id: string;
  modelId: string;
  modelName: string;
  date: string;
  primaryEvent: BookingEvent;
  primaryProject?: BookingProject;
  primaryStatus: ModelDayStatus;
  secondaryEvent: BookingEvent;
  secondaryProject?: BookingProject;
  secondaryStatus: ModelDayStatus;
  severity: 'high' | 'medium';
  substituteModel?: Model;
  substituteMatchPct?: number;
  summary: string;
  recommendation: string;
  actionType: 'replace-secondary' | 'replace-primary' | 'confirm-free';
}

function statusPriority(s: ModelDayStatus): number {
  switch (s) {
    case 'confirmed':
      return 100;
    case 'external':
      return 90;
    case 'option-1':
      return 80;
    case 'option-2':
      return 60;
    case 'option-3':
      return 40;
    case 'option-4':
      return 20;
    case 'casting':
      return 15;
    case 'travel':
      return 10;
    case 'accommodation':
      return 5;
    case 'canceled':
      return 0;
  }
}

function isBlockingStatus(s: ModelDayStatus): boolean {
  return (
    s === 'confirmed' ||
    s === 'external' ||
    s === 'option-1' ||
    s === 'option-2' ||
    s === 'option-3' ||
    s === 'option-4' ||
    s === 'casting'
  );
}

function modelSimilarity(source: Model, candidate: Model): number {
  let score = 55;
  if (source.division === candidate.division) score += 16;
  const heightDiff = Math.abs(source.heightCm - candidate.heightCm);
  score += Math.max(0, 12 - heightDiff * 2);
  if (source.eyes === candidate.eyes) score += 6;
  if (source.hair.split(' ')[0] === candidate.hair.split(' ')[0]) score += 6;
  const sharedTags = source.tags.filter((t) => candidate.tags.includes(t)).length;
  score += sharedTags * 4;
  return Math.min(97, Math.max(62, score));
}

export function getModelDayEntries(
  events: BookingEvent[],
  modelId: string,
  date: string,
  hideCanceled = true,
): Array<{ event: BookingEvent; status: ModelDayStatus }> {
  const result: Array<{ event: BookingEvent; status: ModelDayStatus }> = [];
  for (const evt of events) {
    if (hideCanceled && evt.canceled) continue;
    const assign = evt.assignments.find((a) => a.modelId === modelId);
    if (!assign) continue;
    const status = assign.dayStatuses[date];
    if (!status) continue;
    if (hideCanceled && status === 'canceled') continue;
    result.push({ event: evt, status });
  }
  return result;
}

export function hasConflictOnDay(events: BookingEvent[], modelId: string, date: string): boolean {
  const entries = getModelDayEntries(events, modelId, date, true).filter((e) =>
    isBlockingStatus(e.status),
  );
  return entries.length > 1;
}

export function isModelFreeOnDates(events: BookingEvent[], modelId: string, dates: string[]): boolean {
  return dates.every(
    (d) => !getModelDayEntries(events, modelId, d, true).some((e) => isBlockingStatus(e.status)),
  );
}

export function analyzeConflicts(
  projects: BookingProject[],
  events: BookingEvent[],
  models: Model[],
): BookingConflict[] {
  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const modelMap = new Map(models.map((m) => [m.id, m]));

  const conflicts: BookingConflict[] = [];
  const seenPairs = new Set<string>();

  // Gather all model-date pairs with >1 blocking event
  const activeDates = new Set<string>();
  for (const evt of events) {
    if (evt.canceled) continue;
    for (const d of getDateRange(evt.startDate, evt.endDate)) activeDates.add(d);
  }

  for (const model of models) {
    for (const date of Array.from(activeDates).sort()) {
      const entries = getModelDayEntries(events, model.id, date, true).filter((e) =>
        isBlockingStatus(e.status),
      );
      if (entries.length < 2) continue;

      entries.sort((a, b) => statusPriority(b.status) - statusPriority(a.status));
      const primary = entries[0];
      const secondary = entries[1];

      const pairKey = `${model.id}::${[primary.event.id, secondary.event.id].sort().join('::')}`;
      if (seenPairs.has(pairKey)) continue;
      seenPairs.add(pairKey);

      const primaryProject = projectMap.get(primary.event.projectId);
      const secondaryProject = projectMap.get(secondary.event.projectId);

      // Find best free substitute on secondary event dates (prefer matching division/lookalike)
      const secDates = getDateRange(secondary.event.startDate, secondary.event.endDate);
      const alreadyOnSecondary = new Set(secondary.event.assignments.map((a) => a.modelId));

      const candidates = models
        .filter((cand) => cand.id !== model.id && !alreadyOnSecondary.has(cand.id))
        .map((cand) => ({
          model: cand,
          free: isModelFreeOnDates(events, cand.id, secDates),
          pct: modelSimilarity(model, cand),
        }))
        .sort((a, b) => Number(b.free) - Number(a.free) || b.pct - a.pct);

      const bestSub = candidates.find((c) => c.free) ?? candidates[0];
      const severity: 'high' | 'medium' =
        primary.status === 'confirmed' || primary.status === 'external' ? 'high' : 'medium';

      const dateLabel = formatShortDay(date);
      const pName = primaryProject?.client ?? primary.event.title;
      const sName = secondaryProject?.client ?? secondary.event.title;

      const summary = `${model.name} ha "${pName}" (${DAY_STATUS_LABELS[primary.status]}) sovrapposto a "${sName}" (${DAY_STATUS_LABELS[secondary.status]}) dal ${dateLabel.day} ${dateLabel.month}.`;

      const recommendation = bestSub
        ? `Mantieni ${model.name} su "${pName}" e proponi ${bestSub.model.name} (${bestSub.pct}% Lookalike, ${bestSub.free ? 'libera' : 'da verificare'}) come sostituta per "${sName}".`
        : `Mantieni ${model.name} su "${pName}" e rinegozia le date per "${sName}".`;

      conflicts.push({
        id: `cf-${pairKey}`,
        modelId: model.id,
        modelName: modelMap.get(model.id)?.name ?? model.name,
        date,
        primaryEvent: primary.event,
        primaryProject,
        primaryStatus: primary.status,
        secondaryEvent: secondary.event,
        secondaryProject,
        secondaryStatus: secondary.status,
        severity,
        substituteModel: bestSub?.model,
        substituteMatchPct: bestSub?.pct,
        summary,
        recommendation,
        actionType: 'replace-secondary',
      });
    }
  }

  return conflicts.sort((a, b) => (a.severity === b.severity ? a.date.localeCompare(b.date) : a.severity === 'high' ? -1 : 1));
}

export type CallSheetMode = 'callsheet' | 'email_client' | 'email_models';

export function generateCallSheet(
  project: BookingProject,
  event: BookingEvent,
  models: Model[],
  settings: AgencySettings,
  mode: CallSheetMode,
): string {
  const modelMap = new Map(models.map((m) => [m.id, m]));
  const assignedModels = event.assignments
    .map((a) => {
      const m = modelMap.get(a.modelId);
      if (!m) return null;
      const statuses = Object.values(a.dayStatuses);
      const label = statuses.includes('confirmed')
        ? 'CONFIRMED'
        : statuses.includes('option-1')
          ? 'Option 1ª'
          : statuses.includes('option-2')
            ? 'Option 2ª'
            : DAY_STATUS_LABELS[statuses[0] ?? 'casting'];
      return { model: m, label };
    })
    .filter(Boolean) as Array<{ model: Model; label: string }>;

  const dateLine =
    event.startDate === event.endDate
      ? event.startDate
      : `${event.startDate} → ${event.endDate}`;

  const rosterLines = assignedModels.length
    ? assignedModels
        .map(
          ({ model, label }) =>
            `• ${model.name} [${label}] — ${model.heightCm} cm | ${model.bust}-${model.waist}-${model.hips} | Scarpa ${model.shoe} | Taglia IT ${model.sizes.it}`,
        )
        .join('\n')
    : '• Nessuna modella ancora assegnata';

  const confirmedNames = assignedModels
    .filter((a) => a.label === 'CONFIRMED')
    .map((a) => a.model.name)
    .join(', ');

  if (mode === 'email_client') {
    return [
      `Oggetto: Conferma Call Sheet — ${project.client} | ${event.title} (${dateLine})`,
      `A: ${project.recipients.length ? project.recipients.join(', ') : 'cliente@agenzia.it'}`,
      ``,
      `Gentile Team ${project.client},`,
      ``,
      `di seguito il riepilogo operativo confermato per "${project.title} — ${event.title}".`,
      ``,
      `DETTAGLI EVENTO`,
      `• Tipologia: ${EVENT_TYPE_LABELS[event.type]}`,
      `• Date: ${dateLine}`,
      `• Call Time / Orari: ${event.startTime} – ${event.endTime}`,
      `• Location: ${event.location || 'Da confermare'}`,
      ``,
      `TALENT COINVOLTI (${assignedModels.length})`,
      rosterLines,
      ``,
      event.stylingNotes ? `NOTE STYLING & GROOMING\n${event.stylingNotes}\n` : '',
      event.notes ? `NOTE PRODUZIONE\n${event.notes}\n` : '',
      `Per qualsiasi variazione dell'ultimo minuto restiamo a completa disposizione.`,
      ``,
      `Cordiali saluti,`,
      `${project.booker}`,
      `${settings.name} — ${settings.city}`,
    ]
      .filter((line) => line !== undefined)
      .join('\n');
  }

  if (mode === 'email_models') {
    return [
      `Oggetto: CALL TIME — ${project.client} | ${event.title} (${dateLine})`,
      `A: ${assignedModels.map((a) => a.model.name).join(', ') || 'Roster evento'}`,
      ``,
      `Ciao ragazze/ragazzi,`,
      ``,
      `ecco i dettagli definitivi per il vostro impegno con ${project.client} (${event.title}).`,
      ``,
      `• Date: ${dateLine}`,
      `• Orario di arrivo: ${event.startTime} (fino alle ${event.endTime})`,
      `• Indirizzo: ${event.location || 'Da confermare'}`,
      ``,
      `COSA PORTARE / STYLING`,
      event.stylingNotes || 'Stile naturale, biancheria color carne, capelli puliti.',
      ``,
      event.notes ? `NOTE DEL BOOKER\n${event.notes}\n` : '',
      `Confermate per favore la presa visione rispondendo a questo messaggio.`,
      ``,
      `Un abbraccio,`,
      `${project.booker} · ${settings.name} (${settings.city})`,
    ].join('\n');
  }

  return [
    `════════════════════════════════════════════════════════`,
    `${settings.name.toUpperCase()} — CALL SHEET`,
    `════════════════════════════════════════════════════════`,
    `CLIENTE:     ${project.client}`,
    `PROGETTO:    ${project.title} (${project.category})`,
    `EVENTO:      ${event.title} · ${EVENT_TYPE_LABELS[event.type]}`,
    `DATE:        ${dateLine}`,
    `ORARI:       ${event.startTime} – ${event.endTime}`,
    `LOCATION:    ${event.location || 'Da confermare'}`,
    `BOOKER:      ${project.booker} (${settings.city})`,
    `CONFERMATE:  ${confirmedNames || 'In attesa conferma'}`,
    `────────────────────────────────────────────────────────`,
    `ROSTER & MISURE (${assignedModels.length})`,
    rosterLines,
    `────────────────────────────────────────────────────────`,
    `STYLING & BRIEF`,
    event.stylingNotes || 'Nessuna nota di styling specificata.',
    ``,
    `NOTE INTERNE / PRODUZIONE`,
    event.notes || 'Nessuna nota aggiuntiva.',
    `════════════════════════════════════════════════════════`,
  ].join('\n');
}

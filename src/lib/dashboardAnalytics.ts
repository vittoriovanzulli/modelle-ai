import { getTransactionAgencyProfit, isInvoiceOverdue, type AccountingState, type Invoice } from './accountingTypes';
import { ACCOUNTING_TODAY } from './accountingSeed';
import { analyzeConflicts, type BookingConflict } from './bookingAi';
import {
  addDays,
  getDateRange,
  type BookingEvent,
  type BookingProject,
  type BookingState,
} from './bookingTypes';
import type { ClientRequest } from './clientRequestsTypes';
import { computeComplianceAlerts, type ComplianceAlert } from './managementAi';
import type { ManagementState } from './managementTypes';
import type { CuratedPackage } from './packageTypes';
import type { FilterState, Model } from './types';
import { getExpiringRightsAlerts, type UsageRightsContract } from './usageRightsTypes';

export const DASHBOARD_TODAY = ACCOUNTING_TODAY; // '2026-12-24'

export interface DashboardExpiringRight {
  contract: UsageRightsContract;
  daysRemaining: number;
  modelName: string;
}

export interface TodayOnSetItem {
  event: BookingEvent;
  project: BookingProject;
  models: Model[];
  isToday: boolean;
  dateLabel: string;
}

export interface PipelineStage {
  id: 'packages' | 'shortlists' | 'options' | 'confirmed';
  label: string;
  count: number;
  pctOfFirst: number;
  stepConversionPct: number | null;
}

export interface LeaderboardModel {
  model: Model;
  bookingsCount: number;
  shortlistsCount: number;
  score: number;
}

export interface LeaderboardBooker {
  name: string;
  projectsCount: number;
  bookingsCount: number;
  revenueEstimate: number;
}

export interface OptionToConfirmItem {
  event: BookingEvent;
  project: BookingProject;
  models: Model[];
  daysUntil: number;
}

export interface DashboardMetrics {
  greetingDateLabel: string;
  modelsOnSetToday: number;
  optionsExpiringSoon: number;
  pendingRequestsCount: number;
  projectedWeekRevenue: number;
  kpis: {
    activeBookingsCount: number;
    activeBookingsDeltaPct: number;
    conversionRatePct: number;
    projectedAgencyRevenue: number;
    rosterUtilizationPct: number;
    inTownTotal: number;
    inTownBusy: number;
  };
  pipeline: PipelineStage[];
  todayOnSet: TodayOnSetItem[];
  topModels: LeaderboardModel[];
  topBookers: LeaderboardBooker[];
  urgent: {
    pendingRequests: ClientRequest[];
    conflicts: BookingConflict[];
    optionsToConfirm: OptionToConfirmItem[];
    complianceAlerts: ComplianceAlert[];
    overdueInvoices: Invoice[];
    expiringRights: DashboardExpiringRight[];
  };
}

function daysBetween(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso}T00:00:00`).getTime();
  const b = new Date(`${toIso}T00:00:00`).getTime();
  return Math.round((b - a) / 86400000);
}

export function formatItalianLongDate(iso: string): string {
  const dt = new Date(`${iso}T12:00:00`);
  const raw = dt.toLocaleDateString('it-IT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

export function computeExecutiveDashboardMetrics(params: {
  models: Model[];
  bookingState: BookingState;
  curatedPackages: CuratedPackage[];
  accountingState: AccountingState;
  managementState: ManagementState;
  usageRights?: UsageRightsContract[];
  clientRequests: ClientRequest[];
}): DashboardMetrics {
  const {
    models,
    bookingState,
    curatedPackages,
    accountingState,
    managementState,
    usageRights = [],
    clientRequests,
  } = params;

  const modelMap = new Map(models.map((m) => [m.id, m]));
  const projectMap = new Map(bookingState.projects.map((p) => [p.id, p]));
  const activeEvents = bookingState.events.filter((e) => !e.canceled);
  const currentMonthPrefix = DASHBOARD_TODAY.slice(0, 7); // '2026-12'
  const weekEnd = addDays(DASHBOARD_TODAY, 6);

  // Active bookings & jobs in current month
  const monthBookings = activeEvents.filter(
    (e) =>
      (e.type === 'job' || e.type === 'option' || e.type === 'external') &&
      (e.startDate.startsWith(currentMonthPrefix) || e.endDate.startsWith(currentMonthPrefix)),
  );
  const activeBookingsCount = monthBookings.length;
  const baselinePrevMonth = Math.max(1, activeBookingsCount - 2);
  const activeBookingsDeltaPct = Math.round(
    ((activeBookingsCount - baselinePrevMonth) / baselinePrevMonth) * 100,
  );

  // Option-to-Job Conversion Rate
  let jobAssignments = 0;
  let optionAssignments = 0;
  for (const ev of activeEvents) {
    if (ev.type === 'job' || ev.type === 'external') {
      jobAssignments += Math.max(1, ev.assignments.length);
    } else if (ev.type === 'option') {
      optionAssignments += Math.max(1, ev.assignments.length);
    }
  }
  const conversionDenom = jobAssignments + optionAssignments;
  const conversionRatePct =
    conversionDenom > 0 ? Math.round((jobAssignments / conversionDenom) * 100) : 0;

  // Agency Revenue strictly from real recorded transactions
  const projectedAgencyRevenue = Math.round(
    accountingState.transactions.reduce((sum, tx) => sum + getTransactionAgencyProfit(tx), 0),
  );

  // Real Agency Revenue for projects touching [today, today + 6]
  const weekProjectIds = new Set(
    activeEvents
      .filter((e) => e.endDate >= DASHBOARD_TODAY && e.startDate <= weekEnd)
      .map((e) => e.projectId),
  );
  const projectedWeekRevenue = Math.round(
    accountingState.transactions
      .filter((tx) => weekProjectIds.has(tx.projectId))
      .reduce((sum, tx) => sum + getTransactionAgencyProfit(tx), 0),
  );

  // Roster Utilization (% of in-town models engaged today/week)
  const inTownModels = models.filter((m) => m.status === 'in-town');
  const busyModelIdsThisWeek = new Set<string>();
  const onSetTodayIds = new Set<string>();

  for (const ev of activeEvents) {
    const dates = getDateRange(ev.startDate, ev.endDate);
    if (dates.includes(DASHBOARD_TODAY) && (ev.type === 'job' || ev.type === 'external' || ev.type === 'casting')) {
      ev.assignments.forEach((a) => onSetTodayIds.add(a.modelId));
    }
    if (
      ev.endDate >= DASHBOARD_TODAY &&
      ev.startDate <= weekEnd &&
      (ev.type === 'job' || ev.type === 'option' || ev.type === 'external')
    ) {
      ev.assignments.forEach((a) => busyModelIdsThisWeek.add(a.modelId));
    }
  }
  const inTownBusy = inTownModels.filter((m) => busyModelIdsThisWeek.has(m.id)).length;
  const rosterUtilizationPct =
    inTownModels.length > 0 ? Math.round((inTownBusy / inTownModels.length) * 100) : 0;

  // Today on Set (Live Agenda)
  const shootCandidates = activeEvents
    .filter((e) => e.type === 'job' || e.type === 'external' || e.type === 'casting')
    .sort((a, b) => a.startDate.localeCompare(b.startDate));

  const todayEvents = shootCandidates.filter((e) =>
    getDateRange(e.startDate, e.endDate).includes(DASHBOARD_TODAY),
  );
  const upcomingEvents = shootCandidates.filter((e) => e.startDate > DASHBOARD_TODAY).slice(0, 4);
  const agendaSource = todayEvents.length >= 2 ? todayEvents : [...todayEvents, ...upcomingEvents].slice(0, 4);

  const todayOnSet: TodayOnSetItem[] = agendaSource
    .map((event) => {
      const project = projectMap.get(event.projectId);
      if (!project) return null;
      const evModels = event.assignments
        .map((a) => modelMap.get(a.modelId))
        .filter((m): m is Model => Boolean(m));
      const isToday = getDateRange(event.startDate, event.endDate).includes(DASHBOARD_TODAY);
      return {
        event,
        project,
        models: evModels,
        isToday,
        dateLabel: isToday ? 'Oggi' : event.startDate.slice(5).split('-').reverse().join('/'),
      };
    })
    .filter((x): x is TodayOnSetItem => Boolean(x));

  // Options to confirm soon
  const optionsToConfirm: OptionToConfirmItem[] = activeEvents
    .filter((e) => e.type === 'option')
    .map((event) => {
      const project = projectMap.get(event.projectId);
      if (!project) return null;
      const evModels = event.assignments
        .map((a) => modelMap.get(a.modelId))
        .filter((m): m is Model => Boolean(m));
      return {
        event,
        project,
        models: evModels,
        daysUntil: daysBetween(DASHBOARD_TODAY, event.startDate),
      };
    })
    .filter((x): x is OptionToConfirmItem => Boolean(x))
    .sort((a, b) => a.daysUntil - b.daysUntil);

  const optionsExpiringSoon = optionsToConfirm.filter((o) => o.daysUntil <= 3).length;

  // Urgent queues — 100% dynamically derived from live global state
  const pendingRequests = clientRequests.filter((r) => r.status === 'pending');
  const conflicts = analyzeConflicts(bookingState.projects, bookingState.events, models);
  const complianceAlerts = computeComplianceAlerts(models, managementState, bookingState);
  const overdueInvoices = accountingState.invoices.filter((inv) =>
    isInvoiceOverdue(inv, DASHBOARD_TODAY),
  );
  const expiringRights: DashboardExpiringRight[] = getExpiringRightsAlerts(usageRights, 30).map(
    ({ contract, daysRemaining }) => ({
      contract,
      daysRemaining,
      modelName: modelMap.get(contract.modelId)?.name ?? 'Modella',
    }),
  );

  // Pipeline Funnel
  const packagesSent = curatedPackages.filter((p) => p.status !== 'draft').length || curatedPackages.length;
  const shortlistKeys = new Set<string>();
  for (const pkg of curatedPackages) {
    for (const fb of pkg.feedbacks) {
      if (fb.state === 'shortlist' || fb.state === 'request_option') {
        shortlistKeys.add(`${pkg.id}:${fb.modelId}`);
      }
    }
  }
  const clientShortlists = shortlistKeys.size;
  const activeOptions = activeEvents.filter((e) => e.type === 'option').length;
  const confirmedJobs = activeEvents.filter((e) => e.type === 'job' || e.type === 'external').length;
  const funnelMax = Math.max(1, packagesSent, clientShortlists, activeOptions, confirmedJobs);

  const rawStages: Array<{ id: PipelineStage['id']; label: string; count: number }> = [
    { id: 'packages', label: 'Packages Inviati', count: packagesSent },
    { id: 'shortlists', label: 'Shortlist Clienti', count: clientShortlists },
    { id: 'options', label: 'Opzioni Attive', count: activeOptions },
    { id: 'confirmed', label: 'Job Confermati', count: confirmedJobs },
  ];
  const pipeline: PipelineStage[] = rawStages.map((s, idx) => ({
    ...s,
    pctOfFirst: Math.max(8, Math.round((s.count / funnelMax) * 100)),
    stepConversionPct:
      idx === 0 || rawStages[idx - 1].count === 0
        ? null
        : Math.round((s.count / rawStages[idx - 1].count) * 100),
  }));

  // Leaderboard Top Models
  const modelBookingCounts = new Map<string, number>();
  const modelShortlistCounts = new Map<string, number>();
  for (const ev of activeEvents) {
    for (const a of ev.assignments) {
      modelBookingCounts.set(a.modelId, (modelBookingCounts.get(a.modelId) ?? 0) + 1);
    }
  }
  for (const pkg of curatedPackages) {
    for (const fb of pkg.feedbacks) {
      if (fb.state === 'shortlist' || fb.state === 'request_option') {
        modelShortlistCounts.set(fb.modelId, (modelShortlistCounts.get(fb.modelId) ?? 0) + 1);
      }
    }
  }
  const topModels: LeaderboardModel[] = models
    .map((m) => {
      const bookingsCount = modelBookingCounts.get(m.id) ?? 0;
      const shortlistsCount = modelShortlistCounts.get(m.id) ?? 0;
      return {
        model: m,
        bookingsCount,
        shortlistsCount,
        score: bookingsCount * 3 + shortlistsCount * 2,
      };
    })
    .sort((a, b) => b.score - a.score || b.bookingsCount - a.bookingsCount)
    .slice(0, 5);

  // Leaderboard Top Bookers
  const bookerStats = new Map<string, LeaderboardBooker>();
  for (const p of bookingState.projects) {
    const existing = bookerStats.get(p.booker) ?? {
      name: p.booker,
      projectsCount: 0,
      bookingsCount: 0,
      revenueEstimate: 0,
    };
    existing.projectsCount += 1;
    const projectRealProfit = accountingState.transactions
      .filter((tx) => tx.projectId === p.id)
      .reduce((sum, tx) => sum + getTransactionAgencyProfit(tx), 0);
    existing.revenueEstimate += Math.round(projectRealProfit);
    bookerStats.set(p.booker, existing);
  }
  for (const ev of activeEvents) {
    const p = projectMap.get(ev.projectId);
    if (!p) continue;
    const existing = bookerStats.get(p.booker);
    if (existing) existing.bookingsCount += 1;
  }
  const topBookers = Array.from(bookerStats.values()).sort(
    (a, b) => b.bookingsCount - a.bookingsCount || b.revenueEstimate - a.revenueEstimate,
  );

  return {
    greetingDateLabel: formatItalianLongDate(DASHBOARD_TODAY),
    modelsOnSetToday: onSetTodayIds.size,
    optionsExpiringSoon,
    pendingRequestsCount: pendingRequests.length,
    projectedWeekRevenue,
    kpis: {
      activeBookingsCount,
      activeBookingsDeltaPct,
      conversionRatePct,
      projectedAgencyRevenue,
      rosterUtilizationPct,
      inTownTotal: inTownModels.length,
      inTownBusy,
    },
    pipeline,
    todayOnSet,
    topModels,
    topBookers,
    urgent: {
      pendingRequests,
      conflicts,
      optionsToConfirm,
      complianceAlerts,
      overdueInvoices,
      expiringRights,
    },
  };
}

// --- Global AI Command Bar Natural Language Parser ---

export type ParsedAiCommand =
  | {
      kind: 'filter_models';
      label: string;
      description: string;
      filters: Partial<FilterState>;
      summary: string;
    }
  | {
      kind: 'create_option';
      label: string;
      description: string;
      modelQuery: string;
      matchedModel?: Model;
      client: string;
      date: string;
    }
  | {
      kind: 'open_unpaid_invoices';
      label: string;
      description: string;
    }
  | {
      kind: 'open_ai_package_builder';
      label: string;
      description: string;
      brief: string;
    };

export const COMMAND_BAR_PRESETS = [
  'Trova modelle bionde sopra 176 cm libere domani',
  'Crea opzione per Anna S. venerdì per Gap Multimedia',
  'Mostra fatture non pagate',
  'Genera package per shooting eyewear Milano',
] as const;

function resolveNextWeekday(q: string): string {
  const base = new Date(`${DASHBOARD_TODAY}T12:00:00`);
  if (/domani/.test(q)) return addDays(DASHBOARD_TODAY, 1);
  if (/oggi/.test(q)) return DASHBOARD_TODAY;
  const map: Array<[RegExp, number]> = [
    [/luned[iì]/, 1],
    [/marted[iì]/, 2],
    [/mercoled[iì]/, 3],
    [/gioved[iì]/, 4],
    [/venerd[iì]/, 5],
    [/sabato/, 6],
    [/domenica/, 0],
  ];
  for (const [re, targetDow] of map) {
    if (re.test(q)) {
      const currentDow = base.getDay();
      let diff = targetDow - currentDow;
      if (diff <= 0) diff += 7;
      return addDays(DASHBOARD_TODAY, diff);
    }
  }
  return addDays(DASHBOARD_TODAY, 1);
}

export function parseGlobalCommand(raw: string, models: Model[]): ParsedAiCommand | null {
  const input = raw.trim();
  if (!input) return null;
  const q = input.toLowerCase();

  // 1) Unpaid / overdue invoices
  if (/(fattur|insolut|non pagat|scadut|pagament|accounting|billing)/.test(q)) {
    return {
      kind: 'open_unpaid_invoices',
      label: 'Apri Fatture Non Pagate / Insoluti',
      description: 'Porta direttamente alla tab Invoices & Incassi in Accounting.',
    };
  }

  // 2) Generate Smart Package with AI
  if (/(genera|crea|nuovo).*(package|pacchetto|presentazion)/.test(q) || /eyewear|shooting/.test(q) && /package|pacchetto/.test(q)) {
    return {
      kind: 'open_ai_package_builder',
      label: 'Avvia AI Smart Package Builder',
      description: `Genera selezione curata dal brief: “${input}”`,
      brief: input,
    };
  }

  // 3) Create booking / option
  if (/(crea|aggiungi|metti|inserisci).*(opzion|booking|job|casting)/.test(q)) {
    const modelMatch = input.match(/(?:opzion\w*|booking|job|casting)\s+per\s+([A-Za-zÀ-ÿ.\s]+?)(?:\s+(?:oggi|domani|luned[iì]|marted[iì]|mercoled[iì]|gioved[iì]|venerd[iì]|sabato|domenica|per)\b|$)/i);
    const clientMatch = input.match(/\bper\s+([A-Za-zÀ-ÿ0-9&\s.-]+)$/i);
    const rawModelName = (modelMatch?.[1] ?? '').trim();
    const rawClient =
      clientMatch && clientMatch[1].trim().toLowerCase() !== rawModelName.toLowerCase()
        ? clientMatch[1].trim()
        : 'Gap Multimedia';

    const matchedModel = rawModelName
      ? models.find(
          (m) =>
            m.name.toLowerCase().includes(rawModelName.toLowerCase().replace('.', '')) ||
            rawModelName.toLowerCase().includes(m.name.split(' ')[0].toLowerCase()),
        )
      : undefined;

    const date = resolveNextWeekday(q);
    return {
      kind: 'create_option',
      label: `Crea Opzione — ${(matchedModel?.name ?? rawModelName) || 'Seleziona modella'} · ${rawClient}`,
      description: `Precompila il drawer Booking per il ${date} con cliente ${rawClient}.`,
      modelQuery: rawModelName,
      matchedModel,
      client: rawClient,
      date,
    };
  }

  // 4) Filter models in Models Browser
  if (/(trova|cerca|mostra|filtra|modell|biond|castan|ross|alt[ae]|liber|in town)/.test(q)) {
    const filters: Partial<FilterState> = {};
    const parts: string[] = [];

    if (/(biond|blonde)/.test(q)) {
      filters.hair = ['Biondo', 'Biondo scuro', 'Platino', 'Cenere'];
      parts.push('Capelli biondi');
    } else if (/(castan|brunett)/.test(q)) {
      filters.hair = ['Castano chiaro', 'Castano scuro'];
      parts.push('Capelli castani');
    } else if (/(ner|corvin)/.test(q)) {
      filters.hair = ['Neri'];
      parts.push('Capelli neri');
    } else if (/(cenere)/.test(q)) {
      filters.hair = ['Cenere'];
      parts.push('Capelli cenere');
    } else if (/(platin)/.test(q)) {
      filters.hair = ['Platino'];
      parts.push('Capelli platino');
    }

    const heightMatch = q.match(/(?:sopra|oltre|>|>=|min)\s*(\d{3})/);
    if (heightMatch) {
      const h = Number(heightMatch[1]);
      if (h >= 165 && h <= 195) {
        filters.heightMin = h;
        parts.push(`≥ ${h} cm`);
      }
    }

    if (/(liber|disponibil|domani|in town)/.test(q)) {
      filters.statuses = ['available', 'in-town'];
      parts.push('Libere / In Town');
    }

    if (/(runway|sfilata)/.test(q)) {
      filters.tags = ['Runway'];
      parts.push('Runway');
    } else if (/(beauty)/.test(q)) {
      filters.tags = ['Beauty'];
      parts.push('Beauty');
    } else if (/(editorial)/.test(q)) {
      filters.tags = ['Editorial'];
      parts.push('Editorial');
    }

    if (parts.length > 0) {
      const summary = `AI Command: ${parts.join(' · ')}`;
      return {
        kind: 'filter_models',
        label: `Applica filtri nel Models Browser`,
        description: summary,
        filters,
        summary,
      };
    }
  }

  return null;
}

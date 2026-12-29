export type BookingEventType =
  | 'job'
  | 'option'
  | 'casting'
  | 'external'
  | 'travel'
  | 'accommodation'
  | 'fitting';

export type ModelDayStatus =
  | 'confirmed'
  | 'option-1'
  | 'option-2'
  | 'option-3'
  | 'option-4'
  | 'casting'
  | 'external'
  | 'travel'
  | 'accommodation'
  | 'fitting'
  | 'canceled';

export interface BookingSubtype {
  id: string;
  name: string;
  optionColor: string;
  jobColor: string;
}

export interface EventModelAssignment {
  modelId: string;
  dayStatuses: Record<string, ModelDayStatus>;
  /** Conferma presenza 1-click inviata dal modello tramite Call Sheet mobile */
  confirmedByModel?: boolean;
  confirmedAt?: string;
  /** Eventuale segnalazione di ritardo o problema inviata dal modello */
  modelIssueNote?: string;
  modelIssueAt?: string;
}

export interface BookingEvent {
  id: string;
  projectId: string;
  title: string;
  type: BookingEventType;
  subtypeId?: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  location: string;
  notes: string;
  stylingNotes: string;
  /** Referente sul set (es. Photographer / Stylist / Production contact) */
  setContact?: string;
  /** Link moodboard o allegati operativi per il Call Sheet */
  moodboardUrl?: string;
  /** Note operative / briefing dedicate al Call Sheet digitale del modello */
  callSheetNotes?: string;
  canceled?: boolean;
  assignments: EventModelAssignment[];
}

export interface ProjectExpense {
  id: string;
  label: string;
  amount: number;
  category: string;
}

export const PRIMARY_EVENT_TYPES: BookingEventType[] = [
  'casting',
  'option',
  'job',
  'external',
  'travel',
  'accommodation',
  'fitting',
];

export type ProjectStatus = 'request' | 'option' | 'confirmed' | 'completed' | 'canceled';

export const PROJECT_STATUS_ORDER: ProjectStatus[] = [
  'request',
  'option',
  'confirmed',
  'completed',
  'canceled',
];

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  request: 'Richiesta',
  option: 'Opzione',
  confirmed: 'Confermato',
  completed: 'Concluso',
  canceled: 'Cancellato',
};

export const PROJECT_STATUS_SHORT_LABELS: Record<ProjectStatus, string> = {
  request: 'Richiesta',
  option: 'Opzione',
  confirmed: 'Confermato',
  completed: 'Concluso',
  canceled: 'Cancellato',
};

export const PROJECT_STATUS_BADGE_STYLES: Record<ProjectStatus, string> = {
  request: 'bg-slate-50 text-slate-700 border-slate-200',
  option: 'bg-amber-50 text-amber-800 border-amber-200',
  confirmed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  completed: 'bg-sky-50 text-sky-800 border-sky-200',
  canceled: 'bg-red-50 text-red-700 border-red-200',
};

export interface BookingProject {
  id: string;
  /** Brand / Cliente finale del progetto o referente esterno */
  client: string;
  /** Cliente intestatario fattura (Billing Client) in Accounting */
  billingClient?: string;
  /** ID anagrafica reale in Contacts (clients) collegata per la fatturazione */
  billingClientId?: string;
  /** Stato operativo del progetto (Richiesta, Opzione, Confermato, Concluso, Cancellato) */
  status?: ProjectStatus;
  /** Flag impostato quando l'utente sposta esplicitamente il progetto concluso in Billable */
  markedBillable?: boolean;
  title: string;
  category: string;
  productCategory?: string;
  department?: string;
  booker: string;
  commissionPct: number;
  expenses: ProjectExpense[];
  recipients: string[];
  packageIds: string[];
  modelIds?: string[];
  notes: string;
  createdAt: string;
}

export function getProjectBillingClient(
  project?: Pick<BookingProject, 'client' | 'billingClient'> | null,
): string {
  if (!project) return '';
  if (typeof project.billingClient === 'string') return project.billingClient.trim();
  return (project.client || '').trim();
}

export interface BookingState {
  projects: BookingProject[];
  events: BookingEvent[];
  subtypes: BookingSubtype[];
}

export const EVENT_TYPE_LABELS: Record<BookingEventType, string> = {
  job: 'Job',
  option: 'Option',
  casting: 'Casting',
  external: 'Direct Job',
  travel: 'Travel',
  accommodation: 'Accommodation',
  fitting: 'Fitting',
};

export const EVENT_TYPE_COLORS: Record<BookingEventType, { bg: string; text: string; border: string; dot: string }> = {
  job: { bg: 'bg-[#111111]', text: 'text-white', border: 'border-[#111111]', dot: 'bg-[#111111]' },
  option: { bg: 'bg-amber-50', text: 'text-amber-900', border: 'border-amber-200', dot: 'bg-amber-500' },
  casting: { bg: 'bg-sky-50', text: 'text-sky-900', border: 'border-sky-200', dot: 'bg-sky-500' },
  external: { bg: 'bg-violet-50', text: 'text-violet-900', border: 'border-violet-200', dot: 'bg-violet-500' },
  travel: { bg: 'bg-indigo-50', text: 'text-indigo-900', border: 'border-indigo-200', dot: 'bg-indigo-500' },
  accommodation: { bg: 'bg-teal-50', text: 'text-teal-900', border: 'border-teal-200', dot: 'bg-teal-500' },
  fitting: { bg: 'bg-rose-50', text: 'text-rose-900', border: 'border-rose-200', dot: 'bg-rose-500' },
};

export const DAY_STATUS_LABELS: Record<ModelDayStatus, string> = {
  confirmed: 'CONFIRMED',
  'option-1': 'Option 1ª',
  'option-2': 'Option 2ª',
  'option-3': 'Option 3ª',
  'option-4': 'Option 4ª',
  casting: 'Casting',
  external: 'Direct Job',
  travel: 'Travel',
  accommodation: 'Accommodation',
  fitting: 'Fitting',
  canceled: 'Canceled',
};

export const DAY_STATUS_SHORT: Record<ModelDayStatus, string> = {
  confirmed: 'CONF',
  'option-1': '1',
  'option-2': '2',
  'option-3': '3',
  'option-4': '4',
  casting: 'C',
  external: 'DIR',
  travel: 'TRV',
  accommodation: 'HTL',
  fitting: 'FIT',
  canceled: 'X',
};

export const DEFAULT_SUBTYPES: BookingSubtype[] = [
  { id: 'st-direct', name: 'Direct Booking', optionColor: '#D97706', jobColor: '#111111' },
  { id: 'st-shows', name: 'Shows', optionColor: '#2563EB', jobColor: '#0F172A' },
  { id: 'st-paid-test', name: 'Paid Test', optionColor: '#059669', jobColor: '#064E3B' },
  { id: 'st-showroom', name: 'Showroom', optionColor: '#7C3AED', jobColor: '#4C1D95' },
  { id: 'st-editorial', name: 'Editorial Shoot', optionColor: '#EA580C', jobColor: '#7C2D12' },
  { id: 'st-campaign', name: 'Campaign', optionColor: '#BE123C', jobColor: '#881337' },
];

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function formatIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayIso(): string {
  return formatIsoDate(new Date());
}

export function addDays(iso: string, days: number): string {
  const dt = parseIsoDate(iso);
  dt.setDate(dt.getDate() + days);
  return formatIsoDate(dt);
}

export function getDateRange(startIso: string, endIso: string): string[] {
  const result: string[] = [];
  const start = parseIsoDate(startIso);
  const end = parseIsoDate(endIso);
  if (end < start) return [startIso];
  const cursor = new Date(start);
  let guard = 0;
  while (cursor <= end && guard < 62) {
    result.push(formatIsoDate(cursor));
    cursor.setDate(cursor.getDate() + 1);
    guard += 1;
  }
  return result;
}

export function getWeekStart(iso: string): string {
  const dt = parseIsoDate(iso);
  const day = dt.getDay(); // 0 = Sun
  const diff = day === 0 ? -6 : 1 - day; // Monday start
  dt.setDate(dt.getDate() + diff);
  return formatIsoDate(dt);
}

export function getMonthDays(iso: string): string[] {
  const dt = parseIsoDate(iso);
  const year = dt.getFullYear();
  const month = dt.getMonth();
  const last = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: last }, (_, i) => formatIsoDate(new Date(year, month, i + 1)));
}

export function formatShortDay(iso: string): { weekday: string; day: string; month: string; isWeekend: boolean } {
  const dt = parseIsoDate(iso);
  const weekday = dt.toLocaleDateString('it-IT', { weekday: 'short' }).replace('.', '');
  const day = String(dt.getDate());
  const month = dt.toLocaleDateString('it-IT', { month: 'short' }).replace('.', '');
  const wd = dt.getDay();
  return { weekday, day, month, isWeekend: wd === 0 || wd === 6 };
}

export function defaultDayStatusForType(type: BookingEventType): ModelDayStatus {
  switch (type) {
    case 'job':
      return 'confirmed';
    case 'option':
      return 'option-1';
    case 'casting':
      return 'casting';
    case 'external':
      return 'external';
    case 'travel':
      return 'travel';
    case 'accommodation':
      return 'accommodation';
    case 'fitting':
      return 'fitting';
  }
}

export interface EventFieldLabels {
  startDateLabel: string;
  endDateLabel: string;
  startTimeLabel: string;
  startTimeShort: string;
  endTimeLabel: string;
  endTimeShort: string;
  locationLabel: string;
  locationShort: string;
  locationPlaceholder: string;
  timeRangeSummary: (startTime: string, endTime: string) => string;
}

export function getEventFieldLabels(type: BookingEventType | 'booked-out'): EventFieldLabels {
  if (type === 'travel') {
    return {
      startDateLabel: 'Data Partenza',
      endDateLabel: 'Data Arrivo / Ritorno',
      startTimeLabel: 'Orario Partenza',
      startTimeShort: 'Partenza',
      endTimeLabel: 'Orario Arrivo / Ritorno',
      endTimeShort: 'Arrivo',
      locationLabel: 'Tratta / Mezzo & Codice Volo/Treno',
      locationShort: 'Tratta / Mezzo',
      locationPlaceholder: 'Es. Volo AZ 204 MXP → CDG oppure Frecciarossa 9612',
      timeRangeSummary: (s, e) => `Partenza ${s}${e ? ` · Arrivo ${e}` : ''}`,
    };
  }
  if (type === 'accommodation') {
    return {
      startDateLabel: 'Data Check-in',
      endDateLabel: 'Data Check-out',
      startTimeLabel: 'Orario Check-in',
      startTimeShort: 'Check-in',
      endTimeLabel: 'Orario Check-out',
      endTimeShort: 'Check-out',
      locationLabel: 'Nome Hotel / Struttura & Indirizzo',
      locationShort: 'Hotel / Struttura',
      locationPlaceholder: 'Es. Hotel Magna Pars, Via Forcella 6',
      timeRangeSummary: (s, e) => `Check-in ${s}${e ? ` · Check-out ${e}` : ''}`,
    };
  }
  return {
    startDateLabel: 'Data Inizio',
    endDateLabel: 'Data Fine',
    startTimeLabel: 'Call Time',
    startTimeShort: 'Call Time',
    endTimeLabel: 'End Time / Wrap',
    endTimeShort: 'End',
    locationLabel: 'Location / Indirizzo Set',
    locationShort: 'Location',
    locationPlaceholder: 'Es. Studio Porta Nuova, Via Melchiorre Gioia 22',
    timeRangeSummary: (s, e) => `Call Time ${s}${e ? ` · End ${e}` : ''}`,
  };
}

export function isOptionStatus(status: ModelDayStatus): boolean {
  return status.startsWith('option-');
}

export function normalizeProjectStatus(raw?: string | null): ProjectStatus | undefined {
  if (!raw) return undefined;
  if (raw === 'options') return 'option';
  if (
    raw === 'request' ||
    raw === 'option' ||
    raw === 'confirmed' ||
    raw === 'completed' ||
    raw === 'canceled'
  ) {
    return raw;
  }
  return undefined;
}

export function getTodayRealIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getProjectEndDate(
  project: BookingProject,
  events: BookingEvent[],
): string | null {
  const projEvents = events.filter((e) => e.projectId === project.id);
  const dates = projEvents
    .flatMap((e) => [e.endDate, e.startDate])
    .filter((d): d is string => Boolean(d && /^\d{4}-\d{2}-\d{2}$/.test(d)));
  if (dates.length === 0) return null;
  return dates.sort()[dates.length - 1];
}

export function getProjectStartDate(
  project: Pick<BookingProject, 'id' | 'createdAt'>,
  events: BookingEvent[],
): string | null {
  const projEvents = events.filter((e) => e.projectId === project.id);
  const activeEvents = projEvents.filter((e) => !e.canceled);
  const source = activeEvents.length > 0 ? activeEvents : projEvents;
  const dates = source
    .flatMap((e) => [e.startDate, e.endDate])
    .filter((d): d is string => Boolean(d && /^\d{4}-\d{2}-\d{2}$/.test(d)));
  if (dates.length > 0) return dates.sort()[0];
  if (project.createdAt && /^\d{4}-\d{2}-\d{2}/.test(project.createdAt)) {
    return project.createdAt.slice(0, 10);
  }
  return null;
}

export function getProjectDateRangeDays(
  project: Pick<BookingProject, 'id'>,
  events: BookingEvent[],
  maxDays = 21,
): string[] {
  const projEvents = events.filter((e) => e.projectId === project.id);
  const activeEvents = projEvents.filter((e) => !e.canceled);
  const source = activeEvents.length > 0 ? activeEvents : projEvents;
  const dates = source
    .flatMap((e) => [e.startDate, e.endDate])
    .filter((d): d is string => Boolean(d && /^\d{4}-\d{2}-\d{2}$/.test(d)))
    .sort();
  if (dates.length === 0) return [];
  const fullRange = getDateRange(dates[0], dates[dates.length - 1]);
  if (fullRange.length <= maxDays) return fullRange;
  return Array.from(new Set(source.flatMap((e) => getDateRange(e.startDate, e.endDate))))
    .sort()
    .slice(0, maxDays);
}

export function isProjectNeedingMoveToBillable(params: {
  project: BookingProject;
  events: BookingEvent[];
  transactions: Array<{ projectId: string; billable: boolean; invoiced: boolean }>;
  invoices: Array<{ projectIds: string[] }>;
}): boolean {
  const { project, events, transactions, invoices } = params;
  const status = getEffectiveProjectStatus(project, events);
  if (status !== 'completed') return false;
  if (invoices.some((inv) => inv.projectIds.includes(project.id))) return false;
  const projTxs = transactions.filter((t) => t.projectId === project.id);
  if (projTxs.length > 0 && projTxs.every((t) => t.invoiced)) return false;
  if (projTxs.some((t) => !t.invoiced && !t.billable)) return true;
  if (projTxs.some((t) => !t.invoiced && t.billable)) return false;
  return !project.markedBillable;
}

export function computeStatusFromModelAssignments(
  projectId: string,
  events: BookingEvent[],
): 'request' | 'option' | 'confirmed' {
  const activeEvents = events.filter((e) => e.projectId === projectId && !e.canceled);
  if (activeEvents.length === 0) return 'request';

  let hasConfirmed = false;
  let hasOption = false;

  for (const ev of activeEvents) {
    const activeAssignments = ev.assignments.filter((a) => {
      const vals = Object.values(a.dayStatuses);
      return vals.length === 0 || vals.some((st) => st !== 'canceled');
    });

    if (ev.type === 'job' || ev.type === 'external') {
      if (
        activeAssignments.some((a) =>
          Object.values(a.dayStatuses).some((st) => st === 'confirmed' || st === 'external'),
        ) ||
        activeAssignments.length > 0
      ) {
        hasConfirmed = true;
      }
    }

    for (const a of ev.assignments) {
      for (const st of Object.values(a.dayStatuses)) {
        if (st === 'confirmed' || st === 'external') {
          hasConfirmed = true;
        } else if (st.startsWith('option-')) {
          hasOption = true;
        }
      }
    }

    if (ev.type === 'option' && activeAssignments.length > 0) {
      hasOption = true;
    }
  }

  if (hasConfirmed) return 'confirmed';
  if (hasOption) return 'option';
  return 'request';
}

export function getEffectiveProjectStatus(
  project: BookingProject,
  events: BookingEvent[],
): ProjectStatus {
  const normalized = normalizeProjectStatus(project.status);
  if (normalized) return normalized;
  const projectEvents = events.filter((e) => e.projectId === project.id);
  if (projectEvents.length === 0) return 'request';
  const activeEvents = projectEvents.filter((e) => !e.canceled);
  if (activeEvents.length === 0) return 'canceled';
  return computeStatusFromModelAssignments(project.id, events);
}

export function applyDeadlineStatusIfExpired(
  status: ProjectStatus,
  endDate: string | null,
  todayIso: string = getTodayRealIso(),
): ProjectStatus {
  if (!endDate || endDate >= todayIso) return status;
  if (status === 'confirmed') return 'completed';
  if (status === 'request' || status === 'option') return 'canceled';
  return status;
}

export function reconcileProjectStatusFromEvents(
  state: BookingState,
  projectId: string,
  options?: { applyDeadline?: boolean; todayIso?: string; forceFromModels?: boolean },
): BookingState {
  const target = state.projects.find((p) => p.id === projectId);
  if (!target) return state;

  const currentNorm = normalizeProjectStatus(target.status);
  const derived = computeStatusFromModelAssignments(projectId, state.events);

  let nextStatus: ProjectStatus;
  if (options?.forceFromModels) {
    nextStatus = derived;
  } else if (currentNorm === 'completed' || currentNorm === 'canceled') {
    nextStatus = currentNorm;
  } else {
    nextStatus = derived;
  }

  if (options?.applyDeadline !== false) {
    const endDate = getProjectEndDate(target, state.events);
    nextStatus = applyDeadlineStatusIfExpired(nextStatus, endDate, options?.todayIso ?? getTodayRealIso());
  }

  if (target.status === nextStatus) return state;
  return {
    ...state,
    projects: state.projects.map((p) => (p.id === projectId ? { ...p, status: nextStatus } : p)),
  };
}

export function reconcileAllProjectsWithDeadlines(
  state: BookingState,
  todayIso: string = getTodayRealIso(),
): BookingState {
  let changed = false;
  const nextProjects = state.projects.map((p) => {
    const rawNorm = normalizeProjectStatus(p.status);
    let nextStatus: ProjectStatus = rawNorm ?? getEffectiveProjectStatus(p, state.events);
    const endDate = getProjectEndDate(p, state.events);
    nextStatus = applyDeadlineStatusIfExpired(nextStatus, endDate, todayIso);
    if (p.status !== nextStatus) {
      changed = true;
      return { ...p, status: nextStatus };
    }
    return p;
  });
  return changed ? { ...state, projects: nextProjects } : state;
}

export function applyProjectStatusTransition(
  state: BookingState,
  projectId: string,
  nextStatus: ProjectStatus,
): BookingState {
  const targetProject = state.projects.find((p) => p.id === projectId);
  if (!targetProject) return state;
  const prevStatus = getEffectiveProjectStatus(targetProject, state.events);

  const nextProjects = state.projects.map((p) =>
    p.id === projectId
      ? {
          ...p,
          status: nextStatus,
          ...(nextStatus === 'request' || nextStatus === 'option' || nextStatus === 'canceled'
            ? { markedBillable: false }
            : {}),
        }
      : p,
  );

  const nextEvents = state.events.map((ev) => {
    if (ev.projectId !== projectId) return ev;

    if (nextStatus === 'confirmed') {
      // Promote active option/casting events to confirmed Job
      if (ev.canceled && prevStatus !== 'canceled') return ev;
      const shouldPromoteType =
        ev.type === 'option' || ev.type === 'casting' || prevStatus === 'canceled';
      const nextAssignments = ev.assignments.map((a) => {
        const nextDayStatuses: Record<string, ModelDayStatus> = {};
        for (const [d, st] of Object.entries(a.dayStatuses)) {
          if (st === 'canceled' && prevStatus !== 'canceled') {
            nextDayStatuses[d] = 'canceled';
          } else if (
            st.startsWith('option-') ||
            st === 'casting' ||
            (st === 'canceled' && prevStatus === 'canceled')
          ) {
            nextDayStatuses[d] = 'confirmed';
          } else {
            nextDayStatuses[d] = st;
          }
        }
        return { ...a, dayStatuses: nextDayStatuses };
      });
      return {
        ...ev,
        canceled: false,
        type: shouldPromoteType ? ('job' as BookingEventType) : ev.type,
        assignments: nextAssignments,
      };
    }

    if (nextStatus === 'canceled') {
      const nextAssignments = ev.assignments.map((a) => {
        const nextDayStatuses: Record<string, ModelDayStatus> = {};
        for (const d of Object.keys(a.dayStatuses)) {
          nextDayStatuses[d] = 'canceled';
        }
        return { ...a, dayStatuses: nextDayStatuses };
      });
      return {
        ...ev,
        canceled: true,
        assignments: nextAssignments,
      };
    }

    if (nextStatus === 'option') {
      const shouldRevertType = ev.type === 'job' || ev.type === 'external';
      const nextAssignments = ev.assignments.map((a) => {
        const nextDayStatuses: Record<string, ModelDayStatus> = {};
        for (const [d, st] of Object.entries(a.dayStatuses)) {
          if (
            st === 'confirmed' ||
            st === 'external' ||
            (st === 'canceled' && prevStatus === 'canceled')
          ) {
            nextDayStatuses[d] = 'option-1';
          } else {
            nextDayStatuses[d] = st;
          }
        }
        return { ...a, dayStatuses: nextDayStatuses };
      });
      return {
        ...ev,
        canceled: prevStatus === 'canceled' ? false : ev.canceled,
        type: shouldRevertType ? ('option' as BookingEventType) : ev.type,
        assignments: nextAssignments,
      };
    }

    if (nextStatus === 'request') {
      const shouldRevertType =
        ev.type === 'job' || ev.type === 'external' || ev.type === 'option';
      const nextAssignments = ev.assignments.map((a) => {
        const nextDayStatuses: Record<string, ModelDayStatus> = {};
        for (const [d, st] of Object.entries(a.dayStatuses)) {
          if (
            st === 'confirmed' ||
            st === 'external' ||
            st.startsWith('option-') ||
            (st === 'canceled' && prevStatus === 'canceled')
          ) {
            nextDayStatuses[d] = 'casting';
          } else {
            nextDayStatuses[d] = st;
          }
        }
        return { ...a, dayStatuses: nextDayStatuses };
      });
      return {
        ...ev,
        canceled: prevStatus === 'canceled' ? false : ev.canceled,
        type: shouldRevertType ? ('casting' as BookingEventType) : ev.type,
        assignments: nextAssignments,
      };
    }

    // For 'completed' -> keep calendar events untouched
    return ev;
  });

  return {
    ...state,
    projects: nextProjects,
    events: nextEvents,
  };
}

export function sortProjectsByActivePriority(
  projects: BookingProject[],
  events: BookingEvent[],
): BookingProject[] {
  const rank: Record<ProjectStatus, number> = {
    request: 0,
    option: 1,
    confirmed: 2,
    completed: 3,
    canceled: 4,
  };
  return projects.slice().sort((a, b) => {
    const sa = getEffectiveProjectStatus(a, events);
    const sb = getEffectiveProjectStatus(b, events);
    if (rank[sa] !== rank[sb]) return rank[sa] - rank[sb];
    return b.createdAt.localeCompare(a.createdAt);
  });
}

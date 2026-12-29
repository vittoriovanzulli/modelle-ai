import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle, Bookmark, Briefcase, Building2, Calendar, CheckCircle2, ChevronLeft, ChevronRight, Clock, Copy, Check,
  EyeOff, Inbox, Link2, MapPin, Plane, Plus, Send, SlidersHorizontal, Sparkles, User, Users, X, Zap,
} from 'lucide-react';
import {
  CURRENT_USER,
  DEFAULT_FILTERS,
  type AgencySettings,
  type Model,
  type ModelSet,
  type Package as SmartPkg,
  type SavedSearch,
} from '../../lib/types';
import {
  DAY_STATUS_LABELS,
  DAY_STATUS_SHORT,
  EVENT_TYPE_COLORS,
  EVENT_TYPE_LABELS,
  PRIMARY_EVENT_TYPES,
  PROJECT_STATUS_LABELS,
  addDays,
  applyProjectStatusTransition,
  defaultDayStatusForType,
  formatShortDay,
  getDateRange,
  getEffectiveProjectStatus,
  getEventFieldLabels,
  getMonthDays,
  getProjectStartDate,
  getWeekStart,
  reconcileProjectStatusFromEvents,
  type BookingEvent,
  type BookingEventType,
  type BookingProject,
  type BookingState,
  type BookingSubtype,
  type ModelDayStatus,
  type ProjectStatus,
} from '../../lib/bookingTypes';
import { DEFAULT_ANCHOR_DATE } from '../../lib/bookingSeed';
import { analyzeConflicts, getModelDayEntries, hasConflictOnDay, isConflictingEntry, type BookingConflict } from '../../lib/bookingAi';
import ProjectDrawer from './ProjectDrawer';
import ProjectDetailView, { type ProjectDetailTab } from './ProjectDetailView';
import ProjectsView from './ProjectsView';
import BookingSubtypesModal from './BookingSubtypesModal';
import { AiCallSheetModal, AiConflictResolverModal } from './AiBookingModals';
import DigitalCallSheetModal from './DigitalCallSheetModal';
import { buildCallSheetHash, formatDateTimeIt } from '../../lib/callSheetStore';
import type { AccountingTransaction, Invoice } from '../../lib/accountingTypes';
import { checkExclusivityConflict, type UsageRightsContract } from '../../lib/usageRightsTypes';
import { findClientInCrm, type ClientBrand, type ContactPerson } from '../../lib/contactsTypes';
import type { CuratedPackage } from '../../lib/packageTypes';
import NewProjectBookingModal from './NewProjectBookingModal';
import { FALLBACK_PROJECT_CATEGORIES } from './EditProjectModal';
import type { TodoTask } from '../../lib/modelDetail';
import ClientSelector from '../ClientSelector';

interface Props {
  models: Model[];
  settings: AgencySettings;
  sets: ModelSet[];
  savedSearches: SavedSearch[];
  packages: SmartPkg[];
  curatedPackages?: CuratedPackage[];
  onCreateCuratedPackage?: (projectId: string, pkg: CuratedPackage) => void;
  onUpdateCuratedPackage?: (id: string, updater: (pkg: CuratedPackage) => CuratedPackage) => void;
  onDeleteCuratedPackage?: (id: string) => void;
  onOpenClientPortal?: (pkgId: string, recipientId?: string) => void;
  onOpenPackageEditor?: (pkgId: string) => void;
  bookingState: BookingState;
  onUpdateBookingState: (updater: (prev: BookingState) => BookingState) => void;
  onCreatePackageFromModels: (title: string, note: string, modelIds: string[]) => Promise<void>;
  onOpenCasting: (pkg: SmartPkg) => void;
  onToast: (msg: string) => void;
  onOpenModel: (m: Model) => void;
  searchQuery?: string;
  accountingTransactions?: AccountingTransaction[];
  onAddAccountingTx?: (tx: AccountingTransaction) => void;
  onUpdateAccountingTx?: (tx: AccountingTransaction) => void;
  onToggleTxBillable?: (txId: string) => void;
  onSetAllProjectBillable?: (projectId: string) => void;
  onDeleteAccountingTx?: (txId: string) => void;
  onOpenAccounting?: () => void;
  clientRequestsCount?: number;
  onOpenClientRequests?: () => void;
  usageRights?: UsageRightsContract[];
  onConfirmJobWithRights?: (event: BookingEvent) => void;
  clients?: ClientBrand[];
  contacts?: ContactPerson[];
  bookerNames?: string[];
  onCreateProjectWithRights?: (payload: {
    project: BookingProject;
    event: BookingEvent;
    rightsContracts: UsageRightsContract[];
  }) => void;
  focusTarget?: { seq: number; projectId?: string; eventId?: string; date?: string } | null;
  projectTodosById?: Record<string, TodoTask[]>;
  onToggleProjectTodo?: (projectId: string, todoId: string) => void;
  onAddProjectTodo?: (projectId: string, task: Omit<TodoTask, 'id'>) => void;
  onDeleteProjectTodo?: (projectId: string, todoId: string) => void;
  onUpdateProjectTodo?: (projectId: string, todoId: string, patch: Partial<Omit<TodoTask, 'id'>>) => void;
  accountingInvoices?: Invoice[];
  projectCategories?: string[];
  expenseCategories?: string[];
  usageTypes?: string[];
  exclusivitySectors?: string[];
  clientTypes?: string[];
  paymentTermsOptions?: string[];
  modelCommissionsById?: Record<string, number>;
  onSaveClient?: (client: ClientBrand) => void;
  onDeleteProject?: (projectId: string, options: { deletePackages: boolean }) => void;
  section?: 'calendar' | 'projects';
  onSectionChange?: (section: 'calendar' | 'projects') => void;
}

type CalendarViewMode = 'matrix' | 'single' | 'day';
type RangeMode = 'week' | 'month';
type FilterSource =
  | { kind: 'all' }
  | { kind: 'smart'; id: 'today' | 'intown' | 'mine' }
  | { kind: 'set'; id: string }
  | { kind: 'search'; id: string };

const ALL_EVENT_TYPES: BookingEventType[] = ['job', 'option', 'casting', 'external', 'travel', 'accommodation', 'fitting'];

export default function BookingModule({
  models,
  settings,
  sets,
  savedSearches,
  packages,
  curatedPackages = [],
  onCreateCuratedPackage,
  onUpdateCuratedPackage,
  onDeleteCuratedPackage,
  onOpenClientPortal,
  onOpenPackageEditor,
  bookingState,
  onUpdateBookingState,
  onCreatePackageFromModels,
  onOpenCasting,
  onToast,
  onOpenModel,
  searchQuery = '',
  accountingTransactions,
  onAddAccountingTx,
  onUpdateAccountingTx,
  onToggleTxBillable,
  onSetAllProjectBillable,
  onDeleteAccountingTx,
  onOpenAccounting,
  clientRequestsCount = 0,
  onOpenClientRequests,
  usageRights = [],
  onConfirmJobWithRights,
  clients = [],
  contacts = [],
  bookerNames = [CURRENT_USER],
  onCreateProjectWithRights,
  focusTarget,
  projectTodosById = {},
  onToggleProjectTodo,
  onAddProjectTodo,
  onDeleteProjectTodo,
  onUpdateProjectTodo,
  accountingInvoices = [],
  projectCategories = [],
  expenseCategories = [],
  usageTypes = [],
  exclusivitySectors = [],
  clientTypes = [],
  paymentTermsOptions = [],
  modelCommissionsById = {},
  onSaveClient,
  onDeleteProject,
  section,
  onSectionChange,
}: Props) {
  const [internalSection, setInternalSection] = useState<'calendar' | 'projects'>('calendar');
  const activeSection = section ?? internalSection;
  const setActiveSection = (next: 'calendar' | 'projects') => {
    setInternalSection(next);
    onSectionChange?.(next);
  };
  const availableProjectCategories = useMemo(
    () => (projectCategories.length > 0 ? projectCategories : FALLBACK_PROJECT_CATEGORIES),
    [projectCategories],
  );
  const [rangeMode, setRangeMode] = useState<RangeMode>('week');
  const [anchorDate, setAnchorDate] = useState(DEFAULT_ANCHOR_DATE);
  const [viewMode, setViewMode] = useState<CalendarViewMode>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'day' : 'matrix',
  );
  const [filterSource, setFilterSource] = useState<FilterSource>({ kind: 'all' });
  const [activeTypes, setActiveTypes] = useState<BookingEventType[]>(ALL_EVENT_TYPES);
  const [hideCanceled, setHideCanceled] = useState(true);
  const [singleModelId, setSingleModelId] = useState<string>(() => models[0]?.id ?? '');
  const [drawerState, setDrawerState] = useState<{ projectId: string; eventId: string } | null>(null);
  const [fullProject, setFullProject] = useState<{ projectId: string; tab: ProjectDetailTab } | null>(null);
  const [quickCreate, setQuickCreate] = useState<{ modelId: string; date: string } | null>(null);
  const [subtypesOpen, setSubtypesOpen] = useState(false);
  const [conflictsOpen, setConflictsOpen] = useState(false);
  const [callSheetEvent, setCallSheetEvent] = useState<BookingEvent | null>(null);
  const [digitalCallSheetTarget, setDigitalCallSheetTarget] = useState<{
    eventId: string;
    modelId: string;
  } | null>(null);
  const [agendaModalOpen, setAgendaModalOpen] = useState(false);
  const [agendaCopied, setAgendaCopied] = useState(false);
  const [newProjectOpen, setNewProjectOpen] = useState(false);

  const activeProjectsList = useMemo(
    () =>
      bookingState.projects.filter((p) => {
        const st = getEffectiveProjectStatus(p, bookingState.events);
        return st === 'request' || st === 'option' || st === 'confirmed';
      }),
    [bookingState.projects, bookingState.events],
  );

  const handleChangeProjectStatus = (projectId: string, nextStatus: ProjectStatus) => {
    const target = projectMap.get(projectId);
    onUpdateBookingState((prev) => applyProjectStatusTransition(prev, projectId, nextStatus));
    if (target) {
      if (nextStatus === 'option' || nextStatus === 'request') {
        onToast(`Progetto "${target.title}" riportato in "${PROJECT_STATUS_LABELS[nextStatus]}"`);
      } else {
        onToast(`Progetto "${target.title}" spostato in "${PROJECT_STATUS_LABELS[nextStatus]}"`);
      }
    }
  };

  useEffect(() => {
    if (!focusTarget) return;
    if (focusTarget.date) {
      setAnchorDate(focusTarget.date);
    }
    if (focusTarget.eventId) {
      const ev = bookingState.events.find((e) => e.id === focusTarget.eventId);
      if (ev) {
        setAnchorDate(focusTarget.date || ev.startDate);
        setDrawerState({ projectId: ev.projectId, eventId: ev.id });
        setFullProject(null);
        return;
      }
    }
    if (focusTarget.projectId) {
      setFullProject({ projectId: focusTarget.projectId, tab: 'overview' });
      setDrawerState(null);
    }
  }, [focusTarget, bookingState.events]);

  // Quick Create form state
  const [qcProjectId, setQcProjectId] = useState<string>('new');
  const [qcClient, setQcClient] = useState('');
  const [qcBillingClientId, setQcBillingClientId] = useState('');
  const [qcBillingClient, setQcBillingClient] = useState('');
  const [qcBrandHint, setQcBrandHint] = useState<string | null>(null);
  const [qcCategory, setQcCategory] = useState<string>(() => availableProjectCategories[0] ?? 'Campaign');
  const [qcTitle, setQcTitle] = useState('');
  const [qcType, setQcType] = useState<BookingEventType>('option');
  const [qcOptionRank, setQcOptionRank] = useState<'option-1' | 'option-2' | 'option-3'>('option-1');
  const [qcEndDate, setQcEndDate] = useState(DEFAULT_ANCHOR_DATE);
  const [qcStartTime, setQcStartTime] = useState('09:30');
  const [qcEndTime, setQcEndTime] = useState('18:00');
  const [qcLocation, setQcLocation] = useState('Milano');

  const days = useMemo(() => {
    if (viewMode === 'day') return [anchorDate];
    if (rangeMode === 'week') {
      const start = getWeekStart(anchorDate);
      return Array.from({ length: 7 }, (_, i) => addDays(start, i));
    }
    return getMonthDays(anchorDate);
  }, [anchorDate, rangeMode, viewMode]);

  const periodLabel = useMemo(() => {
    const first = formatShortDay(days[0]);
    const last = formatShortDay(days[days.length - 1]);
    if (days.length === 1) return `${first.weekday} ${first.day} ${first.month}`;
    if (rangeMode === 'month') {
      const [y, m] = anchorDate.split('-').map(Number);
      return new Date(y, m - 1, 1).toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
    }
    return `${first.day} ${first.month} — ${last.day} ${last.month}`;
  }, [days, rangeMode, anchorDate]);

  const workingTodayIds = useMemo(() => {
    const set = new Set<string>();
    for (const evt of bookingState.events) {
      if (evt.canceled) continue;
      for (const a of evt.assignments) {
        if (a.dayStatuses[DEFAULT_ANCHOR_DATE] && a.dayStatuses[DEFAULT_ANCHOR_DATE] !== 'canceled') {
          set.add(a.modelId);
        }
      }
    }
    return set;
  }, [bookingState.events]);

  const visibleModels = useMemo(() => {
    let list = models;
    if (filterSource.kind === 'smart') {
      if (filterSource.id === 'today') list = models.filter((m) => workingTodayIds.has(m.id));
      else if (filterSource.id === 'intown') list = models.filter((m) => m.status === 'in-town');
      else list = models.filter((m) => m.booker === CURRENT_USER);
    } else if (filterSource.kind === 'set') {
      const target = sets.find((s) => s.id === filterSource.id);
      if (target) list = models.filter((m) => target.modelIds.includes(m.id));
    } else if (filterSource.kind === 'search') {
      const ss = savedSearches.find((s) => s.id === filterSource.id);
      if (ss) {
        const f = { ...DEFAULT_FILTERS, ...ss.filters };
        list = models.filter((m) => {
          if (f.divisions.length && !f.divisions.includes(m.division)) return false;
          if (f.statuses.length && !f.statuses.includes(m.status)) return false;
          if (f.mineOnly && m.booker !== CURRENT_USER) return false;
          if (f.inTownOnly && m.status !== 'in-town') return false;
          if (m.heightCm < f.heightMin || m.heightCm > f.heightMax) return false;
          if (f.eyes.length && !f.eyes.some((e) => (e === 'Marroni' ? m.eyes.startsWith('Marron') : m.eyes === e))) return false;
          if (f.hair.length && !f.hair.includes(m.hair)) return false;
          const legacyFilters = f as typeof f & { hairLengths?: string[] };
          const savedStyles = Array.isArray(legacyFilters.hairstyles)
            ? legacyFilters.hairstyles
            : Array.isArray(legacyFilters.hairLengths)
              ? legacyFilters.hairLengths
              : [];
          if (savedStyles.length && !savedStyles.includes(m.hairstyle)) return false;
          if (f.ethnicities?.length && !f.ethnicities.includes(m.ethnicity ?? '')) return false;
          if (f.tags.length && !f.tags.some((t) => m.tags.includes(t))) return false;
          return true;
        });
      }
    }
    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.booker.toLowerCase().includes(q) ||
        m.city.toLowerCase().includes(q) ||
        bookingState.events.some((e) => {
          const proj = bookingState.projects.find((p) => p.id === e.projectId);
          return (
            e.assignments.some((a) => a.modelId === m.id) &&
            (e.title.toLowerCase().includes(q) || (proj?.client.toLowerCase().includes(q) ?? false))
          );
        }),
    );
  }, [models, filterSource, sets, savedSearches, workingTodayIds, searchQuery, bookingState.events, bookingState.projects]);

  const filteredEvents = useMemo(
    () =>
      bookingState.events.filter((e) => {
        if (hideCanceled && e.canceled) return false;
        if (!activeTypes.includes(e.type)) return false;
        return true;
      }),
    [bookingState.events, hideCanceled, activeTypes],
  );

  const projectMap = useMemo(
    () => new Map(bookingState.projects.map((p) => [p.id, p])),
    [bookingState.projects],
  );

  const subtypeMap = useMemo(
    () => new Map(bookingState.subtypes.map((s) => [s.id, s])),
    [bookingState.subtypes],
  );

  const conflicts = useMemo(
    () => analyzeConflicts(bookingState.projects, bookingState.events, models),
    [bookingState.projects, bookingState.events, models],
  );

  const activeSingleModel = models.find((m) => m.id === singleModelId) ?? visibleModels[0] ?? models[0];

  const shiftPeriod = (dir: -1 | 1) => {
    if (viewMode === 'day') {
      setAnchorDate((d) => addDays(d, dir));
    } else if (rangeMode === 'week') {
      setAnchorDate((d) => addDays(d, dir * 7));
    } else {
      const [y, m] = anchorDate.split('-').map(Number);
      const next = new Date(y, m - 1 + dir, 1);
      setAnchorDate(`${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-01`);
    }
  };

  const toggleEventType = (type: BookingEventType) => {
    setActiveTypes((prev) =>
      prev.includes(type) ? (prev.length > 1 ? prev.filter((t) => t !== type) : prev) : [...prev, type],
    );
  };

  const updateProject = (projectId: string, patch: Partial<BookingProject>) => {
    onUpdateBookingState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => (p.id === projectId ? { ...p, ...patch } : p)),
    }));
  };

  const updateEvent = (eventId: string, patch: Partial<BookingEvent>) => {
    onUpdateBookingState((prev) => {
      const targetEvent = prev.events.find((e) => e.id === eventId);
      const nextEvents = prev.events.map((e) => (e.id === eventId ? { ...e, ...patch } : e));
      let nextProjects = prev.projects;
      if (targetEvent && patch.assignments) {
        const addedIds = patch.assignments.map((a) => a.modelId);
        nextProjects = prev.projects.map((p) => {
          if (p.id !== targetEvent.projectId) return p;
          const merged = Array.from(new Set([...(p.modelIds ?? []), ...addedIds]));
          return merged.length === (p.modelIds ?? []).length ? p : { ...p, modelIds: merged };
        });
      }
      const nextState = { ...prev, projects: nextProjects, events: nextEvents };
      if (!targetEvent) return nextState;
      const affectsStatus =
        patch.assignments !== undefined ||
        patch.type !== undefined ||
        patch.canceled !== undefined;
      const affectsDeadline =
        patch.startDate !== undefined || patch.endDate !== undefined;
      if (affectsStatus || affectsDeadline) {
        return reconcileProjectStatusFromEvents(nextState, targetEvent.projectId, {
          forceFromModels: affectsStatus,
          applyDeadline: true,
        });
      }
      return nextState;
    });
  };

  const deleteEvent = (eventId: string) => {
    onUpdateBookingState((prev) => {
      const targetEvent = prev.events.find((e) => e.id === eventId);
      const nextState = {
        ...prev,
        events: prev.events.filter((e) => e.id !== eventId),
      };
      if (!targetEvent) return nextState;
      return reconcileProjectStatusFromEvents(nextState, targetEvent.projectId, {
        forceFromModels: false,
        applyDeadline: true,
      });
    });
    setDrawerState(null);
    onToast('Evento eliminato dal calendario');
  };

  const saveSubtypes = (subtypes: BookingSubtype[]) => {
    onUpdateBookingState((prev) => ({ ...prev, subtypes }));
    onToast('Sottotipi evento aggiornati');
  };

  const applyConflictResolution = (conflict: BookingConflict) => {
    onUpdateBookingState((prev) => ({
      ...prev,
      events: prev.events.map((e) => {
        if (e.id !== conflict.secondaryEvent.id) return e;
        const dates = getDateRange(e.startDate, e.endDate);
        const filtered = e.assignments.filter((a) => a.modelId !== conflict.modelId);
        if (conflict.substituteModel) {
          const dayStatuses: Record<string, typeof conflict.secondaryStatus> = {};
          for (const d of dates) dayStatuses[d] = conflict.secondaryStatus;
          filtered.push({ modelId: conflict.substituteModel.id, dayStatuses });
        }
        return { ...e, assignments: filtered };
      }),
    }));
    onToast(
      conflict.substituteModel
        ? `Risolto: ${conflict.substituteModel.name} assegnata su "${conflict.secondaryEvent.title}"`
        : `Conflitto risolto per ${conflict.modelName}`,
    );
  };

  const openQuickCreate = (modelId: string, date: string) => {
    setQuickCreate({ modelId, date });
    setQcProjectId(bookingState.projects[0]?.id ?? 'new');
    setQcClient('');
    setQcBillingClientId('');
    setQcBillingClient('');
    setQcBrandHint(null);
    setQcCategory(availableProjectCategories[0] ?? 'Campaign');
    setQcTitle('');
    setQcType('option');
    setQcOptionRank('option-1');
    setQcEndDate(date);
    setQcStartTime('09:30');
    setQcEndTime('18:00');
    setQcLocation('Milano');
  };

  const submitQuickCreate = () => {
    if (!quickCreate) return;
    const dates = getDateRange(quickCreate.date, qcEndDate < quickCreate.date ? quickCreate.date : qcEndDate);
    const defaultStatus: ModelDayStatus =
      qcType === 'option' ? qcOptionRank : defaultDayStatusForType(qcType);
    const dayStatuses = Object.fromEntries(dates.map((d) => [d, defaultStatus]));

    let targetProjectId = qcProjectId;
    const newProjects: BookingProject[] = [];

    if (qcProjectId === 'new') {
      const matched = qcBillingClientId
        ? findClientInCrm(clients, { clientId: qcBillingClientId, clientName: qcBillingClient })
        : undefined;
      const brand = qcClient.trim() || matched?.name || 'Brand da definire';
      const newProjId = `proj-${Date.now()}`;
      targetProjectId = newProjId;
      newProjects.push({
        id: newProjId,
        client: brand,
        billingClient: matched?.name || qcBillingClient.trim() || '',
        billingClientId: matched?.id || qcBillingClientId || '',
        status: 'request',
        title: qcTitle.trim() || 'Nuovo Progetto',
        category: qcCategory || availableProjectCategories[0] || 'Campaign',
        booker: CURRENT_USER,
        commissionPct: 20,
        expenses: [],
        recipients: [],
        packageIds: [],
        notes: '',
        createdAt: new Date().toISOString(),
      });
    }

    const newEvent: BookingEvent = {
      id: `evt-${Date.now()}`,
      projectId: targetProjectId,
      title: qcTitle.trim() || `${EVENT_TYPE_LABELS[qcType]}`,
      type: qcType,
      startDate: quickCreate.date,
      endDate: dates[dates.length - 1],
      startTime: qcStartTime,
      endTime: qcEndTime,
      location: qcLocation.trim() || 'Da confermare',
      notes: '',
      stylingNotes: '',
      assignments: [{ modelId: quickCreate.modelId, dayStatuses }],
    };

    onUpdateBookingState((prev) => {
      const nextState = {
        ...prev,
        projects: [...newProjects, ...prev.projects],
        events: [...prev.events, newEvent],
      };
      return reconcileProjectStatusFromEvents(nextState, targetProjectId, {
        forceFromModels: false,
        applyDeadline: true,
      });
    });
    setQuickCreate(null);
    setDrawerState({ projectId: targetProjectId, eventId: newEvent.id });
    onToast('Nuovo booking creato nel calendario');
  };

  const addEventToProject = (projectId: string) => {
    const targetProject = bookingState.projects.find((p) => p.id === projectId);
    const defaultStartDate =
      (targetProject ? getProjectStartDate(targetProject, bookingState.events) : null) ??
      anchorDate;
    const newEvent: BookingEvent = {
      id: `evt-${Date.now()}`,
      projectId,
      title: 'Nuovo Evento',
      type: 'option',
      subtypeId: bookingState.subtypes[0]?.id,
      startDate: defaultStartDate,
      endDate: defaultStartDate,
      startTime: '09:30',
      endTime: '18:00',
      location: 'Milano',
      notes: '',
      stylingNotes: '',
      assignments: [],
    };
    onUpdateBookingState((prev) => ({ ...prev, events: [...prev.events, newEvent] }));
    setDrawerState({ projectId, eventId: newEvent.id });
    onToast('Evento aggiunto al progetto — assegna le modelle nel Roster Evento');
  };

  const addModelsToProject = (
    projectId: string,
    modelIds: string[],
    options: { eventIds: string[]; initialStatus: ModelDayStatus },
  ) => {
    if (modelIds.length === 0) return;
    const targetEventSet = new Set(options.eventIds);
    onUpdateBookingState((prev) => {
      const nextState = {
        ...prev,
        projects: prev.projects.map((p) => {
          if (p.id !== projectId) return p;
          const existingFromEvents = prev.events
            .filter((e) => e.projectId === projectId)
            .flatMap((e) => e.assignments.map((a) => a.modelId));
          return {
            ...p,
            modelIds: Array.from(new Set([...(p.modelIds ?? []), ...existingFromEvents, ...modelIds])),
          };
        }),
        events: prev.events.map((e) => {
          if (e.projectId !== projectId || !targetEventSet.has(e.id)) return e;
          const evtDates = getDateRange(e.startDate, e.endDate);
          const existingIds = new Set(e.assignments.map((a) => a.modelId));
          const added = modelIds
            .filter((mid) => !existingIds.has(mid))
            .map((modelId) => {
              const dayStatuses: Record<string, ModelDayStatus> = {};
              for (const d of evtDates) dayStatuses[d] = options.initialStatus;
              return { modelId, dayStatuses };
            });
          return added.length > 0 ? { ...e, assignments: [...e.assignments, ...added] } : e;
        }),
      };
      return reconcileProjectStatusFromEvents(nextState, projectId, {
        forceFromModels: options.initialStatus.startsWith('option-') || options.initialStatus === 'confirmed' || options.initialStatus === 'external',
        applyDeadline: true,
      });
    });
    onToast(
      modelIds.length === 1
        ? 'Modella aggiunta al progetto e al calendario'
        : `${modelIds.length} modelle aggiunte al progetto e al calendario`,
    );
  };

  const removeModelFromProject = (
    projectId: string,
    modelId: string,
    options: { deleteUninvoicedTxIds: string[] },
  ) => {
    const modelName = models.find((m) => m.id === modelId)?.name ?? 'Modella';
    onUpdateBookingState((prev) => {
      const nextState = {
        ...prev,
        projects: prev.projects.map((p) => {
          if (p.id !== projectId) return p;
          const existingFromEvents = prev.events
            .filter((e) => e.projectId === projectId)
            .flatMap((e) => e.assignments.map((a) => a.modelId));
          const merged = Array.from(new Set([...(p.modelIds ?? []), ...existingFromEvents]));
          return {
            ...p,
            modelIds: merged.filter((id) => id !== modelId),
          };
        }),
        events: prev.events.map((e) => {
          if (e.projectId !== projectId) return e;
          if (!e.assignments.some((a) => a.modelId === modelId)) return e;
          return {
            ...e,
            assignments: e.assignments.filter((a) => a.modelId !== modelId),
          };
        }),
      };
      return reconcileProjectStatusFromEvents(nextState, projectId, {
        forceFromModels: false,
        applyDeadline: true,
      });
    });
    if (options.deleteUninvoicedTxIds.length > 0 && onDeleteAccountingTx) {
      for (const txId of options.deleteUninvoicedTxIds) {
        onDeleteAccountingTx(txId);
      }
    }
    onToast(
      options.deleteUninvoicedTxIds.length > 0
        ? `${modelName} rimossa dal progetto (${options.deleteUninvoicedTxIds.length} movimenti rimossi)`
        : `${modelName} rimossa dal progetto e dal calendario`,
    );
  };

  const agendaSummaryText = useMemo(() => {
    const lines = [
      `${settings.name.toUpperCase()} — AGENCY AGENDA (${periodLabel})`,
      `────────────────────────────────────────────`,
    ];
    for (const d of days) {
      const info = formatShortDay(d);
      const dayItems: string[] = [];
      for (const m of visibleModels) {
        const entries = getModelDayEntries(filteredEvents, m.id, d, hideCanceled);
        for (const { event, status } of entries) {
          const proj = projectMap.get(event.projectId);
          dayItems.push(`  • ${m.name} — ${proj?.client ?? ''} / ${event.title} [${DAY_STATUS_LABELS[status]}] (${event.startTime}–${event.endTime})`);
        }
      }
      if (dayItems.length) {
        lines.push(`\n${info.weekday.toUpperCase()} ${info.day} ${info.month}`);
        lines.push(...dayItems);
      }
    }
    return lines.join('\n');
  }, [settings.name, periodLabel, days, visibleModels, filteredEvents, hideCanceled, projectMap]);

  const handleDeleteProject = onDeleteProject
    ? (projectId: string, options: { deletePackages: boolean }) => {
        setDrawerState((prev) => (prev?.projectId === projectId ? null : prev));
        setFullProject((prev) => (prev?.projectId === projectId ? null : prev));
        onDeleteProject(projectId, options);
      }
    : undefined;

  if (fullProject) {
    const proj = projectMap.get(fullProject.projectId);
    if (proj) {
      const projEvents = bookingState.events.filter((e) => e.projectId === proj.id);
      return (
        <>
          <ProjectDetailView
            project={proj}
            projectEvents={projEvents}
            models={models}
            packages={packages}
            initialTab={fullProject.tab}
            onBack={() => setFullProject(null)}
            onUpdateProject={updateProject}
            onChangeProjectStatus={handleChangeProjectStatus}
            onUpdateEvent={updateEvent}
            onOpenEventDrawer={(eventId) => setDrawerState({ projectId: proj.id, eventId })}
            onAddEvent={addEventToProject}
            onOpenCallSheet={(evt) => setCallSheetEvent(evt)}
            onOpenDigitalCallSheet={(evt, modelId) =>
              setDigitalCallSheetTarget({ eventId: evt.id, modelId })
            }
            onOpenConflicts={() => setConflictsOpen(true)}
            onCreatePackageFromModels={onCreatePackageFromModels}
            onOpenCasting={onOpenCasting}
            settings={settings}
            curatedPackages={curatedPackages}
            usageRights={usageRights}
            onCreateCuratedPackage={onCreateCuratedPackage}
            onUpdateCuratedPackage={onUpdateCuratedPackage}
            onDeleteCuratedPackage={onDeleteCuratedPackage}
            onOpenClientPortal={onOpenClientPortal}
            onOpenPackageEditor={onOpenPackageEditor}
            onToast={onToast}
            allProjects={bookingState.projects}
            accountingTransactions={accountingTransactions}
            onAddAccountingTx={onAddAccountingTx}
            onUpdateAccountingTx={onUpdateAccountingTx}
            onToggleTxBillable={onToggleTxBillable}
            onSetAllProjectBillable={onSetAllProjectBillable}
            onDeleteAccountingTx={onDeleteAccountingTx}
            onOpenAccounting={onOpenAccounting}
            projectTodos={projectTodosById[proj.id] ?? []}
            onToggleProjectTodo={onToggleProjectTodo ? (todoId) => onToggleProjectTodo(proj.id, todoId) : undefined}
            onAddProjectTodo={onAddProjectTodo ? (task) => onAddProjectTodo(proj.id, task) : undefined}
            onDeleteProjectTodo={onDeleteProjectTodo ? (todoId) => onDeleteProjectTodo(proj.id, todoId) : undefined}
            onUpdateProjectTodo={onUpdateProjectTodo ? (todoId, patch) => onUpdateProjectTodo(proj.id, todoId, patch) : undefined}
            allEvents={bookingState.events}
            onAddModelsToProject={addModelsToProject}
            onRemoveModelFromProject={removeModelFromProject}
            accountingInvoices={accountingInvoices}
            clients={clients}
            contacts={contacts}
            projectCategories={availableProjectCategories}
            exclusivitySectors={exclusivitySectors}
            expenseCategories={expenseCategories}
            clientTypes={clientTypes}
            paymentTermsOptions={paymentTermsOptions}
            modelCommissionsById={modelCommissionsById}
            onSaveClient={onSaveClient}
            onDeleteProject={handleDeleteProject}
          />
          {drawerState && projectMap.get(drawerState.projectId) && (
            <ProjectDrawer
              project={projectMap.get(drawerState.projectId)!}
              projectEvents={bookingState.events.filter((e) => e.projectId === drawerState.projectId)}
              activeEventId={drawerState.eventId}
              allEvents={bookingState.events}
              allProjects={bookingState.projects}
              subtypes={bookingState.subtypes}
              models={models}
              onSelectEvent={(eventId) => setDrawerState({ ...drawerState, eventId })}
              onUpdateEvent={updateEvent}
              onDeleteEvent={deleteEvent}
              onOpenProjectView={(tab = 'overview') => {
                setFullProject({ projectId: drawerState.projectId, tab });
                setDrawerState(null);
              }}
              onOpenCallSheet={(evt) => setCallSheetEvent(evt)}
              onOpenDigitalCallSheet={(evt, modelId) =>
                setDigitalCallSheetTarget({ eventId: evt.id, modelId })
              }
              onOpenConflicts={() => setConflictsOpen(true)}
              onConfirmJobWithRights={onConfirmJobWithRights}
              usageRights={usageRights}
              accountingTransactions={accountingTransactions}
              onAddModelsToProject={addModelsToProject}
              onRemoveModelFromProject={removeModelFromProject}
              accountingInvoices={accountingInvoices}
              curatedPackages={curatedPackages}
              clients={clients}
              projectCategories={availableProjectCategories}
              exclusivitySectors={exclusivitySectors}
              clientTypes={clientTypes}
              paymentTermsOptions={paymentTermsOptions}
              onSaveClient={onSaveClient}
              onUpdateProject={updateProject}
              onChangeProjectStatus={handleChangeProjectStatus}
              onAddEvent={addEventToProject}
              onDeleteProject={handleDeleteProject}
              onClose={() => setDrawerState(null)}
            />
          )}
          {conflictsOpen && (
            <AiConflictResolverModal
              conflicts={conflicts}
              onApplyResolution={applyConflictResolution}
              onClose={() => setConflictsOpen(false)}
            />
          )}
          {callSheetEvent && projectMap.get(callSheetEvent.projectId) && (
            <AiCallSheetModal
              project={projectMap.get(callSheetEvent.projectId)!}
              event={callSheetEvent}
              models={models}
              settings={settings}
              onClose={() => setCallSheetEvent(null)}
              onToast={onToast}
            />
          )}
          {digitalCallSheetTarget && (() => {
            const liveEvt = bookingState.events.find((e) => e.id === digitalCallSheetTarget.eventId);
            const liveProj = liveEvt ? projectMap.get(liveEvt.projectId) : undefined;
            const liveModel = models.find((m) => m.id === digitalCallSheetTarget.modelId);
            if (!liveEvt || !liveProj || !liveModel) return null;
            return (
              <DigitalCallSheetModal
                project={liveProj}
                event={liveEvt}
                projectEvents={bookingState.events.filter((e) => e.projectId === liveProj.id)}
                model={liveModel}
                settings={settings}
                onUpdateEvent={updateEvent}
                onOpenMobilePreview={(eventId, modelId) => {
                  setDigitalCallSheetTarget(null);
                  window.location.hash = buildCallSheetHash(eventId, modelId);
                }}
                onClose={() => setDigitalCallSheetTarget(null)}
                onToast={onToast}
              />
            );
          })()}
        </>
      );
    }
  }

  return (
    <div className="flex flex-col flex-1 min-h-0 h-full bg-[#F8F8F7]">
      {/* Mode Switcher: Calendario | Progetti */}
      <div className="px-4 lg:px-5 h-11 bg-white border-b border-[#E5E5E5] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setActiveSection('calendar')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-colors whitespace-nowrap ${
              activeSection === 'calendar'
                ? 'bg-[#111111] text-white'
                : 'text-[#6B6B6B] hover:bg-[#F8F8F7] hover:text-[#111111]'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Calendario</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('projects')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-colors whitespace-nowrap ${
              activeSection === 'projects'
                ? 'bg-[#111111] text-white'
                : 'text-[#6B6B6B] hover:bg-[#F8F8F7] hover:text-[#111111]'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5" />
            <span>Progetti</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] leading-none font-bold ${
                activeSection === 'projects' ? 'bg-white/20 text-white' : 'bg-[#F0F0EE] text-[#6B6B6B]'
              }`}
            >
              {bookingState.projects.length}
            </span>
          </button>
        </div>
        <div className="hidden sm:flex items-center gap-3 text-[11px] text-[#8A8A8A]">
          <span>
            <strong className="text-[#111111]">{activeProjectsList.length}</strong> attivi
          </span>
          <span className="text-[#E5E5E5]">·</span>
          <span>
            <strong className="text-[#111111]">{bookingState.projects.length}</strong> totali
          </span>
        </div>
      </div>

      {activeSection === 'projects' ? (
        <div className="flex-1 min-h-0 flex flex-col">
          <ProjectsView
            projects={bookingState.projects}
            events={bookingState.events}
            models={models}
            clients={clients}
            transactions={accountingTransactions ?? []}
            invoices={accountingInvoices}
            globalSearchQuery={searchQuery}
            onChangeProjectStatus={handleChangeProjectStatus}
            onMoveProjectToBillable={onSetAllProjectBillable}
            onOpenProject={(projectId) => setFullProject({ projectId, tab: 'overview' })}
            onNewProject={() => setNewProjectOpen(true)}
          />
        </div>
      ) : (
        <div className="flex flex-1 min-h-0 overflow-hidden bg-[#F8F8F7]">
          {/* Left Smart Sets & Saved Searches Sidebar (desktop lg+) */}
          <aside className="hidden lg:flex w-[236px] shrink-0 bg-white border-r border-[#E5E5E5] flex-col overflow-y-auto p-3.5 space-y-5">
            <div>
              <p className="px-2 text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A] mb-1.5">
            Roster Filter
          </p>
          <div className="space-y-0.5">
            <button
              onClick={() => setFilterSource({ kind: 'all' })}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[12px] font-medium transition-colors ${
                filterSource.kind === 'all' ? 'bg-[#111111] text-white' : 'text-[#6B6B6B] hover:bg-[#F8F8F7] hover:text-[#111111]'
              }`}
            >
              <span className="flex items-center gap-2"><Users className="w-3.5 h-3.5" /> All Models</span>
              <span className={`text-[10px] ${filterSource.kind === 'all' ? 'text-white/70' : 'text-[#B0B0B0]'}`}>{models.length}</span>
            </button>
          </div>
        </div>

        <div>
          <p className="px-2 text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A] mb-1.5">
            Smart Lists
          </p>
          <div className="space-y-0.5">
            {([
              ['today', 'Models Working Today', workingTodayIds.size],
              ['intown', 'In Town', models.filter((m) => m.status === 'in-town').length],
              ['mine', 'My Models', models.filter((m) => m.booker === CURRENT_USER).length],
            ] as const).map(([id, label, count]) => {
              const active = filterSource.kind === 'smart' && filterSource.id === id;
              return (
                <button
                  key={id}
                  onClick={() => setFilterSource({ kind: 'smart', id })}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-[12px] font-medium transition-colors text-left ${
                    active ? 'bg-[#111111] text-white' : 'text-[#6B6B6B] hover:bg-[#F8F8F7] hover:text-[#111111]'
                  }`}
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <Zap className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-amber-300' : 'text-amber-500'}`} />
                    <span className="whitespace-normal break-words text-left leading-snug">{label}</span>
                  </span>
                  <span className={`text-[10px] shrink-0 ${active ? 'text-white/70' : 'text-[#B0B0B0]'}`}>{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="px-2 text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A] mb-1.5">
            Smart Sets ({sets.length})
          </p>
          <div className="space-y-0.5">
            {sets.map((s) => {
              const active = filterSource.kind === 'set' && filterSource.id === s.id;
              return (
                <button
                  key={s.id}
                  onClick={() => setFilterSource({ kind: 'set', id: s.id })}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-[12px] font-medium transition-colors text-left ${
                    active ? 'bg-[#111111] text-white' : 'text-[#6B6B6B] hover:bg-[#F8F8F7] hover:text-[#111111]'
                  }`}
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <Bookmark className="w-3.5 h-3.5 shrink-0" />
                    <span className="whitespace-normal break-words text-left leading-snug">{s.name}</span>
                  </span>
                  <span className={`text-[10px] shrink-0 ${active ? 'text-white/70' : 'text-[#B0B0B0]'}`}>{s.modelIds.length}</span>
                </button>
              );
            })}
          </div>
        </div>

        {savedSearches.length > 0 && (
          <div>
            <p className="px-2 text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A] mb-1.5">
              Saved Searches
            </p>
            <div className="space-y-0.5">
              {savedSearches.map((ss) => {
                const active = filterSource.kind === 'search' && filterSource.id === ss.id;
                return (
                  <button
                    key={ss.id}
                    onClick={() => setFilterSource({ kind: 'search', id: ss.id })}
                    className={`w-full flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-[12px] font-medium transition-colors text-left ${
                      active ? 'bg-[#111111] text-white' : 'text-[#6B6B6B] hover:bg-[#F8F8F7] hover:text-[#111111]'
                    }`}
                  >
                    <Bookmark className="w-3 h-3 shrink-0" />
                    <span className="whitespace-normal break-words text-left leading-snug">{ss.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="mt-auto pt-3 border-t border-[#E5E5E5]">
          <div className="px-2 flex items-center justify-between mb-1.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A]">
              Progetti attivi ({activeProjectsList.length})
            </p>
            <button
              type="button"
              onClick={() => setActiveSection('projects')}
              className="text-[10px] font-semibold text-[#111111] hover:underline"
            >
              Vedi tutti
            </button>
          </div>
          <div className="space-y-1">
            {activeProjectsList.slice(0, 5).map((p) => (
              <button
                key={p.id}
                onClick={() => setFullProject({ projectId: p.id, tab: 'overview' })}
                className="w-full px-2.5 py-1.5 rounded-lg text-left hover:bg-[#F8F8F7] transition-colors"
              >
                <p className="text-[11.5px] font-semibold text-[#111111] whitespace-normal break-words leading-snug">{p.client}</p>
                <p className="text-[10px] text-[#8A8A8A] whitespace-normal break-words leading-snug">{p.title}</p>
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* Main Calendar Workspace */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Toolbar */}
        <div className="px-4 lg:px-5 py-3 bg-white border-b border-[#E5E5E5] space-y-2.5 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              {/* Period navigation */}
              <div className="flex items-center gap-1 bg-[#F8F8F7] rounded-lg p-0.5 shrink-0">
                <button onClick={() => shiftPeriod(-1)} className="p-1.5 rounded-md hover:bg-white text-[#6B6B6B]" aria-label="Precedente">
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setAnchorDate(DEFAULT_ANCHOR_DATE)}
                  className="px-2.5 py-1 rounded-md text-[11.5px] font-semibold text-[#111111] hover:bg-white transition-colors capitalize whitespace-nowrap"
                >
                  Oggi
                </button>
                <button onClick={() => shiftPeriod(1)} className="p-1.5 rounded-md hover:bg-white text-[#6B6B6B]" aria-label="Successivo">
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <span className="text-[13px] font-semibold text-[#111111] capitalize whitespace-nowrap">
                {periodLabel}
              </span>

              {/* Week / Month toggle */}
              {viewMode !== 'day' && (
                <div className="flex rounded-lg border border-[#E5E5E5] overflow-hidden text-[11px] font-semibold shrink-0">
                  {(['week', 'month'] as RangeMode[]).map((rm) => (
                    <button
                      key={rm}
                      onClick={() => setRangeMode(rm)}
                      className={`px-2.5 py-1.5 capitalize transition-colors whitespace-nowrap ${
                        rangeMode === rm ? 'bg-[#111111] text-white' : 'bg-white text-[#6B6B6B] hover:bg-[#F8F8F7]'
                      }`}
                    >
                      {rm === 'week' ? 'Settimana' : 'Mese'}
                    </button>
                  ))}
                </div>
              )}

              {/* View Switcher */}
              <div className="flex rounded-lg border border-[#E5E5E5] overflow-hidden text-[11px] font-semibold shrink-0">
                {([
                  ['matrix', 'Matrix', 'Agency Matrix'],
                  ['single', 'Agenda', 'Single Model Agenda'],
                  ['day', 'Day', 'Day Timeline'],
                ] as Array<[CalendarViewMode, string, string]>).map(([id, shortLabel, fullLabel]) => (
                  <button
                    key={id}
                    onClick={() => setViewMode(id)}
                    title={fullLabel}
                    className={`px-2.5 py-1.5 transition-colors whitespace-nowrap ${
                      viewMode === id ? 'bg-[#111111] text-white' : 'bg-white text-[#6B6B6B] hover:bg-[#F8F8F7]'
                    }`}
                  >
                    <span className="hidden 2xl:inline">{fullLabel}</span>
                    <span className="2xl:hidden">{shortLabel}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onOpenClientRequests && (
                <button
                  onClick={onOpenClientRequests}
                  title="Client Requests Inbox"
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11.5px] font-semibold transition-colors whitespace-nowrap ${
                    clientRequestsCount > 0
                      ? 'bg-sky-50 border-sky-200 text-sky-900 hover:bg-sky-100'
                      : 'bg-white border-[#E5E5E5] text-[#6B6B6B] hover:border-[#111111]'
                  }`}
                >
                  <Inbox className="w-3.5 h-3.5" />
                  <span className="hidden xl:inline">Requests</span>
                  {clientRequestsCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-sky-600 text-white text-[9.5px] leading-none">
                      {clientRequestsCount}
                    </span>
                  )}
                </button>
              )}
              <button
                onClick={() => setConflictsOpen(true)}
                title="AI Conflict Resolver"
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11.5px] font-semibold transition-colors whitespace-nowrap ${
                  conflicts.length
                    ? 'bg-amber-50 border-amber-200 text-amber-900 hover:bg-amber-100'
                    : 'bg-white border-[#E5E5E5] text-[#6B6B6B] hover:border-[#111111]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Conflicts</span>
                {conflicts.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-amber-600 text-white text-[9.5px] leading-none">
                    {conflicts.length}
                  </span>
                )}
              </button>

              <button
                onClick={() => setSubtypesOpen(true)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11.5px] font-medium text-[#6B6B6B] hover:text-[#111111] hover:border-[#B0B0B0] transition-colors whitespace-nowrap"
                title="Event Subtypes & Colors"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Subtypes</span>
              </button>

              <button
                onClick={() => setNewProjectOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111111] text-white text-[11.5px] font-semibold hover:bg-[#2A2A2A] transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" /> New Project
              </button>

              <button
                onClick={() => setAgendaModalOpen(true)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[#111111] text-[11.5px] font-semibold hover:bg-[#F8F8F7] transition-colors whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5" /> <span className="hidden lg:inline">Send Agenda</span>
              </button>
            </div>
          </div>

          {/* Event type filters & Hide Canceled */}
          <div className="flex flex-wrap items-center gap-1.5">
            {ALL_EVENT_TYPES.map((type) => {
              const active = activeTypes.includes(type);
              const style = EVENT_TYPE_COLORS[type];
              return (
                <button
                  key={type}
                  onClick={() => toggleEventType(type)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
                    active ? 'bg-white border-[#111111] text-[#111111]' : 'bg-[#F8F8F7] border-[#E5E5E5] text-[#B0B0B0]'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${style.dot} ${active ? '' : 'opacity-40'}`} />
                  {EVENT_TYPE_LABELS[type]}
                </button>
              );
            })}

            <button
              onClick={() => setHideCanceled((v) => !v)}
              className={`ml-auto flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
                hideCanceled ? 'bg-[#111111] text-white border-[#111111]' : 'bg-white text-[#6B6B6B] border-[#E5E5E5]'
              }`}
            >
              <EyeOff className="w-3 h-3" /> Hide Canceled
            </button>
          </div>
          {/* Horizontal Quick Week Day Selector on Mobile */}
          {viewMode === 'day' && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1 pb-0.5">
              {Array.from({ length: 7 }, (_, i) => addDays(getWeekStart(anchorDate), i)).map((d) => {
                const info = formatShortDay(d);
                const active = d === anchorDate;
                const isToday = d === DEFAULT_ANCHOR_DATE;
                return (
                  <button
                    key={d}
                    onClick={() => setAnchorDate(d)}
                    className={`shrink-0 flex flex-col items-center justify-center min-w-[48px] px-2.5 py-1.5 rounded-xl border text-[10.5px] transition-colors ${
                      active
                        ? 'bg-[#111111] text-white border-[#111111]'
                        : isToday
                          ? 'bg-amber-50 text-amber-900 border-amber-200'
                          : 'bg-[#F8F8F7] text-[#6B6B6B] border-[#E5E5E5]'
                    }`}
                  >
                    <span className="uppercase text-[9px] font-semibold opacity-75">{info.weekday}</span>
                    <span className="text-[13px] font-bold leading-tight">{info.day}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Calendar Body */}
        <div className="flex-1 overflow-auto p-3 sm:p-4 pb-24 md:pb-4">
          {viewMode === 'matrix' && (
            <div className="rounded-xl border border-[#E5E5E5] bg-white overflow-auto shadow-sm">
              <table className="w-full border-collapse text-left">
                <thead className="sticky top-0 z-20 bg-[#F8F8F7]">
                  <tr>
                    <th className="sticky left-0 z-30 bg-[#F8F8F7] px-3.5 py-2.5 border-b border-r border-[#E5E5E5] text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A] min-w-[205px]">
                      Modella ({visibleModels.length})
                    </th>
                    {days.map((d) => {
                      const info = formatShortDay(d);
                      const isToday = d === DEFAULT_ANCHOR_DATE;
                      return (
                        <th
                          key={d}
                          className={`px-2 py-2 border-b border-r border-[#E5E5E5] text-center ${
                            rangeMode === 'month' ? 'min-w-[82px]' : 'min-w-[148px]'
                          } ${isToday ? 'bg-[#111111] text-white' : info.isWeekend ? 'bg-[#EFEFED]' : ''}`}
                        >
                          <div className={`text-[9.5px] uppercase font-semibold ${isToday ? 'text-white/70' : 'text-[#8A8A8A]'}`}>
                            {info.weekday}
                          </div>
                          <div className="text-[12px] font-bold">
                            {info.day} {rangeMode === 'week' ? info.month : ''}
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {visibleModels.length === 0 ? (
                    <tr>
                      <td colSpan={days.length + 1} className="py-16 text-center text-[13px] text-[#8A8A8A]">
                        Nessuna modella in questo set o ricerca salvata.
                      </td>
                    </tr>
                  ) : (
                    visibleModels.map((m) => (
                      <tr key={m.id} className="hover:bg-[#FAFAF9]/60 transition-colors">
                        <td className="sticky left-0 z-10 bg-white px-3 py-2 border-b border-r border-[#E5E5E5]">
                          <button
                            onClick={() => onOpenModel(m)}
                            className="flex items-center gap-2.5 text-left w-full group"
                          >
                            <img src={m.cover} alt={m.name} className="w-8 h-10 rounded-md object-cover shrink-0" />
                            <div className="min-w-0">
                              <p className="text-[12px] font-semibold text-[#111111] whitespace-normal break-words leading-snug group-hover:underline">
                                {m.name}
                              </p>
                              <p className="text-[10px] text-[#8A8A8A] whitespace-normal break-words leading-snug">
                                {m.division} · {m.booker.split(' ')[0]}
                              </p>
                            </div>
                          </button>
                        </td>

                        {days.map((d) => {
                          const entries = getModelDayEntries(filteredEvents, m.id, d, hideCanceled);
                          const hasConflict = hasConflictOnDay(bookingState.events, m.id, d);
                          const isToday = d === DEFAULT_ANCHOR_DATE;
                          return (
                            <td
                              key={d}
                              onClick={() => openQuickCreate(m.id, d)}
                              className={`align-top p-1 border-b border-r border-[#E5E5E5] cursor-pointer transition-colors hover:bg-[#F8F8F7] ${
                                isToday ? 'bg-neutral-50/70' : ''
                              }`}
                            >
                              <div className="flex flex-col gap-1 min-h-[48px]">
                                {entries.map(({ event, status }) => {
                                  const proj = projectMap.get(event.projectId);
                                  const subtype = event.subtypeId ? subtypeMap.get(event.subtypeId) : undefined;
                                  const isOpt = status.startsWith('option-');
                                  const isJob = status === 'confirmed';
                                  const accentColor = isJob
                                    ? subtype?.jobColor ?? '#111111'
                                    : isOpt
                                      ? subtype?.optionColor ?? '#D97706'
                                      : undefined;

                                  const evtLabels = getEventFieldLabels(event.type);
                                  const modelAssignment = event.assignments.find((a) => a.modelId === m.id);
                                  const isModelConfirmed = Boolean(modelAssignment?.confirmedByModel);
                                  const modelIssue = modelAssignment?.modelIssueNote?.trim() || '';
                                  return (
                                    <button
                                      key={`${event.id}-${status}`}
                                      title={`${proj?.client ?? event.title} — ${event.title}\n${evtLabels.timeRangeSummary(event.startTime, event.endTime)}\n${evtLabels.locationShort}: ${event.location || 'Da confermare'}${
                                        isModelConfirmed
                                          ? `\n✓ Confermato dal Modello${modelAssignment?.confirmedAt ? ` (${formatDateTimeIt(modelAssignment.confirmedAt)})` : ''}`
                                          : modelIssue
                                            ? `\n⚠ Segnalazione: ${modelIssue}`
                                            : ''
                                      }`}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setDrawerState({ projectId: event.projectId, eventId: event.id });
                                      }}
                                      style={accentColor ? { borderLeftColor: accentColor, borderLeftWidth: 3 } : undefined}
                                      className={`w-full text-left px-1.5 py-1 rounded-md border text-[10px] leading-tight transition-all hover:shadow-sm ${
                                        event.canceled || status === 'canceled'
                                          ? 'bg-red-50/70 border-red-200 text-red-600 line-through'
                                          : isJob
                                            ? 'bg-[#111111] border-[#111111] text-white'
                                            : isOpt
                                              ? 'bg-amber-50 border-amber-200 text-amber-950'
                                              : EVENT_TYPE_COLORS[event.type].bg + ' ' + EVENT_TYPE_COLORS[event.type].border + ' ' + EVENT_TYPE_COLORS[event.type].text
                                      }`}
                                    >
                                      <div className="flex flex-wrap items-center gap-1 justify-between">
                                        <span className="font-semibold whitespace-normal break-words leading-tight">
                                          {proj?.client ?? event.title}
                                        </span>
                                        <span
                                          className={`px-1 py-0.2 rounded text-[8.5px] font-bold shrink-0 whitespace-nowrap ${
                                            isJob
                                              ? 'bg-white text-[#111111]'
                                              : isOpt
                                                ? 'bg-amber-500 text-white'
                                                : 'bg-black/10'
                                          }`}
                                        >
                                          {isJob ? 'CONFIRMED' : DAY_STATUS_SHORT[status]}
                                        </span>
                                      </div>
                                      {rangeMode === 'week' ? (
                                        <p className={`whitespace-normal break-words leading-tight text-[9px] mt-0.5 tabular-nums ${isJob ? 'text-white/75' : 'opacity-75'}`}>
                                          {event.startTime ? `${event.startTime} · ` : ''}{event.title}
                                        </p>
                                      ) : event.startTime ? (
                                        <p className={`whitespace-normal break-words leading-tight text-[8.5px] mt-0.5 tabular-nums ${isJob ? 'text-white/70' : 'opacity-70'}`}>
                                          {event.startTime}
                                        </p>
                                      ) : null}
                                      {isModelConfirmed && (
                                        <div className="mt-1 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[8.5px] font-bold">
                                          <CheckCircle2 className="w-2.5 h-2.5 shrink-0" /> Confermato
                                        </div>
                                      )}
                                      {!isModelConfirmed && modelIssue && (
                                        <div className="mt-1 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-orange-500 text-white text-[8.5px] font-bold">
                                          <AlertTriangle className="w-2.5 h-2.5 shrink-0" /> Ritardo / Avviso
                                        </div>
                                      )}
                                    </button>
                                  );
                                })}
                                {hasConflict && entries.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setConflictsOpen(true);
                                    }}
                                    title="Conflitto con un evento su un progetto diverso nello stesso giorno (avviso non bloccante)"
                                    className="w-full flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200/80 text-amber-800 text-[8.5px] font-semibold hover:bg-amber-100 transition-colors"
                                  >
                                    <AlertTriangle className="w-2.5 h-2.5 shrink-0" /> Conflitto progetto
                                  </button>
                                )}
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {viewMode === 'single' && activeSingleModel && (
            <div className="max-w-4xl mx-auto space-y-4">
              <div className="flex flex-wrap items-center gap-3 bg-white p-4 rounded-xl border border-[#E5E5E5]">
                <img src={activeSingleModel.cover} alt={activeSingleModel.name} className="w-12 h-16 rounded-lg object-cover" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <User className="w-4 h-4 text-[#8A8A8A]" />
                    <select
                      value={activeSingleModel.id}
                      onChange={(e) => setSingleModelId(e.target.value)}
                      className="text-[15px] font-semibold text-[#111111] bg-transparent outline-none cursor-pointer"
                    >
                      {models.map((m) => (
                        <option key={m.id} value={m.id}>{m.name}</option>
                      ))}
                    </select>
                  </div>
                  <p className="text-[12px] text-[#8A8A8A] mt-0.5">
                    {activeSingleModel.division} · {activeSingleModel.city} · Booker: {activeSingleModel.booker}
                  </p>
                </div>
                <button
                  onClick={() => openQuickCreate(activeSingleModel.id, anchorDate)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A]"
                >
                  <Plus className="w-3.5 h-3.5" /> Nuovo booking
                </button>
              </div>

              <div className="space-y-2">
                {days.map((d) => {
                  const info = formatShortDay(d);
                  const entries = getModelDayEntries(filteredEvents, activeSingleModel.id, d, hideCanceled);
                  return (
                    <div key={d} className="rounded-xl border border-[#E5E5E5] bg-white p-3.5 flex gap-4">
                      <div className={`min-w-[72px] w-auto shrink-0 rounded-lg px-2.5 py-2 text-center ${
                        d === DEFAULT_ANCHOR_DATE ? 'bg-[#111111] text-white' : 'bg-[#F8F8F7] text-[#111111]'
                      }`}>
                        <div className="text-[10px] uppercase opacity-70">{info.weekday}</div>
                        <div className="text-[16px] font-bold leading-tight">{info.day}</div>
                        <div className="text-[10px] opacity-70">{info.month}</div>
                      </div>
                      <div className="flex-1 space-y-2">
                        {entries.length === 0 ? (
                          <button
                            onClick={() => openQuickCreate(activeSingleModel.id, d)}
                            className="w-full h-full min-h-[52px] rounded-lg border border-dashed border-[#E5E5E5] text-[12px] text-[#B0B0B0] hover:border-[#111111] hover:text-[#111111] transition-colors"
                          >
                            Libera — clicca per aggiungere un evento
                          </button>
                        ) : (
                          entries.map(({ event, status }) => {
                            const proj = projectMap.get(event.projectId);
                            const evtLabels = getEventFieldLabels(event.type);
                            const LocIcon = event.type === 'travel' ? Plane : event.type === 'accommodation' ? Building2 : MapPin;
                            const modelAssignment = event.assignments.find((a) => a.modelId === activeSingleModel.id);
                            return (
                              <button
                                key={`${event.id}-${status}`}
                                onClick={() => setDrawerState({ projectId: event.projectId, eventId: event.id })}
                                className="w-full text-left p-3 rounded-lg border border-[#E5E5E5] bg-[#FAFAF9] hover:border-[#111111] transition-colors flex flex-wrap items-center gap-3"
                              >
                                <span className={`px-2 py-0.5 rounded border text-[10px] font-bold shrink-0 ${
                                  status === 'confirmed'
                                    ? 'bg-[#111111] text-white border-[#111111]'
                                    : status.startsWith('option-')
                                      ? 'bg-amber-50 text-amber-900 border-amber-200'
                                      : `${EVENT_TYPE_COLORS[event.type].bg} ${EVENT_TYPE_COLORS[event.type].text} ${EVENT_TYPE_COLORS[event.type].border}`
                                }`}>
                                  {DAY_STATUS_LABELS[status]}
                                </span>
                                <div className="flex-1 min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <p className="text-[13px] font-semibold text-[#111111] whitespace-normal break-words leading-snug">
                                      {proj?.client} — {event.title}
                                    </p>
                                    {modelAssignment?.confirmedByModel && (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-200 text-[9.5px] font-bold min-w-fit">
                                        <CheckCircle2 className="w-2.5 h-2.5 shrink-0" /> Confermato dal Modello
                                      </span>
                                    )}
                                    {!modelAssignment?.confirmedByModel && modelAssignment?.modelIssueNote && (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-100 text-orange-950 border border-orange-300 text-[9.5px] font-bold min-w-fit">
                                        <AlertTriangle className="w-2.5 h-2.5 shrink-0" /> {modelAssignment.modelIssueNote}
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[11px] text-[#8A8A8A] flex items-center gap-3 mt-0.5 flex-wrap">
                                    <span className="flex items-center gap-1"><Clock className="w-3 h-3 shrink-0" /> {evtLabels.timeRangeSummary(event.startTime, event.endTime)}</span>
                                    <span className="flex items-center gap-1"><LocIcon className="w-3 h-3 shrink-0" /> {evtLabels.locationShort}: {event.location || 'Da confermare'}</span>
                                  </p>
                                </div>
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {viewMode === 'day' && (
            <div className="max-w-4xl mx-auto space-y-3">
              <div className="bg-white rounded-xl border border-[#E5E5E5] p-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#8A8A8A]" />
                  <h2 className="text-[15px] font-semibold text-[#111111] capitalize">Day Timeline — {periodLabel}</h2>
                </div>
                <input
                  type="date"
                  value={anchorDate}
                  onChange={(e) => setAnchorDate(e.target.value)}
                  className="px-2.5 py-1.5 text-[12px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none"
                />
              </div>

              {(() => {
                const dayEvents = filteredEvents
                  .filter((e) => getDateRange(e.startDate, e.endDate).includes(anchorDate))
                  .sort((a, b) => a.startTime.localeCompare(b.startTime));
                if (dayEvents.length === 0) {
                  return (
                    <div className="bg-white rounded-xl border border-[#E5E5E5] py-16 text-center text-[13px] text-[#8A8A8A]">
                      Nessun evento programmato in questa giornata.
                    </div>
                  );
                }
                return dayEvents.map((evt) => {
                  const proj = projectMap.get(evt.projectId);
                  const evtLabels = getEventFieldLabels(evt.type);
                  const LocIcon = evt.type === 'travel' ? Plane : evt.type === 'accommodation' ? Building2 : MapPin;
                  const confirmedCount = evt.assignments.filter((a) => a.confirmedByModel).length;
                  const issueCount = evt.assignments.filter((a) => Boolean(a.modelIssueNote?.trim())).length;
                  return (
                    <button
                      key={evt.id}
                      onClick={() => setDrawerState({ projectId: evt.projectId, eventId: evt.id })}
                      className="w-full text-left bg-white rounded-xl border border-[#E5E5E5] p-4 hover:shadow-sm transition-shadow flex flex-wrap items-center gap-4"
                    >
                      <div className="min-w-[84px] w-auto shrink-0 text-right border-r border-[#E5E5E5] pr-4">
                        <p className="text-[9.5px] uppercase tracking-wider text-[#8A8A8A] font-medium leading-none">{evtLabels.startTimeShort}</p>
                        <p className="text-[13px] font-bold text-[#111111] leading-tight mt-0.5">{evt.startTime}</p>
                        <p className="text-[9.5px] uppercase tracking-wider text-[#8A8A8A] font-medium leading-none mt-1.5">{evtLabels.endTimeShort}</p>
                        <p className="text-[11px] text-[#6B6B6B] leading-tight mt-0.5">{evt.endTime}</p>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap ${EVENT_TYPE_COLORS[evt.type].bg} ${EVENT_TYPE_COLORS[evt.type].text} ${EVENT_TYPE_COLORS[evt.type].border}`}>
                            {EVENT_TYPE_LABELS[evt.type]}
                          </span>
                          <p className="text-[14px] font-semibold text-[#111111] whitespace-normal break-words leading-snug">
                            {proj?.client} — {evt.title}
                          </p>
                          {confirmedCount > 0 && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[9.5px] font-bold text-emerald-800 min-w-fit">
                              <CheckCircle2 className="w-3 h-3 shrink-0" />
                              {confirmedCount}/{evt.assignments.length} confermat{confirmedCount === 1 ? 'a' : 'e'}
                            </span>
                          )}
                          {issueCount > 0 && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-50 border border-orange-300 text-[9.5px] font-bold text-orange-900 min-w-fit">
                              <AlertTriangle className="w-3 h-3 shrink-0" />
                              {issueCount} avvis{issueCount === 1 ? 'o' : 'i'}
                            </span>
                          )}
                        </div>
                        <p className="text-[12px] text-[#8A8A8A] mt-1 flex items-center gap-1.5 whitespace-normal break-words">
                          <LocIcon className="w-3.5 h-3.5 shrink-0" /> {evtLabels.locationShort}: {evt.location || 'Da confermare'}
                        </p>
                      </div>
                      <div className="flex -space-x-2 shrink-0">
                        {evt.assignments.slice(0, 5).map((a) => {
                          const m = models.find((x) => x.id === a.modelId);
                          if (!m) return null;
                          return <img key={m.id} src={m.cover} alt={m.name} className="w-8 h-8 rounded-full object-cover border-2 border-white" />;
                        })}
                      </div>
                    </button>
                  );
                });
              })()}
            </div>
          )}
        </div>
      </div>
        </div>
      )}

      {/* Quick Create Booking Modal */}
      {quickCreate && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => setQuickCreate(null)} />
          <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 h-14 border-b border-[#E5E5E5]">
              <div>
                <h3 className="text-[14px] font-semibold text-[#111111]">Nuovo Booking Rapido</h3>
                <p className="text-[11px] text-[#8A8A8A]">
                  {models.find((m) => m.id === quickCreate.modelId)?.name} · dal {quickCreate.date}
                </p>
              </div>
              <button onClick={() => setQuickCreate(null)} className="p-1.5 hover:bg-[#F8F8F7] rounded-md" aria-label="Chiudi">
                <X className="w-4 h-4 text-[#6B6B6B]" />
              </button>
            </div>

            <div className="px-6 py-4 space-y-3">
              {(() => {
                const qcModel = models.find((m) => m.id === quickCreate.modelId);
                const selectedProj = bookingState.projects.find((p) => p.id === qcProjectId);
                const clientLabel = qcProjectId === 'new' ? qcClient : selectedProj?.client ?? '';
                const excl =
                  qcModel && (clientLabel || qcTitle)
                    ? checkExclusivityConflict({
                        model: qcModel,
                        clientName: `${clientLabel} ${qcTitle}`,
                        contracts: usageRights,
                        targetDate: quickCreate.date,
                      })
                    : null;
                if (!excl) return null;
                return (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 flex items-start gap-2 text-[11.5px] text-red-900">
                    <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-red-800">Avviso Legale · AI Exclusivity Guard</p>
                      <p className="leading-snug mt-0.5">{excl.message}</p>
                    </div>
                  </div>
                );
              })()}
              {(() => {
                const targetRange = getDateRange(
                  quickCreate.date,
                  qcEndDate < quickCreate.date ? quickCreate.date : qcEndDate,
                );
                const existingSameDay = targetRange.flatMap((d) =>
                  getModelDayEntries(bookingState.events, quickCreate.modelId, d, true),
                );
                const conflictHit = existingSameDay.find(
                  (en) =>
                    isConflictingEntry(en) &&
                    (qcProjectId === 'new' || en.event.projectId !== qcProjectId),
                );
                if (!conflictHit) return null;
                const hitProj = projectMap.get(conflictHit.event.projectId);
                const hitProjName = hitProj?.title ?? hitProj?.client ?? conflictHit.event.title;
                return (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2 flex items-start gap-2 text-[11.5px] text-amber-900">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                    <p className="leading-snug">
                      Conflitto con <strong>{EVENT_TYPE_LABELS[conflictHit.event.type]}</strong> del progetto <strong>&ldquo;{hitProjName}&rdquo;</strong> in questa data. Puoi comunque salvare entrambi.
                    </p>
                  </div>
                );
              })()}
              <div>
                <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Progetto</label>
                <select
                  value={qcProjectId}
                  onChange={(e) => setQcProjectId(e.target.value)}
                  className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg border border-transparent outline-none focus:bg-white focus:border-[#E5E5E5]"
                >
                  <option value="new">+ Crea nuovo progetto…</option>
                  {bookingState.projects.map((p) => (
                    <option key={p.id} value={p.id}>{p.client} — {p.title}</option>
                  ))}
                </select>
              </div>

              {qcProjectId === 'new' && (
                <div className="space-y-3 rounded-xl border border-[#E5E5E5] bg-[#FAFAF9] p-3">
                  <div>
                    <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">
                      Brand / Referente Esterno *
                    </label>
                    <input
                      value={qcClient}
                      onChange={(e) => {
                        setQcClient(e.target.value);
                        setQcBrandHint(null);
                      }}
                      list="qc-brands-list"
                      placeholder="Es. Armani, Casting Director…"
                      className="w-full px-3 py-2 text-[12.5px] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
                    />
                    <datalist id="qc-brands-list">
                      {clients.map((c) => (
                        <option key={c.id} value={c.name} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="text-[11px] font-medium text-[#6B6B6B]">
                        Cliente Intestatario Fattura (Da definire in seguito)
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          const matched = findClientInCrm(clients, { clientName: qcClient });
                          if (matched) {
                            setQcBillingClientId(matched.id);
                            setQcBillingClient(matched.name);
                            setQcBrandHint(null);
                          } else {
                            setQcBrandHint(
                              `"${qcClient.trim()}" non è ancora in Contacts: usa "+ Crea Nuovo Cliente" nel menu sotto.`,
                            );
                          }
                        }}
                        disabled={!qcClient.trim()}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[#D4D4D4] bg-white text-[10px] font-semibold text-[#111111] hover:border-[#111111] disabled:opacity-40 cursor-pointer"
                      >
                        <Link2 className="w-2.5 h-2.5" /> Coincide con Brand/Referente
                      </button>
                    </div>
                    <ClientSelector
                      clients={clients}
                      selectedClientId={qcBillingClientId}
                      onSelectClient={(id, name) => {
                        setQcBillingClientId(id);
                        setQcBillingClient(name);
                        setQcBrandHint(null);
                      }}
                      onCreateClient={(newClient) => {
                        onSaveClient?.(newClient);
                        setQcBillingClientId(newClient.id);
                        setQcBillingClient(newClient.name);
                        setQcBrandHint(null);
                      }}
                      clientTypes={clientTypes.length > 0 ? clientTypes : undefined}
                      paymentTermsOptions={paymentTermsOptions.length > 0 ? paymentTermsOptions : undefined}
                      defaultClientName={qcClient.trim()}
                      placeholder="Da definire in seguito (opzionale)…"
                      allowClear
                    />
                    {qcBrandHint && (
                      <p className="text-[10.5px] text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2 py-1 mt-1.5">
                        {qcBrandHint}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">
                      Categoria Progetto
                    </label>
                    <select
                      value={qcCategory}
                      onChange={(e) => setQcCategory(e.target.value)}
                      className="w-full px-3 py-2 text-[12.5px] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
                    >
                      {availableProjectCategories.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Titolo Evento</label>
                <input
                  value={qcTitle}
                  onChange={(e) => setQcTitle(e.target.value)}
                  placeholder="Es. Opzione Shooting FW27"
                  className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg border border-transparent outline-none focus:bg-white focus:border-[#E5E5E5]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Tipo Evento</label>
                  <select
                    value={qcType}
                    onChange={(e) => setQcType(e.target.value as BookingEventType)}
                    className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none"
                  >
                    {PRIMARY_EVENT_TYPES.map((t) => (
                      <option key={t} value={t}>{EVENT_TYPE_LABELS[t]}</option>
                    ))}
                  </select>
                </div>
                {qcType === 'option' && (
                  <div>
                    <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Livello Opzione</label>
                    <select
                      value={qcOptionRank}
                      onChange={(e) => setQcOptionRank(e.target.value as typeof qcOptionRank)}
                      className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none"
                    >
                      <option value="option-1">1ª Opzione</option>
                      <option value="option-2">2ª Opzione</option>
                      <option value="option-3">3ª Opzione</option>
                    </select>
                  </div>
                )}
              </div>

              {(() => {
                const qcLabels = getEventFieldLabels(qcType);
                const QcLocIcon = qcType === 'travel' ? Plane : qcType === 'accommodation' ? Building2 : MapPin;
                return (
                  <>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1 whitespace-normal break-words leading-tight">{qcLabels.endDateLabel}</label>
                        <input
                          type="date"
                          value={qcEndDate}
                          min={quickCreate.date}
                          onChange={(e) => setQcEndDate(e.target.value)}
                          className="w-full px-2 py-2 text-[11.5px] bg-[#F8F8F7] rounded-lg outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1 whitespace-normal break-words leading-tight">{qcLabels.startTimeLabel}</label>
                        <input
                          type="time"
                          value={qcStartTime}
                          onChange={(e) => setQcStartTime(e.target.value)}
                          className="w-full px-2 py-2 text-[11.5px] bg-[#F8F8F7] rounded-lg outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1 whitespace-normal break-words leading-tight">{qcLabels.endTimeShort}</label>
                        <input
                          type="time"
                          value={qcEndTime}
                          onChange={(e) => setQcEndTime(e.target.value)}
                          className="w-full px-2 py-2 text-[11.5px] bg-[#F8F8F7] rounded-lg outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[11px] font-medium text-[#6B6B6B] flex items-center gap-1 mb-1">
                        <QcLocIcon className="w-3 h-3 shrink-0" /> {qcLabels.locationLabel}
                      </label>
                      <input
                        value={qcLocation}
                        onChange={(e) => setQcLocation(e.target.value)}
                        placeholder={qcLabels.locationPlaceholder}
                        className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none focus:bg-white focus:border focus:border-[#E5E5E5]"
                      />
                    </div>
                  </>
                );
              })()}
            </div>

            <div className="px-6 py-4 border-t border-[#E5E5E5] flex justify-end gap-2">
              <button onClick={() => setQuickCreate(null)} className="px-4 py-2 text-[12.5px] text-[#6B6B6B] hover:text-[#111111]">
                Annulla
              </button>
              <button
                disabled={qcProjectId === 'new' && !qcBillingClientId}
                onClick={submitQuickCreate}
                className="px-4 py-2 rounded-lg bg-[#111111] text-white text-[12.5px] font-semibold hover:bg-[#2A2A2A] disabled:opacity-40"
              >
                Crea booking
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Send Agenda Modal */}
      {agendaModalOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setAgendaModalOpen(false)} />
          <div className="relative w-full max-w-xl bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between px-6 h-14 border-b border-[#E5E5E5]">
              <div>
                <h3 className="text-[14px] font-semibold text-[#111111]">Send Agenda — {periodLabel}</h3>
                <p className="text-[11px] text-[#8A8A8A]">Riepilogo pronto per email o WhatsApp.</p>
              </div>
              <button onClick={() => setAgendaModalOpen(false)} className="p-1.5 hover:bg-[#F8F8F7] rounded-md" aria-label="Chiudi">
                <X className="w-4 h-4 text-[#6B6B6B]" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto flex-1">
              <pre className="whitespace-pre-wrap font-mono text-[11.5px] leading-relaxed bg-[#F8F8F7] border border-[#E5E5E5] rounded-xl p-4 text-[#111111]">
                {agendaSummaryText}
              </pre>
            </div>
            <div className="px-6 py-4 border-t border-[#E5E5E5] flex justify-end gap-2">
              <button onClick={() => setAgendaModalOpen(false)} className="px-4 py-2 text-[12.5px] text-[#6B6B6B]">
                Chiudi
              </button>
              <button
                onClick={() => {
                  navigator.clipboard?.writeText(agendaSummaryText).catch(() => {});
                  setAgendaCopied(true);
                  onToast('Agenda copiata negli appunti');
                  setTimeout(() => setAgendaCopied(false), 2000);
                }}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111111] text-white text-[12.5px] font-semibold hover:bg-[#2A2A2A]"
              >
                {agendaCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {agendaCopied ? 'Copiata' : 'Copia agenda'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Drawers & Modals */}
      {drawerState && projectMap.get(drawerState.projectId) && (
        <ProjectDrawer
          project={projectMap.get(drawerState.projectId)!}
          projectEvents={bookingState.events.filter((e) => e.projectId === drawerState.projectId)}
          activeEventId={drawerState.eventId}
          allEvents={bookingState.events}
          allProjects={bookingState.projects}
          subtypes={bookingState.subtypes}
          models={models}
          onSelectEvent={(eventId) => setDrawerState({ ...drawerState, eventId })}
          onUpdateEvent={updateEvent}
          onDeleteEvent={deleteEvent}
          onOpenProjectView={(tab = 'overview') => {
            setFullProject({ projectId: drawerState.projectId, tab });
            setDrawerState(null);
          }}
          onOpenCallSheet={(evt) => setCallSheetEvent(evt)}
          onOpenDigitalCallSheet={(evt, modelId) =>
            setDigitalCallSheetTarget({ eventId: evt.id, modelId })
          }
          onOpenConflicts={() => setConflictsOpen(true)}
          onConfirmJobWithRights={onConfirmJobWithRights}
          usageRights={usageRights}
          accountingTransactions={accountingTransactions}
          onAddModelsToProject={addModelsToProject}
          onRemoveModelFromProject={removeModelFromProject}
          accountingInvoices={accountingInvoices}
          curatedPackages={curatedPackages}
          clients={clients}
          projectCategories={availableProjectCategories}
          exclusivitySectors={exclusivitySectors}
          clientTypes={clientTypes}
          paymentTermsOptions={paymentTermsOptions}
          onSaveClient={onSaveClient}
          onUpdateProject={updateProject}
          onChangeProjectStatus={handleChangeProjectStatus}
          onAddEvent={addEventToProject}
          onDeleteProject={handleDeleteProject}
          onClose={() => setDrawerState(null)}
        />
      )}

      {subtypesOpen && (
        <BookingSubtypesModal
          subtypes={bookingState.subtypes}
          onSave={saveSubtypes}
          onClose={() => setSubtypesOpen(false)}
        />
      )}

      {conflictsOpen && (
        <AiConflictResolverModal
          conflicts={conflicts}
          onApplyResolution={applyConflictResolution}
          onClose={() => setConflictsOpen(false)}
        />
      )}

      {callSheetEvent && projectMap.get(callSheetEvent.projectId) && (
        <AiCallSheetModal
          project={projectMap.get(callSheetEvent.projectId)!}
          event={callSheetEvent}
          models={models}
          settings={settings}
          onClose={() => setCallSheetEvent(null)}
          onToast={onToast}
        />
      )}

      {digitalCallSheetTarget && (() => {
        const liveEvt = bookingState.events.find((e) => e.id === digitalCallSheetTarget.eventId);
        const liveProj = liveEvt ? projectMap.get(liveEvt.projectId) : undefined;
        const liveModel = models.find((m) => m.id === digitalCallSheetTarget.modelId);
        if (!liveEvt || !liveProj || !liveModel) return null;
        return (
          <DigitalCallSheetModal
            project={liveProj}
            event={liveEvt}
            projectEvents={bookingState.events.filter((e) => e.projectId === liveProj.id)}
            model={liveModel}
            settings={settings}
            onUpdateEvent={updateEvent}
            onOpenMobilePreview={(eventId, modelId) => {
              setDigitalCallSheetTarget(null);
              window.location.hash = buildCallSheetHash(eventId, modelId);
            }}
            onClose={() => setDigitalCallSheetTarget(null)}
            onToast={onToast}
          />
        );
      })()}

      {newProjectOpen && (
        <NewProjectBookingModal
          models={models}
          clients={clients}
          subtypes={bookingState.subtypes}
          projectCategories={availableProjectCategories}
          usageTypes={usageTypes}
          exclusivitySectors={exclusivitySectors}
          clientTypes={clientTypes}
          paymentTermsOptions={paymentTermsOptions}
          usageRights={usageRights}
          allEvents={bookingState.events}
          bookerNames={bookerNames}
          onCreateClient={onSaveClient}
          onCreate={(payload) => {
            if (onCreateProjectWithRights) {
              onCreateProjectWithRights(payload);
            } else {
              onUpdateBookingState((prev) => ({
                ...prev,
                projects: [payload.project, ...prev.projects],
                events: [payload.event, ...prev.events],
              }));
              onToast(`Progetto "${payload.project.title}" creato`);
            }
            setNewProjectOpen(false);
            setAnchorDate(payload.event.startDate);
            setDrawerState({ projectId: payload.project.id, eventId: payload.event.id });
          }}
          onClose={() => setNewProjectOpen(false)}
        />
      )}
    </div>
  );
}

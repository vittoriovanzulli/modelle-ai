import { useMemo, useState } from 'react';
import {
  AlertTriangle, ArrowUpRight, Ban, Building2, Calendar, CheckCircle2, Clock, MapPin, Package as PackageIcon,
  Pencil, Plane, Plus, RotateCcw, Send, Sparkles, Trash2, Users, X,
} from 'lucide-react';
import type { Model } from '../../lib/types';
import type { UsageRightsContract } from '../../lib/usageRightsTypes';
import type { AccountingTransaction, Invoice } from '../../lib/accountingTypes';
import type { CuratedPackage } from '../../lib/packageTypes';
import { isBillingClientValid, type ClientBrand } from '../../lib/contactsTypes';
import {
  DAY_STATUS_LABELS,
  DAY_STATUS_SHORT,
  EVENT_TYPE_LABELS,
  PRIMARY_EVENT_TYPES,
  defaultDayStatusForType,
  getDateRange,
  getEventFieldLabels,
  getProjectDateRangeDays,
  PROJECT_STATUS_BADGE_STYLES,
  PROJECT_STATUS_LABELS,
  PROJECT_STATUS_ORDER,
  PROJECT_STATUS_SHORT_LABELS,
  getEffectiveProjectStatus,
  getProjectBillingClient,
  type BookingEvent,
  type BookingEventType,
  type BookingProject,
  type BookingSubtype,
  type EventModelAssignment,
  type ModelDayStatus,
  type ProjectStatus,
} from '../../lib/bookingTypes';
import { useI18n, translateProjectStatus } from '../../lib/i18n';
import { getModelDayEntries, hasConflictOnDay, isConflictingEntry } from '../../lib/bookingAi';
import { formatDateTimeIt } from '../../lib/callSheetStore';
import AddModelsOptionModal from './AddModelsOptionModal';
import AddModelToEventModal from './AddModelToEventModal';
import RemoveModelFromProjectModal from './RemoveModelFromProjectModal';
import DeleteProjectModal from './DeleteProjectModal';
import EditProjectModal from './EditProjectModal';

interface Props {
  project: BookingProject;
  projectEvents: BookingEvent[];
  activeEventId: string;
  allEvents: BookingEvent[];
  allProjects?: BookingProject[];
  subtypes: BookingSubtype[];
  models: Model[];
  onSelectEvent: (eventId: string) => void;
  onUpdateEvent: (eventId: string, patch: Partial<BookingEvent>) => void;
  onDeleteEvent: (eventId: string) => void;
  onOpenProjectView: (initialTab?: 'overview' | 'matrix' | 'packages' | 'fees') => void;
  onOpenCallSheet: (event: BookingEvent) => void;
  onOpenDigitalCallSheet?: (event: BookingEvent, modelId: string) => void;
  onOpenConflicts: () => void;
  onConfirmJobWithRights?: (event: BookingEvent) => void;
  usageRights?: UsageRightsContract[];
  accountingTransactions?: AccountingTransaction[];
  onAddModelsToProject?: (
    projectId: string,
    modelIds: string[],
    options: { eventIds: string[]; initialStatus: ModelDayStatus },
  ) => void;
  onRemoveModelFromProject?: (
    projectId: string,
    modelId: string,
    options: { deleteUninvoicedTxIds: string[] },
  ) => void;
  accountingInvoices?: Invoice[];
  curatedPackages?: CuratedPackage[];
  clients?: ClientBrand[];
  projectCategories?: string[];
  exclusivitySectors?: string[];
  clientTypes?: string[];
  paymentTermsOptions?: string[];
  onSaveClient?: (client: ClientBrand) => void;
  onUpdateProject?: (projectId: string, patch: Partial<BookingProject>) => void;
  onChangeProjectStatus?: (projectId: string, nextStatus: ProjectStatus) => void;
  onAddEvent?: (projectId: string) => void;
  onDeleteProject?: (projectId: string, options: { deletePackages: boolean }) => void;
  onClose: () => void;
}

export default function ProjectDrawer({
  project,
  projectEvents,
  activeEventId,
  allEvents,
  allProjects = [],
  subtypes: _subtypes,
  models,
  onSelectEvent,
  onUpdateEvent,
  onDeleteEvent,
  onOpenProjectView,
  onOpenCallSheet,
  onOpenDigitalCallSheet,
  onOpenConflicts,
  onConfirmJobWithRights,
  usageRights = [],
  accountingTransactions = [],
  onAddModelsToProject,
  onRemoveModelFromProject,
  accountingInvoices = [],
  curatedPackages = [],
  clients = [],
  projectCategories = [],
  exclusivitySectors = [],
  clientTypes = [],
  paymentTermsOptions = [],
  onSaveClient,
  onUpdateProject,
  onChangeProjectStatus,
  onAddEvent,
  onDeleteProject,
  onClose,
}: Props) {
  const { lang, tr } = useI18n();
  const effectiveStatus = getEffectiveProjectStatus(project, allEvents);
  const [matrixOpen, setMatrixOpen] = useState(false);
  const [addModelsOpen, setAddModelsOpen] = useState(false);
  const [modelToRemove, setModelToRemove] = useState<Model | null>(null);
  const [deleteProjectOpen, setDeleteProjectOpen] = useState(false);
  const [editProjectOpen, setEditProjectOpen] = useState(false);

  const event = projectEvents.find((e) => e.id === activeEventId) ?? projectEvents[0];
  const billingClientName = getProjectBillingClient(project);
  const hasDistinctBilling =
    Boolean(billingClientName) &&
    billingClientName.toLowerCase() !== project.client.trim().toLowerCase();
  const billingCheck = isBillingClientValid({
    clientId: project.billingClientId,
    clientName: billingClientName,
    clients,
  });
  const billingIncomplete = !billingClientName || !billingCheck.valid;

  const projectModelIds = useMemo(() => {
    const ids = new Set<string>(project.modelIds ?? []);
    for (const evt of projectEvents) {
      for (const a of evt.assignments) ids.add(a.modelId);
    }
    return Array.from(ids);
  }, [project.modelIds, projectEvents]);

  const projectTransactions = useMemo(
    () => accountingTransactions.filter((t) => t.projectId === project.id),
    [accountingTransactions, project.id],
  );

  const dates = useMemo(
    () => (event ? getDateRange(event.startDate, event.endDate) : []),
    [event],
  );

  const projectDays = useMemo(
    () => getProjectDateRangeDays(project, projectEvents),
    [project, projectEvents],
  );

  if (!event) return null;

  const formatQuickDayLabel = (iso: string): string => {
    const [y, m, d] = iso.split('-').map(Number);
    if (!y || !m || !d) return iso;
    return new Date(y, m - 1, d).toLocaleDateString(lang === 'en' ? 'en-US' : 'it-IT', {
      day: 'numeric',
      month: 'short',
    });
  };

  const applyEventDateRange = (nextStart: string, nextEnd: string) => {
    const safeEnd = nextEnd < nextStart ? nextStart : nextEnd;
    const nextDates = getDateRange(nextStart, safeEnd);
    const nextAssignments: EventModelAssignment[] = event.assignments.map((a) => {
      const existingValues = Object.values(a.dayStatuses).filter((s) => s !== 'canceled');
      const fallback = existingValues[0] ?? defaultDayStatusForType(event.type);
      return {
        ...a,
        dayStatuses: Object.fromEntries(
          nextDates.map((d) => [d, a.dayStatuses[d] ?? fallback]),
        ) as Record<string, ModelDayStatus>,
      };
    });
    onUpdateEvent(event.id, {
      startDate: nextStart,
      endDate: safeEnd,
      assignments: nextAssignments,
    });
  };

  const fieldLabels = getEventFieldLabels(event.type);
  const LocationIcon = event.type === 'travel' ? Plane : event.type === 'accommodation' ? Building2 : MapPin;

  const conflictCount = event.assignments.reduce((acc, a) => {
    const has = dates.some((d) => hasConflictOnDay(allEvents, a.modelId, d, event));
    return acc + (has ? 1 : 0);
  }, 0);

  const handleSaveAssignments = (assignments: EventModelAssignment[]) => {
    onUpdateEvent(event.id, { assignments });
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/25" onClick={onClose} />
      <aside
        className="relative w-full max-w-[540px] h-full bg-white md:border-l border-[#E5E5E5] shadow-2xl flex flex-col overflow-hidden"
        style={{ animation: 'slideIn 0.2s ease-out' }}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E5E5E5] shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A]">
                {project.category}
              </p>
              <h2 className="text-[17px] font-semibold text-[#111111] tracking-tight whitespace-normal break-words leading-snug mt-0.5">
                {project.client} — {project.title}
              </h2>
              <div className="text-[11.5px] text-[#6B6B6B] whitespace-normal break-words leading-snug mt-0.5 flex flex-wrap items-center gap-1.5">
                <span>
                  Fatturazione:{' '}
                  <span className={billingClientName ? 'font-medium text-[#111111]' : 'italic text-[#8A8A8A]'}>
                    {billingClientName || tr('Da definire in seguito', 'To be defined later')}
                  </span>
                </span>
                {hasDistinctBilling && (
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-[9.5px] font-semibold text-amber-800 whitespace-nowrap">
                    Billing distinto
                  </span>
                )}
                {billingIncomplete && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-[9.5px] font-medium text-amber-800 whitespace-normal leading-tight">
                    <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
                    {tr('Dati fatturazione cliente da completare', 'Client billing details incomplete')}
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {onUpdateProject && (
                <button
                  type="button"
                  onClick={() => setEditProjectOpen(true)}
                  className="p-1.5 rounded-lg border border-[#E5E5E5] text-[#6B6B6B] hover:text-[#111111] hover:bg-[#F8F8F7] transition-colors"
                  title="Modifica Progetto"
                  aria-label="Modifica Progetto"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                onClick={() => onOpenProjectView('overview')}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5E5E5] text-[11.5px] font-semibold text-[#111111] hover:bg-[#F8F8F7] transition-colors"
              >
                Progetto <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
              <button onClick={onClose} className="p-1.5 rounded-md hover:bg-[#F8F8F7]" aria-label="Chiudi">
                <X className="w-4 h-4 text-[#6B6B6B]" />
              </button>
            </div>
          </div>

          {/* Project Status Selector + Quick Move to Options */}
          {onChangeProjectStatus && (
            <div className="mt-3 flex flex-wrap items-center gap-2 p-2 rounded-xl bg-[#FAFAF9] border border-[#E5E5E5]">
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border shrink-0 ${PROJECT_STATUS_BADGE_STYLES[effectiveStatus]}`}
              >
                {PROJECT_STATUS_SHORT_LABELS[effectiveStatus]}
              </span>
              <select
                value={effectiveStatus}
                onChange={(e) => onChangeProjectStatus(project.id, e.target.value as ProjectStatus)}
                aria-label={tr('Stato Progetto', 'Project Status')}
                className="px-2 py-1 rounded-lg border border-[#E5E5E5] bg-white text-[11.5px] font-semibold text-[#111111] outline-none focus:border-[#111111] min-w-fit"
              >
                {PROJECT_STATUS_ORDER.map((st) => (
                  <option key={st} value={st}>
                    {translateProjectStatus(st, lang) || PROJECT_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
              {effectiveStatus !== 'option' && effectiveStatus !== 'request' && (
                <button
                  type="button"
                  onClick={() => onChangeProjectStatus(project.id, 'option')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-amber-200 bg-amber-50 text-amber-800 text-[11px] font-semibold hover:bg-amber-100 transition-colors ml-auto"
                >
                  <RotateCcw className="w-3 h-3 shrink-0" />
                  <span>{tr('Riporta in Opzione', 'Move to Option')}</span>
                </button>
              )}
              {effectiveStatus === 'option' && (
                <button
                  type="button"
                  onClick={() => onChangeProjectStatus(project.id, 'request')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 text-[11px] font-semibold hover:bg-slate-100 transition-colors ml-auto"
                >
                  <RotateCcw className="w-3 h-3 shrink-0" />
                  <span>{tr('Riporta in Richiesta', 'Move to Request')}</span>
                </button>
              )}
            </div>
          )}

          {/* Quick navigation pills across project events + package */}
          <div className="flex items-center gap-1.5 mt-3 overflow-x-auto pb-0.5">
            {projectEvents.map((pe) => {
              const active = pe.id === event.id;
              return (
                <button
                  key={pe.id}
                  onClick={() => onSelectEvent(pe.id)}
                  className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
                    active
                      ? 'bg-[#111111] text-white border-[#111111]'
                      : pe.canceled
                        ? 'bg-red-50 text-red-500 border-red-200 line-through'
                        : 'bg-[#F8F8F7] text-[#6B6B6B] border-transparent hover:border-[#D4D4D4]'
                  }`}
                >
                  {pe.title}
                </button>
              );
            })}
            {onAddEvent && (
              <button
                type="button"
                onClick={() => onAddEvent(project.id)}
                className="shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium border border-dashed border-[#D4D4D4] text-[#111111] hover:border-[#111111] transition-colors"
              >
                <Plus className="w-3 h-3" /> Evento
              </button>
            )}
            <button
              onClick={() => onOpenProjectView('packages')}
              className="shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium border border-dashed border-[#D4D4D4] text-[#6B6B6B] hover:border-[#111111] hover:text-[#111111] transition-colors"
            >
              <PackageIcon className="w-3 h-3" /> Package
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* AI Quick Bar */}
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => onOpenCallSheet(event)}
              className="flex-1 min-w-[200px] flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A] transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" /> Genera Call Sheet / Email Conferma
            </button>
            {conflictCount > 0 && (
              <button
                onClick={onOpenConflicts}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[12px] font-semibold hover:bg-amber-100 transition-colors"
              >
                <AlertTriangle className="w-3.5 h-3.5" /> {conflictCount} conflitt{conflictCount === 1 ? 'o' : 'i'} AI
              </button>
            )}
            {event.type === 'option' && onConfirmJobWithRights && (
              <button
                onClick={() => onConfirmJobWithRights(event)}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 text-white text-[12px] font-semibold hover:bg-emerald-700 transition-colors"
              >
                Conferma Job &amp; Configura Diritti d&apos;Uso
              </button>
            )}
          </div>

          {/* Event Planner Fields */}
          <div className="space-y-3.5 rounded-xl border border-[#E5E5E5] p-4 bg-[#FAFAF9]">
            <div className="flex items-center justify-between">
              <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A]">Event Planner</p>
              {event.canceled && (
                <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-bold">
                  ANNULLATO
                </span>
              )}
            </div>

            <div>
              <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Nome Evento</label>
              <input
                value={event.title}
                onChange={(e) => onUpdateEvent(event.id, { title: e.target.value })}
                className="w-full px-3 py-2 text-[13px] font-medium text-[#111111] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Tipo Evento</label>
                <select
                  value={event.type}
                  onChange={(e) => {
                    const nextType = e.target.value as BookingEventType;
                    if (nextType === 'job' && event.type !== 'job' && onConfirmJobWithRights) {
                      onConfirmJobWithRights(event);
                      return;
                    }
                    const nextStatus = defaultDayStatusForType(nextType);
                    const nextAssignments: EventModelAssignment[] = event.assignments.map((a) => ({
                      ...a,
                      dayStatuses: Object.fromEntries(
                        Object.keys(a.dayStatuses).map((d) => [d, a.dayStatuses[d] === 'canceled' ? 'canceled' : nextStatus]),
                      ) as Record<string, ModelDayStatus>,
                    }));
                    onUpdateEvent(event.id, { type: nextType, assignments: nextAssignments });
                  }}
                  className="w-full px-3 py-2 text-[12.5px] text-[#111111] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
                >
                  {PRIMARY_EVENT_TYPES.map((t) => (
                    <option key={t} value={t}>{EVENT_TYPE_LABELS[t]}</option>
                  ))}
                </select>
              </div>
              {event.type === 'option' ? (
                <div>
                  <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Livello Opzione</label>
                  <select
                    value={(() => {
                      const firstRank = event.assignments
                        .flatMap((a) => Object.values(a.dayStatuses))
                        .find((st) => st === 'option-1' || st === 'option-2' || st === 'option-3');
                      return firstRank ?? 'option-1';
                    })()}
                    onChange={(e) => {
                      const nextRank = e.target.value as 'option-1' | 'option-2' | 'option-3';
                      const nextAssignments: EventModelAssignment[] = event.assignments.map((a) => ({
                        ...a,
                        dayStatuses: Object.fromEntries(
                          Object.entries(a.dayStatuses).map(([d, st]) => [
                            d,
                            st === 'canceled' ? 'canceled' : nextRank,
                          ]),
                        ) as Record<string, ModelDayStatus>,
                      }));
                      onUpdateEvent(event.id, { assignments: nextAssignments });
                    }}
                    className="w-full px-3 py-2 text-[12.5px] text-[#111111] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
                  >
                    <option value="option-1">1ª Opzione</option>
                    <option value="option-2">2ª Opzione</option>
                    <option value="option-3">3ª Opzione</option>
                  </select>
                </div>
              ) : (
                <div>
                  <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Stato</label>
                  <div className="px-3 py-2 text-[12px] font-semibold text-[#111111] bg-white border border-[#E5E5E5] rounded-lg">
                    {event.type === 'job' ? 'Job Confermato' : EVENT_TYPE_LABELS[event.type]}
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-medium text-[#6B6B6B] flex items-center gap-1 mb-1">
                  <Calendar className="w-3 h-3" /> {fieldLabels.startDateLabel}
                </label>
                <input
                  type="date"
                  value={event.startDate}
                  onChange={(e) => {
                    const nextStart = e.target.value;
                    const nextEnd = event.endDate < nextStart ? nextStart : event.endDate;
                    const nextDates = getDateRange(nextStart, nextEnd);
                    const nextAssignments: EventModelAssignment[] = event.assignments.map((a) => {
                      const existingValues = Object.values(a.dayStatuses).filter((s) => s !== 'canceled');
                      const fallback = existingValues[0] ?? defaultDayStatusForType(event.type);
                      return {
                        ...a,
                        dayStatuses: Object.fromEntries(
                          nextDates.map((d) => [d, a.dayStatuses[d] ?? fallback]),
                        ) as Record<string, ModelDayStatus>,
                      };
                    });
                    onUpdateEvent(event.id, {
                      startDate: nextStart,
                      endDate: nextEnd,
                      assignments: nextAssignments,
                    });
                  }}
                  className="w-full px-3 py-2 text-[12.5px] text-[#111111] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
                />
              </div>
              <div>
                <label className="text-[11px] font-medium text-[#6B6B6B] flex items-center gap-1 mb-1">
                  <Calendar className="w-3 h-3" /> {fieldLabels.endDateLabel}
                </label>
                <input
                  type="date"
                  value={event.endDate}
                  min={event.startDate}
                  onChange={(e) => {
                    const nextEnd = e.target.value;
                    const nextDates = getDateRange(event.startDate, nextEnd);
                    const nextAssignments: EventModelAssignment[] = event.assignments.map((a) => {
                      const existingValues = Object.values(a.dayStatuses).filter((s) => s !== 'canceled');
                      const fallback = existingValues[0] ?? defaultDayStatusForType(event.type);
                      return {
                        ...a,
                        dayStatuses: Object.fromEntries(
                          nextDates.map((d) => [d, a.dayStatuses[d] ?? fallback]),
                        ) as Record<string, ModelDayStatus>,
                      };
                    });
                    onUpdateEvent(event.id, { endDate: nextEnd, assignments: nextAssignments });
                  }}
                  className="w-full px-3 py-2 text-[12.5px] text-[#111111] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
                />
              </div>
            </div>

            {projectDays.length > 1 && (
              <div className="space-y-1.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A]">
                  {tr('Giorni del progetto (selezione rapida)', 'Project days (quick select)')}
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  {projectDays.map((d) => {
                    const isSelected = d >= event.startDate && d <= event.endDate;
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => applyEventDateRange(d, d)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors whitespace-nowrap ${
                          isSelected
                            ? 'bg-[#111111] text-white border-[#111111]'
                            : 'bg-white text-[#525252] border-[#E5E5E5] hover:border-[#111111] hover:text-[#111111]'
                        }`}
                      >
                        {formatQuickDayLabel(d)}
                      </button>
                    );
                  })}
                  {projectDays.length <= 14 && (
                    <button
                      type="button"
                      onClick={() => applyEventDateRange(projectDays[0], projectDays[projectDays.length - 1])}
                      className="px-2.5 py-1 rounded-full text-[10.5px] font-medium border border-dashed border-[#C8C8C4] bg-white text-[#6B6B6B] hover:border-[#111111] hover:text-[#111111] transition-colors whitespace-nowrap"
                    >
                      {tr('Tutto il progetto', 'Full project')}
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-medium text-[#6B6B6B] flex items-center gap-1 mb-1">
                  <Clock className="w-3 h-3" /> {fieldLabels.startTimeLabel}
                </label>
                <input
                  type="time"
                  value={event.startTime}
                  onChange={(e) => onUpdateEvent(event.id, { startTime: e.target.value })}
                  className="w-full px-3 py-2 text-[12.5px] text-[#111111] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
                />
              </div>
              <div>
                <label className="text-[11px] font-medium text-[#6B6B6B] flex items-center gap-1 mb-1">
                  <Clock className="w-3 h-3" /> {fieldLabels.endTimeLabel}
                </label>
                <input
                  type="time"
                  value={event.endTime}
                  onChange={(e) => onUpdateEvent(event.id, { endTime: e.target.value })}
                  className="w-full px-3 py-2 text-[12.5px] text-[#111111] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-medium text-[#6B6B6B] flex items-center gap-1 mb-1">
                <LocationIcon className="w-3 h-3" /> {fieldLabels.locationLabel}
              </label>
              <input
                value={event.location}
                onChange={(e) => onUpdateEvent(event.id, { location: e.target.value })}
                placeholder={fieldLabels.locationPlaceholder}
                className="w-full px-3 py-2 text-[12.5px] text-[#111111] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
              />
            </div>

            <div>
              <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Note Styling / Grooming</label>
              <textarea
                rows={2}
                value={event.stylingNotes}
                onChange={(e) => onUpdateEvent(event.id, { stylingNotes: e.target.value })}
                placeholder="Hair, make-up, calzature, abbigliamento richiesto…"
                className="w-full px-3 py-2 text-[12.5px] text-[#111111] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111] resize-none"
              />
            </div>

            <div>
              <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Note Interne Booker</label>
              <textarea
                rows={2}
                value={event.notes}
                onChange={(e) => onUpdateEvent(event.id, { notes: e.target.value })}
                placeholder="Dettagli contrattuali, contatti produzione, scadenze opzione…"
                className="w-full px-3 py-2 text-[12.5px] text-[#111111] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111] resize-none"
              />
            </div>
          </div>

          {/* Assigned Models Summary */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8A8A] flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" /> Roster Evento (Modelle assegnate) ({event.assignments.length})
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setAddModelsOpen(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#111111] text-white text-[11.5px] font-semibold hover:bg-[#2A2A2A] transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" /> Aggiungi Modella all&apos;Evento
                </button>
                <button
                  type="button"
                  onClick={() => setMatrixOpen(true)}
                  className="px-2.5 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11.5px] font-semibold text-[#111111] hover:border-[#111111] transition-colors"
                >
                  Option Matrix
                </button>
              </div>
            </div>

            {event.assignments.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#D4D4D4] p-5 text-center space-y-2">
                <p className="text-[12px] text-[#8A8A8A]">
                  Nessuna modella assegnata a questo evento.
                </p>
                <button
                  type="button"
                  onClick={() => setAddModelsOpen(true)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#111111] text-[11.5px] font-semibold text-[#111111] hover:bg-[#111111] hover:text-white transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" /> Aggiungi Modella all&apos;Evento
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {event.assignments.map((a) => {
                  const m = models.find((x) => x.id === a.modelId);
                  if (!m) return null;
                  const crossProjectHit = dates
                    .map((d) => {
                      const entry = getModelDayEntries(allEvents, m.id, d, true).find(
                        (en) => isConflictingEntry(en) && en.event.projectId !== event.projectId,
                      );
                      return entry ? { date: d, entry } : null;
                    })
                    .find(Boolean) ?? null;
                  const crossProjectName = crossProjectHit
                    ? (allProjects.find((p) => p.id === crossProjectHit.entry.event.projectId)?.title ??
                      allProjects.find((p) => p.id === crossProjectHit.entry.event.projectId)?.client ??
                      crossProjectHit.entry.event.title)
                    : '';
                  return (
                    <div
                      key={a.modelId}
                      className={`p-2.5 rounded-xl border bg-white space-y-2 ${
                        a.confirmedByModel
                          ? 'border-emerald-200 bg-emerald-50/20'
                          : a.modelIssueNote
                            ? 'border-orange-200 bg-orange-50/30'
                            : 'border-[#E5E5E5]'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <img src={m.cover} alt={m.name} className="w-9 h-12 rounded-md object-cover shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-[12.5px] font-semibold text-[#111111] whitespace-normal break-words leading-snug">{m.name}</p>
                            {a.confirmedByModel && (
                              <span
                                title={`Confermato dal modello${a.confirmedAt ? ` il ${formatDateTimeIt(a.confirmedAt)}` : ''}`}
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 border border-emerald-200 text-[9.5px] font-bold min-w-fit"
                              >
                                <CheckCircle2 className="w-2.5 h-2.5 shrink-0" />
                                Confermato dal Modello
                              </span>
                            )}
                            {!a.confirmedByModel && a.modelIssueNote && (
                              <span
                                title={`Segnalazione modello: ${a.modelIssueNote}`}
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-orange-100 text-orange-950 border border-orange-300 text-[9.5px] font-bold min-w-fit"
                              >
                                <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
                                Ritardo / Problema
                              </span>
                            )}
                            {crossProjectHit && (
                              <span
                                title={`Conflitto con ${EVENT_TYPE_LABELS[crossProjectHit.entry.event.type]} del progetto "${crossProjectName}" (${crossProjectHit.date.slice(8)}/${crossProjectHit.date.slice(5, 7)})`}
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-200 text-[9.5px] font-bold"
                              >
                                <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
                                Conflitto {EVENT_TYPE_LABELS[crossProjectHit.entry.event.type]} · {crossProjectName}
                              </span>
                            )}
                          </div>
                          {a.modelIssueNote && (
                            <p className="text-[11px] text-orange-900 mt-1 whitespace-normal break-words leading-snug">
                              &ldquo;{a.modelIssueNote}&rdquo;
                              {a.modelIssueAt ? ` (${formatDateTimeIt(a.modelIssueAt)})` : ''}
                            </p>
                          )}
                          <div className="flex flex-wrap gap-1 mt-1">
                            {dates.map((d) => {
                              const st = a.dayStatuses[d];
                              if (!st) return null;
                              return (
                                <span
                                  key={d}
                                  title={`${d}: ${DAY_STATUS_LABELS[st]}`}
                                  className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold border ${
                                    st === 'confirmed'
                                      ? 'bg-[#111111] text-white border-[#111111]'
                                      : st.startsWith('option-')
                                        ? 'bg-amber-50 text-amber-900 border-amber-200'
                                        : st === 'canceled'
                                          ? 'bg-red-50 text-red-600 border-red-200 line-through'
                                          : 'bg-[#F8F8F7] text-[#6B6B6B] border-[#E5E5E5]'
                                  }`}
                                >
                                  {d.slice(8)}/{d.slice(5, 7)} · {DAY_STATUS_SHORT[st]}
                                </span>
                              );
                            })}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateEvent(event.id, {
                                assignments: event.assignments.filter((item) => item.modelId !== m.id),
                              });
                            }}
                            title={`Rimuovi ${m.name} solo da questo evento (resta nel progetto)`}
                            aria-label={`Rimuovi ${m.name} da questo evento`}
                            className="p-1.5 rounded-lg border border-[#E5E5E5] text-[#6B6B6B] hover:text-[#111111] hover:border-[#111111] hover:bg-[#F8F8F7] transition-colors"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                          {onRemoveModelFromProject && (
                            <button
                              type="button"
                              onClick={() => setModelToRemove(m)}
                              title={`Rimuovi ${m.name} dall'intero progetto`}
                              aria-label={`Rimuovi ${m.name} dall'intero progetto`}
                              className="p-1.5 rounded-lg text-[#B0B0B0] hover:text-red-600 hover:bg-red-50 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {onOpenDigitalCallSheet && (
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EFEFED]">
                          <span className="text-[10.5px] text-[#75726B]">
                            {a.confirmedByModel && a.confirmedAt
                              ? `Confermato il ${formatDateTimeIt(a.confirmedAt)}`
                              : a.modelIssueNote
                                ? 'Richiede attenzione booker'
                                : 'Call Sheet digitale pronto da inviare'}
                          </span>
                          <button
                            type="button"
                            onClick={() => onOpenDigitalCallSheet(event, m.id)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#111111] text-white text-[11px] font-semibold hover:bg-[#2A2A2A] transition-colors min-w-fit"
                          >
                            <Send className="w-3 h-3 shrink-0" />
                            Call Sheet / Invia al Modello
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-[#E5E5E5] shrink-0 bg-white space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <button
              onClick={() => onUpdateEvent(event.id, { canceled: !event.canceled })}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E5E5] text-[12px] font-medium text-[#6B6B6B] hover:text-[#111111] hover:border-[#111111] transition-colors"
            >
              {event.canceled ? <RotateCcw className="w-3.5 h-3.5" /> : <Ban className="w-3.5 h-3.5" />}
              {event.canceled ? 'Ripristina evento' : 'Annulla evento'}
            </button>
            <button
              onClick={() => onDeleteEvent(event.id)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium text-[#6B6B6B] hover:text-red-600 hover:bg-red-50 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" /> Elimina evento
            </button>
          </div>
          {onDeleteProject && (
            <div className="pt-2 border-t border-[#EFEFED] flex items-center justify-end">
              <button
                type="button"
                onClick={() => setDeleteProjectOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11.5px] font-medium text-red-600 hover:bg-red-50 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" /> Elimina Progetto
              </button>
            </div>
          )}
        </div>
      </aside>

      {matrixOpen && (
        <AddModelsOptionModal
          event={event}
          allEvents={allEvents}
          models={models}
          onSaveAssignments={handleSaveAssignments}
          onClose={() => setMatrixOpen(false)}
        />
      )}

      {addModelsOpen && (
        <AddModelToEventModal
          project={project}
          event={event}
          projectEvents={projectEvents}
          allEvents={allEvents}
          allProjects={allProjects}
          models={models}
          projectModelIds={projectModelIds}
          onAddModelToEvent={(modelId, initialStatus, alsoAddToProject) => {
            if (event.assignments.some((a) => a.modelId === modelId)) return;
            const evtDates = getDateRange(event.startDate, event.endDate);
            const dayStatuses = Object.fromEntries(
              evtDates.map((d) => [d, initialStatus]),
            ) as Record<string, ModelDayStatus>;
            onUpdateEvent(event.id, {
              assignments: [...event.assignments, { modelId, dayStatuses }],
            });
            if (alsoAddToProject && onUpdateProject) {
              const nextModelIds = Array.from(new Set([...(project.modelIds ?? []), ...projectModelIds, modelId]));
              onUpdateProject(project.id, { modelIds: nextModelIds });
            }
          }}
          onRemoveModelFromEvent={(modelId) => {
            onUpdateEvent(event.id, {
              assignments: event.assignments.filter((a) => a.modelId !== modelId),
            });
          }}
          onClose={() => setAddModelsOpen(false)}
        />
      )}

      {modelToRemove && (
        <RemoveModelFromProjectModal
          project={project}
          model={modelToRemove}
          projectEvents={projectEvents}
          projectTransactions={projectTransactions}
          onConfirm={(options) => {
            if (onRemoveModelFromProject) {
              onRemoveModelFromProject(project.id, modelToRemove.id, options);
            } else {
              onUpdateEvent(event.id, {
                assignments: event.assignments.filter((a) => a.modelId !== modelToRemove.id),
              });
            }
          }}
          onClose={() => setModelToRemove(null)}
        />
      )}
      {deleteProjectOpen && onDeleteProject && (
        <DeleteProjectModal
          project={project}
          projectEvents={projectEvents}
          projectTransactions={projectTransactions}
          linkedInvoices={accountingInvoices.filter(
            (inv) =>
              inv.projectIds.includes(project.id) ||
              inv.transactionIds.some((tid) => projectTransactions.some((t) => t.id === tid)),
          )}
          linkedRights={usageRights.filter((r) => r.projectId === project.id)}
          linkedPackages={curatedPackages.filter(
            (pkg) => pkg.projectId === project.id || (project.packageIds ?? []).includes(pkg.id),
          )}
          onConfirm={(options) => onDeleteProject(project.id, options)}
          onClose={() => setDeleteProjectOpen(false)}
        />
      )}
      {editProjectOpen && onUpdateProject && (
        <EditProjectModal
          project={project}
          clients={clients}
          projectCategories={projectCategories}
          exclusivitySectors={exclusivitySectors}
          clientTypes={clientTypes}
          paymentTermsOptions={paymentTermsOptions}
          onCreateClient={onSaveClient}
          onSave={(patch) => onUpdateProject(project.id, patch)}
          onClose={() => setEditProjectOpen(false)}
        />
      )}
    </div>
  );
}

import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  MapPin,
  Search,
  ShieldAlert,
  UserPlus,
  X,
} from 'lucide-react';
import { ALL_TAGS, BOARDS, ROSTER_DEPARTMENTS, type Model, type RosterDepartment } from '../../lib/types';
import {
  DAY_STATUS_LABELS,
  EVENT_TYPE_LABELS,
  formatShortDay,
  getDateRange,
  type BookingEvent,
  type BookingProject,
  type ModelDayStatus,
} from '../../lib/bookingTypes';
import { getModelDayEntries, isConflictingEntry } from '../../lib/bookingAi';
import {
  checkExclusivityConflict,
  inferClientCategory,
  RIGHTS_TODAY,
  type UsageRightsContract,
} from '../../lib/usageRightsTypes';

interface Props {
  project: BookingProject;
  projectEvents: BookingEvent[];
  allEvents: BookingEvent[];
  models: Model[];
  existingModelIds: string[];
  usageRights?: UsageRightsContract[];
  defaultEventId?: string;
  onAddModels: (
    modelIds: string[],
    options: { eventIds: string[]; initialStatus: ModelDayStatus },
  ) => void;
  onClose: () => void;
}

const INITIAL_STATUS_OPTIONS: Array<{ value: ModelDayStatus; label: string }> = [
  { value: 'option-1', label: 'Option 1ª' },
  { value: 'option-2', label: 'Option 2ª' },
  { value: 'option-3', label: 'Option 3ª' },
  { value: 'confirmed', label: 'Confirmed Job' },
  { value: 'casting', label: 'Casting' },
  { value: 'fitting', label: 'Fitting' },
  { value: 'travel', label: 'Travel' },
  { value: 'accommodation', label: 'Accommodation' },
];

export default function AddModelsToProjectModal({
  project,
  projectEvents,
  allEvents,
  models,
  existingModelIds,
  usageRights = [],
  defaultEventId,
  onAddModels,
  onClose,
}: Props) {
  const [query, setQuery] = useState('');
  const [inTownOnly, setInTownOnly] = useState(false);
  const [divisionFilter, setDivisionFilter] = useState<string>('ALL');
  const [departmentFilter, setDepartmentFilter] = useState<string>('ALL');
  const [tagFilter, setTagFilter] = useState<string>('ALL');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const activeEvents = useMemo(
    () =>
      projectEvents
        .filter((e) => !e.canceled)
        .slice()
        .sort((a, b) => a.startDate.localeCompare(b.startDate)),
    [projectEvents],
  );

  const [selectedEventIds, setSelectedEventIds] = useState<string[]>(() => {
    if (defaultEventId && activeEvents.some((e) => e.id === defaultEventId)) {
      return [defaultEventId];
    }
    if (activeEvents.length > 0) return [activeEvents[0].id];
    return [];
  });

  const [initialStatus, setInitialStatus] = useState<ModelDayStatus>(() => {
    const refEvent =
      activeEvents.find((e) => e.id === defaultEventId) ?? activeEvents[0];
    if (refEvent?.type === 'job') return 'confirmed';
    if (refEvent?.type === 'casting') return 'casting';
    return 'option-1';
  });

  const existingSet = useMemo(() => new Set(existingModelIds), [existingModelIds]);
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const otherEvents = useMemo(
    () =>
      allEvents.filter(
        (e) =>
          e.projectId !== project.id &&
          !e.canceled,
      ),
    [allEvents, project.id],
  );

  const targetDates = useMemo(() => {
    const dateSet = new Set<string>();
    const sourceEvents =
      selectedEventIds.length > 0
        ? projectEvents.filter((e) => selectedEventIds.includes(e.id))
        : activeEvents;
    for (const evt of sourceEvents) {
      for (const d of getDateRange(evt.startDate, evt.endDate)) dateSet.add(d);
    }
    return Array.from(dateSet).sort();
  }, [projectEvents, activeEvents, selectedEventIds]);

  const availableTags = useMemo(() => {
    const s = new Set<string>(ALL_TAGS);
    for (const m of models) {
      for (const t of m.tags) s.add(t);
    }
    return Array.from(s).sort();
  }, [models]);

  const inferredCategory = useMemo(
    () => inferClientCategory(`${project.client} ${project.title} ${project.category}`),
    [project.client, project.title, project.category],
  );

  const candidateModels = useMemo(() => {
    const q = query.trim().toLowerCase();
    return models
      .filter((m) => !existingSet.has(m.id))
      .filter((m) => {
        if (inTownOnly && m.status !== 'in-town') return false;
        if (divisionFilter !== 'ALL' && m.division !== divisionFilter) return false;
        if (departmentFilter !== 'ALL' && !(m.departments ?? []).includes(departmentFilter as RosterDepartment)) return false;
        if (tagFilter !== 'ALL' && !m.tags.includes(tagFilter)) return false;
        if (!q) return true;
        return (
          m.name.toLowerCase().includes(q) ||
          m.city.toLowerCase().includes(q) ||
          m.division.toLowerCase().includes(q) ||
          (m.departments ?? []).some((d) => d.toLowerCase().includes(q)) ||
          m.tags.some((t) => t.toLowerCase().includes(q))
        );
      })
      .map((model) => {
        const conflictDays: Array<{ date: string; labels: string[] }> = [];
        for (const d of targetDates) {
          const entries = getModelDayEntries(otherEvents, model.id, d, true).filter(
            isConflictingEntry,
          );
          if (entries.length > 0) {
            conflictDays.push({
              date: d,
              labels: entries.map(
                (en) => `${en.event.title} (${DAY_STATUS_LABELS[en.status]})`,
              ),
            });
          }
        }
        const targetDateForRights = targetDates[0] ?? RIGHTS_TODAY;
        const exclusivityConflict = checkExclusivityConflict({
          model,
          clientName: project.client,
          explicitCategory: inferredCategory,
          contracts: usageRights,
          targetDate: targetDateForRights,
        });
        return {
          model,
          conflictDays,
          exclusivityConflict,
        };
      })
      .sort((a, b) => {
        const scoreA = (a.exclusivityConflict ? 2 : 0) + (a.conflictDays.length > 0 ? 1 : 0);
        const scoreB = (b.exclusivityConflict ? 2 : 0) + (b.conflictDays.length > 0 ? 1 : 0);
        if (scoreA !== scoreB) return scoreA - scoreB;
        return a.model.name.localeCompare(b.model.name);
      });
  }, [
    models,
    existingSet,
    inTownOnly,
    divisionFilter,
    departmentFilter,
    tagFilter,
    query,
    targetDates,
    otherEvents,
    project.client,
    inferredCategory,
    usageRights,
  ]);

  const toggleModel = (modelId: string) => {
    setSelectedIds((prev) =>
      prev.includes(modelId) ? prev.filter((id) => id !== modelId) : [...prev, modelId],
    );
  };

  const toggleEventTarget = (eventId: string) => {
    setSelectedEventIds((prev) =>
      prev.includes(eventId) ? prev.filter((id) => id !== eventId) : [...prev, eventId],
    );
  };

  const selectAllFreeVisible = () => {
    const freeIds = candidateModels
      .filter((c) => c.conflictDays.length === 0 && !c.exclusivityConflict)
      .map((c) => c.model.id);
    setSelectedIds((prev) => Array.from(new Set([...prev, ...freeIds])));
  };

  const resetFilters = () => {
    setQuery('');
    setInTownOnly(false);
    setDivisionFilter('ALL');
    setDepartmentFilter('ALL');
    setTagFilter('ALL');
  };

  const hasActiveFilters =
    query.trim() !== '' || inTownOnly || divisionFilter !== 'ALL' || departmentFilter !== 'ALL' || tagFilter !== 'ALL';

  const selectedWithWarnings = useMemo(() => {
    let calCount = 0;
    let exclCount = 0;
    for (const c of candidateModels) {
      if (!selectedSet.has(c.model.id)) continue;
      if (c.conflictDays.length > 0) calCount += 1;
      if (c.exclusivityConflict) exclCount += 1;
    }
    return { calCount, exclCount };
  }, [candidateModels, selectedSet]);

  const handleConfirm = () => {
    if (selectedIds.length === 0) return;
    onAddModels(selectedIds, {
      eventIds: selectedEventIds,
      initialStatus,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[85] flex items-center justify-center p-3 sm:p-5">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-[1px]" onClick={onClose} />
      <div className="relative w-full max-w-4xl max-h-[90vh] bg-white rounded-2xl shadow-2xl border border-[#E5E5E5] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E5E5E5] flex items-start justify-between gap-3 shrink-0 bg-[#FAFAF9]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#111111] text-white text-[10px] font-bold uppercase tracking-wider">
                <UserPlus className="w-3 h-3" /> Roster Progetto
              </span>
              <span className="text-[11.5px] font-semibold text-[#6B6B6B] whitespace-normal break-words">
                {project.client} — {project.title}
              </span>
            </div>
            <h3 className="text-[16px] font-semibold text-[#111111] tracking-tight">
              Aggiungi Modelle al Progetto
            </h3>
            {targetDates.length > 0 ? (
              <p className="text-[11.5px] text-[#8A8A8A] mt-0.5 flex items-center gap-1.5 flex-wrap">
                <Calendar className="w-3.5 h-3.5" />
                Controllo disponibilità su {targetDates.length}{' '}
                {targetDates.length === 1 ? 'giorno' : 'giorni'} (
                {(() => {
                  const s = formatShortDay(targetDates[0]);
                  const e = formatShortDay(targetDates[targetDates.length - 1]);
                  return targetDates.length === 1
                    ? `${s.day} ${s.month}`
                    : `${s.day} ${s.month} → ${e.day} ${e.month}`;
                })()}
                )
              </p>
            ) : (
              <p className="text-[11.5px] text-[#8A8A8A] mt-0.5">
                Nessun evento ancora creato: le modelle saranno aggiunte direttamente al roster del progetto.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[#E5E5E5]/60 text-[#6B6B6B]"
            aria-label="Chiudi"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filters & Search Bar */}
        <div className="px-6 py-3.5 border-b border-[#E5E5E5] bg-white space-y-3 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cerca per nome, città, tag…"
                className="w-full pl-9 pr-3 py-2 text-[12.5px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none focus:bg-white focus:border-[#111111]"
              />
            </div>

            <button
              type="button"
              onClick={() => setInTownOnly((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-[12px] font-semibold border transition-colors ${
                inTownOnly
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-[#F8F8F7] text-[#111111] border-[#E5E5E5] hover:border-[#111111]'
              }`}
            >
              <MapPin className="w-3.5 h-3.5" /> In Town
            </button>

            <select
              value={divisionFilter}
              onChange={(e) => setDivisionFilter(e.target.value)}
              className="px-3 py-2 text-[12px] font-medium bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
              aria-label="Filtra per board"
            >
              <option value="ALL">Tutte le board</option>
              {BOARDS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>

            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="px-3 py-2 text-[12px] font-medium bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
              aria-label="Filtra per dipartimento"
            >
              <option value="ALL">Tutti i dipartimenti</option>
              {ROSTER_DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <select
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
              className="px-3 py-2 text-[12px] font-medium bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
              aria-label="Filtra per tag"
            >
              <option value="ALL">Tutti i tag</option>
              {availableTags.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="px-2.5 py-2 text-[11.5px] font-medium text-[#6B6B6B] hover:text-[#111111]"
              >
                Reset
              </button>
            )}
          </div>

          {/* Target event(s) & initial status row */}
          {activeEvents.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F0F0EE]">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A] mr-1">
                  Assegna a:
                </span>
                {activeEvents.map((evt) => {
                  const active = selectedEventIds.includes(evt.id);
                  return (
                    <button
                      key={evt.id}
                      type="button"
                      onClick={() => toggleEventTarget(evt.id)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
                        active
                          ? 'bg-[#111111] text-white border-[#111111]'
                          : 'bg-[#F8F8F7] text-[#6B6B6B] border-[#E5E5E5] hover:border-[#111111]'
                      }`}
                    >
                      {active && <Check className="w-3 h-3" />}
                      {evt.title}
                      <span className={active ? 'text-white/60' : 'text-[#8A8A8A]'}>
                        · {EVENT_TYPE_LABELS[evt.type]}
                      </span>
                    </button>
                  );
                })}
              </div>

              {selectedEventIds.length > 0 && (
                <div className="flex items-center gap-1.5">
                  <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A]">
                    Stato:
                  </span>
                  <select
                    value={initialStatus}
                    onChange={(e) => setInitialStatus(e.target.value as ModelDayStatus)}
                    className="px-2.5 py-1 text-[11.5px] font-semibold bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
                  >
                    {INITIAL_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sub-toolbar */}
        <div className="px-6 py-2 border-b border-[#EFEFED] bg-[#FAFAF9] flex items-center justify-between text-[11.5px] shrink-0">
          <span className="text-[#6B6B6B]">
            <strong className="text-[#111111]">{candidateModels.length}</strong> modell
            {candidateModels.length === 1 ? 'a' : 'e'} non ancora nel progetto
            {existingModelIds.length > 0 && (
              <span className="text-[#8A8A8A]">
                {' '}
                · {existingModelIds.length} già inclus{existingModelIds.length === 1 ? 'a' : 'e'}
              </span>
            )}
          </span>
          {candidateModels.some(
            (c) => c.conflictDays.length === 0 && !c.exclusivityConflict,
          ) && (
            <button
              type="button"
              onClick={selectAllFreeVisible}
              className="font-semibold text-[#111111] hover:underline"
            >
              Seleziona tutte le libere
            </button>
          )}
        </div>

        {/* Candidate Roster List */}
        <div className="flex-1 overflow-y-auto p-5">
          {candidateModels.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-[13.5px] font-semibold text-[#111111]">
                {models.every((m) => existingSet.has(m.id))
                  ? 'Tutte le modelle del roster sono già presenti nel progetto.'
                  : 'Nessuna modella corrisponde ai filtri selezionati.'}
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-[12px] font-semibold text-[#111111] underline"
                >
                  Azzera filtri
                </button>
              )}
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-2.5">
              {candidateModels.map(({ model, conflictDays, exclusivityConflict }) => {
                const isSelected = selectedSet.has(model.id);
                const hasAnyConflict = conflictDays.length > 0 || Boolean(exclusivityConflict);
                return (
                  <button
                    key={model.id}
                    type="button"
                    onClick={() => toggleModel(model.id)}
                    className={`group flex items-start gap-3 p-3 rounded-xl border text-left transition-all ${
                      isSelected
                        ? 'bg-[#111111] text-white border-[#111111] shadow-sm'
                        : exclusivityConflict
                          ? 'bg-red-50/40 border-red-200 hover:border-red-400'
                          : conflictDays.length > 0
                            ? 'bg-amber-50/40 border-amber-200 hover:border-amber-400'
                            : 'bg-white border-[#E5E5E5] hover:border-[#111111]'
                    }`}
                  >
                    <img
                      src={model.cover}
                      alt={model.name}
                      className="w-12 h-16 rounded-lg object-cover shrink-0 border border-black/5"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold whitespace-normal break-words leading-snug">{model.name}</p>
                          <p
                            className={`text-[11px] whitespace-normal break-words leading-snug ${
                              isSelected ? 'text-white/70' : 'text-[#8A8A8A]'
                            }`}
                          >
                            {model.division} · {model.heightCm} cm · {model.city}
                          </p>
                        </div>
                        <span
                          className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border transition-colors ${
                            isSelected
                              ? 'bg-white text-[#111111] border-white'
                              : 'border-[#D4D4D4] bg-white'
                          }`}
                        >
                          {isSelected && <Check className="w-3 h-3" />}
                        </span>
                      </div>

                      {/* Badges */}
                      <div className="flex flex-wrap gap-1">
                        {model.status === 'in-town' && (
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold uppercase ${
                              isSelected
                                ? 'bg-emerald-500/25 text-emerald-200'
                                : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            }`}
                          >
                            In Town
                          </span>
                        )}
                        {!hasAnyConflict && targetDates.length > 0 && (
                          <span
                            className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9.5px] font-bold ${
                              isSelected
                                ? 'bg-white/15 text-emerald-200'
                                : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            }`}
                          >
                            <CheckCircle2 className="w-2.5 h-2.5" /> Libera
                          </span>
                        )}
                        {conflictDays.length > 0 && (
                          <span
                            title={conflictDays
                              .map((cd) => `${cd.date}: ${cd.labels.join(', ')}`)
                              .join('\n')}
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9.5px] font-bold ${
                              isSelected
                                ? 'bg-amber-500/30 text-amber-200'
                                : 'bg-amber-100 text-amber-900 border border-amber-200'
                            }`}
                          >
                            <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
                            Conflitto altro progetto ({conflictDays.length}{' '}
                            {conflictDays.length === 1 ? 'g' : 'gg'})
                          </span>
                        )}
                        {exclusivityConflict && (
                          <span
                            title={exclusivityConflict.message}
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9.5px] font-bold ${
                              isSelected
                                ? 'bg-red-500/30 text-red-200'
                                : 'bg-red-100 text-red-800 border border-red-200'
                            }`}
                          >
                            <ShieldAlert className="w-2.5 h-2.5 shrink-0" />
                            Esclusiva {exclusivityConflict.conflictingClient}
                          </span>
                        )}
                      </div>

                      {exclusivityConflict && (
                        <p
                          className={`text-[10px] leading-snug whitespace-normal break-words ${
                            isSelected ? 'text-red-200' : 'text-red-700'
                          }`}
                        >
                          {exclusivityConflict.message}
                        </p>
                      )}
                      {!exclusivityConflict && conflictDays.length > 0 && (
                        <p
                          className={`text-[10px] leading-snug whitespace-normal break-words ${
                            isSelected ? 'text-amber-200' : 'text-amber-800'
                          }`}
                        >
                          {conflictDays[0].date.slice(8)}/{conflictDays[0].date.slice(5, 7)}:{' '}
                          {conflictDays[0].labels[0]}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[#E5E5E5] bg-[#FAFAF9] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-[12px] text-[#6B6B6B]">
            <strong className="text-[#111111]">{selectedIds.length}</strong> modell
            {selectedIds.length === 1 ? 'a' : 'e'} selezionat
            {selectedIds.length === 1 ? 'a' : 'e'}
            {(selectedWithWarnings.calCount > 0 || selectedWithWarnings.exclCount > 0) && (
              <span className="ml-2 text-amber-800 font-medium">
                (
                {[
                  selectedWithWarnings.calCount > 0
                    ? `${selectedWithWarnings.calCount} con altro evento in data (salvataggio consentito)`
                    : '',
                  selectedWithWarnings.exclCount > 0
                    ? `${selectedWithWarnings.exclCount} con conflitto esclusiva`
                    : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
                )
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#E5E5E5] bg-white text-[12.5px] font-semibold text-[#6B6B6B] hover:text-[#111111]"
            >
              Annulla
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={selectedIds.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#111111] text-white text-[12.5px] font-semibold hover:bg-[#2A2A2A] disabled:opacity-40 transition-colors"
            >
              <UserPlus className="w-4 h-4" />
              Aggiungi al Progetto
              {selectedIds.length > 0 ? ` (${selectedIds.length})` : ''}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

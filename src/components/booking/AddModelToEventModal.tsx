import { useMemo, useState } from 'react';
import { AlertTriangle, Check, Plus, Search, UserPlus, Users, X } from 'lucide-react';
import type { Model } from '../../lib/types';
import {
  EVENT_TYPE_COLORS,
  EVENT_TYPE_LABELS,
  defaultDayStatusForType,
  getDateRange,
  type BookingEvent,
  type BookingProject,
  type ModelDayStatus,
} from '../../lib/bookingTypes';
import { getModelDayEntries, isConflictingEntry } from '../../lib/bookingAi';

interface Props {
  project: BookingProject;
  event: BookingEvent;
  projectEvents: BookingEvent[];
  allEvents: BookingEvent[];
  allProjects?: BookingProject[];
  models: Model[];
  projectModelIds: string[];
  onAddModelToEvent: (modelId: string, initialStatus: ModelDayStatus, alsoAddToProject: boolean) => void;
  onRemoveModelFromEvent: (modelId: string) => void;
  onClose: () => void;
}

export default function AddModelToEventModal({
  project,
  event,
  projectEvents,
  allEvents,
  allProjects = [],
  models,
  projectModelIds,
  onAddModelToEvent,
  onRemoveModelFromEvent,
  onClose,
}: Props) {
  const [query, setQuery] = useState('');
  const [initialStatus, setInitialStatus] = useState<ModelDayStatus>(() =>
    defaultDayStatusForType(event.type),
  );

  const dates = useMemo(
    () => getDateRange(event.startDate, event.endDate),
    [event.startDate, event.endDate],
  );
  const projectMap = useMemo(
    () => new Map(allProjects.map((p) => [p.id, p])),
    [allProjects],
  );

  const assignedSet = useMemo(
    () => new Set(event.assignments.map((a) => a.modelId)),
    [event.assignments],
  );
  const projectModelSet = useMemo(() => new Set(projectModelIds), [projectModelIds]);

  const otherProjectEvents = useMemo(
    () =>
      allEvents.filter(
        (e) =>
          e.projectId !== project.id &&
          !e.canceled,
      ),
    [allEvents, project.id],
  );

  const getSameProjectEventLabels = (modelId: string): Array<{ id: string; label: string; type: BookingEvent['type'] }> => {
    const out: Array<{ id: string; label: string; type: BookingEvent['type'] }> = [];
    for (const pe of projectEvents) {
      if (pe.id === event.id || pe.canceled) continue;
      if (pe.assignments.some((a) => a.modelId === modelId)) {
        out.push({ id: pe.id, label: EVENT_TYPE_LABELS[pe.type], type: pe.type });
      }
    }
    return out;
  };

  const getOtherProjectWorkConflictNote = (modelId: string): string | null => {
    for (const d of dates) {
      const entries = getModelDayEntries(otherProjectEvents, modelId, d, true).filter(isConflictingEntry);
      const hit = entries[0];
      if (hit) {
        const proj = projectMap.get(hit.event.projectId);
        const projName = proj?.title ?? proj?.client ?? hit.event.title;
        return `Conflitto con ${EVENT_TYPE_LABELS[hit.event.type]} del progetto "${projName}" (${d.slice(8)}/${d.slice(5, 7)})`;
      }
    }
    return null;
  };

  const q = query.trim().toLowerCase();
  const matchesQuery = (m: Model) => {
    if (!q) return true;
    return (
      m.name.toLowerCase().includes(q) ||
      m.city.toLowerCase().includes(q) ||
      m.division.toLowerCase().includes(q) ||
      m.tags.some((t) => t.toLowerCase().includes(q))
    );
  };

  const projectGroup = useMemo(
    () =>
      models
        .filter((m) => projectModelSet.has(m.id) && matchesQuery(m))
        .sort((a, b) => Number(assignedSet.has(a.id)) - Number(assignedSet.has(b.id)) || a.name.localeCompare(b.name)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [models, projectModelSet, assignedSet, q],
  );

  const generalRosterGroup = useMemo(
    () =>
      models
        .filter((m) => !projectModelSet.has(m.id) && matchesQuery(m))
        .sort((a, b) => a.name.localeCompare(b.name)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [models, projectModelSet, q],
  );

  const statusChoices: Array<{ value: ModelDayStatus; label: string }> = [
    { value: defaultDayStatusForType(event.type), label: event.type === 'job' ? 'Confirmed' : EVENT_TYPE_LABELS[event.type] },
    ...(event.type === 'option'
      ? [
          { value: 'option-2' as ModelDayStatus, label: 'Option 2ª' },
          { value: 'option-3' as ModelDayStatus, label: 'Option 3ª' },
        ]
      : []),
  ];

  const renderRow = (m: Model, isInProject: boolean) => {
    const isAdded = assignedSet.has(m.id);
    const sameProjectTags = isInProject ? getSameProjectEventLabels(m.id) : [];
    const otherJobNote = getOtherProjectWorkConflictNote(m.id);

    return (
      <div
        key={m.id}
        className={`flex items-center gap-3 p-2.5 rounded-xl border transition-colors ${
          isAdded
            ? 'bg-[#F8F8F7] border-[#111111]/30'
            : 'bg-white border-[#E5E5E5] hover:border-[#111111]'
        }`}
      >
        <img src={m.cover} alt={m.name} className="w-9 h-12 rounded-md object-cover shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <p className="text-[12.5px] font-semibold text-[#111111] whitespace-normal break-words leading-snug">{m.name}</p>
            <span className="text-[10px] text-[#8A8A8A]">
              {m.division} · {m.heightCm} cm
            </span>
          </div>
          {sameProjectTags.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1">
              {sameProjectTags.map((t) => (
                <span
                  key={t.id}
                  className={`px-1.5 py-0.5 rounded border text-[9px] font-semibold ${EVENT_TYPE_COLORS[t.type].bg} ${EVENT_TYPE_COLORS[t.type].border} ${EVENT_TYPE_COLORS[t.type].text}`}
                >
                  Già su {t.label}
                </span>
              ))}
            </div>
          )}
          {otherJobNote && (
            <p className="text-[10px] text-amber-800 flex items-start gap-1 mt-1 leading-tight">
              <AlertTriangle className="w-2.5 h-2.5 text-amber-600 shrink-0 mt-0.5" />
              <span className="whitespace-normal break-words">{otherJobNote}</span>
            </p>
          )}
        </div>
        {isAdded ? (
          <button
            type="button"
            onClick={() => onRemoveModelFromEvent(m.id)}
            className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#111111] text-white text-[11px] font-semibold hover:bg-red-600 transition-colors"
            title="Rimuovi da questo evento"
          >
            <Check className="w-3 h-3" /> Nell&apos;evento
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onAddModelToEvent(m.id, initialStatus, !isInProject)}
            className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#111111] bg-white text-[#111111] text-[11px] font-semibold hover:bg-[#111111] hover:text-white transition-colors"
          >
            <Plus className="w-3 h-3" /> Aggiungi
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-[85] flex items-center justify-center p-3 sm:p-5">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-[1px]" onClick={onClose} />
      <div className="relative w-full max-w-2xl max-h-[88vh] bg-white rounded-2xl shadow-2xl border border-[#E5E5E5] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E5E5E5] flex items-start justify-between gap-3 shrink-0 bg-[#FAFAF9]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span
                className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${EVENT_TYPE_COLORS[event.type].bg} ${EVENT_TYPE_COLORS[event.type].border} ${EVENT_TYPE_COLORS[event.type].text}`}
              >
                {EVENT_TYPE_LABELS[event.type]}
              </span>
              <span className="text-[11px] text-[#6B6B6B] whitespace-normal break-words leading-snug">
                {project.client} — {event.title}
              </span>
            </div>
            <h3 className="text-[15.5px] font-semibold text-[#111111]">
              Aggiungi Modella all&apos;Evento
            </h3>
            <p className="text-[11px] text-[#8A8A8A] mt-0.5">
              {event.startDate}{event.endDate !== event.startDate ? ` → ${event.endDate}` : ''} · {event.assignments.length} assegnat{event.assignments.length === 1 ? 'a' : 'e'} a questo evento
            </p>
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

        {/* Search & optional status */}
        <div className="px-6 py-3 border-b border-[#E5E5E5] bg-white flex flex-wrap items-center gap-2 shrink-0">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cerca modella per nome, città, tag…"
              className="w-full pl-9 pr-3 py-2 text-[12.5px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none focus:bg-white focus:border-[#111111]"
            />
          </div>
          {statusChoices.length > 1 && (
            <div className="flex items-center gap-1.5">
              <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A]">Stato:</span>
              <select
                value={initialStatus}
                onChange={(e) => setInitialStatus(e.target.value as ModelDayStatus)}
                className="px-2.5 py-2 text-[12px] font-semibold bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
              >
                {statusChoices.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Two groups body */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-5">
          {/* Group 1: Already in Project */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#111111] flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" /> Modelle già nel Progetto (Scelta Rapida 1-Click)
              </p>
              <span className="text-[10.5px] text-[#8A8A8A] tabular-nums">{projectGroup.length}</span>
            </div>
            {projectGroup.length === 0 ? (
              <p className="text-[12px] text-[#8A8A8A] bg-[#FAFAF9] border border-dashed border-[#D4D4D4] rounded-xl p-3.5 text-center">
                {projectModelIds.length === 0
                  ? 'Nessuna modella ancora presente nel progetto: aggiungile qui sotto dal roster generale.'
                  : 'Nessuna modella del progetto corrisponde alla ricerca.'}
              </p>
            ) : (
              <div className="space-y-1.5">
                {projectGroup.map((m) => renderRow(m, true))}
              </div>
            )}
          </div>

          {/* Group 2: General Roster */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#6B6B6B] flex items-center gap-1.5">
                <UserPlus className="w-3.5 h-3.5" /> Altre Modelle dal Roster Generale
              </p>
              <span className="text-[10.5px] text-[#8A8A8A] tabular-nums">{generalRosterGroup.length}</span>
            </div>
            <p className="text-[10.5px] text-[#8A8A8A]">
              Le modelle aggiunte da qui vengono collegate sia a questo evento sia automaticamente al roster del progetto.
            </p>
            {generalRosterGroup.length === 0 ? (
              <p className="text-[12px] text-[#8A8A8A] bg-[#FAFAF9] border border-dashed border-[#D4D4D4] rounded-xl p-3.5 text-center">
                Nessuna altra modella trovata nel roster generale.
              </p>
            ) : (
              <div className="space-y-1.5">
                {generalRosterGroup.map((m) => renderRow(m, false))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-[#E5E5E5] bg-[#FAFAF9] flex items-center justify-between gap-3 shrink-0">
          <p className="text-[11px] text-[#8A8A8A]">
            Stesso progetto: zero conflitti. Progetti diversi (inclusi Travel/Accommodation): avviso non bloccante.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A] transition-colors"
          >
            Fatto
          </button>
        </div>
      </div>
    </div>
  );
}

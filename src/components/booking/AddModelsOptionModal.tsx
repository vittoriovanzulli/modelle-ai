import { useMemo, useState } from 'react';
import { AlertTriangle, Check, Search, Trash2, X } from 'lucide-react';
import type { Model } from '../../lib/types';
import {
  DAY_STATUS_LABELS,
  DAY_STATUS_SHORT,
  defaultDayStatusForType,
  formatShortDay,
  getDateRange,
  type BookingEvent,
  type EventModelAssignment,
  type ModelDayStatus,
} from '../../lib/bookingTypes';
import { getModelDayEntries, isConflictingEntry } from '../../lib/bookingAi';

interface Props {
  event: BookingEvent;
  allEvents: BookingEvent[];
  models: Model[];
  onSaveAssignments: (assignments: EventModelAssignment[]) => void;
  onClose: () => void;
}

const OPTION_CHOICES: Array<{ status: ModelDayStatus; label: string; style: string }> = [
  { status: 'confirmed', label: 'Confirmed Job', style: 'bg-[#111111] text-white border-[#111111]' },
  { status: 'option-1', label: 'Opt 1ª', style: 'bg-amber-500 text-white border-amber-500' },
  { status: 'option-2', label: 'Opt 2ª', style: 'bg-amber-100 text-amber-900 border-amber-300' },
  { status: 'option-3', label: 'Opt 3ª', style: 'bg-orange-50 text-orange-800 border-orange-200' },
  { status: 'option-4', label: 'Opt 4ª', style: 'bg-stone-100 text-stone-700 border-stone-300' },
];

const CYCLE_ORDER: ModelDayStatus[] = ['option-1', 'option-2', 'option-3', 'option-4', 'confirmed', 'casting', 'fitting'];

function statusBadgeStyle(status: ModelDayStatus): string {
  switch (status) {
    case 'confirmed':
      return 'bg-[#111111] text-white border-[#111111]';
    case 'option-1':
      return 'bg-amber-500 text-white border-amber-500';
    case 'option-2':
      return 'bg-amber-100 text-amber-900 border-amber-300';
    case 'option-3':
      return 'bg-orange-50 text-orange-800 border-orange-200';
    case 'option-4':
      return 'bg-stone-100 text-stone-700 border-stone-300';
    case 'casting':
      return 'bg-sky-50 text-sky-800 border-sky-200';
    case 'external':
      return 'bg-violet-50 text-violet-800 border-violet-200';
    case 'travel':
      return 'bg-indigo-50 text-indigo-800 border-indigo-200';
    case 'accommodation':
      return 'bg-teal-50 text-teal-800 border-teal-200';
    case 'fitting':
      return 'bg-rose-50 text-rose-800 border-rose-200';
    case 'canceled':
      return 'bg-red-50 text-red-600 border-red-200 line-through';
  }
}

export default function AddModelsOptionModal({
  event,
  allEvents,
  models,
  onSaveAssignments,
  onClose,
}: Props) {
  const [query, setQuery] = useState('');
  const [defaultChoice, setDefaultChoice] = useState<ModelDayStatus>(() => defaultDayStatusForType(event.type));
  const [assignments, setAssignments] = useState<EventModelAssignment[]>(() =>
    event.assignments.map((a) => ({ modelId: a.modelId, dayStatuses: { ...a.dayStatuses } })),
  );

  const dates = useMemo(() => getDateRange(event.startDate, event.endDate), [event.startDate, event.endDate]);
  const otherEvents = useMemo(
    () =>
      allEvents.filter(
        (e) =>
          e.id !== event.id &&
          e.projectId !== event.projectId &&
          !e.canceled,
      ),
    [allEvents, event.id, event.projectId],
  );

  const filteredModels = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return models;
    return models.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.division.toLowerCase().includes(q) ||
        m.tags.some((t) => t.toLowerCase().includes(q)),
    );
  }, [models, query]);

  const assignedMap = useMemo(() => new Map(assignments.map((a) => [a.modelId, a])), [assignments]);

  const addModel = (modelId: string) => {
    if (assignedMap.has(modelId)) return;
    const dayStatuses: Record<string, ModelDayStatus> = {};
    for (const d of dates) dayStatuses[d] = defaultChoice;
    setAssignments((prev) => [...prev, { modelId, dayStatuses }]);
  };

  const removeModel = (modelId: string) => {
    setAssignments((prev) => prev.filter((a) => a.modelId !== modelId));
  };

  const setDayStatus = (modelId: string, date: string, status: ModelDayStatus) => {
    setAssignments((prev) =>
      prev.map((a) =>
        a.modelId === modelId
          ? { ...a, dayStatuses: { ...a.dayStatuses, [date]: status } }
          : a,
      ),
    );
  };

  const setAllDaysForModel = (modelId: string, status: ModelDayStatus) => {
    setAssignments((prev) =>
      prev.map((a) => {
        if (a.modelId !== modelId) return a;
        const next: Record<string, ModelDayStatus> = {};
        for (const d of dates) next[d] = status;
        return { ...a, dayStatuses: next };
      }),
    );
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full max-w-4xl max-h-[88vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 h-14 border-b border-[#E5E5E5] shrink-0">
          <div>
            <h3 className="text-[14px] font-semibold text-[#111111]">Add Models &amp; Option Matrix</h3>
            <p className="text-[11px] text-[#8A8A8A]">
              {event.title} · {dates.length} giorn{dates.length === 1 ? 'o' : 'i'} ({event.startDate} → {event.endDate})
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-[#F8F8F7] rounded-md" aria-label="Chiudi">
            <X className="w-4 h-4 text-[#6B6B6B]" />
          </button>
        </div>

        <div className="flex-1 overflow-hidden grid md:grid-cols-[290px_1fr]">
          {/* Left: Roster picker with live conflict checks */}
          <div className="border-r border-[#E5E5E5] flex flex-col overflow-hidden bg-[#FAFAF9]">
            <div className="p-3 border-b border-[#E5E5E5] space-y-2.5 bg-white">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cerca modella…"
                  className="w-full pl-8 pr-3 py-1.5 text-[12px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#E5E5E5]"
                />
              </div>
              <div>
                <p className="text-[9.5px] font-semibold uppercase tracking-wider text-[#8A8A8A] mb-1">
                  Stato iniziale per nuove aggiunte
                </p>
                <div className="flex flex-wrap gap-1">
                  {OPTION_CHOICES.map((c) => (
                    <button
                      key={c.status}
                      onClick={() => setDefaultChoice(c.status)}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border transition-colors ${
                        defaultChoice === c.status ? c.style : 'bg-white text-[#6B6B6B] border-[#E5E5E5]'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {filteredModels.map((m) => {
                const isAdded = assignedMap.has(m.id);
                const conflictDays = dates.filter((d) =>
                  getModelDayEntries(otherEvents, m.id, d, true).some(isConflictingEntry),
                );
                return (
                  <button
                    key={m.id}
                    onClick={() => (isAdded ? removeModel(m.id) : addModel(m.id))}
                    className={`w-full flex items-center gap-2.5 p-2 rounded-xl border text-left transition-colors ${
                      isAdded
                        ? 'bg-[#111111] border-[#111111] text-white'
                        : 'bg-white border-[#E5E5E5] hover:border-[#B0B0B0]'
                    }`}
                  >
                    <img src={m.cover} alt="" className="w-8 h-10 rounded-md object-cover shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[12px] font-semibold whitespace-normal break-words leading-snug">{m.name}</p>
                      <p className={`text-[10px] whitespace-normal break-words leading-snug ${isAdded ? 'text-white/70' : 'text-[#8A8A8A]'}`}>
                        {m.division} · {m.heightCm} cm
                      </p>
                      {conflictDays.length > 0 && (
                        <p className={`text-[9.5px] flex items-center gap-1 mt-0.5 ${isAdded ? 'text-amber-300' : 'text-amber-700'}`}>
                          <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
                          Conflitto altro progetto ({conflictDays.length}g)
                        </p>
                      )}
                    </div>
                    {isAdded && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Day x Model Option Matrix */}
          <div className="flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E5E5E5] flex items-center justify-between bg-white">
              <p className="text-[12px] font-semibold text-[#111111]">
                Matrice Giorni × Modelle ({assignments.length})
              </p>
              <span className="text-[10.5px] text-[#8A8A8A]">
                Clicca una cella per ciclare Option 1ª → 2ª → 3ª → 4ª → Confirmed
              </span>
            </div>

            <div className="flex-1 overflow-auto p-4">
              {assignments.length === 0 ? (
                <div className="h-full flex items-center justify-center text-[12.5px] text-[#8A8A8A]">
                  Seleziona una o più modelle dalla colonna di sinistra.
                </div>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr>
                      <th className="pb-2 pr-3 text-[10px] uppercase tracking-wider text-[#8A8A8A] font-semibold">Modella</th>
                      {dates.map((d) => {
                        const info = formatShortDay(d);
                        return (
                          <th key={d} className="pb-2 px-1.5 text-center text-[10px] text-[#8A8A8A] font-semibold min-w-[74px]">
                            <div className="uppercase">{info.weekday}</div>
                            <div className="text-[12px] text-[#111111]">{info.day} {info.month}</div>
                          </th>
                        );
                      })}
                      <th className="pb-2 pl-2 text-[10px] uppercase tracking-wider text-[#8A8A8A] font-semibold">Rapido</th>
                      <th className="pb-2 w-8" />
                    </tr>
                  </thead>
                  <tbody>
                    {assignments.map((a) => {
                      const model = models.find((m) => m.id === a.modelId);
                      if (!model) return null;
                      return (
                        <tr key={a.modelId} className="border-t border-[#E5E5E5]">
                          <td className="py-2.5 pr-3">
                            <div className="flex items-center gap-2">
                              <img src={model.cover} alt="" className="w-7 h-9 rounded object-cover shrink-0" />
                              <div className="min-w-0">
                                <p className="text-[12px] font-semibold text-[#111111] whitespace-normal break-words leading-snug">{model.name}</p>
                                <p className="text-[10px] text-[#8A8A8A]">{model.city}</p>
                              </div>
                            </div>
                          </td>
                          {dates.map((d) => {
                            const status = a.dayStatuses[d] ?? defaultChoice;
                            const otherCount = getModelDayEntries(otherEvents, a.modelId, d, true).filter(
                              isConflictingEntry,
                            ).length;
                            const cycle = () => {
                              const idx = CYCLE_ORDER.indexOf(status);
                              const next = CYCLE_ORDER[(idx + 1) % CYCLE_ORDER.length];
                              setDayStatus(a.modelId, d, next);
                            };
                            return (
                              <td key={d} className="py-2.5 px-1 text-center">
                                <button
                                  onClick={cycle}
                                  title={`${DAY_STATUS_LABELS[status]}${otherCount ? ` · Conflitto: ${otherCount} evento/i su altro progetto (salvataggio consentito)` : ''}`}
                                  className={`relative w-full py-1.5 px-1 rounded-lg border text-[10.5px] font-bold transition-colors ${statusBadgeStyle(status)}`}
                                >
                                  {DAY_STATUS_SHORT[status]}
                                  {otherCount > 0 && (
                                    <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-500 border border-white" />
                                  )}
                                </button>
                              </td>
                            );
                          })}
                          <td className="py-2.5 pl-2">
                            <div className="flex gap-1">
                              {(['option-1', 'confirmed'] as ModelDayStatus[]).map((st) => (
                                <button
                                  key={st}
                                  onClick={() => setAllDaysForModel(a.modelId, st)}
                                  className="px-1.5 py-1 rounded border border-[#E5E5E5] text-[9.5px] font-semibold text-[#6B6B6B] hover:border-[#111111] hover:text-[#111111]"
                                  title={`Imposta tutti i giorni: ${DAY_STATUS_LABELS[st]}`}
                                >
                                  {st === 'confirmed' ? 'All J' : 'All 1ª'}
                                </button>
                              ))}
                            </div>
                          </td>
                          <td className="py-2.5 pl-1">
                            <button
                              onClick={() => removeModel(a.modelId)}
                              aria-label={`Rimuovi ${model.name}`}
                              className="p-1 text-[#B0B0B0] hover:text-red-600 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-[#E5E5E5] flex items-center justify-between shrink-0 bg-white">
          <p className="text-[11px] text-[#8A8A8A]">
            <span className="inline-block w-2 h-2 rounded-full bg-amber-500 mr-1.5" />
            Stesso progetto: zero conflitti. Progetti diversi (inclusi Travel/Accommodation): avviso non bloccante.
          </p>
          <div className="flex gap-2">
            <button onClick={onClose} className="px-4 py-2 text-[12.5px] text-[#6B6B6B] hover:text-[#111111]">
              Annulla
            </button>
            <button
              onClick={() => {
                onSaveAssignments(assignments);
                onClose();
              }}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111111] text-white text-[12.5px] font-semibold hover:bg-[#2A2A2A] transition-colors"
            >
              <Check className="w-3.5 h-3.5" /> Salva assegnazioni
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

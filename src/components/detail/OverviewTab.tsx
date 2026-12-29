import { useMemo, useRef, useState } from 'react';
import {
  Check, ChevronLeft, ChevronRight, Send, Sparkles, Plus, Lock, Globe, Pencil, Trash2, X, CalendarDays,
} from 'lucide-react';
import {
  EVENT_META,
  type CalendarEvent, type EventType, type TodoTask,
} from '../../lib/modelDetail';
import type { ChecklistItemDef } from '../../lib/managementTypes';
import type { BookingEvent, BookingProject, ModelDayStatus } from '../../lib/bookingTypes';
import { DAY_STATUS_LABELS, getDateRange, getEventFieldLabels, getTodayIso } from '../../lib/bookingTypes';
import type { Model } from '../../lib/types';
import { useI18n } from '../../lib/i18n';

const MONTHS_IT = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DOW_IT = ['L', 'M', 'M', 'G', 'V', 'S', 'D'];
const DOW_EN = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

const FILTERS: { id: EventType | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'job', label: 'Job' },
  { id: 'option', label: 'Option' },
  { id: 'casting', label: 'Casting' },
  { id: 'external', label: 'Direct Job' },
  { id: 'travel', label: 'Travel' },
  { id: 'accommodation', label: 'Accommodation' },
  { id: 'fitting', label: 'Fitting' },
  { id: 'booked-out', label: 'Booked Out' },
];

function iso(d: Date) {
  return d.toISOString().slice(0, 10);
}

function mapBookingTypeToCalendarType(type: BookingEvent['type']): EventType {
  if (type === 'job') return 'job';
  if (type === 'option') return 'option';
  if (type === 'casting') return 'casting';
  if (type === 'travel') return 'travel';
  if (type === 'accommodation') return 'accommodation';
  if (type === 'fitting') return 'fitting';
  return 'external';
}

function mapDayStatusToCalendarType(status: ModelDayStatus, fallbackType: BookingEvent['type']): EventType {
  if (status === 'confirmed') return 'job';
  if (status.startsWith('option-')) return 'option';
  if (status === 'casting') return 'casting';
  if (status === 'travel') return 'travel';
  if (status === 'accommodation') return 'accommodation';
  if (status === 'fitting') return 'fitting';
  if (status === 'external') return 'external';
  return mapBookingTypeToCalendarType(fallbackType);
}

const DOT_COLOR: Record<EventType, string> = {
  job: 'bg-emerald-500',
  option: 'bg-amber-500',
  casting: 'bg-sky-500',
  external: 'bg-violet-500',
  travel: 'bg-indigo-500',
  accommodation: 'bg-teal-500',
  fitting: 'bg-rose-500',
  'booked-out': 'bg-red-500',
};

interface Props {
  model: Model;
  bookingEvents?: BookingEvent[];
  bookingProjects?: BookingProject[];
  checklistItems: ChecklistItemDef[];
  checklistState: Record<string, boolean>;
  onToggleChecklistItem: (itemId: string) => void;
  onAddChecklistItem: (label: string, urgent: boolean) => void;
  onDeleteChecklistItem: (itemId: string) => void;
  todos: TodoTask[];
  onToggleTodo: (todoId: string) => void;
  onAddTodo: (task: Omit<TodoTask, 'id'>) => void;
  onDeleteTodo: (todoId: string) => void;
  onUpdateTodo?: (todoId: string, patch: Partial<Omit<TodoTask, 'id'>>) => void;
}

export default function OverviewTab({
  model,
  bookingEvents = [],
  bookingProjects = [],
  checklistItems,
  checklistState,
  onToggleChecklistItem,
  onAddChecklistItem,
  onDeleteChecklistItem,
  todos,
  onToggleTodo,
  onAddTodo,
  onDeleteTodo,
  onUpdateTodo,
}: Props) {
  const { lang, locale, tr } = useI18n();
  const months = lang === 'en' ? MONTHS_EN : MONTHS_IT;
  const dow = lang === 'en' ? DOW_EN : DOW_IT;
  const events = useMemo<CalendarEvent[]>(() => {
    const projectMap = new Map(bookingProjects.map((p) => [p.id, p]));
    const items: CalendarEvent[] = [];
    for (const ev of bookingEvents) {
      if (ev.canceled) continue;
      const assignment = ev.assignments.find((a) => a.modelId === model.id);
      if (!assignment) continue;
      const proj = projectMap.get(ev.projectId);
      const dates = getDateRange(ev.startDate, ev.endDate);
      for (const date of dates) {
        const dayStatus = assignment.dayStatuses[date];
        if (!dayStatus || dayStatus === 'canceled') continue;
        const optionRank: 1 | 2 | 3 | 4 | undefined =
          dayStatus === 'option-1'
            ? 1
            : dayStatus === 'option-2'
              ? 2
              : dayStatus === 'option-3'
                ? 3
                : dayStatus === 'option-4'
                  ? 4
                  : undefined;
        items.push({
          id: `${ev.id}-${date}`,
          date,
          type: mapDayStatusToCalendarType(dayStatus, ev.type),
          title: ev.title,
          client: proj?.client || '—',
          project: proj?.title || '—',
          city: ev.location || '—',
          startTime: ev.startTime || undefined,
          endTime: ev.endTime || undefined,
          statusLabel: DAY_STATUS_LABELS[dayStatus],
          optionRank,
          notes: ev.notes || undefined,
        });
      }
    }
    return items.sort((a, b) => a.date.localeCompare(b.date) || (a.startTime ?? '').localeCompare(b.startTime ?? ''));
  }, [model.id, bookingEvents, bookingProjects]);

  const todoInputRef = useRef<HTMLInputElement>(null);
  const [month, setMonth] = useState(0); // offset from current month
  const [selectedDay, setSelectedDay] = useState<string>(() => getTodayIso());
  const [filter, setFilter] = useState<EventType | 'all'>('all');
  const [openEvent, setOpenEvent] = useState<CalendarEvent | null>(null);
  const [newCheckLabel, setNewCheckLabel] = useState('');
  const [newCheckUrgent, setNewCheckUrgent] = useState(false);
  const [newTodo, setNewTodo] = useState('');
  const [todoVisibility, setTodoVisibility] = useState<'personal' | 'team'>('team');
  const [editingTodoId, setEditingTodoId] = useState<string | null>(null);
  const [editTodoDraft, setEditTodoDraft] = useState<{ label: string; dueDate: string; visibility: 'personal' | 'team' }>({
    label: '',
    dueDate: iso(new Date()),
    visibility: 'team',
  });
  const [agendaSent, setAgendaSent] = useState(false);

  const base = new Date();
  const viewDate = new Date(base.getFullYear(), base.getMonth() + month, 1);
  const firstDow = (viewDate.getDay() + 6) % 7;
  const daysInMonth = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 0).getDate();

  const cells: (string | null)[] = [
    ...Array(firstDow).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => iso(new Date(viewDate.getFullYear(), viewDate.getMonth(), i + 1))),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const filteredEvents = events.filter((e) => (filter === 'all' ? true : e.type === filter));
  const visibleEvents = filteredEvents.filter((e) => e.date === selectedDay);

  const dayEvents = (d: string) => filteredEvents.filter((e) => e.date === d);
  const hasEvent = (d: string) => dayEvents(d).length > 0;

  const handleAddCheck = () => {
    const clean = newCheckLabel.trim();
    if (!clean) return;
    onAddChecklistItem(clean, newCheckUrgent);
    setNewCheckLabel('');
    setNewCheckUrgent(false);
  };

  const handleAddTodo = () => {
    const clean = newTodo.trim();
    if (!clean) return;
    onAddTodo({
      label: clean,
      dueDate: iso(new Date()),
      visibility: todoVisibility,
      done: false,
    });
    setNewTodo('');
  };

  const doneCount = checklistItems.filter((c) => Boolean(checklistState[c.id])).length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_276px] gap-5">
      <div className="space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={`px-2.5 py-1 rounded-full text-[10.5px] font-semibold border transition-colors ${
                filter === f.id
                  ? 'bg-[#111111] text-white border-[#111111]'
                  : 'bg-white text-[#6B6B6B] border-[#E5E5E5] hover:border-[#B0B0B0]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="rounded-xl border border-[#E5E5E5] bg-white p-4">
          <div className="flex items-center justify-between mb-3">
            <button onClick={() => setMonth((m) => m - 1)} className="p-1.5 hover:bg-[#F8F8F7] rounded-md" aria-label="Mese precedente">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <p className="text-[13px] font-semibold text-[#111111]">
              {months[viewDate.getMonth()]} {viewDate.getFullYear()}
            </p>
            <button onClick={() => setMonth((m) => m + 1)} className="p-1.5 hover:bg-[#F8F8F7] rounded-md" aria-label={tr('Mese successivo', 'Next month')}>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1 items-stretch">
            {dow.map((d, i) => (
              <div key={i} className="text-center text-[10px] font-semibold text-[#B0B0B0] py-1">{d}</div>
            ))}
            {cells.map((d, i) => {
              if (!d) return <div key={i} className="min-h-[58px]" />;
              const dayNum = parseInt(d.slice(-2), 10);
              const sel = d === selectedDay;
              const evsForDay = dayEvents(d);
              return (
                <div
                  key={i}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedDay(d)}
                  onKeyDown={(ev) => {
                    if (ev.key === 'Enter' || ev.key === ' ') {
                      ev.preventDefault();
                      setSelectedDay(d);
                    }
                  }}
                  className={`min-h-[58px] p-1 rounded-lg border text-left transition-colors cursor-pointer flex flex-col gap-1 ${
                    sel
                      ? 'bg-[#111111] text-white border-[#111111]'
                      : evsForDay.length > 0
                        ? 'bg-[#FAFAF9] text-[#111111] border-[#E5E5E5] hover:border-[#B0B0B0]'
                        : 'bg-white text-[#6B6B6B] border-transparent hover:bg-[#FAFAF9]'
                  }`}
                >
                  <span className={`text-[10.5px] font-semibold leading-none px-0.5 tabular-nums ${sel ? 'text-white' : 'text-[#6B6B6B]'}`}>
                    {dayNum}
                  </span>
                  {evsForDay.length > 0 && (
                    <div className="flex flex-col gap-0.5 w-full">
                      {evsForDay.map((ev) => {
                        const meta = EVENT_META[ev.type];
                        return (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={(clickEvent) => {
                              clickEvent.stopPropagation();
                              setSelectedDay(d);
                              setOpenEvent(ev);
                            }}
                            title={`${ev.title}${ev.startTime ? ` · ${ev.startTime}` : ''}`}
                            className={`w-full text-left px-1 py-0.5 rounded border text-[9px] font-semibold leading-tight flex items-start gap-1 hover:opacity-90 ${meta.chip}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full shrink-0 mt-0.5 ${DOT_COLOR[ev.type]}`} />
                            <span className="whitespace-normal break-words tabular-nums">
                              {ev.startTime ? `${ev.startTime} ` : ''}{meta.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => { setAgendaSent(true); setTimeout(() => setAgendaSent(false), 2000); }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5E5E5] text-[12px] font-medium text-[#111111] hover:bg-[#F8F8F7] transition-colors"
          >
            <Send className="w-3.5 h-3.5" /> {agendaSent ? tr('Agenda inviata alla modella', 'Schedule sent to model') : tr('Invia Agenda', 'Send Schedule')}
          </button>
          <button className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A] transition-colors">
            <Sparkles className="w-3.5 h-3.5" /> {tr('Vedi Casting Compatibili', 'Compatible Castings')}
          </button>
        </div>

        <div className="space-y-2">
          {visibleEvents.length === 0 && (
            <div className="py-6 px-4 text-center rounded-xl border border-dashed border-[#D4D4D4] bg-[#FAFAF9]">
              <CalendarDays className="w-5 h-5 text-[#B0B0B0] mx-auto mb-1.5" />
              <p className="text-[12.5px] font-medium text-[#111111]">
                {tr('Nessun evento in calendario per questo giorno', 'No calendar events for this day')}
              </p>
              <p className="text-[11px] text-[#8A8A8A] mt-0.5">
                {events.length === 0
                  ? tr('Le opzioni, i casting e i job assegnati dal modulo Booking appariranno qui.', 'Options, castings, and jobs assigned from Booking will appear here.')
                  : tr('Prova a selezionare un’altra data o rimuovere i filtri attivi.', 'Try selecting another date or clearing active filters.')}
              </p>
            </div>
          )}
          {visibleEvents.map((e) => {
            const meta = EVENT_META[e.type];
            const evtLabels = getEventFieldLabels(e.type);
            return (
              <button
                key={e.id}
                onClick={() => setOpenEvent(e)}
                className="w-full flex items-center gap-3 px-3.5 py-3 rounded-lg border border-[#E5E5E5] bg-white hover:shadow-sm transition-shadow text-left"
              >
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border shrink-0 ${meta.chip}`}>
                  {e.statusLabel || meta.label}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-[12.5px] font-semibold text-[#111111] whitespace-normal break-words leading-snug">{e.title}</p>
                  <p className="text-[11px] text-[#8A8A8A] whitespace-normal break-words leading-snug">
                    {e.client} · {e.city}{e.startTime ? ` · ${evtLabels.timeRangeSummary(e.startTime, e.endTime ?? '')}` : ''}
                  </p>
                </div>
                {e.optionRank && (
                  <span className="text-[10.5px] font-bold text-amber-600 shrink-0">{e.optionRank}ª</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-4">
        <div className="rounded-xl border border-[#E5E5E5] bg-white p-4">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8A8A]">{tr('Checklist Onboarding', 'Onboarding Checklist')}</h4>
            <span className="text-[10.5px] font-semibold text-[#111111] tabular-nums">
              {doneCount}/{checklistItems.length}
            </span>
          </div>
          <div className="space-y-1.5 mb-3">
            {checklistItems.length === 0 && (
              <p className="text-[11.5px] text-[#8A8A8A]">{tr('Nessuna voce checklist configurata.', 'No checklist items configured.')}</p>
            )}
            {checklistItems.map((c) => {
              const done = Boolean(checklistState[c.id]);
              return (
                <div
                  key={c.id}
                  className={`group flex items-center gap-2 rounded-lg px-2 py-1.5 transition-colors border ${
                    done
                      ? 'bg-emerald-50/70 border-emerald-200/80'
                      : 'bg-transparent border-transparent hover:bg-[#FAFAF9]'
                  }`}
                >
                  <label className="flex items-center gap-2 cursor-pointer flex-1 min-w-0">
                    <input
                      type="checkbox"
                      checked={done}
                      onChange={() => onToggleChecklistItem(c.id)}
                      className={`w-3.5 h-3.5 shrink-0 ${done ? 'accent-emerald-600' : 'accent-[#111111]'}`}
                    />
                    <span className={`text-[12px] flex-1 whitespace-normal break-words leading-snug ${done ? 'text-emerald-950 font-medium' : 'text-[#111111]'}`}>
                      {c.label}
                    </span>
                    {done && (
                      <span
                        title="Completata"
                        className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 border border-emerald-200 shrink-0"
                      >
                        <Check className="w-2.5 h-2.5 stroke-[2.75]" />
                      </span>
                    )}
                    {c.urgent && !done && (
                      <span className="px-1.5 py-0.5 rounded bg-red-50 text-red-600 text-[9px] font-bold tracking-wide shrink-0">
                        {tr('URGENTE', 'URGENT')}
                      </span>
                    )}
                    {!c.urgent && c.required && !done && (
                      <span className="px-1.5 py-0.5 rounded bg-[#F8F8F7] text-[#8A8A8A] text-[9px] font-bold tracking-wide shrink-0">
                        {tr('OBBL.', 'REQ.')}
                      </span>
                    )}
                  </label>
                  <button
                    onClick={() => onDeleteChecklistItem(c.id)}
                    className="p-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shrink-0"
                    aria-label={`${tr('Elimina', 'Delete')} ${c.label}`}
                    title={tr('Rimuovi voce dalla checklist', 'Remove item from checklist')}
                  >
                    <Trash2 className="w-3 h-3 text-[#B0B0B0] hover:text-red-500" />
                  </button>
                </div>
              );
            })}
          </div>
          <div className="space-y-1.5 pt-2 border-t border-[#F2F2F0]">
            <div className="flex gap-1.5">
              <input
                value={newCheckLabel}
                onChange={(e) => setNewCheckLabel(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddCheck()}
                placeholder={tr('Nuova voce checklist…', 'New checklist item…')}
                className="flex-1 min-w-0 px-2.5 py-1.5 text-[12px] bg-[#F8F8F7] border border-transparent rounded-md outline-none focus:border-[#E5E5E5]"
              />
              <button
                onClick={handleAddCheck}
                className="p-1.5 rounded-md bg-[#111111] text-white hover:bg-[#2A2A2A] transition-colors shrink-0"
                aria-label={tr('Aggiungi voce checklist', 'Add checklist item')}
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            <label className="flex items-center gap-1.5 text-[10.5px] text-[#6B6B6B] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={newCheckUrgent}
                onChange={(e) => setNewCheckUrgent(e.target.checked)}
                className="w-3 h-3 accent-red-600"
              />
              {tr('Segna come urgente', 'Mark as urgent')}
            </label>
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E5E5] bg-white p-4">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8A8A]">{tr('To-Do Booker', 'Booker To-Do')}</h4>
            <div className="flex rounded-md border border-[#E5E5E5] overflow-hidden">
              {(['personal', 'team'] as const).map((v) => (
                <button
                  key={v}
                  onClick={() => setTodoVisibility(v)}
                  className={`flex items-center gap-1 px-2 py-1 text-[10px] font-medium transition-colors ${
                    todoVisibility === v ? 'bg-[#111111] text-white' : 'text-[#6B6B6B] hover:bg-[#F8F8F7]'
                  }`}
                >
                  {v === 'team' ? <Globe className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                  {v === 'team' ? 'Team' : tr('Personale', 'Personal')}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5 mb-3">
            {todos.length === 0 && (
              <div className="py-4 px-3 rounded-lg border border-dashed border-[#D4D4D4] bg-[#FAFAF9] text-center space-y-1.5">
                <p className="text-[11.5px] font-medium text-[#111111]">{tr('Nessun reminder attivo', 'No active reminders')}</p>
                <button
                  type="button"
                  onClick={() => todoInputRef.current?.focus()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-[#E5E5E5] text-[10.5px] font-semibold text-[#111111] hover:border-[#111111] transition-colors"
                >
                  <Plus className="w-3 h-3" /> {tr('Aggiungi Reminder', 'Add Reminder')}
                </button>
              </div>
            )}
            {todos.map((t) =>
              editingTodoId === t.id ? (
                <div key={t.id} className="space-y-1.5 p-2 rounded-lg border border-[#111111]/30 bg-[#FAFAF9]">
                  <input
                    value={editTodoDraft.label}
                    onChange={(e) => setEditTodoDraft((d) => ({ ...d, label: e.target.value }))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && editTodoDraft.label.trim()) {
                        onUpdateTodo?.(t.id, {
                          label: editTodoDraft.label.trim(),
                          dueDate: editTodoDraft.dueDate || t.dueDate,
                          visibility: editTodoDraft.visibility,
                        });
                        setEditingTodoId(null);
                      }
                      if (e.key === 'Escape') setEditingTodoId(null);
                    }}
                    autoFocus
                    className="w-full px-2 py-1 text-[12px] bg-white border border-[#E5E5E5] rounded-md outline-none focus:border-[#111111]"
                  />
                  <div className="flex flex-wrap items-center gap-1.5">
                    <input
                      type="date"
                      value={editTodoDraft.dueDate}
                      onChange={(e) => setEditTodoDraft((d) => ({ ...d, dueDate: e.target.value }))}
                      className="px-2 py-0.5 text-[11px] bg-white border border-[#E5E5E5] rounded-md outline-none"
                    />
                    <select
                      value={editTodoDraft.visibility}
                      onChange={(e) => setEditTodoDraft((d) => ({ ...d, visibility: e.target.value as 'personal' | 'team' }))}
                      className="px-2 py-0.5 text-[11px] bg-white border border-[#E5E5E5] rounded-md outline-none"
                    >
                      <option value="team">Team</option>
                      <option value="personal">Personale</option>
                    </select>
                    <div className="ml-auto flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          if (!editTodoDraft.label.trim()) return;
                          onUpdateTodo?.(t.id, {
                            label: editTodoDraft.label.trim(),
                            dueDate: editTodoDraft.dueDate || t.dueDate,
                            visibility: editTodoDraft.visibility,
                          });
                          setEditingTodoId(null);
                        }}
                        className="p-1 rounded bg-[#111111] text-white"
                        aria-label="Salva task"
                      >
                        <Check className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingTodoId(null)}
                        className="p-1 rounded border border-[#E5E5E5] bg-white text-[#6B6B6B]"
                        aria-label="Annulla modifica"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div key={t.id} className="group flex items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={t.done}
                    onChange={() => onToggleTodo(t.id)}
                    className="w-3.5 h-3.5 mt-0.5 accent-[#111111] shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className={`text-[12px] leading-snug ${t.done ? 'text-[#B0B0B0] line-through' : 'text-[#111111]'}`}>
                      {t.label}
                    </p>
                    <p className="text-[10px] text-[#B0B0B0]">
                      {new Date(t.dueDate).toLocaleDateString('it-IT')} · {t.visibility === 'team' ? 'Team' : 'Personale'}
                    </p>
                  </div>
                  <div className="flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shrink-0">
                    {onUpdateTodo && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTodoId(t.id);
                          setEditTodoDraft({
                            label: t.label,
                            dueDate: t.dueDate.slice(0, 10),
                            visibility: t.visibility,
                          });
                        }}
                        className="p-1"
                        aria-label="Modifica task"
                      >
                        <Pencil className="w-3 h-3 text-[#8A8A8A] hover:text-[#111111]" />
                      </button>
                    )}
                    <button
                      onClick={() => onDeleteTodo(t.id)}
                      className="p-1"
                      aria-label="Elimina task"
                    >
                      <Trash2 className="w-3 h-3 text-[#B0B0B0] hover:text-red-500" />
                    </button>
                  </div>
                </div>
              ),
            )}
          </div>
          <div className="flex gap-1.5">
            <input
              ref={todoInputRef}
              value={newTodo}
              onChange={(e) => setNewTodo(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddTodo()}
              placeholder="Nuova task…"
              className="flex-1 min-w-0 px-2.5 py-1.5 text-[12px] bg-[#F8F8F7] border border-transparent rounded-md outline-none focus:border-[#E5E5E5]"
            />
            <button
              onClick={handleAddTodo}
              className="p-1.5 rounded-md bg-[#111111] text-white hover:bg-[#2A2A2A] transition-colors shrink-0"
              aria-label="Aggiungi task"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {openEvent && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpenEvent(null)} />
          <div className="relative w-full max-w-sm bg-white rounded-2xl shadow-2xl p-6">
            <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold border mb-3 ${EVENT_META[openEvent.type].chip}`}>
              {EVENT_META[openEvent.type].label}
            </span>
            <h3 className="text-[15px] font-semibold text-[#111111]">{openEvent.title}</h3>
            <div className="mt-3 space-y-1.5 text-[12.5px] text-[#111111]">
              {(() => {
                const evtLabels = getEventFieldLabels(openEvent.type);
                return (
                  <>
                    <p><span className="text-[#8A8A8A]">{tr('Cliente', 'Client')}:</span> {openEvent.client}</p>
                    <p><span className="text-[#8A8A8A]">{tr('Progetto', 'Project')}:</span> {openEvent.project}</p>
                    <p><span className="text-[#8A8A8A]">{evtLabels.locationShort}:</span> {openEvent.city}</p>
                    <p><span className="text-[#8A8A8A]">{tr('Data', 'Date')}:</span> {new Date(`${openEvent.date}T12:00:00`).toLocaleDateString(locale)}</p>
                    {openEvent.startTime && (
                      <p>
                        <span className="text-[#8A8A8A]">{evtLabels.startTimeShort} / {evtLabels.endTimeShort}:</span>{' '}
                        {openEvent.startTime}{openEvent.endTime ? ` – ${openEvent.endTime}` : ''}
                      </p>
                    )}
                    {openEvent.statusLabel && (
                      <p><span className="text-[#8A8A8A]">{tr('Stato', 'Status')}:</span> {openEvent.statusLabel}</p>
                    )}
                    {openEvent.notes && <p className="text-[12px] text-[#6B6B6B] pt-1">{openEvent.notes}</p>}
                  </>
                );
              })()}
            </div>
            {openEvent.options && (
              <div className="mt-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8A8A] mb-2">{tr('Modelli opzionati', 'Optioned models')}</p>
                <div className="space-y-1.5">
                  {openEvent.options.map((o) => (
                    <p key={o} className="text-[12px] text-[#111111] px-3 py-2 rounded-lg bg-[#F8F8F7]">{o}</p>
                  ))}
                </div>
              </div>
            )}
            <button
              onClick={() => setOpenEvent(null)}
              className="mt-5 w-full py-2 bg-[#111111] text-white text-[12.5px] font-semibold rounded-lg hover:bg-[#2A2A2A] transition-colors"
            >
              {tr('Chiudi', 'Close')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

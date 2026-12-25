import { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Euro,
  Globe2,
  MapPin,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import { addDays, formatShortDay, type BookingEvent } from '../../lib/bookingTypes';
import {
  ALL_DURATIONS,
  ALL_OPTION_TYPES,
  ALL_TERRITORIES,
  ALL_USAGE_CHANNELS,
  CASTING_ROOM_ANCHOR_DATE,
  OPTION_TYPE_LABELS,
  getAnonymizedDayAvailability,
  type AnonymizedDayAvailability,
  type ClientOptionType,
  type ClientRequest,
} from '../../lib/clientRequestsTypes';
import type { Model } from '../../lib/types';

interface Props {
  pkgId: string;
  pkgTitle: string;
  projectId?: string;
  client: string;
  recipientName: string;
  recipientEmail: string;
  selectedModels: Model[];
  bookingEvents: BookingEvent[];
  onSubmit: (request: ClientRequest) => void;
  onClose: () => void;
}

function aggregateDayStatus(
  models: Model[],
  dateIso: string,
  events: BookingEvent[],
): AnonymizedDayAvailability {
  let hasOption = false;
  for (const m of models) {
    const st = getAnonymizedDayAvailability(m.id, dateIso, events);
    if (st === 'unavailable') return 'unavailable';
    if (st === 'optioned') hasOption = true;
  }
  return hasOption ? 'optioned' : 'available';
}

const STATUS_META: Record<
  AnonymizedDayAvailability,
  { label: string; dot: string; cell: string; cellSelected: string }
> = {
  available: {
    label: 'Disponibile',
    dot: 'bg-emerald-500',
    cell: 'bg-emerald-50/70 border-emerald-200 text-emerald-900 hover:border-emerald-500',
    cellSelected: 'bg-emerald-600 border-emerald-700 text-white shadow-sm',
  },
  optioned: {
    label: 'Opzionata',
    dot: 'bg-amber-500',
    cell: 'bg-amber-50/80 border-amber-200 text-amber-900 hover:border-amber-500',
    cellSelected: 'bg-amber-500 border-amber-600 text-white shadow-sm',
  },
  unavailable: {
    label: 'Non disponibile',
    dot: 'bg-red-500',
    cell: 'bg-red-50/80 border-red-200 text-red-900 hover:border-red-400',
    cellSelected: 'bg-red-600 border-red-700 text-white shadow-sm',
  },
};

export default function ClientBookingRequestDrawer({
  pkgId,
  pkgTitle,
  projectId,
  client,
  recipientName,
  recipientEmail,
  selectedModels,
  bookingEvents,
  onSubmit,
  onClose,
}: Props) {
  const calendarDays = useMemo(
    () => Array.from({ length: 14 }, (_, i) => addDays(CASTING_ROOM_ANCHOR_DATE, i)),
    [],
  );

  const [selectedDates, setSelectedDates] = useState<string[]>([
    addDays(CASTING_ROOM_ANCHOR_DATE, 2),
  ]);
  const [optionType, setOptionType] = useState<ClientOptionType>('1st Option');
  const [offeredFeeRaw, setOfferedFeeRaw] = useState('');
  const [selectedChannels, setSelectedChannels] = useState<string[]>(['Social/Web']);
  const [customUsageText, setCustomUsageText] = useState('');
  const [duration, setDuration] = useState('6 mesi');
  const [territory, setTerritory] = useState('Italia');
  const [location, setLocation] = useState('Milano — Da confermare');
  const [notes, setNotes] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const toggleDate = (iso: string) => {
    setSelectedDates((prev) =>
      prev.includes(iso) ? prev.filter((d) => d !== iso) : [...prev, iso].sort(),
    );
  };

  const toggleChannel = (ch: string) => {
    setSelectedChannels((prev) =>
      prev.includes(ch) ? prev.filter((c) => c !== ch) : [...prev, ch],
    );
  };

  const hasUnavailableSelected = selectedDates.some(
    (d) => aggregateDayStatus(selectedModels, d, bookingEvents) === 'unavailable',
  );

  const parsedFee = (() => {
    const cleaned = offeredFeeRaw.replace(/[^\d.,]/g, '').replace(',', '.');
    const n = Number(cleaned);
    return Number.isFinite(n) && n > 0 ? Math.round(n) : undefined;
  })();

  const handleSubmit = () => {
    if (!selectedDates.length || !selectedModels.length) return;
    const req: ClientRequest = {
      id: `creq-${Date.now()}`,
      pkgId,
      pkgTitle,
      projectId,
      client,
      recipientName,
      recipientEmail,
      kind: 'booking_option',
      optionType,
      modelIds: selectedModels.map((m) => m.id),
      dates: [...selectedDates].sort(),
      location: location.trim() || 'Da definire',
      offeredFeeEur: parsedFee,
      requestedChannels: selectedChannels.length ? selectedChannels : undefined,
      requestedUsageText: customUsageText.trim() || undefined,
      requestedDuration: duration.trim() || undefined,
      requestedTerritory: territory.trim() || undefined,
      notes: notes.trim(),
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    onSubmit(req);
    setSubmitted(true);
  };

  return (
    <div className="fixed inset-0 z-[95] flex justify-end bg-black/55 backdrop-blur-sm">
      <div className="w-full h-full md:max-w-lg bg-white shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-[#E5E5E5] flex items-center justify-between shrink-0">
          <div className="min-w-0 pr-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8A8A8A]">
              Request Option / Book
            </p>
            <h2 className="text-[16.5px] font-semibold text-[#111111] tracking-tight truncate">
              {selectedModels.length === 1
                ? `Richiesta per ${selectedModels[0].name}`
                : `Richiesta Shortlist (${selectedModels.length})`}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-[#F8F8F7] text-[#6B6B6B] shrink-0"
            aria-label="Chiudi drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {submitted ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3 className="text-[18px] font-semibold text-[#111111]">
              Richiesta inviata al Booker!
            </h3>
            <p className="text-[13px] text-[#6B6B6B] max-w-sm leading-relaxed">
              La tua richiesta <strong>{OPTION_TYPE_LABELS[optionType]}</strong> per{' '}
              <strong>
                {selectedDates.length} {selectedDates.length === 1 ? 'giorno' : 'giorni'}
              </strong>{' '}
              {parsedFee ? (
                <>
                  con budget indicato di <strong>€{parsedFee.toLocaleString('it-IT')}</strong>{' '}
                </>
              ) : null}
              è stata registrata nella <strong>Client Requests Inbox</strong> dell’agenzia.
            </p>
            <button
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl bg-[#111111] text-white text-[12.5px] font-semibold hover:bg-[#2A2A2A]"
            >
              Torna alla Casting Room
            </button>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
              {/* Selected Talents strip */}
              <div className="flex flex-wrap gap-2">
                {selectedModels.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center gap-2 pr-3 pl-1 py-1 rounded-full bg-[#F8F8F7] border border-[#E5E5E5]"
                  >
                    <img
                      src={m.cover}
                      alt={m.name}
                      className="w-6 h-6 rounded-full object-cover"
                    />
                    <span className="text-[11.5px] font-semibold text-[#111111]">{m.name}</span>
                  </div>
                ))}
              </div>

              {/* 1. Request Type */}
              <div className="space-y-2">
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#8A8A8A]">
                  1. Tipologia richiesta
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {ALL_OPTION_TYPES.map((type) => (
                    <button
                      key={type}
                      onClick={() => setOptionType(type)}
                      className={`px-3 py-2.5 rounded-xl border text-[12px] font-semibold text-left transition-colors ${
                        optionType === type
                          ? 'bg-[#111111] border-[#111111] text-white'
                          : 'bg-white border-[#E5E5E5] text-[#111111] hover:border-[#111111]'
                      }`}
                    >
                      {OPTION_TYPE_LABELS[type]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Traffic-light Anonymized Mini-Calendar */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#8A8A8A] flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" /> Date richieste (prossimi 14 gg)
                  </label>
                  <span className="text-[10px] text-[#8A8A8A] flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3 text-emerald-600" /> Privacy protetta
                  </span>
                </div>

                {/* Legend */}
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#6B6B6B]">
                  {(['available', 'optioned', 'unavailable'] as AnonymizedDayAvailability[]).map(
                    (st) => (
                      <span key={st} className="flex items-center gap-1.5">
                        <span className={`w-2 h-2 rounded-full ${STATUS_META[st].dot}`} />
                        {STATUS_META[st].label}
                      </span>
                    ),
                  )}
                </div>

                <div className="grid grid-cols-7 gap-1.5">
                  {calendarDays.map((iso) => {
                    const info = formatShortDay(iso);
                    const status = aggregateDayStatus(selectedModels, iso, bookingEvents);
                    const active = selectedDates.includes(iso);
                    const meta = STATUS_META[status];
                    return (
                      <button
                        key={iso}
                        onClick={() => toggleDate(iso)}
                        title={`${iso} — ${meta.label}`}
                        className={`flex flex-col items-center justify-center py-2 px-1 rounded-xl border text-center transition-all ${
                          active ? meta.cellSelected : meta.cell
                        }`}
                      >
                        <span
                          className={`text-[9px] uppercase font-semibold ${
                            active ? 'text-white/80' : 'opacity-70'
                          }`}
                        >
                          {info.weekday}
                        </span>
                        <span className="text-[13px] font-bold leading-tight mt-0.5">
                          {info.day}
                        </span>
                        <span
                          className={`text-[8.5px] uppercase ${
                            active ? 'text-white/80' : 'opacity-65'
                          }`}
                        >
                          {info.month}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {hasUnavailableSelected && (
                  <p className="text-[11px] text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    Alcune date selezionate risultano già occupate: la richiesta verrà comunque inviata al booker per verificare una lista d’attesa o un orario alternativo.
                  </p>
                )}
              </div>

              {/* 2. Offered Fee / Budget */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#8A8A8A] flex items-center gap-1.5">
                  <Euro className="w-3.5 h-3.5" /> 2. Fee / Budget offerto dal cliente (€)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[13px] font-semibold text-[#8A8A8A]">
                    €
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="50"
                    inputMode="numeric"
                    value={offeredFeeRaw}
                    onChange={(e) => setOfferedFeeRaw(e.target.value)}
                    placeholder="Es. 4500 (opzionale)"
                    className="w-full pl-8 pr-3.5 py-2.5 text-[13px] font-medium bg-[#F8F8F7] border border-[#E5E5E5] rounded-xl outline-none focus:bg-white focus:border-[#111111]"
                  />
                </div>
                <p className="text-[11px] text-[#8A8A8A]">
                  Indica il budget proposto per questo progetto. Verrà confermato e gestito direttamente dall’agenzia.
                </p>
              </div>

              {/* 3. Requested Usage, Territory & Duration */}
              <div className="rounded-xl border border-[#E5E5E5] bg-[#FAFAF9] p-4 space-y-3.5">
                <div className="flex items-center gap-1.5">
                  <Globe2 className="w-3.5 h-3.5 text-[#111111]" />
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#111111]">
                    3. Utilizzi, Territorio e Durata previsti
                  </p>
                </div>

                {/* Channels */}
                <div className="space-y-1.5">
                  <p className="text-[10.5px] font-semibold text-[#6B6B6B]">Canali richiesti</p>
                  <div className="flex flex-wrap gap-1.5">
                    {ALL_USAGE_CHANNELS.map((ch) => {
                      const active = selectedChannels.includes(ch);
                      return (
                        <button
                          key={ch}
                          onClick={() => toggleChannel(ch)}
                          className={`px-2.5 py-1.5 rounded-lg border text-[11.5px] font-semibold transition-colors ${
                            active
                              ? 'bg-[#111111] border-[#111111] text-white'
                              : 'bg-white border-[#E5E5E5] text-[#6B6B6B] hover:border-[#111111] hover:text-[#111111]'
                          }`}
                        >
                          {ch}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    value={customUsageText}
                    onChange={(e) => setCustomUsageText(e.target.value)}
                    placeholder="Altri dettagli utilizzo (es. punto vendita, PR, paid social…)"
                    className="w-full px-3 py-2 text-[12px] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
                  />
                </div>

                {/* Duration & Territory */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <p className="text-[10.5px] font-semibold text-[#6B6B6B]">Durata prevista</p>
                    <div className="flex flex-wrap gap-1">
                      {ALL_DURATIONS.map((d) => (
                        <button
                          key={d}
                          onClick={() => setDuration(d)}
                          className={`px-2 py-1 rounded-md border text-[11px] font-semibold transition-colors ${
                            duration === d
                              ? 'bg-[#111111] border-[#111111] text-white'
                              : 'bg-white border-[#E5E5E5] text-[#6B6B6B] hover:border-[#111111]'
                          }`}
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-[10.5px] font-semibold text-[#6B6B6B]">Territorio</p>
                    <div className="flex flex-wrap gap-1">
                      {ALL_TERRITORIES.map((t) => (
                        <button
                          key={t}
                          onClick={() => setTerritory(t)}
                          className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold transition-colors ${
                            territory === t
                              ? 'bg-[#111111] border-[#111111] text-white'
                              : 'bg-white border-[#E5E5E5] text-[#6B6B6B] hover:border-[#111111]'
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Location */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#8A8A8A] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" /> Città / Location
                </label>
                <input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Es. Milano — Studio Via Tortona"
                  className="w-full px-3.5 py-2.5 text-[13px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-xl outline-none focus:bg-white focus:border-[#111111]"
                />
              </div>

              {/* Client Notes */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#8A8A8A]">
                  Note / Brief per il Booker
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={3}
                  placeholder="Dettagli call time, fitting, mood, esclusiva richiesta o esigenze particolari…"
                  className="w-full px-3.5 py-2.5 text-[13px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-xl outline-none focus:bg-white focus:border-[#111111] resize-none"
                />
              </div>
            </div>

            {/* Footer */}
            <div className="px-5 sm:px-6 py-4 border-t border-[#E5E5E5] bg-[#FAFAF9] shrink-0 space-y-2 pb-safe">
              <div className="flex items-center justify-between text-[11.5px] text-[#6B6B6B] gap-2">
                <span className="truncate">
                  {selectedDates.length === 0
                    ? 'Nessuna data'
                    : `${selectedDates.length} ${selectedDates.length === 1 ? 'giorno' : 'giorni'} (${selectedDates[0]}${selectedDates.length > 1 ? ` → ${selectedDates[selectedDates.length - 1]}` : ''})`}
                </span>
                <strong className="text-[#111111] whitespace-nowrap">
                  {parsedFee ? `Budget: €${parsedFee.toLocaleString('it-IT')}` : 'Budget da definire'}
                </strong>
              </div>
              <button
                onClick={handleSubmit}
                disabled={selectedDates.length === 0}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-[#111111] text-white text-[13px] font-semibold hover:bg-[#2A2A2A] disabled:opacity-40 transition-colors"
              >
                <Send className="w-4 h-4" />
                Invia Richiesta {OPTION_TYPE_LABELS[optionType]}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

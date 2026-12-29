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
import { useI18n, translateCountry, translatePackageAvailability } from '../../lib/i18n';

interface Props {
  pkgId: string;
  pkgTitle: string;
  projectId?: string;
  client: string;
  recipientName: string;
  recipientEmail: string;
  selectedModels: Model[];
  bookingEvents: BookingEvent[];
  defaultDates?: string[];
  excludeProjectId?: string;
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
  bookingEvents: rawBookingEvents,
  defaultDates,
  excludeProjectId,
  onSubmit,
  onClose,
}: Props) {
  const { lang, locale, tr } = useI18n();
  const statusLabel = (st: AnonymizedDayAvailability) =>
    translatePackageAvailability(st === 'unavailable' ? 'booked' : st, lang);
  const optionTypeLabel = (type: ClientOptionType) => {
    if (lang === 'en') return type;
    return OPTION_TYPE_LABELS[type];
  };
  const durationLabel = (d: string) => {
    if (lang === 'it') return d;
    return d
      .replace('mesi', 'months')
      .replace('mese', 'month')
      .replace('anno', 'year')
      .replace('anni', 'years')
      .replace('Illimitata', 'Unlimited');
  };
  const bookingEvents = useMemo(
    () =>
      excludeProjectId
        ? rawBookingEvents.filter((ev) => ev.projectId !== excludeProjectId)
        : rawBookingEvents,
    [rawBookingEvents, excludeProjectId],
  );

  const calendarDays = useMemo(() => {
    const base = Array.from({ length: 14 }, (_, i) => addDays(CASTING_ROOM_ANCHOR_DATE, i));
    if (!defaultDates || defaultDates.length === 0) return base;
    return Array.from(new Set([...base, ...defaultDates])).sort();
  }, [defaultDates]);

  const [selectedDates, setSelectedDates] = useState<string[]>(() =>
    defaultDates && defaultDates.length > 0
      ? [...defaultDates].sort()
      : [addDays(CASTING_ROOM_ANCHOR_DATE, 2)],
  );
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
            <h2 className="text-[16.5px] font-semibold text-[#111111] tracking-tight whitespace-normal break-words leading-snug">
              {selectedModels.length === 1
                ? `${tr('Richiesta per', 'Request for')} ${selectedModels[0].name}`
                : `${tr('Richiesta Shortlist', 'Shortlist Request')} (${selectedModels.length})`}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-[#F8F8F7] text-[#6B6B6B] shrink-0"
            aria-label={tr('Chiudi drawer', 'Close drawer')}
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
              {tr('Richiesta inviata al Booker!', 'Request sent to the Booker!')}
            </h3>
            <p className="text-[13px] text-[#6B6B6B] max-w-sm leading-relaxed">
              {lang === 'en' ? (
                <>
                  Your <strong>{optionTypeLabel(optionType)}</strong> request for{' '}
                  <strong>
                    {selectedDates.length} {selectedDates.length === 1 ? 'day' : 'days'}
                  </strong>{' '}
                  {parsedFee ? (
                    <>
                      with an indicated budget of <strong>€{parsedFee.toLocaleString(locale)}</strong>{' '}
                    </>
                  ) : null}
                  has been logged in the agency’s <strong>Client Requests Inbox</strong>.
                </>
              ) : (
                <>
                  La tua richiesta <strong>{optionTypeLabel(optionType)}</strong> per{' '}
                  <strong>
                    {selectedDates.length} {selectedDates.length === 1 ? 'giorno' : 'giorni'}
                  </strong>{' '}
                  {parsedFee ? (
                    <>
                      con budget indicato di <strong>€{parsedFee.toLocaleString(locale)}</strong>{' '}
                    </>
                  ) : null}
                  è stata registrata nella <strong>Client Requests Inbox</strong> dell’agenzia.
                </>
              )}
            </p>
            <button
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl bg-[#111111] text-white text-[12.5px] font-semibold hover:bg-[#2A2A2A]"
            >
              {tr('Torna alla Casting Room', 'Back to Casting Room')}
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
                  {tr('1. Tipologia richiesta', '1. Request type')}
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
                      {optionTypeLabel(type)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Traffic-light Anonymized Mini-Calendar */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#8A8A8A] flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" /> {tr('Date richieste (prossimi 14 gg)', 'Requested dates (next 14 days)')}
                  </label>
                  <span className="text-[10px] text-[#8A8A8A] flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3 text-emerald-600" /> {tr('Privacy protetta', 'Privacy protected')}
                  </span>
                </div>

                {/* Legend */}
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#6B6B6B]">
                  {(['available', 'optioned', 'unavailable'] as AnonymizedDayAvailability[]).map(
                    (st) => (
                      <span key={st} className="flex items-center gap-1.5">
                        <span className={`w-2 h-2 rounded-full ${STATUS_META[st].dot}`} />
                        {statusLabel(st)}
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
                        title={`${iso} — ${statusLabel(status)}`}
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
                    {tr(
                      'Alcune date selezionate risultano già occupate: la richiesta verrà comunque inviata al booker per verificare una lista d’attesa o un orario alternativo.',
                      'Some selected dates are already booked: your request will still be sent to the booker to check for waitlist options or alternative times.',
                    )}
                  </p>
                )}
              </div>

              {/* 2. Offered Fee / Budget */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#8A8A8A] flex items-center gap-1.5">
                  <Euro className="w-3.5 h-3.5" /> {tr('2. Fee / Budget offerto dal cliente (€)', '2. Client Fee / Budget (€)')}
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
                    placeholder={tr('Es. 4500 (opzionale)', 'e.g. 4500 (optional)')}
                    className="w-full pl-8 pr-3.5 py-2.5 text-[13px] font-medium bg-[#F8F8F7] border border-[#E5E5E5] rounded-xl outline-none focus:bg-white focus:border-[#111111]"
                  />
                </div>
                <p className="text-[11px] text-[#8A8A8A]">
                  {tr(
                    'Indica il budget proposto per questo progetto. Verrà confermato e gestito direttamente dall’agenzia.',
                    'Indicate the proposed budget for this project. It will be confirmed directly by the agency.',
                  )}
                </p>
              </div>

              {/* 3. Requested Usage, Territory & Duration */}
              <div className="rounded-xl border border-[#E5E5E5] bg-[#FAFAF9] p-4 space-y-3.5">
                <div className="flex items-center gap-1.5">
                  <Globe2 className="w-3.5 h-3.5 text-[#111111]" />
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#111111]">
                    {tr('3. Utilizzi, Territorio e Durata previsti', '3. Expected Usage, Territory & Duration')}
                  </p>
                </div>

                {/* Channels */}
                <div className="space-y-1.5">
                  <p className="text-[10.5px] font-semibold text-[#6B6B6B]">
                    {tr('Canali richiesti', 'Requested channels')}
                  </p>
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
                    placeholder={tr(
                      'Altri dettagli utilizzo (es. punto vendita, PR, paid social…)',
                      'Additional usage details (e.g. in-store, PR, paid social…)',
                    )}
                    className="w-full px-3 py-2 text-[12px] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
                  />
                </div>

                {/* Duration & Territory */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <p className="text-[10.5px] font-semibold text-[#6B6B6B]">
                      {tr('Durata prevista', 'Expected duration')}
                    </p>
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
                          {durationLabel(d)}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-[10.5px] font-semibold text-[#6B6B6B]">
                      {tr('Territorio', 'Territory')}
                    </p>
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
                          {translateCountry(t, lang)}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Location */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#8A8A8A] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" /> {tr('Città / Location', 'City / Location')}
                </label>
                <input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder={tr('Es. Milano — Studio Via Tortona', 'e.g. Milan — Via Tortona Studio')}
                  className="w-full px-3.5 py-2.5 text-[13px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-xl outline-none focus:bg-white focus:border-[#111111]"
                />
              </div>

              {/* Client Notes */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#8A8A8A]">
                  {tr('Note / Brief per il Booker', 'Notes / Brief for Booker')}
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={3}
                  placeholder={tr(
                    'Dettagli call time, fitting, mood, esclusiva richiesta o esigenze particolari…',
                    'Call time, fitting, mood, exclusivity requirements or special notes…',
                  )}
                  className="w-full px-3.5 py-2.5 text-[13px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-xl outline-none focus:bg-white focus:border-[#111111] resize-none"
                />
              </div>
            </div>

            {/* Footer */}
            <div className="px-5 sm:px-6 py-4 border-t border-[#E5E5E5] bg-[#FAFAF9] shrink-0 space-y-2 pb-safe">
              <div className="flex items-center justify-between text-[11.5px] text-[#6B6B6B] gap-2">
                <span className="whitespace-normal break-words">
                  {selectedDates.length === 0
                    ? tr('Nessuna data', 'No dates selected')
                    : `${selectedDates.length} ${selectedDates.length === 1 ? tr('giorno', 'day') : tr('giorni', 'days')} (${selectedDates[0]}${selectedDates.length > 1 ? ` → ${selectedDates[selectedDates.length - 1]}` : ''})`}
                </span>
                <strong className="text-[#111111] whitespace-nowrap">
                  {parsedFee
                    ? `${tr('Budget', 'Budget')}: €${parsedFee.toLocaleString(locale)}`
                    : tr('Budget da definire', 'Budget TBD')}
                </strong>
              </div>
              <button
                onClick={handleSubmit}
                disabled={selectedDates.length === 0}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-[#111111] text-white text-[13px] font-semibold hover:bg-[#2A2A2A] disabled:opacity-40 transition-colors"
              >
                <Send className="w-4 h-4" />
                {tr('Invia Richiesta', 'Send Request')} {optionTypeLabel(optionType)}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Link2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Plane,
  Printer,
  RotateCcw,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { getAgencyDisplayName, type AgencySettings, type Model } from '../../lib/types';
import {
  EVENT_TYPE_COLORS,
  EVENT_TYPE_LABELS,
  getEventFieldLabels,
  type BookingEvent,
  type BookingProject,
  type EventModelAssignment,
} from '../../lib/bookingTypes';
import {
  buildCallSheetUrl,
  buildGoogleMapsUrl,
  buildWhatsAppCallSheetUrl,
  formatDateIt,
  formatDateTimeIt,
  getLinkedLogisticsForModel,
  getModelPhone,
} from '../../lib/callSheetStore';

interface Props {
  project: BookingProject;
  event: BookingEvent;
  projectEvents: BookingEvent[];
  model: Model;
  settings: AgencySettings;
  onUpdateEvent: (eventId: string, patch: Partial<BookingEvent>) => void;
  onOpenMobilePreview: (eventId: string, modelId: string) => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export default function DigitalCallSheetModal({
  project,
  event,
  projectEvents,
  model,
  settings,
  onUpdateEvent,
  onOpenMobilePreview,
  onClose,
  onToast,
}: Props) {
  const assignment = useMemo<EventModelAssignment | undefined>(
    () => event.assignments.find((a) => a.modelId === model.id),
    [event.assignments, model.id],
  );

  const [setContact, setSetContact] = useState(event.setContact ?? '');
  const [stylingNotes, setStylingNotes] = useState(event.stylingNotes ?? '');
  const [callSheetNotes, setCallSheetNotes] = useState(event.callSheetNotes ?? '');
  const [moodboardUrl, setMoodboardUrl] = useState(event.moodboardUrl ?? '');
  const [locationDraft, setLocationDraft] = useState(event.location ?? '');
  const [phoneDraft, setPhoneDraft] = useState(() => getModelPhone(model));
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    setSetContact(event.setContact ?? '');
    setStylingNotes(event.stylingNotes ?? '');
    setCallSheetNotes(event.callSheetNotes ?? '');
    setMoodboardUrl(event.moodboardUrl ?? '');
    setLocationDraft(event.location ?? '');
  }, [event.id, event.setContact, event.stylingNotes, event.callSheetNotes, event.moodboardUrl, event.location]);

  useEffect(() => {
    setPhoneDraft(getModelPhone(model));
  }, [model]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const liveEvent: BookingEvent = useMemo(
    () => ({
      ...event,
      location: locationDraft,
      setContact,
      stylingNotes,
      callSheetNotes,
      moodboardUrl,
    }),
    [event, locationDraft, setContact, stylingNotes, callSheetNotes, moodboardUrl],
  );

  const logistics = useMemo(
    () => getLinkedLogisticsForModel(projectEvents, event.id, model.id),
    [projectEvents, event.id, model.id],
  );

  const callSheetUrl = useMemo(
    () => buildCallSheetUrl(event.id, model.id, settings),
    [event.id, model.id, settings],
  );
  const isUsingDevUrl = !settings.publicAppUrl?.trim() && callSheetUrl.includes('ais-dev-');

  const whatsappUrl = useMemo(
    () =>
      buildWhatsAppCallSheetUrl({
        model,
        phoneOverride: phoneDraft,
        project,
        event: liveEvent,
        settings,
        callSheetUrl,
      }),
    [model, phoneDraft, project, liveEvent, settings, callSheetUrl],
  );

  const fieldLabels = getEventFieldLabels(event.type);
  const displayAgencyName = getAgencyDisplayName(settings);
  const hasLogistics =
    logistics.travelEvents.length > 0 || logistics.accommodationEvents.length > 0;

  const commitFieldPatch = (patch: Partial<BookingEvent>) => {
    onUpdateEvent(event.id, patch);
  };

  const handleSaveAllEdits = () => {
    onUpdateEvent(event.id, {
      location: locationDraft.trim(),
      setContact: setContact.trim(),
      stylingNotes,
      callSheetNotes,
      moodboardUrl: moodboardUrl.trim(),
    });
  };

  const handleCopyLink = () => {
    handleSaveAllEdits();
    navigator.clipboard?.writeText(callSheetUrl).catch(() => {});
    setCopiedLink(true);
    onToast('Link Call Sheet mobile copiato negli appunti');
    setTimeout(() => setCopiedLink(false), 2200);
  };

  const handleResetConfirmation = () => {
    const nextAssignments = event.assignments.map((a) =>
      a.modelId === model.id
        ? {
            ...a,
            confirmedByModel: false,
            confirmedAt: undefined,
            modelIssueNote: undefined,
            modelIssueAt: undefined,
          }
        : a,
    );
    onUpdateEvent(event.id, { assignments: nextAssignments });
    onToast('Stato conferma modello azzerato');
  };

  const handlePrint = () => {
    handleSaveAllEdits();
    const styleId = 'digital-callsheet-print-style';
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      styleEl.textContent = `
        @page { size: A4 portrait; margin: 12mm; }
        @media print {
          body > *:not(.digital-callsheet-portal-root) { display: none !important; }
          .digital-callsheet-portal-root {
            position: static !important;
            inset: auto !important;
            background: #ffffff !important;
            padding: 0 !important;
            display: block !important;
          }
          .digital-callsheet-backdrop { display: none !important; }
          .digital-callsheet-shell {
            max-width: none !important;
            max-height: none !important;
            box-shadow: none !important;
            border: none !important;
            border-radius: 0 !important;
            overflow: visible !important;
          }
          .digital-callsheet-body {
            overflow: visible !important;
            padding: 0 !important;
          }
          .digital-callsheet-no-print { display: none !important; }
          .digital-callsheet-print-only { display: block !important; }
        }
      `;
      document.head.appendChild(styleEl);
    }

    const cleanup = () => {
      const el = document.getElementById(styleId);
      if (el) el.remove();
      window.removeEventListener('afterprint', cleanup);
    };

    window.addEventListener('afterprint', cleanup);
    requestAnimationFrame(() => {
      setTimeout(() => {
        window.print();
        setTimeout(cleanup, 1200);
      }, 60);
    });
  };

  const content = (
    <div
      className="digital-callsheet-portal-root fixed inset-0 z-[85] flex items-center justify-center p-2 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={`Digital Call Sheet — ${model.name}`}
    >
      <div className="digital-callsheet-backdrop absolute inset-0 bg-black/50 backdrop-blur-[2px]" onClick={onClose} />

      <div className="digital-callsheet-shell relative w-full max-w-3xl max-h-[92vh] bg-white rounded-2xl shadow-2xl border border-[#E5E5E5] flex flex-col overflow-hidden">
        {/* Top Modal Header */}
        <header className="digital-callsheet-no-print px-5 sm:px-6 py-3.5 border-b border-[#E5E5E5] bg-white flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="min-w-0 flex items-center gap-3">
            <img
              src={model.cover}
              alt={model.name}
              className="w-9 h-12 rounded-lg object-cover shrink-0 border border-[#E5E5E5]"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[15px] font-semibold text-[#111111] whitespace-normal break-words leading-tight">
                  Digital Call Sheet
                </h2>
                <span
                  className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${EVENT_TYPE_COLORS[event.type].bg} ${EVENT_TYPE_COLORS[event.type].border} ${EVENT_TYPE_COLORS[event.type].text}`}
                >
                  {EVENT_TYPE_LABELS[event.type]}
                </span>
              </div>
              <p className="text-[12px] text-[#6B6B6B] whitespace-normal break-words leading-snug mt-0.5">
                {model.name} · {project.client} — {project.title}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi"
            className="p-2 rounded-lg hover:bg-[#F4F4F2] text-[#6B6B6B] hover:text-[#111111] transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Scrollable Call Sheet Builder & Preview Body */}
        <div className="digital-callsheet-body flex-1 overflow-y-auto bg-[#F8F8F7] p-4 sm:p-6 space-y-4">
          {/* Live Model Confirmation Status Banner */}
          <div className="digital-callsheet-no-print">
            {assignment?.confirmedByModel ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-start gap-2.5 min-w-0">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-semibold text-emerald-900">
                      Confermato dal Modello
                    </p>
                    <p className="text-[11.5px] text-emerald-800 whitespace-normal break-words">
                      Presenza e orari confermati
                      {assignment.confirmedAt ? ` il ${formatDateTimeIt(assignment.confirmedAt)}` : ''}.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleResetConfirmation}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-[11px] font-medium text-emerald-900 hover:bg-emerald-100 transition-colors shrink-0"
                >
                  <RotateCcw className="w-3 h-3" /> Azzera
                </button>
              </div>
            ) : assignment?.modelIssueNote ? (
              <div className="rounded-xl border border-orange-200 bg-orange-50 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-start gap-2.5 min-w-0">
                  <AlertTriangle className="w-4 h-4 text-orange-700 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-semibold text-orange-950">
                      Segnalazione Ritardo / Problema dal Modello
                    </p>
                    <p className="text-[12px] text-orange-900 mt-0.5 whitespace-normal break-words">
                      &ldquo;{assignment.modelIssueNote}&rdquo;
                    </p>
                    {assignment.modelIssueAt && (
                      <p className="text-[10.5px] text-orange-700 mt-0.5">
                        Inviata il {formatDateTimeIt(assignment.modelIssueAt)}
                      </p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleResetConfirmation}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-orange-200 text-[11px] font-medium text-orange-900 hover:bg-orange-100 transition-colors shrink-0"
                >
                  <RotateCcw className="w-3 h-3" /> Risolto
                </button>
              </div>
            ) : (
              <div className="rounded-xl border border-[#E5E5E5] bg-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#6B6B6B]">
                <span className="flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 text-[#8A8A8A] shrink-0" />
                  In attesa di conferma dal modello tramite link mobile.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    handleSaveAllEdits();
                    onOpenMobilePreview(event.id, model.id);
                  }}
                  className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#111111] hover:underline shrink-0"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Apri vista mobile
                </button>
              </div>
            )}
          </div>

          {/* Printable White-Label Call Sheet Card */}
          <article className="bg-white rounded-2xl border border-[#E5E5E5] overflow-hidden shadow-xs">
            {/* White-Label Agency Header */}
            <div className="px-5 sm:px-6 py-5 border-b border-[#E5E5E5] bg-[#FAF9F6] flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0 space-y-1.5">
                {settings.logoUrl ? (
                  <img
                    src={settings.logoUrl}
                    alt={displayAgencyName}
                    className="h-9 max-w-[180px] object-contain"
                  />
                ) : (
                  <p className="font-editorial text-[20px] tracking-[0.16em] uppercase text-[#111111] leading-none">
                    {displayAgencyName}
                  </p>
                )}
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#7A766E]">
                  Digital Call Sheet · Convocazione Lavoro
                </p>
              </div>

              <div className="text-left sm:text-right text-[11.5px] text-[#555555] space-y-0.5 min-w-0">
                <p className="font-semibold text-[#111111]">
                  Booker: {project.booker || displayAgencyName}
                </p>
                {settings.phone && (
                  <p className="flex sm:justify-end items-center gap-1.5">
                    <Phone className="w-3 h-3 shrink-0 text-[#8A8A8A]" />
                    <span>{settings.phone}</span>
                  </p>
                )}
                {settings.email && (
                  <p className="flex sm:justify-end items-center gap-1.5">
                    <Mail className="w-3 h-3 shrink-0 text-[#8A8A8A]" />
                    <span className="break-all">{settings.email}</span>
                  </p>
                )}
              </div>
            </div>

            <div className="p-5 sm:p-6 space-y-5">
              {/* Project & Model Convocation Summary */}
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#EFEFED]">
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#8A8A8A]">
                    {project.client} · {project.category}
                  </p>
                  <h3 className="text-[19px] font-semibold text-[#111111] tracking-tight whitespace-normal break-words leading-snug">
                    {project.title} — {event.title}
                  </h3>
                  <p className="text-[12.5px] text-[#555555]">
                    Modella convocata: <strong className="text-[#111111]">{model.name}</strong>
                  </p>
                </div>
                <div className="rounded-xl bg-[#111111] text-white px-4 py-2.5 shrink-0">
                  <p className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-white/65">
                    {fieldLabels.startTimeShort}
                  </p>
                  <p className="text-[20px] font-bold tabular-nums leading-tight mt-0.5">
                    {event.startTime || '—'}
                  </p>
                  {event.endTime && (
                    <p className="text-[10.5px] text-white/75 tabular-nums mt-0.5">
                      {fieldLabels.endTimeShort}: {event.endTime}
                    </p>
                  )}
                </div>
              </div>

              {/* Date, Location & Set Contact Grid */}
              <div className="grid sm:grid-cols-2 gap-3.5">
                <div className="rounded-xl border border-[#E5E5E5] bg-[#FAFAF9] p-3.5 space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#8A8A8A] flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 shrink-0" /> Data &amp; Orari
                  </p>
                  <p className="text-[13px] font-semibold text-[#111111] capitalize">
                    {formatDateIt(event.startDate)}
                  </p>
                  {event.endDate && event.endDate !== event.startDate && (
                    <p className="text-[12px] text-[#555555] capitalize">
                      fino a {formatDateIt(event.endDate)}
                    </p>
                  )}
                  <p className="text-[11.5px] text-[#6B6B6B] tabular-nums pt-0.5">
                    {fieldLabels.timeRangeSummary(event.startTime, event.endTime)}
                  </p>
                </div>

                <div className="rounded-xl border border-[#E5E5E5] bg-[#FAFAF9] p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-[#8A8A8A] flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 shrink-0" /> {fieldLabels.locationShort}
                    </label>
                    {locationDraft.trim() && (
                      <a
                        href={buildGoogleMapsUrl(locationDraft)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="digital-callsheet-no-print text-[10.5px] font-semibold text-[#111111] hover:underline"
                      >
                        Maps ↗
                      </a>
                    )}
                  </div>
                  <input
                    value={locationDraft}
                    onChange={(e) => setLocationDraft(e.target.value)}
                    onBlur={() => commitFieldPatch({ location: locationDraft.trim() })}
                    placeholder={fieldLabels.locationPlaceholder}
                    className="digital-callsheet-no-print w-full px-2.5 py-1.5 text-[12.5px] font-medium text-[#111111] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
                  />
                  <p className="hidden digital-callsheet-print-only text-[12.5px] font-semibold text-[#111111] whitespace-normal break-words">
                    {locationDraft || 'Da confermare'}
                  </p>
                </div>

                <div className="sm:col-span-2 rounded-xl border border-[#E5E5E5] bg-[#FAFAF9] p-3.5 space-y-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-[#8A8A8A] flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 shrink-0" /> Referente sul Set (Photographer / Stylist / Production)
                  </label>
                  <input
                    value={setContact}
                    onChange={(e) => setSetContact(e.target.value)}
                    onBlur={() => commitFieldPatch({ setContact: setContact.trim() })}
                    placeholder="Es. Marco Bellini (Photographer) · Giulia Rossi (Producer +39 340 1234567)"
                    className="digital-callsheet-no-print w-full px-3 py-2 text-[12.5px] text-[#111111] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
                  />
                  <p className="hidden digital-callsheet-print-only text-[12.5px] text-[#111111] whitespace-normal break-words">
                    {setContact || '—'}
                  </p>
                </div>
              </div>

              {/* Automatic Linked Travel & Accommodation Section */}
              <div className="rounded-xl border border-[#E5E5E5] p-4 space-y-3 bg-white">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#111111] flex items-center gap-1.5">
                    <Plane className="w-3.5 h-3.5 shrink-0" /> Viaggio &amp; Hotel Collegati
                  </p>
                  <span className="px-2 py-0.5 rounded-full bg-[#F4F4F2] text-[10px] font-semibold text-[#555555]">
                    {hasLogistics
                      ? `${logistics.travelEvents.length + logistics.accommodationEvents.length} collegati in automatico`
                      : 'Nessuna logistica collegata'}
                  </span>
                </div>

                {!hasLogistics ? (
                  <p className="text-[12px] text-[#8A8A8A]">
                    Nessun evento <strong>Travel</strong> o <strong>Accommodation</strong> collegato a {model.name} in questo progetto. Aggiungili nel progetto per includerli automaticamente.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {logistics.travelEvents.map((tr) => (
                      <div
                        key={tr.id}
                        className="rounded-lg border border-indigo-200 bg-indigo-50/50 p-3 flex flex-wrap items-start justify-between gap-2"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-indigo-800">
                            <Plane className="w-3 h-3 shrink-0" /> Travel · {tr.title}
                          </span>
                          <p className="text-[12.5px] font-semibold text-[#111111] whitespace-normal break-words">
                            {tr.location || 'Dettagli tratta da definire'}
                          </p>
                          <p className="text-[11.5px] text-[#555555] tabular-nums">
                            Partenza: {formatDateIt(tr.startDate)} {tr.startTime ? `ore ${tr.startTime}` : ''}
                            {tr.endTime ? ` · Arrivo: ${tr.endTime}` : ''}
                            {tr.endDate && tr.endDate !== tr.startDate ? ` (${formatDateIt(tr.endDate)})` : ''}
                          </p>
                          {tr.notes && (
                            <p className="text-[11.5px] text-[#555555] whitespace-normal break-words">{tr.notes}</p>
                          )}
                        </div>
                        {tr.location && (
                          <a
                            href={buildGoogleMapsUrl(tr.location)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="digital-callsheet-no-print px-2.5 py-1 rounded-md bg-white border border-indigo-200 text-[11px] font-semibold text-indigo-900 hover:bg-indigo-100 shrink-0"
                          >
                            Maps ↗
                          </a>
                        )}
                      </div>
                    ))}

                    {logistics.accommodationEvents.map((ht) => (
                      <div
                        key={ht.id}
                        className="rounded-lg border border-teal-200 bg-teal-50/50 p-3 flex flex-wrap items-start justify-between gap-2"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-teal-800">
                            <Building2 className="w-3 h-3 shrink-0" /> Hotel / Struttura · {ht.title}
                          </span>
                          <p className="text-[12.5px] font-semibold text-[#111111] whitespace-normal break-words">
                            {ht.location || 'Indirizzo hotel da definire'}
                          </p>
                          <p className="text-[11.5px] text-[#555555] tabular-nums">
                            Check-in: {formatDateIt(ht.startDate)} {ht.startTime ? `ore ${ht.startTime}` : ''}
                            {ht.endDate ? ` · Check-out: ${formatDateIt(ht.endDate)}` : ''}
                            {ht.endTime ? ` ore ${ht.endTime}` : ''}
                          </p>
                          {ht.notes && (
                            <p className="text-[11.5px] text-[#555555] whitespace-normal break-words">{ht.notes}</p>
                          )}
                        </div>
                        {ht.location && (
                          <a
                            href={buildGoogleMapsUrl(ht.location)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="digital-callsheet-no-print px-2.5 py-1 rounded-md bg-white border border-teal-200 text-[11px] font-semibold text-teal-900 hover:bg-teal-100 shrink-0"
                          >
                            Maps ↗
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Briefing, Hair/Make-up, Wardrobe & Moodboard */}
              <div className="space-y-3">
                <div>
                  <label className="text-[10.5px] font-bold uppercase tracking-wider text-[#6B6B6B] block mb-1">
                    Briefing Styling / Hair &amp; Make-up / Abbigliamento Richiesto
                  </label>
                  <textarea
                    rows={2}
                    value={stylingNotes}
                    onChange={(e) => setStylingNotes(e.target.value)}
                    onBlur={() => commitFieldPatch({ stylingNotes })}
                    placeholder="Es. Intimo color carne senza cuciture, tacchi neri, capelli puliti e asciutti, no trucco..."
                    className="digital-callsheet-no-print w-full px-3 py-2 text-[12.5px] text-[#111111] bg-[#FAFAF9] border border-[#E5E5E5] rounded-lg outline-none focus:bg-white focus:border-[#111111] resize-none"
                  />
                  <p className="hidden digital-callsheet-print-only text-[12.5px] text-[#111111] whitespace-pre-wrap">
                    {stylingNotes || 'Nessuna nota specifica di styling.'}
                  </p>
                </div>

                <div>
                  <label className="text-[10.5px] font-bold uppercase tracking-wider text-[#6B6B6B] block mb-1">
                    Note Operative per il Modello
                  </label>
                  <textarea
                    rows={2}
                    value={callSheetNotes}
                    onChange={(e) => setCallSheetNotes(e.target.value)}
                    onBlur={() => commitFieldPatch({ callSheetNotes })}
                    placeholder="Es. Chiedere del desk Produzione al piano 2, pranzo incluso sul set, portare documento d'identità..."
                    className="digital-callsheet-no-print w-full px-3 py-2 text-[12.5px] text-[#111111] bg-[#FAFAF9] border border-[#E5E5E5] rounded-lg outline-none focus:bg-white focus:border-[#111111] resize-none"
                  />
                  <p className="hidden digital-callsheet-print-only text-[12.5px] text-[#111111] whitespace-pre-wrap">
                    {callSheetNotes || '—'}
                  </p>
                </div>

                <div>
                  <label className="text-[10.5px] font-bold uppercase tracking-wider text-[#6B6B6B] block mb-1">
                    Link Moodboard / Allegati
                  </label>
                  <input
                    type="url"
                    value={moodboardUrl}
                    onChange={(e) => setMoodboardUrl(e.target.value)}
                    onBlur={() => commitFieldPatch({ moodboardUrl: moodboardUrl.trim() })}
                    placeholder="https://... (PDF, Google Drive, WeTransfer, Moodboard)"
                    className="digital-callsheet-no-print w-full px-3 py-2 text-[12.5px] text-[#111111] bg-[#FAFAF9] border border-[#E5E5E5] rounded-lg outline-none focus:bg-white focus:border-[#111111]"
                  />
                  {moodboardUrl.trim() && (
                    <a
                      href={moodboardUrl.trim()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 mt-1 text-[11.5px] font-medium text-[#111111] hover:underline break-all"
                    >
                      <Link2 className="w-3 h-3 shrink-0" /> {moodboardUrl.trim()}
                    </a>
                  )}
                </div>
              </div>
            </div>
          </article>

          {/* Share Controls: WhatsApp Number + Direct Mobile Link */}
          <div className="digital-callsheet-no-print rounded-2xl border border-[#E5E5E5] bg-white p-4 space-y-3">
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[10.5px] font-bold uppercase tracking-wider text-[#6B6B6B] block mb-1">
                  Numero WhatsApp Modella
                </label>
                <input
                  type="tel"
                  value={phoneDraft}
                  onChange={(e) => setPhoneDraft(e.target.value)}
                  placeholder="Es. +39 340 1234567"
                  className="w-full px-3 py-2 text-[12.5px] text-[#111111] bg-[#FAFAF9] border border-[#E5E5E5] rounded-lg outline-none focus:bg-white focus:border-[#111111]"
                />
                {!phoneDraft.trim() && (
                  <p className="text-[10.5px] text-amber-700 mt-1">
                    Nessun numero in anagrafica: inseriscilo qui oppure WhatsApp ti chiederà il destinatario.
                  </p>
                )}
              </div>

              <div>
                <label className="text-[10.5px] font-bold uppercase tracking-wider text-[#6B6B6B] block mb-1">
                  Link Univoco Call Sheet Mobile
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    readOnly
                    value={callSheetUrl}
                    onFocus={(e) => e.currentTarget.select()}
                    className="flex-1 min-w-0 px-3 py-2 text-[11.5px] text-[#555555] bg-[#FAFAF9] border border-[#E5E5E5] rounded-lg outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="p-2 rounded-lg border border-[#E5E5E5] hover:bg-[#F4F4F2] text-[#111111] shrink-0"
                    title="Copia link"
                    aria-label="Copia link"
                  >
                    {copiedLink ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
                {isUsingDevUrl && (
                  <p className="text-[10.5px] text-amber-700 mt-1 leading-snug">
                    Stai usando il link di sviluppo privato. Imposta l&apos;<strong>URL Pubblico del Gestionale</strong> in <em>Impostazioni → Agency Profile &amp; Branding</em> per generare link accessibili ai modelli.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <footer className="digital-callsheet-no-print px-5 sm:px-6 py-3.5 border-t border-[#E5E5E5] bg-white flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E5E5E5] bg-white text-[12px] font-semibold text-[#111111] hover:bg-[#F4F4F2] transition-colors min-w-fit"
            >
              <Printer className="w-3.5 h-3.5 shrink-0" /> Stampa / Salva PDF
            </button>
            <button
              type="button"
              onClick={() => {
                handleSaveAllEdits();
                onOpenMobilePreview(event.id, model.id);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E5E5E5] bg-white text-[12px] font-semibold text-[#111111] hover:bg-[#F4F4F2] transition-colors min-w-fit"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" /> Anteprima Mobile
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#111111] bg-white text-[12px] font-semibold text-[#111111] hover:bg-[#F4F4F2] transition-colors min-w-fit"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> : <Copy className="w-3.5 h-3.5 shrink-0" />}
              {copiedLink ? 'Link Copiato' : 'Copia Link Call Sheet'}
            </button>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleSaveAllEdits}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#16A34A] text-white text-[12px] font-semibold hover:bg-[#15803D] transition-colors min-w-fit"
            >
              <MessageCircle className="w-3.5 h-3.5 shrink-0" /> Invia su WhatsApp
            </a>
          </div>
        </footer>
      </div>
    </div>
  );

  return createPortal(content, document.body);
}

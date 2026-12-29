import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Link2,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Plane,
  Send,
  User,
} from 'lucide-react';
import { getAgencyDisplayName, type AgencySettings, type Model } from '../../lib/types';
import {
  EVENT_TYPE_COLORS,
  EVENT_TYPE_LABELS,
  getEventFieldLabels,
  type BookingEvent,
  type BookingProject,
} from '../../lib/bookingTypes';
import {
  applyCallSheetConfirmationToStorage,
  buildGoogleMapsUrl,
  buildWhatsAppBookerUrl,
  formatDateIt,
  formatDateTimeIt,
  getLinkedLogisticsForModel,
} from '../../lib/callSheetStore';

interface Props {
  eventId: string;
  modelId: string;
  events: BookingEvent[];
  projects: BookingProject[];
  models: Model[];
  settings: AgencySettings;
  onConfirmationUpdated: () => void;
  onExit: () => void;
  showExitButton?: boolean;
  onToast?: (msg: string) => void;
}

export default function PublicCallSheetView({
  eventId,
  modelId,
  events,
  projects,
  models,
  settings,
  onConfirmationUpdated,
  onExit,
  showExitButton = false,
  onToast,
}: Props) {
  const event = useMemo(() => events.find((e) => e.id === eventId), [events, eventId]);
  const project = useMemo(
    () => (event ? projects.find((p) => p.id === event.projectId) : undefined),
    [projects, event],
  );
  const model = useMemo(() => models.find((m) => m.id === modelId), [models, modelId]);
  const assignment = useMemo(
    () => event?.assignments.find((a) => a.modelId === modelId),
    [event, modelId],
  );

  const projectEvents = useMemo(
    () => (project ? events.filter((e) => e.projectId === project.id) : []),
    [events, project],
  );
  const logistics = useMemo(
    () =>
      event
        ? getLinkedLogisticsForModel(projectEvents, event.id, modelId)
        : { travelEvents: [], accommodationEvents: [] },
    [projectEvents, event, modelId],
  );

  const [copiedAddrKey, setCopiedAddrKey] = useState<string | null>(null);
  const [issueOpen, setIssueOpen] = useState(false);
  const [issueText, setIssueText] = useState(assignment?.modelIssueNote ?? '');
  const [justConfirmed, setJustConfirmed] = useState(false);

  const displayAgencyName = getAgencyDisplayName(settings);

  const copyAddress = (key: string, address: string) => {
    navigator.clipboard?.writeText(address).catch(() => {});
    setCopiedAddrKey(key);
    onToast?.('Indirizzo copiato');
    setTimeout(() => setCopiedAddrKey((prev) => (prev === key ? null : prev)), 2000);
  };

  if (!event || !project || !model) {
    return (
      <div className="min-h-screen bg-[#F4F3F0] flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl bg-white border border-[#E5E5E5] p-6 text-center space-y-4 shadow-sm">
          {settings.logoUrl ? (
            <img
              src={settings.logoUrl}
              alt={displayAgencyName}
              className="h-8 mx-auto object-contain"
            />
          ) : (
            <p className="font-editorial text-[18px] tracking-[0.18em] uppercase text-[#111111]">
              {displayAgencyName}
            </p>
          )}
          <h1 className="text-[17px] font-semibold text-[#111111]">Call Sheet non disponibile</h1>
          <p className="text-[13px] text-[#6B6B6B]">
            Questo link di convocazione non corrisponde a un evento attivo o la modella è stata rimossa dal roster.
          </p>
          {showExitButton && (
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#111111] text-white text-[13px] font-semibold"
            >
              <ArrowLeft className="w-4 h-4" /> Torna al gestionale
            </button>
          )}
        </div>
      </div>
    );
  }

  const fieldLabels = getEventFieldLabels(event.type);
  const bookerPhoneRaw = (settings.phone || '').trim();
  const telHref = bookerPhoneRaw ? `tel:${bookerPhoneRaw.replace(/[^\d+]/g, '')}` : '';
  const waBookerUrl = buildWhatsAppBookerUrl({
    settings,
    project,
    event,
    model,
    issueNote: issueText,
  });

  const handleConfirmPresence = () => {
    const nowIso = new Date().toISOString();
    applyCallSheetConfirmationToStorage(event.id, model.id, {
      confirmedByModel: true,
      confirmedAt: nowIso,
      modelIssueNote: undefined,
      modelIssueAt: undefined,
    });
    setIssueOpen(false);
    setIssueText('');
    setJustConfirmed(true);
    onConfirmationUpdated();
    onToast?.('Presenza confermata. Grazie!');
  };

  const handleSubmitIssue = () => {
    const cleaned = issueText.trim();
    if (!cleaned) return;
    const nowIso = new Date().toISOString();
    applyCallSheetConfirmationToStorage(event.id, model.id, {
      confirmedByModel: false,
      confirmedAt: undefined,
      modelIssueNote: cleaned,
      modelIssueAt: nowIso,
    });
    setJustConfirmed(false);
    setIssueOpen(false);
    onConfirmationUpdated();
    onToast?.('Segnalazione inviata al booker');
  };

  const hasLogistics =
    logistics.travelEvents.length > 0 || logistics.accommodationEvents.length > 0;

  return (
    <div className="min-h-screen bg-[#F3F2EE] text-[#111111] pb-12">
      {/* Sticky Minimal Mobile Header */}
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-[#E5E3DD]">
        <div className="max-w-[520px] mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="min-w-0 flex items-center gap-2.5">
            {showExitButton && (
              <button
                type="button"
                onClick={onExit}
                className="p-2 -ml-1 rounded-lg hover:bg-[#F3F2EE] text-[#111111] shrink-0"
                aria-label="Torna al gestionale"
                title="Torna al gestionale"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            {settings.logoUrl ? (
              <img
                src={settings.logoUrl}
                alt={displayAgencyName}
                className="h-7 max-w-[140px] object-contain"
              />
            ) : (
              <span className="font-editorial text-[16px] tracking-[0.16em] uppercase text-[#111111] whitespace-normal break-words leading-none">
                {displayAgencyName}
              </span>
            )}
          </div>

          <span
            className={`px-2.5 py-1 rounded-full border text-[10px] font-bold uppercase shrink-0 ${EVENT_TYPE_COLORS[event.type].bg} ${EVENT_TYPE_COLORS[event.type].border} ${EVENT_TYPE_COLORS[event.type].text}`}
          >
            {EVENT_TYPE_LABELS[event.type]}
          </span>
        </div>
      </header>

      <main className="max-w-[520px] mx-auto px-4 pt-4 space-y-4">
        {/* Live Confirmation Banner */}
        {assignment?.confirmedByModel ? (
          <div className="rounded-2xl bg-emerald-600 text-white px-4 py-3.5 shadow-sm flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-[14px] font-semibold leading-tight">
                {justConfirmed ? 'Grazie! Presenza Confermata' : 'Presenza Confermata'}
              </p>
              <p className="text-[12px] text-white/90 mt-0.5">
                Hai confermato presenza e orari
                {assignment.confirmedAt ? ` il ${formatDateTimeIt(assignment.confirmedAt)}` : ''}.
              </p>
            </div>
          </div>
        ) : assignment?.modelIssueNote ? (
          <div className="rounded-2xl bg-orange-500 text-white px-4 py-3.5 shadow-sm flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-[14px] font-semibold leading-tight">Segnalazione Inviata al Booker</p>
              <p className="text-[12.5px] text-white/95 mt-1 whitespace-normal break-words">
                &ldquo;{assignment.modelIssueNote}&rdquo;
              </p>
              {assignment.modelIssueAt && (
                <p className="text-[11px] text-white/80 mt-0.5">
                  {formatDateTimeIt(assignment.modelIssueAt)}
                </p>
              )}
            </div>
          </div>
        ) : null}

        {/* Hero Convocation Card */}
        <section className="rounded-2xl bg-white border border-[#E5E3DD] overflow-hidden shadow-xs">
          <div className="p-5 space-y-3">
            <div className="flex items-start gap-3">
              <img
                src={model.cover}
                alt={model.name}
                className="w-12 h-16 rounded-xl object-cover shrink-0 border border-[#E5E3DD]"
              />
              <div className="min-w-0 flex-1">
                <p className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#7A766E]">
                  Digital Call Sheet · {project.client}
                </p>
                <h1 className="text-[20px] font-semibold text-[#111111] tracking-tight leading-snug mt-0.5 whitespace-normal break-words">
                  {project.title}
                </h1>
                <p className="text-[13px] text-[#555555] mt-0.5 whitespace-normal break-words">
                  {event.title} · <strong className="text-[#111111]">{model.name}</strong>
                </p>
              </div>
            </div>

            {/* Big Date & Call Time Box */}
            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <div className="rounded-xl bg-[#FAF9F6] border border-[#E5E3DD] p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#7A766E] flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 shrink-0" /> Data
                </p>
                <p className="text-[14px] font-semibold text-[#111111] mt-1 capitalize leading-snug">
                  {formatDateIt(event.startDate)}
                </p>
                {event.endDate && event.endDate !== event.startDate && (
                  <p className="text-[11.5px] text-[#6B6B6B] capitalize mt-0.5">
                    fino a {formatDateIt(event.endDate)}
                  </p>
                )}
              </div>

              <div className="rounded-xl bg-[#111111] text-white p-3.5 flex flex-col justify-between">
                <p className="text-[10px] font-bold uppercase tracking-wider text-white/65 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 shrink-0" /> {fieldLabels.startTimeShort}
                </p>
                <p className="text-[26px] font-bold tabular-nums leading-none mt-1">
                  {event.startTime || '—'}
                </p>
                {event.endTime && (
                  <p className="text-[11.5px] text-white/80 tabular-nums mt-1">
                    {fieldLabels.endTimeShort}: {event.endTime}
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Location Card with Google Maps & Copy Address */}
        <section className="rounded-2xl bg-white border border-[#E5E3DD] p-5 space-y-3 shadow-xs">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[#111111] shrink-0" />
            <h2 className="text-[12px] font-bold uppercase tracking-wider text-[#111111]">
              {fieldLabels.locationShort}
            </h2>
          </div>
          <p className="text-[15px] font-semibold text-[#111111] leading-snug whitespace-normal break-words">
            {event.location || 'Indirizzo in attesa di conferma dal booker'}
          </p>

          {event.location && (
            <div className="grid grid-cols-2 gap-2 pt-1">
              <a
                href={buildGoogleMapsUrl(event.location)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-1.5 py-3 px-3 rounded-xl bg-[#111111] text-white text-[13px] font-semibold active:scale-[0.99] transition-transform"
              >
                <Navigation className="w-4 h-4 shrink-0" /> Google Maps
              </a>
              <button
                type="button"
                onClick={() => copyAddress('main', event.location)}
                className="flex items-center justify-center gap-1.5 py-3 px-3 rounded-xl border border-[#D4D1C8] bg-[#FAF9F6] text-[#111111] text-[13px] font-semibold active:scale-[0.99] transition-transform"
              >
                {copiedAddrKey === 'main' ? (
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <Copy className="w-4 h-4 shrink-0" />
                )}
                {copiedAddrKey === 'main' ? 'Copiato' : 'Copia Indirizzo'}
              </button>
            </div>
          )}

          {event.setContact && (
            <div className="pt-3 mt-1 border-t border-[#EFEFED] flex items-start gap-2.5">
              <User className="w-4 h-4 text-[#7A766E] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#7A766E]">
                  Referente sul Set
                </p>
                <p className="text-[13.5px] font-medium text-[#111111] mt-0.5 whitespace-normal break-words">
                  {event.setContact}
                </p>
              </div>
            </div>
          )}
        </section>

        {/* Automatic Linked Travel & Hotel Section */}
        {hasLogistics && (
          <section className="rounded-2xl bg-white border border-[#E5E3DD] p-5 space-y-3 shadow-xs">
            <h2 className="text-[12px] font-bold uppercase tracking-wider text-[#111111] flex items-center gap-2">
              <Plane className="w-4 h-4 shrink-0" /> Viaggio &amp; Hotel
            </h2>

            <div className="space-y-3">
              {logistics.travelEvents.map((tr) => (
                <div
                  key={tr.id}
                  className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3.5 space-y-2"
                >
                  <div className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-indigo-800">
                    <Plane className="w-3.5 h-3.5 shrink-0" /> Travel · {tr.title}
                  </div>
                  <p className="text-[14px] font-semibold text-[#111111] whitespace-normal break-words">
                    {tr.location || 'Dettagli volo/treno in aggiornamento'}
                  </p>
                  <p className="text-[12.5px] text-[#4B5563] tabular-nums">
                    Partenza: {formatDateIt(tr.startDate)}
                    {tr.startTime ? ` ore ${tr.startTime}` : ''}
                    {tr.endTime ? ` · Arrivo: ${tr.endTime}` : ''}
                  </p>
                  {tr.notes && (
                    <p className="text-[12px] text-[#4B5563] whitespace-normal break-words">{tr.notes}</p>
                  )}
                  {tr.location && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <a
                        href={buildGoogleMapsUrl(tr.location)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-indigo-200 text-[12px] font-semibold text-indigo-900"
                      >
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" /> Apri in Maps
                      </a>
                      <button
                        type="button"
                        onClick={() => copyAddress(`tr-${tr.id}`, tr.location)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-indigo-200 text-[12px] font-semibold text-indigo-900"
                      >
                        {copiedAddrKey === `tr-${tr.id}` ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 shrink-0" />
                        )}
                        {copiedAddrKey === `tr-${tr.id}` ? 'Copiato' : 'Copia'}
                      </button>
                    </div>
                  )}
                </div>
              ))}

              {logistics.accommodationEvents.map((ht) => (
                <div
                  key={ht.id}
                  className="rounded-xl border border-teal-200 bg-teal-50/60 p-3.5 space-y-2"
                >
                  <div className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-teal-800">
                    <Building2 className="w-3.5 h-3.5 shrink-0" /> Hotel · {ht.title}
                  </div>
                  <p className="text-[14px] font-semibold text-[#111111] whitespace-normal break-words">
                    {ht.location || 'Indirizzo hotel in aggiornamento'}
                  </p>
                  <p className="text-[12.5px] text-[#4B5563] tabular-nums">
                    Check-in: {formatDateIt(ht.startDate)}
                    {ht.startTime ? ` ore ${ht.startTime}` : ''}
                    {ht.endDate ? ` · Check-out: ${formatDateIt(ht.endDate)}` : ''}
                    {ht.endTime ? ` ore ${ht.endTime}` : ''}
                  </p>
                  {ht.notes && (
                    <p className="text-[12px] text-[#4B5563] whitespace-normal break-words">{ht.notes}</p>
                  )}
                  {ht.location && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <a
                        href={buildGoogleMapsUrl(ht.location)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-teal-200 text-[12px] font-semibold text-teal-900"
                      >
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" /> Apri in Maps
                      </a>
                      <button
                        type="button"
                        onClick={() => copyAddress(`ht-${ht.id}`, ht.location)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-teal-200 text-[12px] font-semibold text-teal-900"
                      >
                        {copiedAddrKey === `ht-${ht.id}` ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 shrink-0" />
                        )}
                        {copiedAddrKey === `ht-${ht.id}` ? 'Copiato' : 'Copia'}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Operational Notes & Briefing */}
        {(event.stylingNotes || event.callSheetNotes || event.moodboardUrl) && (
          <section className="rounded-2xl bg-white border border-[#E5E3DD] p-5 space-y-3.5 shadow-xs">
            <h2 className="text-[12px] font-bold uppercase tracking-wider text-[#111111]">
              Note Operative &amp; Briefing
            </h2>
            {event.stylingNotes && (
              <div className="space-y-1">
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#7A766E]">
                  Hair / Make-up / Abbigliamento
                </p>
                <p className="text-[13.5px] text-[#111111] leading-relaxed whitespace-pre-wrap">
                  {event.stylingNotes}
                </p>
              </div>
            )}
            {event.callSheetNotes && (
              <div className="space-y-1 pt-2 border-t border-[#EFEFED]">
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#7A766E]">
                  Indicazioni Set
                </p>
                <p className="text-[13.5px] text-[#111111] leading-relaxed whitespace-pre-wrap">
                  {event.callSheetNotes}
                </p>
              </div>
            )}
            {event.moodboardUrl && (
              <a
                href={event.moodboardUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 w-full py-2.5 px-3 rounded-xl border border-[#111111] text-[#111111] text-[13px] font-semibold hover:bg-[#FAF9F6]"
              >
                <Link2 className="w-4 h-4 shrink-0" /> Apri Moodboard / Allegati
              </a>
            )}
          </section>
        )}

        {/* 1-Click Confirmation & Issue Reporting Section */}
        <section className="rounded-2xl bg-white border border-[#E5E3DD] p-5 space-y-3 shadow-xs">
          <h2 className="text-[12px] font-bold uppercase tracking-wider text-[#111111]">
            Conferma Appuntamento (1-Click)
          </h2>

          <button
            type="button"
            onClick={handleConfirmPresence}
            className={`w-full py-4 px-4 rounded-xl text-[15px] font-bold flex items-center justify-center gap-2 transition-colors shadow-sm active:scale-[0.99] ${
              assignment?.confirmedByModel
                ? 'bg-emerald-700 text-white'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
            }`}
          >
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            {assignment?.confirmedByModel
              ? 'Presenza già confermata'
              : 'Confermo Presenza & Orari'}
          </button>

          <button
            type="button"
            onClick={() => setIssueOpen((v) => !v)}
            className="w-full py-3 px-4 rounded-xl border border-orange-300 bg-orange-50 text-orange-900 text-[13.5px] font-semibold flex items-center justify-center gap-2 hover:bg-orange-100 transition-colors"
          >
            <AlertTriangle className="w-4 h-4 shrink-0" />
            Segnala Ritardo / Problema
          </button>

          {issueOpen && (
            <div className="pt-2 space-y-2.5">
              <textarea
                rows={3}
                value={issueText}
                onChange={(e) => setIssueText(e.target.value)}
                placeholder="Es. Treno in ritardo di 15 min, arrivo alle 09:45..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-orange-300 bg-[#FFFAF5] text-[13.5px] text-[#111111] outline-none focus:border-orange-500 resize-none"
              />
              <button
                type="button"
                disabled={!issueText.trim()}
                onClick={handleSubmitIssue}
                className="w-full py-3 px-4 rounded-xl bg-orange-600 text-white text-[13.5px] font-semibold flex items-center justify-center gap-2 hover:bg-orange-700 disabled:opacity-50 transition-colors"
              >
                <Send className="w-4 h-4 shrink-0" /> Invia Segnalazione al Booker
              </button>
            </div>
          )}
        </section>

        {/* Emergency Booker Contact Bar */}
        <section className="rounded-2xl bg-white border border-[#E5E3DD] p-5 space-y-3 shadow-xs">
          <div>
            <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#7A766E]">
              Contatto Emergenze Booker
            </p>
            <p className="text-[14px] font-semibold text-[#111111] mt-0.5">
              {project.booker || displayAgencyName} · {displayAgencyName}
            </p>
            {bookerPhoneRaw && (
              <p className="text-[12.5px] text-[#6B6B6B] tabular-nums mt-0.5">{bookerPhoneRaw}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            {telHref ? (
              <a
                href={telHref}
                className="flex items-center justify-center gap-1.5 py-3 px-3 rounded-xl border border-[#111111] text-[#111111] text-[13px] font-semibold hover:bg-[#FAF9F6]"
              >
                <Phone className="w-4 h-4 shrink-0" /> Chiama Booker
              </a>
            ) : (
              <div className="flex items-center justify-center gap-1.5 py-3 px-3 rounded-xl border border-[#E5E3DD] text-[#9A9A9A] text-[12px] font-medium">
                <Phone className="w-4 h-4 shrink-0" /> Tel non inserito
              </div>
            )}
            <a
              href={waBookerUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 py-3 px-3 rounded-xl bg-[#16A34A] text-white text-[13px] font-semibold hover:bg-[#15803D]"
            >
              <MessageCircle className="w-4 h-4 shrink-0" /> WhatsApp Booker
            </a>
          </div>
        </section>

        <footer className="text-center text-[11px] text-[#8A8A8A] pt-2 pb-4 space-y-0.5">
          <p className="font-medium text-[#555555]">{displayAgencyName}</p>
          {settings.website && <p>{settings.website}</p>}
        </footer>
      </main>
    </div>
  );
}

import { useMemo, useState } from 'react';
import { AlertTriangle, Building2, Calendar, Check, Clock, Link2, MapPin, Plane, ShieldCheck, Users, X } from 'lucide-react';
import { CURRENT_USER, type Model } from '../../lib/types';
import {
  EVENT_TYPE_LABELS,
  PRIMARY_EVENT_TYPES,
  applyDeadlineStatusIfExpired,
  computeStatusFromModelAssignments,
  defaultDayStatusForType,
  getDateRange,
  getEventFieldLabels,
  type BookingEvent,
  type BookingEventType,
  type BookingProject,
  type BookingSubtype,
  type ModelDayStatus,
} from '../../lib/bookingTypes';
import { DEFAULT_ANCHOR_DATE } from '../../lib/bookingSeed';
import { findClientInCrm, type ClientBrand } from '../../lib/contactsTypes';
import { getModelDayEntries, isConflictingEntry } from '../../lib/bookingAi';
import ClientSelector, { isClientFiscalComplete } from '../ClientSelector';
import {
  ALL_PRODUCT_CATEGORIES,
  ALL_RIGHTS_CHANNELS,
  ALL_RIGHTS_TERRITORIES,
  RIGHTS_DURATION_OPTIONS,
  checkExclusivityConflict,
  computeExpirationDate,
  formatItalianShortDate,
  inferClientCategory,
  type ProductCategory,
  type RightsChannel,
  type RightsDuration,
  type RightsTerritory,
  type UsageRightsContract,
} from '../../lib/usageRightsTypes';
import { FALLBACK_PROJECT_CATEGORIES } from './EditProjectModal';

interface Props {
  models: Model[];
  clients: ClientBrand[];
  subtypes: BookingSubtype[];
  projectCategories?: string[];
  usageTypes?: string[];
  exclusivitySectors?: string[];
  clientTypes?: string[];
  paymentTermsOptions?: string[];
  usageRights?: UsageRightsContract[];
  allEvents?: BookingEvent[];
  bookerNames?: string[];
  onCreateClient?: (client: ClientBrand) => void;
  onCreate: (payload: {
    project: BookingProject;
    event: BookingEvent;
    rightsContracts: UsageRightsContract[];
  }) => void;
  onClose: () => void;
}

export default function NewProjectBookingModal({
  models,
  clients,
  subtypes: _subtypes,
  projectCategories = [],
  usageTypes = [],
  exclusivitySectors = [],
  clientTypes = [],
  paymentTermsOptions = [],
  usageRights = [],
  allEvents = [],
  bookerNames = [CURRENT_USER],
  onCreateClient,
  onCreate,
  onClose,
}: Props) {
  void _subtypes;

  const availableCategories = useMemo(
    () => (projectCategories.length > 0 ? projectCategories : FALLBACK_PROJECT_CATEGORIES),
    [projectCategories],
  );
  const availableUsageChannels = useMemo(
    () => (usageTypes.length > 0 ? usageTypes : ALL_RIGHTS_CHANNELS),
    [usageTypes],
  );
  const availableExclusivitySectors = useMemo(
    () => (exclusivitySectors.length > 0 ? exclusivitySectors : ALL_PRODUCT_CATEGORIES),
    [exclusivitySectors],
  );

  const [brandClient, setBrandClient] = useState<string>('');
  const [billingClientId, setBillingClientId] = useState<string>('');
  const [billingClient, setBillingClient] = useState<string>('');
  const [brandMatchHint, setBrandMatchHint] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>(availableCategories[0] ?? 'Campaign');

  const [eventType, setEventType] = useState<BookingEventType>('option');
  const [optionRank, setOptionRank] = useState<'option-1' | 'option-2' | 'option-3'>('option-1');
  const [startDate, setStartDate] = useState(DEFAULT_ANCHOR_DATE);
  const [endDate, setEndDate] = useState(DEFAULT_ANCHOR_DATE);
  const [startTime, setStartTime] = useState('09:30');
  const [endTime, setEndTime] = useState('18:00');
  const [location, setLocation] = useState('Milano Studio');
  const [notes, setNotes] = useState('');
  const [selectedModelIds, setSelectedModelIds] = useState<string[]>([]);
  const [modelSearch, setModelSearch] = useState('');

  // Optional Usage Rights & Exclusivity config (shown automatically for Jobs or toggleable)
  const [includeRights, setIncludeRights] = useState(false);
  const [rightsStartDate, setRightsStartDate] = useState(DEFAULT_ANCHOR_DATE);
  const [rightsDuration, setRightsDuration] = useState<RightsDuration>('12m');
  const [rightsChannels, setRightsChannels] = useState<RightsChannel[]>(() =>
    availableUsageChannels.slice(0, Math.min(3, availableUsageChannels.length)),
  );
  const [rightsTerritory, setRightsTerritory] = useState<RightsTerritory>('Europa');
  const [exclEnabled, setExclEnabled] = useState(true);
  const [exclCategory, setExclCategory] = useState<ProductCategory>(
    () => availableExclusivitySectors.find((s) => s === 'Luxury Fashion') ?? availableExclusivitySectors[0] ?? 'Luxury Fashion',
  );

  const brandName = brandClient.trim();
  const billingName = billingClient.trim();
  const shouldConfigureRights = eventType === 'job' || includeRights;
  const fieldLabels = getEventFieldLabels(eventType);
  const LocationIcon = eventType === 'travel' ? Plane : eventType === 'accommodation' ? Building2 : MapPin;

  const selectedBillingClient = useMemo(
    () =>
      billingClientId
        ? findClientInCrm(clients, { clientId: billingClientId, clientName: billingClient })
        : undefined,
    [clients, billingClientId, billingClient],
  );

  const handleBrandChange = (val: string) => {
    setBrandClient(val);
    setBrandMatchHint(null);
    const guessed = inferClientCategory(val);
    if (guessed) setExclCategory(guessed);
  };

  const handleCopyBrandToBilling = () => {
    if (!brandName) return;
    const matched = findClientInCrm(clients, { clientName: brandName });
    if (matched) {
      setBillingClientId(matched.id);
      setBillingClient(matched.name);
      setBrandMatchHint(null);
    } else {
      setBrandMatchHint(
        `"${brandName}" non è ancora in Contacts: apri il menu sotto e clicca "+ Crea Nuovo Cliente".`,
      );
    }
  };

  const filteredModels = useMemo(() => {
    const q = modelSearch.trim().toLowerCase();
    return models.filter(
      (m) => !q || m.name.toLowerCase().includes(q) || m.city.toLowerCase().includes(q),
    );
  }, [models, modelSearch]);

  const exclusivityWarnings = useMemo(() => {
    if (!brandName && !title) return [];
    const warnings: string[] = [];
    for (const id of selectedModelIds) {
      const m = models.find((x) => x.id === id);
      if (!m) continue;
      const hit = checkExclusivityConflict({
        model: m,
        clientName: `${brandName} ${title}`,
        contracts: usageRights,
        targetDate: startDate,
      });
      if (hit) warnings.push(hit.message);
    }
    return warnings;
  }, [selectedModelIds, models, brandName, title, usageRights, startDate]);

  const overlapNotices = useMemo(() => {
    if (!allEvents.length || selectedModelIds.length === 0) return [];
    const safeEnd = endDate >= startDate ? endDate : startDate;
    const dates = getDateRange(startDate, safeEnd);
    const notices: string[] = [];
    for (const id of selectedModelIds) {
      const m = models.find((x) => x.id === id);
      if (!m) continue;
      const hit = dates
        .flatMap((d) => getModelDayEntries(allEvents, id, d, true))
        .find(isConflictingEntry);
      if (hit) notices.push(`${m.name} (${EVENT_TYPE_LABELS[hit.event.type]})`);
    }
    return notices;
  }, [allEvents, selectedModelIds, models, startDate, endDate]);

  const toggleModel = (id: string) => {
    setSelectedModelIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const toggleChannel = (ch: RightsChannel) => {
    setRightsChannels((prev) =>
      prev.includes(ch) ? prev.filter((x) => x !== ch) : [...prev, ch],
    );
  };

  const expirationPreview = computeExpirationDate(rightsStartDate || startDate, rightsDuration);

  const selectedBillingIncomplete = Boolean(
    selectedBillingClient && !isClientFiscalComplete(selectedBillingClient),
  );

  const canSubmit = Boolean(brandName && title.trim());

  const handleSubmit = () => {
    if (!canSubmit) return;
    const now = new Date().toISOString();
    const safeEnd = endDate >= startDate ? endDate : startDate;
    const dates = getDateRange(startDate, safeEnd);
    const dayStatus: ModelDayStatus =
      eventType === 'option' ? optionRank : defaultDayStatusForType(eventType);

    const projId = `proj-${Date.now()}`;
    const project: BookingProject = {
      id: projId,
      client: brandName,
      billingClient: selectedBillingClient?.name || billingName || '',
      billingClientId: selectedBillingClient?.id || billingClientId || '',
      status: 'request',
      title: title.trim(),
      category: category || availableCategories[0] || 'Campaign',
      booker: bookerNames[0] ?? CURRENT_USER,
      commissionPct: 20,
      expenses: [],
      recipients: [],
      packageIds: [],
      notes: notes.trim(),
      createdAt: now.slice(0, 10),
    };

    const event: BookingEvent = {
      id: `ev-${Date.now()}`,
      projectId: projId,
      title: title.trim(),
      type: eventType,
      startDate,
      endDate: safeEnd,
      startTime,
      endTime,
      location: location.trim() || 'Milano',
      notes: notes.trim(),
      stylingNotes: '',
      assignments: selectedModelIds.map((modelId) => ({
        modelId,
        dayStatuses: Object.fromEntries(dates.map((d) => [d, dayStatus])),
      })),
    };

    const derivedStatus = computeStatusFromModelAssignments(projId, [event]);
    project.status = applyDeadlineStatusIfExpired(derivedStatus, safeEnd);

    const rightsContracts: UsageRightsContract[] = shouldConfigureRights
      ? selectedModelIds.map((modelId, idx) => ({
          id: `ur-${Date.now()}-${idx}`,
          modelId,
          projectId: projId,
          client: brandName,
          campaignTitle: title.trim(),
          shootingDate: startDate,
          rightsStartDate: rightsStartDate || startDate,
          duration: rightsDuration,
          expirationDate: expirationPreview,
          channels: rightsChannels.length ? rightsChannels : ['Social/Web'],
          territory: rightsTerritory,
          exclusivityEnabled: exclEnabled,
          exclusivityCategory: exclEnabled ? exclCategory : undefined,
          estimatedValueEur: 0,
          createdAt: now,
        }))
      : [];

    onCreate({ project, event, rightsContracts });
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center md:p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full h-full md:h-auto md:max-w-3xl md:max-h-[92vh] bg-white rounded-none md:rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E5E5] shrink-0">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8A8A8A]">Booking CRUD</p>
            <h2 className="text-[17px] font-semibold text-[#111111]">New Project / Booking</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[#F8F8F7]" aria-label="Chiudi">
            <X className="w-4 h-4 text-[#6B6B6B]" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {exclusivityWarnings.length > 0 && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 space-y-1 text-[12px] text-red-900">
              <p className="font-bold flex items-center gap-1.5 text-red-800">
                <AlertTriangle className="w-4 h-4" /> AI Exclusivity Guard — Avviso Legale
              </p>
              {exclusivityWarnings.map((w, i) => <p key={i}>{w}</p>)}
            </div>
          )}

          {overlapNotices.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 flex items-start gap-2 text-[11.5px] text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <p className="leading-snug">
                Conflitto con un altro progetto per: <strong>{overlapNotices.join(', ')}</strong>. Il salvataggio resta comunque consentito.
              </p>
            </div>
          )}

          {/* Project Title & Category */}
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">
                Nome Progetto *
              </label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Es. Campagna SS27 Lookbook"
                className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none focus:bg-white focus:border-[#111111]"
              />
            </div>
            <div>
              <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">
                Categoria Progetto
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none focus:bg-white focus:border-[#111111]"
              >
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Brand / Referente vs Billing Client */}
          <div className="rounded-xl border border-[#E5E5E5] bg-[#FAFAF9] p-4 space-y-3">
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">
                  Brand / Cliente Finale o Referente Esterno *
                </label>
                <input
                  value={brandClient}
                  onChange={(e) => handleBrandChange(e.target.value)}
                  list="new-project-brands-list"
                  placeholder="Es. Armani oppure Casting Director Esterno"
                  className="w-full px-3 py-2 text-[12.5px] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
                />
                <datalist id="new-project-brands-list">
                  {clients.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.clientType}
                    </option>
                  ))}
                </datalist>
                <p className="text-[10px] text-[#8A8A8A] mt-1">
                  Chi richiede creativamente il lavoro (selezionabile o digitabile).
                </p>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1">
                  <label className="text-[11px] font-medium text-[#6B6B6B]">
                    Cliente Intestatario Fattura (Da definire in seguito)
                  </label>
                  <button
                    type="button"
                    onClick={handleCopyBrandToBilling}
                    disabled={!brandName}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[#D4D4D4] bg-white text-[10px] font-semibold text-[#111111] hover:border-[#111111] disabled:opacity-40 transition-colors cursor-pointer"
                  >
                    <Link2 className="w-2.5 h-2.5" /> Coincide con Brand/Referente
                  </button>
                </div>
                <ClientSelector
                  clients={clients}
                  selectedClientId={billingClientId}
                  onSelectClient={(id, name) => {
                    setBillingClientId(id);
                    setBillingClient(name);
                    setBrandMatchHint(null);
                  }}
                  onCreateClient={(newClient) => {
                    onCreateClient?.(newClient);
                    setBillingClientId(newClient.id);
                    setBillingClient(newClient.name);
                    setBrandMatchHint(null);
                  }}
                  clientTypes={clientTypes.length > 0 ? clientTypes : undefined}
                  paymentTermsOptions={paymentTermsOptions.length > 0 ? paymentTermsOptions : undefined}
                  defaultClientName={brandName}
                  placeholder="Da definire in seguito (opzionale)…"
                  allowClear
                />
                {brandMatchHint ? (
                  <p className="text-[10.5px] text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2 py-1 mt-1.5">
                    {brandMatchHint}
                  </p>
                ) : selectedBillingIncomplete ? (
                  <p className="text-[10.5px] text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2 py-1 mt-1.5">
                    Dati fatturazione cliente da completare: puoi salvare il progetto ora e completarli prima di fatturare.
                  </p>
                ) : (
                  <p className="text-[10px] text-[#8A8A8A] mt-1">
                    Facoltativo alla creazione: obbligatorio solo al momento della fatturazione.
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Event Type & Dates */}
          <div className="rounded-xl border border-[#E5E5E5] bg-[#FAFAF9] p-4 space-y-3">
            <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#8A8A8A] flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" /> Dettagli Evento &amp; Date
            </p>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Tipo Evento</label>
                <select
                  value={eventType}
                  onChange={(e) => setEventType(e.target.value as BookingEventType)}
                  className="w-full px-3 py-2 text-[12.5px] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
                >
                  {PRIMARY_EVENT_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {EVENT_TYPE_LABELS[t]}
                    </option>
                  ))}
                </select>
              </div>
              {eventType === 'option' && (
                <div>
                  <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Livello Opzione</label>
                  <select
                    value={optionRank}
                    onChange={(e) => setOptionRank(e.target.value as typeof optionRank)}
                    className="w-full px-3 py-2 text-[12.5px] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
                  >
                    <option value="option-1">1ª Opzione</option>
                    <option value="option-2">2ª Opzione</option>
                    <option value="option-3">3ª Opzione</option>
                  </select>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">{fieldLabels.startDateLabel}</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    if (endDate < e.target.value) setEndDate(e.target.value);
                    setRightsStartDate(e.target.value);
                  }}
                  className="w-full px-2.5 py-2 text-[12px] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
                />
              </div>
              <div>
                <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">{fieldLabels.endDateLabel}</label>
                <input type="date" value={endDate} min={startDate} onChange={(e) => setEndDate(e.target.value)} className="w-full px-2.5 py-2 text-[12px] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]" />
              </div>
              <div>
                <label className="text-[11px] font-medium text-[#6B6B6B] flex items-center gap-1 mb-1">
                  <Clock className="w-3 h-3 shrink-0" /> {fieldLabels.startTimeLabel}
                </label>
                <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="w-full px-2.5 py-2 text-[12px] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]" />
              </div>
              <div>
                <label className="text-[11px] font-medium text-[#6B6B6B] flex items-center gap-1 mb-1">
                  <Clock className="w-3 h-3 shrink-0" /> {fieldLabels.endTimeLabel}
                </label>
                <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className="w-full px-2.5 py-2 text-[12px] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]" />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-medium text-[#6B6B6B] flex items-center gap-1 mb-1">
                <LocationIcon className="w-3.5 h-3.5 shrink-0" /> {fieldLabels.locationLabel}
              </label>
              <input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder={fieldLabels.locationPlaceholder}
                className="w-full px-3 py-2 text-[12.5px] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
              />
            </div>
          </div>

          {/* Models Selection */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#8A8A8A] flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" /> Roster Evento — Modelle assegnate a questo evento ({selectedModelIds.length})
              </p>
              <input
                value={modelSearch}
                onChange={(e) => setModelSearch(e.target.value)}
                placeholder="Cerca modella…"
                className="px-2.5 py-1 text-[11.5px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none"
              />
            </div>
            {models.length === 0 ? (
              <p className="text-[12px] text-[#8A8A8A] bg-[#F8F8F7] rounded-xl p-4 text-center">
                Nessuna modella in archivio — puoi comunque creare il progetto e assegnarle dopo.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-44 overflow-y-auto pr-1">
                {filteredModels.map((m) => {
                  const active = selectedModelIds.includes(m.id);
                  return (
                    <button
                      type="button"
                      key={m.id}
                      onClick={() => toggleModel(m.id)}
                      className={`flex items-center gap-2 p-2 rounded-xl border text-left transition-colors ${
                        active ? 'bg-[#111111] text-white border-[#111111]' : 'bg-white border-[#E5E5E5] hover:border-[#111111]'
                      }`}
                    >
                      <img src={m.cover} alt={m.name} className="w-7 h-9 rounded object-cover shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[11.5px] font-semibold whitespace-normal break-words leading-snug">{m.name}</p>
                        <p className={`text-[10px] whitespace-normal break-words leading-snug ${active ? 'text-white/70' : 'text-[#8A8A8A]'}`}>{m.city}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Usage Rights & Exclusivity */}
          <div className="rounded-xl border border-[#E5E5E5] bg-white p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#111111] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" /> Usage Rights &amp; Exclusivity Terms
              </p>
              {eventType !== 'job' && (
                <label className="flex items-center gap-1.5 text-[11.5px] text-[#6B6B6B] cursor-pointer">
                  <input type="checkbox" checked={includeRights} onChange={(e) => setIncludeRights(e.target.checked)} className="accent-[#111111]" />
                  Configura ora
                </label>
              )}
            </div>
            {shouldConfigureRights && (
              <div className="space-y-3 pt-1">
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Inizio Diritti</label>
                    <input type="date" value={rightsStartDate} onChange={(e) => setRightsStartDate(e.target.value)} className="w-full px-2.5 py-1.5 text-[12px] bg-[#F8F8F7] rounded-lg outline-none" />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Territorio</label>
                    <select value={rightsTerritory} onChange={(e) => setRightsTerritory(e.target.value as RightsTerritory)} className="w-full px-2.5 py-1.5 text-[12px] bg-[#F8F8F7] rounded-lg outline-none">
                      {ALL_RIGHTS_TERRITORIES.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {RIGHTS_DURATION_OPTIONS.map((opt) => (
                    <button
                      type="button"
                      key={opt.id}
                      onClick={() => setRightsDuration(opt.id)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                        rightsDuration === opt.id ? 'bg-[#111111] text-white border-[#111111]' : 'bg-white text-[#6B6B6B] border-[#E5E5E5]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                  <span className="ml-auto text-[11px] text-[#6B6B6B]">
                    Scade: <strong>{formatItalianShortDate(expirationPreview)}</strong>
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {availableUsageChannels.map((ch) => (
                    <button
                      type="button"
                      key={ch}
                      onClick={() => toggleChannel(ch)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border ${
                        rightsChannels.includes(ch) ? 'bg-[#111111] text-white border-[#111111]' : 'bg-[#F8F8F7] text-[#6B6B6B] border-transparent'
                      }`}
                    >
                      {ch}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <label className="flex items-center gap-2 text-[12px] font-semibold cursor-pointer">
                    <input type="checkbox" checked={exclEnabled} onChange={(e) => setExclEnabled(e.target.checked)} className="accent-[#111111]" />
                    Esclusiva Merceologica
                  </label>
                  {exclEnabled && (
                    <select value={exclCategory} onChange={(e) => setExclCategory(e.target.value as ProductCategory)} className="px-2.5 py-1.5 text-[12px] bg-[#F8F8F7] rounded-lg outline-none">
                      {Array.from(new Set([...availableExclusivitySectors, exclCategory].filter(Boolean))).map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  )}
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Note</label>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none resize-none" />
          </div>
        </div>

        <div className="px-6 py-3.5 border-t border-[#E5E5E5] bg-[#FAFAF9] flex justify-end gap-2 shrink-0">
          <button onClick={onClose} className="px-4 py-2 rounded-lg border border-[#E5E5E5] bg-white text-[12px] font-medium text-[#6B6B6B]">Annulla</button>
          <button
            disabled={!canSubmit}
            onClick={handleSubmit}
            className="flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#111111] text-white text-[12.5px] font-semibold hover:bg-[#2A2A2A] disabled:opacity-40"
          >
            <Check className="w-4 h-4" /> Crea Progetto &amp; Booking
          </button>
        </div>
      </div>
    </div>
  );
}

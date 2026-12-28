import { useMemo, useState } from 'react';
import { Calendar, CheckCircle2, ShieldCheck, X } from 'lucide-react';
import {
  ALL_PRODUCT_CATEGORIES,
  ALL_RIGHTS_CHANNELS,
  ALL_RIGHTS_TERRITORIES,
  RIGHTS_DURATION_OPTIONS,
  computeExpirationDate,
  formatItalianShortDate,
  inferClientCategory,
  type ProductCategory,
  type RightsChannel,
  type RightsDuration,
  type RightsTerritory,
  type UsageRightsContract,
} from '../lib/usageRightsTypes';
import type { Model } from '../lib/types';

interface Props {
  title?: string;
  client: string;
  campaignTitle: string;
  projectId?: string;
  shootingDate: string;
  models: Model[];
  estimatedFeeEur?: number;
  initialDuration?: RightsDuration;
  initialChannels?: RightsChannel[];
  initialTerritory?: RightsTerritory;
  initialNotes?: string;
  editingContract?: UsageRightsContract;
  usageTypes?: string[];
  exclusivitySectors?: string[];
  onConfirm?: (contracts: UsageRightsContract[]) => void;
  onUpdate?: (contract: UsageRightsContract) => void;
  onSkip?: () => void;
  onClose: () => void;
}

export default function UsageRightsModal({
  title,
  client,
  campaignTitle,
  projectId,
  shootingDate,
  models,
  estimatedFeeEur = 0,
  initialDuration,
  initialChannels,
  initialTerritory,
  initialNotes,
  editingContract,
  usageTypes = [],
  exclusivitySectors = [],
  onConfirm,
  onUpdate,
  onSkip,
  onClose,
}: Props) {
  const isEditing = Boolean(editingContract);
  const resolvedTitle = title ?? (isEditing ? 'Modifica Diritti d’Uso & Esclusiva' : 'Usage Rights & Exclusivity Terms');

  const availableChannels = useMemo(() => {
    const base = usageTypes.length > 0 ? usageTypes : ALL_RIGHTS_CHANNELS;
    const set = new Set<string>(base);
    for (const ch of editingContract?.channels ?? []) set.add(ch);
    for (const ch of initialChannels ?? []) set.add(ch);
    return Array.from(set);
  }, [usageTypes, editingContract, initialChannels]);

  const availableSectors = useMemo(() => {
    const base = exclusivitySectors.length > 0 ? exclusivitySectors : ALL_PRODUCT_CATEGORIES;
    const set = new Set<string>(base);
    if (editingContract?.exclusivityCategory) set.add(editingContract.exclusivityCategory);
    return Array.from(set);
  }, [exclusivitySectors, editingContract]);

  const [matchShootDate, setMatchShootDate] = useState(
    editingContract ? editingContract.rightsStartDate === editingContract.shootingDate : true,
  );
  const [startDate, setStartDate] = useState(editingContract?.rightsStartDate ?? shootingDate);
  const [duration, setDuration] = useState<RightsDuration>(editingContract?.duration ?? initialDuration ?? '12m');
  const [channels, setChannels] = useState<RightsChannel[]>(
    editingContract?.channels?.length
      ? editingContract.channels
      : initialChannels?.length
        ? initialChannels
        : availableChannels.slice(0, Math.min(3, availableChannels.length)),
  );
  const [territory, setTerritory] = useState<RightsTerritory>(editingContract?.territory ?? initialTerritory ?? 'Europa');
  const [exclusivityEnabled, setExclusivityEnabled] = useState(editingContract ? editingContract.exclusivityEnabled : true);
  const [exclusivityCategory, setExclusivityCategory] = useState<ProductCategory>(
    () =>
      editingContract?.exclusivityCategory ??
      inferClientCategory(`${client} ${campaignTitle}`) ??
      availableSectors.find((s) => s === 'Luxury Fashion') ??
      availableSectors[0] ??
      'Luxury Fashion',
  );
  const [valueEur, setValueEur] = useState(editingContract?.estimatedValueEur ?? estimatedFeeEur);
  const [notes, setNotes] = useState(editingContract?.notes ?? initialNotes ?? '');

  const effectiveStartDate = matchShootDate ? shootingDate : startDate;
  const expirationDate = useMemo(
    () => computeExpirationDate(effectiveStartDate, duration),
    [effectiveStartDate, duration],
  );

  const toggleChannel = (ch: RightsChannel) => {
    setChannels((prev) =>
      prev.includes(ch) ? prev.filter((c) => c !== ch) : [...prev, ch],
    );
  };

  const handleConfirm = () => {
    if (editingContract && onUpdate) {
      onUpdate({
        ...editingContract,
        rightsStartDate: effectiveStartDate,
        duration,
        expirationDate,
        channels,
        territory,
        exclusivityEnabled,
        exclusivityCategory: exclusivityEnabled ? exclusivityCategory : undefined,
        estimatedValueEur: Math.max(0, Math.round(valueEur)),
        notes: notes.trim() || undefined,
      });
      return;
    }
    const now = new Date().toISOString();
    const perModelValue = Math.max(1000, Math.round(valueEur / Math.max(1, models.length)));
    const contracts: UsageRightsContract[] = models.map((m) => ({
      id: `ur-${Date.now()}-${m.id.slice(-4)}-${Math.random().toString(36).slice(2, 5)}`,
      modelId: m.id,
      projectId,
      client,
      campaignTitle,
      shootingDate,
      rightsStartDate: effectiveStartDate,
      duration,
      expirationDate,
      channels,
      territory,
      exclusivityEnabled,
      exclusivityCategory: exclusivityEnabled ? exclusivityCategory : undefined,
      estimatedValueEur: perModelValue,
      notes: notes.trim() || undefined,
      createdAt: now,
    }));
    onConfirm?.(contracts);
  };

  return (
    <div className="fixed inset-0 z-[105] flex items-center justify-center md:p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full h-full md:h-auto md:max-w-2xl md:max-h-[90vh] bg-white rounded-none md:rounded-2xl shadow-2xl md:border border-[#E5E5E5] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E5E5E5] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-[#111111] text-white flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8A8A8A]">
                {isEditing ? `Modifica Contratto · ${client}` : `Conferma Job · ${client}`}
              </p>
              <h2 className="text-[16.5px] font-semibold text-[#111111] tracking-tight">{resolvedTitle}</h2>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[#F8F8F7] text-[#6B6B6B]">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Talents summary */}
          <div className="rounded-xl bg-[#FAFAF9] border border-[#EFEFED] p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#8A8A8A]">
                Campagna / Progetto
              </p>
              <p className="text-[13.5px] font-semibold text-[#111111]">{campaignTitle}</p>
            </div>
            <div className="flex items-center -space-x-2">
              {models.map((m) => (
                <img
                  key={m.id}
                  src={m.cover}
                  alt={m.name}
                  title={m.name}
                  className="w-8 h-8 rounded-full object-cover border-2 border-white"
                />
              ))}
            </div>
          </div>

          {/* Rights Start Date */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#8A8A8A] flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" /> Rights Start Date (Data Inizio Diritti)
              </label>
              <label className="flex items-center gap-2 text-[12px] text-[#111111] font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={matchShootDate}
                  onChange={(e) => setMatchShootDate(e.target.checked)}
                  className="w-3.5 h-3.5 accent-[#111111]"
                />
                Coincide con il primo giorno di shooting ({formatItalianShortDate(shootingDate)})
              </label>
            </div>
            {!matchShootDate && (
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full sm:w-64 px-3.5 py-2 rounded-xl bg-[#F8F8F7] border border-[#E5E5E5] text-[13px] outline-none focus:bg-white focus:border-[#111111]"
              />
            )}
          </div>

          {/* Duration Pills + Auto Expiration */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#8A8A8A]">
                Durata Diritti (Duration)
              </label>
              <span className="text-[12px] font-semibold text-[#111111] bg-emerald-50 border border-emerald-200 text-emerald-800 px-2.5 py-0.5 rounded-lg">
                Scadenza: {formatItalianShortDate(expirationDate)}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {RIGHTS_DURATION_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => setDuration(opt.id)}
                  className={`px-3.5 py-2 rounded-xl border text-[12px] font-semibold transition-colors ${
                    duration === opt.id
                      ? 'bg-[#111111] border-[#111111] text-white'
                      : 'bg-white border-[#E5E5E5] text-[#6B6B6B] hover:border-[#111111] hover:text-[#111111]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Channels & Territory */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#8A8A8A]">
                Canali Autorizzati
              </label>
              <div className="flex flex-wrap gap-1.5">
                {availableChannels.map((ch) => {
                  const active = channels.includes(ch);
                  return (
                    <button
                      key={ch}
                      onClick={() => toggleChannel(ch)}
                      className={`px-2.5 py-1.5 rounded-lg border text-[11.5px] font-semibold transition-colors ${
                        active
                          ? 'bg-[#111111] border-[#111111] text-white'
                          : 'bg-white border-[#E5E5E5] text-[#6B6B6B] hover:border-[#111111]'
                      }`}
                    >
                      {ch}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#8A8A8A]">
                Territorio
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {ALL_RIGHTS_TERRITORIES.map((t) => (
                  <button
                    key={t}
                    onClick={() => setTerritory(t)}
                    className={`py-2 rounded-lg border text-[12px] font-semibold transition-colors ${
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

          {/* Product Exclusivity */}
          <div className="rounded-xl border border-[#E5E5E5] p-4 space-y-3 bg-[#FAFAF9]">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[12.5px] font-semibold text-[#111111]">
                  Clausola di Esclusiva Merceologica (Product Exclusivity)
                </p>
                <p className="text-[11px] text-[#8A8A8A]">
                  Attiva l&apos;AI Exclusivity Guard in Browser, Packages e Booking per bloccare brand concorrenti.
                </p>
              </div>
              <div className="flex rounded-lg border border-[#E5E5E5] bg-white p-0.5 shrink-0">
                <button
                  onClick={() => setExclusivityEnabled(true)}
                  className={`px-3 py-1 rounded-md text-[11.5px] font-semibold ${
                    exclusivityEnabled ? 'bg-[#111111] text-white' : 'text-[#6B6B6B]'
                  }`}
                >
                  Sì
                </button>
                <button
                  onClick={() => setExclusivityEnabled(false)}
                  className={`px-3 py-1 rounded-md text-[11.5px] font-semibold ${
                    !exclusivityEnabled ? 'bg-[#111111] text-white' : 'text-[#6B6B6B]'
                  }`}
                >
                  No
                </button>
              </div>
            </div>

            {exclusivityEnabled && (
              <div className="space-y-1.5">
                <label className="text-[10.5px] font-bold uppercase tracking-wider text-[#8A8A8A]">
                  Categoria Merceologica
                </label>
                <select
                  value={exclusivityCategory}
                  onChange={(e) => setExclusivityCategory(e.target.value as ProductCategory)}
                  className="w-full px-3 py-2 rounded-lg bg-white border border-[#E5E5E5] text-[12.5px] font-medium outline-none focus:border-[#111111]"
                >
                  {Array.from(new Set([...availableSectors, exclusivityCategory].filter(Boolean))).map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Value & Notes */}
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#8A8A8A] block mb-1">
                Valore Diritti (EUR)
              </label>
              <input
                type="number"
                value={valueEur}
                onChange={(e) => setValueEur(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-xl bg-[#F8F8F7] border border-[#E5E5E5] text-[13px] font-semibold outline-none focus:bg-white focus:border-[#111111]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#8A8A8A] block mb-1">
                Note Contrattuali (opzionali)
              </label>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Es. Escluso uso PR / media organici non sponsorizzati…"
                className="w-full px-3 py-2 rounded-xl bg-[#F8F8F7] border border-[#E5E5E5] text-[13px] outline-none focus:bg-white focus:border-[#111111]"
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[#E5E5E5] bg-[#FAFAF9] flex flex-wrap items-center justify-between gap-2 shrink-0">
          {onSkip && !isEditing ? (
            <button
              onClick={onSkip}
              className="px-3.5 py-2 text-[12px] font-medium text-[#6B6B6B] hover:text-[#111111]"
            >
              Conferma senza salvare diritti
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#E5E5E5] bg-white text-[12.5px] font-semibold text-[#6B6B6B] hover:text-[#111111]"
            >
              Annulla
            </button>
            <button
              onClick={handleConfirm}
              disabled={!isEditing && models.length === 0}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#111111] text-white text-[12.5px] font-semibold hover:bg-[#2A2A2A] disabled:opacity-40"
            >
              <CheckCircle2 className="w-4 h-4" /> {isEditing ? 'Salva Modifiche' : 'Conferma Job & Salva Diritti'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Plus, MapPin, Building2, Trash2, Info, Edit3 } from 'lucide-react';
import type { LocationPeriod } from '../../lib/modelDetail';
import { MODEL_LOCATIONS_STORAGE_KEY } from '../../lib/seedControl';
import { TAX_RESIDENCE_AREA_LABELS, type Model } from '../../lib/types';
import type { FullEditorTab } from '../ModelFullEditorModal';
import SocialLinksBar from '../SocialLinksBar';
import { buildSocialLinks } from '../../lib/socialLinks';
import { formatClothingSizeFull, formatShoeSizeFull } from '../../lib/sizeCharts';
import {
  useI18n,
  translateEthnicity,
  translateEyeColor,
  translateHairColor,
  translateHairstyle,
} from '../../lib/i18n';

function loadModelLocations(modelId: string): LocationPeriod[] {
  try {
    const raw = localStorage.getItem(MODEL_LOCATIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Record<string, LocationPeriod[]>;
    return Array.isArray(parsed?.[modelId]) ? parsed[modelId] : [];
  } catch {
    return [];
  }
}

function saveModelLocations(modelId: string, periods: LocationPeriod[]): void {
  try {
    const raw = localStorage.getItem(MODEL_LOCATIONS_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, LocationPeriod[]>) : {};
    const next = { ...(parsed && typeof parsed === 'object' ? parsed : {}), [modelId]: periods };
    localStorage.setItem(MODEL_LOCATIONS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

function conv(cm: number) {
  return { inches: (cm / 2.54).toFixed(1) };
}

function MeasureRow({ label, cm, unit = 'cm' }: { label: string; cm: number; unit?: string }) {
  const [system, setSystem] = useState<'eu' | 'us'>('eu');
  const hasValue = Number.isFinite(cm) && cm > 0;
  const val = !hasValue ? '—' : system === 'eu' ? `${cm} ${unit}` : `${conv(cm).inches} in`;
  return (
    <div className="px-3.5 py-3 rounded-lg border border-[#E5E5E5]">
      <div className="flex items-center justify-between">
        <p className="text-[10.5px] uppercase tracking-wider text-[#8A8A8A] font-medium">{label}</p>
        {unit === 'cm' && hasValue && (
          <div className="flex rounded border border-[#E5E5E5] overflow-hidden">
            {(['eu', 'us'] as const).map((s) => (
              <button
                key={s}
                onClick={() => setSystem(s)}
                className={`px-1.5 py-0.5 text-[8.5px] font-bold uppercase transition-colors ${
                  system === s ? 'bg-[#111111] text-white' : 'text-[#B0B0B0] hover:text-[#111111]'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>
      <p className="text-[13px] font-semibold text-[#111111] mt-0.5">{val}</p>
    </div>
  );
}

const LOC_CHIP = {
  current: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  upcoming: 'bg-sky-50 text-sky-700 border-sky-200',
  past: 'bg-neutral-100 text-neutral-600 border-neutral-200',
};


export default function DetailsTab({
  model,
  onToast,
  onEditSection,
}: {
  model: Model;
  onToast: (m: string) => void;
  onEditSection?: (tab: FullEditorTab) => void;
}) {
  const { lang, locale, tr } = useI18n();
  const locLabels: Record<'current' | 'upcoming' | 'past', string> = {
    current: tr('Attuale', 'Current'),
    upcoming: tr('In arrivo', 'Upcoming'),
    past: tr('Passato', 'Past'),
  };
  const [locations, setLocations] = useState<LocationPeriod[]>(() => loadModelLocations(model.id));
  const [addOpen, setAddOpen] = useState(false);
  const [newCity, setNewCity] = useState('');
  const [newFrom, setNewFrom] = useState('');
  const [newTo, setNewTo] = useState('');

  useEffect(() => {
    setLocations(loadModelLocations(model.id));
  }, [model.id]);

  const addPeriod = () => {
    if (!newCity.trim() || !newFrom) return;
    const today = new Date().toISOString().slice(0, 10);
    const kind: LocationPeriod['kind'] =
      newFrom <= today && (!newTo || newTo >= today)
        ? 'current'
        : newTo && newTo < today
          ? 'past'
          : 'upcoming';
    const next: LocationPeriod[] = [
      { id: `l${Date.now()}`, city: newCity.trim(), from: newFrom, to: newTo || null, kind },
      ...locations,
    ];
    setLocations(next);
    saveModelLocations(model.id, next);
    setAddOpen(false);
    setNewCity(''); setNewFrom(''); setNewTo('');
    onToast('Periodo di location aggiunto');
  };

  const removePeriod = (id: string) => {
    const next = locations.filter((l) => l.id !== id);
    setLocations(next);
    saveModelLocations(model.id, next);
  };

  const shoeLabel = model.shoe?.trim() ? formatShoeSizeFull(model.shoe) : '—';
  const clothingLabel = model.sizes?.it?.trim()
    ? formatClothingSizeFull(model.sizes.it, model.division)
    : '';
  const sizesValue = clothingLabel
    ? `${clothingLabel}${model.cup ? ` · Coppa ${model.cup}` : ''}`
    : (model.cup ? `Coppa ${model.cup}` : '—');

  const details: [string, string][] = [
    [tr('Ethnicity / Etnia', 'Ethnicity'), model.ethnicity ? translateEthnicity(model.ethnicity, lang) : '—'],
    ['Hairstyle', model.hairstyle ? translateHairstyle(model.hairstyle, lang) : '—'],
    [tr('Tono pelle', 'Skin tone'), model.skinTone || '—'],
    [tr('Taglie (EU / US / UK)', 'Sizes (EU / US / UK)'), sizesValue],
    [tr('Peso', 'Weight'), model.weightKg > 0 ? `${model.weightKg} kg` : '—'],
    [tr('Denti', 'Teeth'), model.teethDesc || (model.traits?.teeth ? tr('Denti perfetti / sorriso regolare', 'Perfect teeth / even smile') : '—')],
    [tr('Piercing', 'Piercings'), model.traits?.piercings ? tr('Sì', 'Yes') : 'No'],
    [tr('Tatuaggi', 'Tattoos'), model.traits?.tattoos ? (model.tattoosDesc || tr('Sì', 'Yes')) : 'No'],
    [tr('Lentiggini', 'Freckles'), model.traits?.freckles ? tr('Sì', 'Yes') : 'No'],
    [tr('Cicatrici', 'Scars'), model.traits?.scars ? tr('Sì', 'Yes') : 'No'],
    [tr('Sport / Skill', 'Sports / Skills'), model.sportDesc || (model.skills?.length ? model.skills.join(', ') : '—')],
    [tr('Lingue', 'Languages'), model.languages?.length ? model.languages.join(', ') : '—'],
  ];

  const hasMotherAgency = Boolean((model.motherAgencyDetails?.name || model.motherAgency || '').trim());
  const savedReps = Array.isArray(model.representations) ? model.representations : [];
  const hasAnyAgency = hasMotherAgency || savedReps.length > 0;

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center justify-between mb-2.5">
          <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[#8A8A8A]">{tr('Misure & Caratteristiche', 'Measurements & Details')}</h3>
          {onEditSection && (
            <button
              onClick={() => onEditSection('misure')}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#E5E5E5] text-[11px] font-medium text-[#111111] hover:bg-[#F8F8F7]"
            >
              <Edit3 className="w-3 h-3" /> {tr('Modifica Misure', 'Edit Measurements')}
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          <MeasureRow label={tr('Altezza', 'Height')} cm={model.heightCm} />
          <MeasureRow label={tr('Busto', 'Bust')} cm={model.bust} />
          <MeasureRow label={tr('Vita', 'Waist')} cm={model.waist} />
          <MeasureRow label={tr('Fianchi', 'Hips')} cm={model.hips} />
          <div className="px-3.5 py-3 rounded-lg border border-[#E5E5E5]">
            <p className="text-[10.5px] uppercase tracking-wider text-[#8A8A8A] font-medium">{tr('Scarpa', 'Shoes')}</p>
            <p className="text-[13px] font-semibold text-[#111111] mt-0.5">{shoeLabel}</p>
          </div>
          <div className="px-3.5 py-3 rounded-lg border border-[#E5E5E5]">
            <p className="text-[10.5px] uppercase tracking-wider text-[#8A8A8A] font-medium">{tr('Occhi / Capelli', 'Eyes / Hair')}</p>
            <p className="text-[13px] font-semibold text-[#111111] mt-0.5">
              {model.eyes || model.hair
                ? `${model.eyes ? translateEyeColor(model.eyes, lang) : '—'} · ${model.hair ? translateHairColor(model.hair, lang) : '—'}`
                : '—'}
            </p>
          </div>
        </div>
        <div className="mt-2 space-y-1.5">
          {details.map(([label, value]) => (
            <div key={label} className="flex items-start gap-3 px-3.5 py-2.5 rounded-lg border border-[#E5E5E5]">
              <span className="text-[11.5px] text-[#8A8A8A] w-36 shrink-0">{label}</span>
              <span className="text-[12.5px] text-[#111111]">{value}</span>
            </div>
          ))}
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-2.5">
          <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[#8A8A8A]">
            Social Media &amp; Digital Presence
          </h3>
          {onEditSection && (
            <button
              onClick={() => onEditSection('anagrafica')}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#E5E5E5] text-[11px] font-medium text-[#111111] hover:bg-[#F8F8F7]"
            >
              <Edit3 className="w-3 h-3" /> Modifica Social
            </button>
          )}
        </div>
        {buildSocialLinks(model).length > 0 ? (
          <SocialLinksBar model={model} variant="list" />
        ) : (
          <div className="px-3.5 py-3 rounded-lg border border-dashed border-[#D4D4D4] text-[12px] text-[#8A8A8A]">
            Nessun canale social configurato.
          </div>
        )}
        {model.socialNotes?.trim() && (
          <div className="mt-2 px-3.5 py-2.5 rounded-lg bg-[#FAFAF9] border border-[#E5E5E5]">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A] mb-0.5">
              Engagement / Note Social
            </p>
            <p className="text-[12px] text-[#111111] leading-relaxed">{model.socialNotes}</p>
          </div>
        )}
      </div>

      <div>
        <div className="flex items-center justify-between mb-2.5">
          <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[#8A8A8A]">
            {tr('Logistica & Alloggio', 'Logistics & Accommodation')}
          </h3>
          {onEditSection && (
            <button
              onClick={() => onEditSection('anagrafica')}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#E5E5E5] text-[11px] font-medium text-[#111111] hover:bg-[#F8F8F7]"
            >
              <Edit3 className="w-3 h-3" /> {tr('Modifica', 'Edit')}
            </button>
          )}
        </div>
        <div className="grid sm:grid-cols-2 gap-2.5">
          <div className="px-3.5 py-3 rounded-lg border border-[#E5E5E5] bg-white">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A]">
              {tr('Città / Paese di Residenza', 'City / Country of Residence')}
            </p>
            <p className="text-[13px] font-semibold text-[#111111] mt-1">
              {model.city?.trim() || '—'}
            </p>
            <p className="text-[10.5px] text-[#8A8A8A] mt-0.5">
              {tr('Base abituale per valutare voli, treni o trasferte', 'Home base for flights, trains & travel planning')}
            </p>
          </div>
          <div className={`px-3.5 py-3 rounded-lg border ${
            model.status === 'in-town'
              ? 'border-emerald-200 bg-emerald-50/40'
              : 'border-[#E5E5E5] bg-white'
          }`}>
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A]">
                {tr('Indirizzo Alloggio in In Town', 'In Town Accommodation / Address')}
              </p>
              {model.status === 'in-town' && (
                <span className="px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[9.5px] font-bold">
                  In Town
                </span>
              )}
            </div>
            <p className="text-[13px] font-semibold text-[#111111] mt-1">
              {model.inTownAddress?.trim() || '—'}
            </p>
            <p className="text-[10.5px] text-[#8A8A8A] mt-0.5">
              {tr('Usato per driver, ritiri e Call Sheet nei giorni In Town', 'Used for drivers, pickups & Call Sheets while In Town')}
            </p>
          </div>
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-2.5">
          <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[#8A8A8A]">Location & Viaggi</h3>
          <button
            onClick={() => setAddOpen(true)}
            className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#E5E5E5] text-[11px] font-medium text-[#111111] hover:bg-[#F8F8F7] transition-colors"
          >
            <Plus className="w-3 h-3" /> Aggiungi Periodo
          </button>
        </div>
        {locations.length === 0 ? (
          <div className="py-6 px-4 text-center rounded-xl border border-dashed border-[#D4D4D4] bg-[#FAFAF9] space-y-2">
            <MapPin className="w-5 h-5 text-[#B0B0B0] mx-auto" />
            <p className="text-[12.5px] font-medium text-[#111111]">Nessuna location o viaggio registrato</p>
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#111111] text-white text-[11.5px] font-semibold hover:bg-[#2A2A2A] transition-colors"
            >
              <Plus className="w-3 h-3" /> Aggiungi Periodo
            </button>
          </div>
        ) : (
          <div className="relative pl-4 space-y-3 border-l border-[#E5E5E5] ml-2">
            {locations.map((l) => (
              <div key={l.id} className="relative group">
                <span className={`absolute -left-[21px] top-2.5 w-2.5 h-2.5 rounded-full border-2 border-white ${
                  l.kind === 'current' ? 'bg-emerald-500' : l.kind === 'upcoming' ? 'bg-sky-500' : 'bg-[#D4D4D4]'
                }`} />
                <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border border-[#E5E5E5] bg-white">
                  <MapPin className="w-3.5 h-3.5 text-[#8A8A8A] shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-[12.5px] font-semibold text-[#111111]">{l.city}</p>
                    <p className="text-[11px] text-[#8A8A8A]">
                      {new Date(l.from).toLocaleDateString(locale)} → {l.to ? new Date(l.to).toLocaleDateString(locale) : tr('in corso', 'ongoing')}
                    </p>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[9.5px] font-semibold border ${LOC_CHIP[l.kind]}`}>{locLabels[l.kind]}</span>
                  <button onClick={() => removePeriod(l.id)} className="p-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity" aria-label="Rimuovi periodo">
                    <Trash2 className="w-3 h-3 text-[#B0B0B0] hover:text-red-500" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <div className="flex items-center justify-between mb-2.5">
          <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[#8A8A8A]">Agenzie & Rappresentanze</h3>
          {onEditSection && (
            <button
              onClick={() => onEditSection('rappresentanze')}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#E5E5E5] text-[11px] font-medium text-[#111111] hover:bg-[#F8F8F7]"
            >
              <Edit3 className="w-3 h-3" /> Gestisci Rappresentanze
            </button>
          )}
        </div>
        {!hasAnyAgency ? (
          <div className="py-6 px-4 text-center rounded-xl border border-dashed border-[#D4D4D4] bg-[#FAFAF9] space-y-2">
            <Building2 className="w-5 h-5 text-[#B0B0B0] mx-auto" />
            <p className="text-[12.5px] font-medium text-[#111111]">Nessuna rappresentanza estera registrata</p>
            {onEditSection && (
              <button
                type="button"
                onClick={() => onEditSection('rappresentanze')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#111111] text-white text-[11.5px] font-semibold hover:bg-[#2A2A2A] transition-colors"
              >
                <Plus className="w-3 h-3" /> Aggiungi Agenzia
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {hasMotherAgency && (
              <div className="flex items-center gap-3 px-3.5 py-3 rounded-lg border border-[#E5E5E5]">
                <div className="w-9 h-9 rounded-lg bg-[#F8F8F7] flex items-center justify-center shrink-0">
                  <Building2 className="w-4 h-4 text-[#6B6B6B]" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[12.5px] font-semibold text-[#111111]">
                    {model.motherAgencyDetails?.name || model.motherAgency}
                  </p>
                  <p className="text-[11px] text-[#8A8A8A]">
                    {model.motherAgencyDetails?.fiscalArea ? `${TAX_RESIDENCE_AREA_LABELS[model.motherAgencyDetails.fiscalArea]} · ` : ''}
                    {model.motherAgencyDetails?.contactName ? `${model.motherAgencyDetails.contactName} · ` : ''}
                    {model.motherAgencyDetails?.email ? `${model.motherAgencyDetails.email} · ` : ''}
                    {typeof model.motherAgencyDetails?.commissionPct === 'number'
                      ? `Split ${model.motherAgencyDetails.commissionPct}%`
                      : 'Split non indicato'}
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[9.5px] font-semibold border shrink-0 bg-[#111111] text-white border-[#111111]">
                  Mother Agency
                </span>
              </div>
            )}
            {savedReps.map((rep) => (
              <div key={rep.id} className="flex items-center gap-3 px-3.5 py-3 rounded-lg border border-[#E5E5E5]">
                <div className="w-9 h-9 rounded-lg bg-[#F8F8F7] flex items-center justify-center shrink-0">
                  <Building2 className="w-4 h-4 text-[#6B6B6B]" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[12.5px] font-semibold text-[#111111]">
                    {rep.agencyName || 'Agenzia Partner'} · {rep.cityMarket || 'Mercato'}
                  </p>
                  <p className="text-[11px] text-[#8A8A8A]">
                    {rep.startDate ? new Date(rep.startDate).toLocaleDateString('it-IT') : '—'} —{' '}
                    {rep.endDate ? new Date(rep.endDate).toLocaleDateString('it-IT') : 'in corso'} · Split {rep.commissionSplitPct}%
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[9.5px] font-semibold border shrink-0 bg-[#F8F8F7] text-[#525252] border-[#E5E5E5]">
                  {rep.status}
                </span>
              </div>
            ))}
          </div>
        )}
        <p className="text-[11px] text-[#B0B0B0] mt-2 flex items-center gap-1">
          <Info className="w-3 h-3" /> I contratti in scadenza entro 60 giorni generano un alert automatico in cima alla scheda.
        </p>
      </div>

      {addOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => setAddOpen(false)} />
          <div className="relative w-full max-w-xs bg-white rounded-2xl shadow-2xl p-5">
            <h3 className="text-[14px] font-semibold text-[#111111] mb-4">Nuovo periodo location</h3>
            <input
              value={newCity}
              onChange={(e) => setNewCity(e.target.value)}
              placeholder="Città (es. Parigi — Placement)"
              className="w-full px-3 py-2 text-[13px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:border-[#E5E5E5] mb-2"
            />
            <div className="grid grid-cols-2 gap-2 mb-4">
              <input type="date" value={newFrom} onChange={(e) => setNewFrom(e.target.value)} className="px-2.5 py-2 text-[12px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:border-[#E5E5E5]" />
              <input type="date" value={newTo} onChange={(e) => setNewTo(e.target.value)} className="px-2.5 py-2 text-[12px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:border-[#E5E5E5]" />
            </div>
            <button onClick={addPeriod} className="w-full py-2 bg-[#111111] text-white text-[12.5px] font-semibold rounded-lg hover:bg-[#2A2A2A] transition-colors">
              Aggiungi
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

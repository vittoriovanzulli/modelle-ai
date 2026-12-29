import { useState } from 'react';
import {
  SlidersHorizontal, Bookmark, RotateCcw, Save, Plus, Zap, UserCheck, CalendarClock, X, Search, Trash2,
} from 'lucide-react';
import {
  DEFAULT_FILTERS, BOARDS, ROSTER_DEPARTMENTS, ALL_TAGS, EYE_COLORS, HAIR_COLORS, HAIRSTYLES, ETHNICITIES,
  TRAIT_LABELS, CUPS, CURRENT_USER, normalizeHairstyle, normalizeRosterDepartments,
  type FilterState, type Board, type RosterDepartment, type TraitKey, type TraitFilter,
  type SavedSearch, type ModelSet,
} from '../lib/types';
import {
  buildDefaultFilters,
  clampFiltersToBounds,
  countActiveFilters,
  FALLBACK_MEASUREMENT_BOUNDS,
  type MeasurementBounds,
} from '../lib/modelFilter';
import { formatClothingRangeLabel, formatShoeRangeLabel } from '../lib/sizeCharts';
import {
  useI18n,
  translateHairColor,
  translateHairstyle,
  translateEyeColor,
  translateEthnicity,
  translateTrait,
} from '../lib/i18n';

export type SmartListId = 'today' | 'intown' | 'mine';

interface SmartList {
  id: SmartListId;
  name: string;
  description: string;
}

const SMART_LISTS: SmartList[] = [
  { id: 'today', name: 'Models Working Today', description: 'Job confermati o in town oggi' },
  { id: 'intown', name: 'In Town', description: 'Fisicamente in città' },
  { id: 'mine', name: 'My Models', description: `Roster di ${CURRENT_USER}` },
];

function cmToFeetInches(cm: number): string {
  const totalInches = Math.round(cm / 2.54);
  const feet = Math.floor(totalInches / 12);
  const inches = totalInches % 12;
  return `${feet}'${inches}"`;
}

interface Props {
  filters: FilterState;
  onChange: (f: FilterState) => void;
  onResetAll: () => void;
  resultCount: number;
  savedSearches: SavedSearch[];
  onSaveSearch: (name: string) => void;
  onDeleteSavedSearch: (id: string) => void;
  sets: ModelSet[];
  activeSetId: string | null;
  activeSmartList: SmartListId | null;
  onOpenSet: (id: string) => void;
  onAddSet: (name: string) => void;
  onDeleteSet: (id: string) => void;
  onOpenSmartList: (id: SmartListId) => void;
  onClose: () => void;
  open: boolean;
  smartListCounts: Record<SmartListId, number>;
  bounds?: MeasurementBounds;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A] mb-2">{title}</p>
      {children}
    </div>
  );
}

function Chip({ active, children, onClick }: { active: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`px-2 py-1 rounded-full text-[10.5px] font-medium border transition-colors ${
        active ? 'bg-[#111111] text-white border-[#111111]' : 'bg-white text-[#6B6B6B] border-[#E5E5E5] hover:border-[#B0B0B0]'
      }`}
    >
      {children}
    </button>
  );
}

function RangeSlider({
  label, displayValue, min, max, absMin, absMax, onMin, onMax,
}: {
  label: string;
  displayValue: string;
  min: number;
  max: number;
  absMin: number;
  absMax: number;
  onMin: (v: number) => void;
  onMax: (v: number) => void;
}) {
  const safeAbsMax = absMax > absMin ? absMax : absMin + 1;
  const span = safeAbsMax - absMin;
  const clampedMin = Math.max(absMin, Math.min(min, safeAbsMax));
  const clampedMax = Math.max(clampedMin, Math.min(max, safeAbsMax));
  const lo = ((clampedMin - absMin) / span) * 100;
  const hi = ((clampedMax - absMin) / span) * 100;
  const mid = (absMin + safeAbsMax) / 2;

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 mb-1.5">
        <span className="text-[11.5px] font-medium text-[#111111]">{label}</span>
        <span className="text-[10px] text-[#8A8A8A] text-right whitespace-normal break-words leading-snug">{displayValue}</span>
      </div>
      <div className="relative h-5">
        <div className="absolute top-1/2 -translate-y-1/2 w-full h-1 rounded-full bg-[#E5E5E5]" />
        <div
          className="absolute top-1/2 -translate-y-1/2 h-1 rounded-full bg-[#111111]"
          style={{ left: `${lo}%`, right: `${100 - hi}%` }}
        />
        <input
          type="range"
          min={absMin}
          max={safeAbsMax}
          value={clampedMin}
          onChange={(e) => onMin(Math.min(Number(e.target.value), clampedMax - 1))}
          className={`absolute inset-0 w-full appearance-none bg-transparent pointer-events-none ${clampedMin >= mid ? 'z-20' : 'z-10'} [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-[#111111] [&::-webkit-slider-thumb]:cursor-pointer [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:w-3.5 [&::-moz-range-thumb]:h-3.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-white [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-[#111111] [&::-moz-range-thumb]:cursor-pointer`}
          aria-label={`${label} minimo`}
        />
        <input
          type="range"
          min={absMin}
          max={safeAbsMax}
          value={clampedMax}
          onChange={(e) => onMax(Math.max(Number(e.target.value), clampedMin + 1))}
          className={`absolute inset-0 w-full appearance-none bg-transparent pointer-events-none ${clampedMin >= mid ? 'z-10' : 'z-20'} [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-[#111111] [&::-webkit-slider-thumb]:cursor-pointer [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:w-3.5 [&::-moz-range-thumb]:h-3.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-white [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-[#111111] [&::-moz-range-thumb]:cursor-pointer`}
          aria-label={`${label} massimo`}
        />
      </div>
    </div>
  );
}

function TraitToggle({ label, value, onChange }: { label: string; value: TraitFilter; onChange: (v: TraitFilter) => void }) {
  const { t } = useI18n();
  const options: TraitFilter[] = ['any', 'yes', 'no'];
  const labels: Record<TraitFilter, string> = { any: t.common.any, yes: t.common.yes, no: t.common.no };
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-[11.5px] text-[#111111]">{label}</span>
      <div className="flex rounded-md border border-[#E5E5E5] overflow-hidden shrink-0">
        {options.map((o) => (
          <button
            key={o}
            onClick={() => onChange(o)}
            className={`px-2 py-0.5 text-[10px] font-semibold transition-colors ${
              value === o ? 'bg-[#111111] text-white' : 'text-[#8A8A8A] hover:bg-[#F8F8F7]'
            }`}
            aria-label={`${label}: ${o === 'any' ? 'Indifferente' : labels[o]}`}
          >
            {labels[o]}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function FilterSidebar({
  filters,
  onChange,
  onResetAll,
  resultCount,
  savedSearches,
  onSaveSearch,
  onDeleteSavedSearch,
  sets,
  activeSetId,
  activeSmartList,
  onOpenSet,
  onAddSet,
  onDeleteSet,
  onOpenSmartList,
  onClose,
  open,
  smartListCounts,
  bounds = FALLBACK_MEASUREMENT_BOUNDS,
}: Props) {
  const { lang, t, fmt } = useI18n();
  const [tab, setTab] = useState<'filters' | 'saved'>('filters');
  const smartLists: SmartList[] = [
    { id: 'today', name: t.browser.smartToday, description: t.browser.smartTodayDesc },
    { id: 'intown', name: t.browser.smartInTown, description: t.browser.smartInTownDesc },
    { id: 'mine', name: t.browser.smartMine, description: fmt(t.browser.smartMineDesc, { name: CURRENT_USER }) },
  ];
  const [tagSearch, setTagSearch] = useState('');
  const [saveOpen, setSaveOpen] = useState(false);
  const [searchName, setSearchName] = useState('');
  const [newSetOpen, setNewSetOpen] = useState(false);
  const [newSetName, setNewSetName] = useState('');

  const toggle = <T,>(arr: T[], v: T): T[] => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  const visibleTags = ALL_TAGS.filter((t) =>
    t.toLowerCase().includes(tagSearch.trim().toLowerCase()),
  );

  const handleCupClick = (idx: number) => {
    const isFullRange = filters.cupMin === 0 && filters.cupMax === CUPS.length - 1;
    if (isFullRange) {
      onChange({ ...filters, cupMin: idx, cupMax: idx });
      return;
    }
    if (filters.cupMin === idx && filters.cupMax === idx) {
      onChange({ ...filters, cupMin: 0, cupMax: CUPS.length - 1 });
      return;
    }
    if (idx < filters.cupMin) {
      onChange({ ...filters, cupMin: idx });
      return;
    }
    if (idx > filters.cupMax) {
      onChange({ ...filters, cupMax: idx });
      return;
    }
    onChange({ ...filters, cupMin: idx, cupMax: idx });
  };

  const activeCount = countActiveFilters(filters, bounds);

  const clampedHeightMin = Math.max(bounds.height.min, Math.min(filters.heightMin, bounds.height.max));
  const clampedHeightMax = Math.max(clampedHeightMin, Math.min(filters.heightMax, bounds.height.max));
  const clampedBustMin = Math.max(bounds.bust.min, Math.min(filters.bustMin, bounds.bust.max));
  const clampedBustMax = Math.max(clampedBustMin, Math.min(filters.bustMax, bounds.bust.max));
  const clampedWaistMin = Math.max(bounds.waist.min, Math.min(filters.waistMin, bounds.waist.max));
  const clampedWaistMax = Math.max(clampedWaistMin, Math.min(filters.waistMax, bounds.waist.max));
  const clampedHipsMin = Math.max(bounds.hips.min, Math.min(filters.hipsMin, bounds.hips.max));
  const clampedHipsMax = Math.max(clampedHipsMin, Math.min(filters.hipsMax, bounds.hips.max));
  const clampedSizeMin = Math.max(bounds.size.min, Math.min(filters.sizeMin, bounds.size.max));
  const clampedSizeMax = Math.max(clampedSizeMin, Math.min(filters.sizeMax, bounds.size.max));
  const clampedShoeMin = Math.max(bounds.shoe.min, Math.min(filters.shoeMin, bounds.shoe.max));
  const clampedShoeMax = Math.max(clampedShoeMin, Math.min(filters.shoeMax, bounds.shoe.max));
  const clampedWeightMin = Math.max(bounds.weight.min, Math.min(filters.weightMin, bounds.weight.max));
  const clampedWeightMax = Math.max(clampedWeightMin, Math.min(filters.weightMax, bounds.weight.max));

  return (
    <aside
      className={`fixed inset-0 z-50 md:static md:z-auto shrink-0 transition-all duration-300 overflow-hidden md:border-r border-[#E5E5E5] bg-white ${
        open ? 'flex flex-col w-full md:w-[288px]' : 'hidden md:block md:w-0'
      }`}
    >
      <div className="w-full md:w-[288px] h-full flex flex-col">
        <div className="flex items-center gap-2 px-3.5 h-14 border-b border-[#E5E5E5] shrink-0">
          <div className="flex rounded-lg bg-[#F8F8F7] p-0.5 flex-1 min-w-0">
            <button
              onClick={() => setTab('filters')}
              className={`flex-1 flex items-center justify-center gap-1 py-1.5 min-h-[36px] rounded-md text-[10px] font-bold tracking-wide transition-colors ${
                tab === 'filters' ? 'bg-white text-[#111111] shadow-sm' : 'text-[#8A8A8A] hover:text-[#111111]'
              }`}
            >
              <SlidersHorizontal className="w-3 h-3 shrink-0" />
              <span>{t.browser.filtersTab}</span>
              {activeCount > 0 && (
                <span className="px-1 rounded-full text-[8.5px] bg-[#111111] text-white leading-tight">{activeCount}</span>
              )}
            </button>
            <button
              onClick={() => setTab('saved')}
              className={`flex-1 flex items-center justify-center gap-1 py-1.5 min-h-[36px] rounded-md text-[10px] font-bold tracking-wide transition-colors whitespace-nowrap px-1.5 ${
                tab === 'saved' ? 'bg-white text-[#111111] shadow-sm' : 'text-[#8A8A8A] hover:text-[#111111]'
              }`}
            >
              <Bookmark className="w-3 h-3 shrink-0" />
              <span>{t.browser.savedSearchesTab}</span>
            </button>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-[#F8F8F7] rounded-md shrink-0 min-h-[40px] min-w-[40px] flex items-center justify-center"
            aria-label={t.browser.hidePanel}
          >
            <X className="w-5 h-5 md:w-4 md:h-4 text-[#8A8A8A]" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
          {tab === 'filters' ? (
            <>
              <div className="space-y-1.5">
                {([
                  ['mineOnly', <span key="m" className="flex items-center gap-1.5"><UserCheck className="w-3.5 h-3.5" /> {t.browser.mineOnly}</span>],
                  ['inTownOnly', <span key="i" className="flex items-center gap-1.5"><CalendarClock className="w-3.5 h-3.5" /> {t.browser.inTownOnly}</span>],
                ] as [keyof FilterState, React.ReactNode][]).map(([key, label]) => (
                  <button
                    key={key}
                    onClick={() => onChange({ ...filters, [key]: !filters[key] })}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border text-[12px] font-medium transition-colors ${
                      filters[key] ? 'bg-[#111111] text-white border-[#111111]' : 'bg-white text-[#6B6B6B] border-[#E5E5E5] hover:border-[#B0B0B0]'
                    }`}
                  >
                    {label}
                    <span className={`w-7 h-4 rounded-full relative transition-colors ${filters[key] ? 'bg-white/30' : 'bg-[#E5E5E5]'}`}>
                      <span className={`absolute top-0.5 w-3 h-3 rounded-full bg-white transition-all ${filters[key] ? 'left-3.5' : 'left-0.5'}`} />
                    </span>
                  </button>
                ))}
              </div>

              <Section title={t.browser.boardAndDepts}>
                <div className="space-y-2.5">
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-wider text-[#B0B0B0] mb-1.5">{t.browser.board}</p>
                    <div className="flex flex-wrap gap-1">
                      {BOARDS.map((b) => (
                        <Chip
                          key={b}
                          active={filters.divisions.includes(b)}
                          onClick={() => onChange({ ...filters, divisions: toggle<Board>(filters.divisions, b) })}
                        >
                          {b}
                        </Chip>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-wider text-[#B0B0B0] mb-1.5">{t.browser.department}</p>
                    <div className="flex flex-wrap gap-1">
                      {ROSTER_DEPARTMENTS.map((dept) => {
                        const selectedDepts = filters.departments ?? [];
                        return (
                          <Chip
                            key={dept}
                            active={selectedDepts.includes(dept)}
                            onClick={() =>
                              onChange({
                                ...filters,
                                departments: toggle<RosterDepartment>(selectedDepts, dept),
                              })
                            }
                          >
                            {dept}
                          </Chip>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </Section>

              <Section title={t.browser.tags}>
                <div className="relative mb-2">
                  <Search className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    value={tagSearch}
                    onChange={(e) => setTagSearch(e.target.value)}
                    placeholder={t.browser.searchTags}
                    className="w-full pl-8 pr-3 py-1.5 text-[11.5px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#E5E5E5]"
                  />
                </div>
                <div className="flex flex-wrap gap-1">
                  {visibleTags.length > 0 ? visibleTags.map((tag) => (
                    <Chip key={tag} active={filters.tags.includes(tag)} onClick={() => onChange({ ...filters, tags: toggle(filters.tags, tag) })}>{tag}</Chip>
                  )) : (
                    <span className="text-[11px] text-[#B0B0B0]">{t.browser.noTags}</span>
                  )}
                </div>
              </Section>

              <Section title={t.browser.measurementRange}>
                <div className="space-y-3">
                  <RangeSlider
                    label={t.browser.height}
                    displayValue={`${clampedHeightMin}–${clampedHeightMax} cm (${cmToFeetInches(clampedHeightMin)}–${cmToFeetInches(clampedHeightMax)})`}
                    absMin={bounds.height.min}
                    absMax={bounds.height.max}
                    min={clampedHeightMin}
                    max={clampedHeightMax}
                    onMin={(v) => onChange({ ...filters, heightMin: v })}
                    onMax={(v) => onChange({ ...filters, heightMax: v })}
                  />
                  <RangeSlider
                    label={t.browser.bust}
                    displayValue={`${clampedBustMin}–${clampedBustMax} cm`}
                    absMin={bounds.bust.min}
                    absMax={bounds.bust.max}
                    min={clampedBustMin}
                    max={clampedBustMax}
                    onMin={(v) => onChange({ ...filters, bustMin: v })}
                    onMax={(v) => onChange({ ...filters, bustMax: v })}
                  />
                  <RangeSlider
                    label={t.browser.waist}
                    displayValue={`${clampedWaistMin}–${clampedWaistMax} cm`}
                    absMin={bounds.waist.min}
                    absMax={bounds.waist.max}
                    min={clampedWaistMin}
                    max={clampedWaistMax}
                    onMin={(v) => onChange({ ...filters, waistMin: v })}
                    onMax={(v) => onChange({ ...filters, waistMax: v })}
                  />
                  <RangeSlider
                    label={t.browser.hips}
                    displayValue={`${clampedHipsMin}–${clampedHipsMax} cm`}
                    absMin={bounds.hips.min}
                    absMax={bounds.hips.max}
                    min={clampedHipsMin}
                    max={clampedHipsMax}
                    onMin={(v) => onChange({ ...filters, hipsMin: v })}
                    onMax={(v) => onChange({ ...filters, hipsMax: v })}
                  />
                  <RangeSlider
                    label={t.browser.dressSize}
                    displayValue={formatClothingRangeLabel(clampedSizeMin, clampedSizeMax)}
                    absMin={bounds.size.min}
                    absMax={bounds.size.max}
                    min={clampedSizeMin}
                    max={clampedSizeMax}
                    onMin={(v) => onChange({ ...filters, sizeMin: v })}
                    onMax={(v) => onChange({ ...filters, sizeMax: v })}
                  />
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[11.5px] font-medium text-[#111111]">{t.browser.cup}</span>
                      <span className="text-[10px] text-[#8A8A8A]">{CUPS[filters.cupMin]}–{CUPS[filters.cupMax]}</span>
                    </div>
                    <div className="flex gap-1">
                      {CUPS.map((c, i) => (
                        <button
                          key={c}
                          onClick={() => handleCupClick(i)}
                          className={`flex-1 py-1 rounded-md text-[10.5px] font-semibold border transition-colors ${
                            i >= filters.cupMin && i <= filters.cupMax
                              ? 'bg-[#111111] text-white border-[#111111]'
                              : 'border-[#E5E5E5] text-[#8A8A8A] hover:border-[#B0B0B0]'
                          }`}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  </div>
                  <RangeSlider
                    label={t.browser.shoes}
                    displayValue={formatShoeRangeLabel(clampedShoeMin, clampedShoeMax)}
                    absMin={bounds.shoe.min}
                    absMax={bounds.shoe.max}
                    min={clampedShoeMin}
                    max={clampedShoeMax}
                    onMin={(v) => onChange({ ...filters, shoeMin: v })}
                    onMax={(v) => onChange({ ...filters, shoeMax: v })}
                  />
                  <RangeSlider
                    label={t.browser.weight}
                    displayValue={`${clampedWeightMin}–${clampedWeightMax} kg`}
                    absMin={bounds.weight.min}
                    absMax={bounds.weight.max}
                    min={clampedWeightMin}
                    max={clampedWeightMax}
                    onMin={(v) => onChange({ ...filters, weightMin: v })}
                    onMax={(v) => onChange({ ...filters, weightMax: v })}
                  />
                </div>
              </Section>

              <Section title={t.browser.hairColor}>
                <div className="flex flex-wrap gap-1">
                  {HAIR_COLORS.map((c) => (
                    <Chip key={c} active={filters.hair.includes(c)} onClick={() => onChange({ ...filters, hair: toggle(filters.hair, c) })}>
                      {translateHairColor(c, lang)}
                    </Chip>
                  ))}
                </div>
              </Section>

              <Section title={t.browser.hairstyle}>
                <div className="flex flex-wrap gap-1">
                  {HAIRSTYLES.map((h) => (
                    <Chip key={h} active={(filters.hairstyles ?? []).includes(h)} onClick={() => onChange({ ...filters, hairstyles: toggle(filters.hairstyles ?? [], h) })}>
                      {translateHairstyle(h, lang)}
                    </Chip>
                  ))}
                </div>
              </Section>

              <Section title={t.browser.eyeColor}>
                <div className="flex flex-wrap gap-1">
                  {EYE_COLORS.map((c) => (
                    <Chip key={c} active={filters.eyes.includes(c)} onClick={() => onChange({ ...filters, eyes: toggle(filters.eyes, c) })}>
                      {translateEyeColor(c, lang)}
                    </Chip>
                  ))}
                </div>
              </Section>

              <Section title={t.browser.ethnicity}>
                <div className="flex flex-wrap gap-1">
                  {ETHNICITIES.map((eth) => (
                    <Chip
                      key={eth}
                      active={(filters.ethnicities ?? []).includes(eth)}
                      onClick={() =>
                        onChange({ ...filters, ethnicities: toggle(filters.ethnicities ?? [], eth) })
                      }
                    >
                      {translateEthnicity(eth, lang)}
                    </Chip>
                  ))}
                </div>
              </Section>

              <Section title={t.browser.details}>
                <div className="space-y-2">
                  {(Object.keys(TRAIT_LABELS) as TraitKey[]).map((k) => (
                    <TraitToggle
                      key={k}
                      label={translateTrait(k, lang)}
                      value={filters.traits[k]}
                      onChange={(v) => onChange({ ...filters, traits: { ...filters.traits, [k]: v } })}
                    />
                  ))}
                </div>
              </Section>
            </>
          ) : (
            <>
              <Section title={t.browser.smartLists}>
                <div className="space-y-1.5">
                  {smartLists.map((s) => {
                    const active = activeSmartList === s.id;
                    return (
                      <button
                        key={s.id}
                        onClick={() => onOpenSmartList(s.id)}
                        className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg border transition-colors text-left ${
                          active
                            ? 'bg-[#111111] border-[#111111] text-white'
                            : 'border-[#E5E5E5] hover:border-[#B0B0B0] bg-white'
                        }`}
                      >
                        <Zap className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-amber-300' : 'text-amber-500'}`} />
                        <div className="min-w-0 flex-1">
                          <p className={`text-[12px] font-semibold ${active ? 'text-white' : 'text-[#111111]'}`}>{s.name}</p>
                          <p className={`text-[10.5px] ${active ? 'text-white/70' : 'text-[#8A8A8A]'}`}>{s.description}</p>
                        </div>
                        <span className={`px-1.5 py-0.5 rounded-full text-[9.5px] font-bold ${active ? 'bg-white/20 text-white' : 'bg-[#F8F8F7] text-[#6B6B6B]'}`}>
                          {smartListCounts[s.id]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </Section>

              <Section title={`${t.browser.savedSearches} (${savedSearches.length})`}>
                {savedSearches.length === 0 ? (
                  <p className="text-[11.5px] text-[#B0B0B0]">{t.browser.savedSearchesEmpty}</p>
                ) : (
                  <div className="space-y-1">
                    {savedSearches.map((s) => (
                      <div key={s.id} className="group flex items-center gap-1 rounded-lg hover:bg-[#F8F8F7] transition-colors pr-1.5">
                        <button
                          onClick={() => {
                            const legacy = s.filters as Partial<FilterState> & { hairLengths?: string[] };
                            const nextHairstyles = Array.isArray(legacy.hairstyles)
                              ? legacy.hairstyles
                              : Array.isArray(legacy.hairLengths)
                                ? legacy.hairLengths.map(normalizeHairstyle)
                                : [];
                              onChange(
                                clampFiltersToBounds(
                                  {
                                    ...buildDefaultFilters(bounds),
                                    ...s.filters,
                                    divisions: (s.filters.divisions ?? []).filter(
                                      (d): d is Board => d === 'Women' || d === 'Men',
                                    ),
                                    departments: normalizeRosterDepartments(
                                      (s.filters as Partial<FilterState>).departments,
                                    ),
                                    hairstyles: nextHairstyles,
                                    ethnicities: Array.isArray(s.filters.ethnicities) ? s.filters.ethnicities : [],
                                    query: s.filters.query ?? '',
                                  },
                                  bounds,
                                ),
                              );
                            }}
                            className="flex-1 min-w-0 flex items-center gap-2 px-3 py-2 text-left"
                          >
                            <Bookmark className="w-3.5 h-3.5 text-[#8A8A8A] shrink-0" />
                            <span className="min-w-0 flex-1">
                              <span className="block text-[12px] text-[#111111] whitespace-normal break-words leading-snug">{s.name}</span>
                              {((s.filters.divisions?.length ?? 0) > 0 || ((s.filters as Partial<FilterState>).departments?.length ?? 0) > 0) && (
                                <span className="block text-[9.5px] uppercase tracking-wider text-[#8A8A8A] whitespace-normal break-words leading-snug">
                                  {[
                                    ...(s.filters.divisions ?? []).filter((d) => d === 'Women' || d === 'Men'),
                                    ...normalizeRosterDepartments((s.filters as Partial<FilterState>).departments),
                                  ].join(' · ')}
                                </span>
                              )}
                            </span>
                          </button>
                        <button
                          onClick={() => onDeleteSavedSearch(s.id)}
                          aria-label={`Elimina ricerca ${s.name}`}
                          className="p-1 text-[#B0B0B0] hover:text-red-600 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <button
                  onClick={() => setSaveOpen(true)}
                  className="mt-2 w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5E5E5] text-[11.5px] font-semibold text-[#111111] hover:bg-[#F8F8F7] transition-colors"
                >
                  <Save className="w-3.5 h-3.5" /> {t.browser.saveSearch}
                </button>
              </Section>

              <Section title={`${t.browser.manualSets} (${sets.length})`}>
                <div className="space-y-1">
                  {sets.map((s) => {
                    const active = activeSetId === s.id;
                    return (
                      <div
                        key={s.id}
                        className={`group flex items-center gap-1 rounded-lg transition-colors pr-1.5 ${
                          active ? 'bg-[#111111] text-white' : 'hover:bg-[#F8F8F7] text-[#111111]'
                        }`}
                      >
                        <button
                          onClick={() => onOpenSet(s.id)}
                          className="flex-1 min-w-0 flex items-center gap-2 px-3 py-2 text-left"
                        >
                          <Bookmark className={`w-3.5 h-3.5 shrink-0 ${active ? 'fill-white' : 'text-[#8A8A8A]'}`} />
                          <span className="text-[12px] whitespace-normal break-words leading-snug">{s.name}</span>
                          <span className={`ml-auto text-[10px] ${active ? 'text-white/70' : 'text-[#B0B0B0]'}`}>{s.modelIds.length}</span>
                        </button>
                        {sets.length > 1 && (
                          <button
                            onClick={() => onDeleteSet(s.id)}
                            aria-label={`Elimina set ${s.name}`}
                            className={`p-1 opacity-0 group-hover:opacity-100 transition-opacity ${
                              active ? 'text-white/60 hover:text-white' : 'text-[#B0B0B0] hover:text-red-600'
                            }`}
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
                <button
                  onClick={() => setNewSetOpen(true)}
                  className="mt-2 w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-dashed border-[#D4D4D4] text-[11.5px] font-semibold text-[#6B6B6B] hover:border-[#111111] hover:text-[#111111] transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" /> {t.browser.addNewSet}
                </button>
              </Section>
            </>
          )}
        </div>

        <div className="px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-[#E5E5E5] flex items-center gap-3 bg-white shrink-0">
          <button
            onClick={() => {
              setTagSearch('');
              onResetAll();
            }}
            className="flex items-center gap-1.5 min-h-[40px] px-2 text-[12px] text-[#8A8A8A] hover:text-[#111111] transition-colors shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" /> {t.common.reset}
          </button>
          <span className="hidden md:inline ml-auto text-[11.5px] font-semibold text-[#111111]">
            {resultCount} {t.common.profiles}
          </span>
          <button
            onClick={onClose}
            className="md:hidden ml-auto flex-1 min-h-[42px] px-4 rounded-xl bg-[#111111] text-white text-[13px] font-semibold hover:bg-[#2A2A2A] transition-colors"
          >
            {fmt(t.common.showResults, { count: resultCount })}
          </button>
        </div>
      </div>

      {saveOpen && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => setSaveOpen(false)} />
          <div className="relative w-full max-w-xs bg-white rounded-2xl shadow-2xl p-5">
            <h3 className="text-[14px] font-semibold text-[#111111] mb-3">{t.browser.saveSearch}</h3>
            <input
              value={searchName}
              onChange={(e) => setSearchName(e.target.value)}
              autoFocus
              placeholder={t.browser.saveSearchPlaceholder}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && searchName.trim()) {
                  onSaveSearch(searchName.trim());
                  setSaveOpen(false);
                  setSearchName('');
                }
              }}
              className="w-full px-3 py-2 text-[13px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:border-[#E5E5E5] mb-3"
            />
            <div className="flex gap-2 justify-end">
              <button onClick={() => setSaveOpen(false)} className="px-3 py-2 text-[12px] text-[#6B6B6B] hover:text-[#111111]">{t.common.cancel}</button>
              <button
                onClick={() => {
                  if (searchName.trim()) {
                    onSaveSearch(searchName.trim());
                    setSaveOpen(false);
                    setSearchName('');
                  }
                }}
                className="px-4 py-2 bg-[#111111] text-white text-[12.5px] font-semibold rounded-lg hover:bg-[#2A2A2A] transition-colors"
              >
                {t.common.save}
              </button>
            </div>
          </div>
        </div>
      )}

      {newSetOpen && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => setNewSetOpen(false)} />
          <div className="relative w-full max-w-xs bg-white rounded-2xl shadow-2xl p-5">
            <h3 className="text-[14px] font-semibold text-[#111111] mb-3">{t.browser.newSetTitle}</h3>
            <input
              value={newSetName}
              onChange={(e) => setNewSetName(e.target.value)}
              autoFocus
              placeholder={t.browser.newSetPlaceholder}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && newSetName.trim()) {
                  onAddSet(newSetName.trim());
                  setNewSetOpen(false);
                  setNewSetName('');
                }
              }}
              className="w-full px-3 py-2 text-[13px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:border-[#E5E5E5] mb-3"
            />
            <div className="flex gap-2 justify-end">
              <button onClick={() => setNewSetOpen(false)} className="px-3 py-2 text-[12px] text-[#6B6B6B] hover:text-[#111111]">{t.common.cancel}</button>
              <button
                onClick={() => {
                  if (newSetName.trim()) {
                    onAddSet(newSetName.trim());
                    setNewSetOpen(false);
                    setNewSetName('');
                  }
                }}
                className="px-4 py-2 bg-[#111111] text-white text-[12.5px] font-semibold rounded-lg hover:bg-[#2A2A2A] transition-colors"
              >
                {t.browser.createSet}
              </button>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}

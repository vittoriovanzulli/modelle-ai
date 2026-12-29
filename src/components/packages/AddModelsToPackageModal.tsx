import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark, Calendar, Check, RotateCcw, Search, SlidersHorizontal, X,
} from 'lucide-react';
import FilterSidebar, { type SmartListId } from '../FilterSidebar';
import {
  STATUS_LABELS,
  type FilterState,
  type Model,
  type ModelSet,
  type SavedSearch,
  type Status,
} from '../../lib/types';
import {
  areBoundsEqual,
  buildDefaultFilters,
  computeMeasurementBounds,
  countActiveFilters,
  filterModels,
  getSmartListCounts,
  getWorkingTodayIds,
  syncFiltersWithBounds,
} from '../../lib/modelFilter';
import { formatClothingSizeFull, formatShoeSizeFull } from '../../lib/sizeCharts';
import {
  DEFAULT_PACKAGE_ROLES,
  type PackageModelBooks,
  type PackageModelItem,
} from '../../lib/packageTypes';
import {
  DAY_STATUS_LABELS,
  getTodayIso,
  type BookingEvent,
} from '../../lib/bookingTypes';
import { getModelDayEntries } from '../../lib/bookingAi';

const STATUS_BADGE_STYLES: Record<Status, string> = {
  'in-town': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'available': 'bg-sky-50 text-sky-700 border-sky-200',
  'on-option': 'bg-amber-50 text-amber-800 border-amber-200',
  'travelling': 'bg-neutral-100 text-neutral-600 border-neutral-200',
};

interface Props {
  models: Model[];
  sets: ModelSet[];
  bookingEvents?: BookingEvent[];
  savedSearches?: SavedSearch[];
  onSaveSearch?: (name: string, filters: FilterState) => void;
  onDeleteSavedSearch?: (id: string) => void;
  onAddSet?: (name: string) => void;
  onDeleteSet?: (id: string) => void;
  availableRoles?: string[];
  existingItems: PackageModelItem[];
  onSave: (items: PackageModelItem[]) => void;
  onClose: () => void;
}

export default function AddModelsToPackageModal({
  models,
  sets,
  bookingEvents = [],
  savedSearches = [],
  onSaveSearch,
  onDeleteSavedSearch,
  onAddSet,
  onDeleteSet,
  availableRoles,
  existingItems,
  onSave,
  onClose,
}: Props) {
  const measurementBounds = useMemo(() => computeMeasurementBounds(models), [models]);
  const prevBoundsRef = useRef(measurementBounds);
  const [filters, setFilters] = useState<FilterState>(() => buildDefaultFilters(measurementBounds));
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeSetId, setActiveSetId] = useState<string | null>(null);
  const [activeSmartList, setActiveSmartList] = useState<SmartListId | null>(null);
  const [onlySelected, setOnlySelected] = useState(false);
  const [availabilityDate, setAvailabilityDate] = useState<string>(() => getTodayIso());
  const [defaultRole, setDefaultRole] = useState<string>('MODELS');
  const [draft, setDraft] = useState<PackageModelItem[]>(() =>
    existingItems.map((i) => ({ ...i, books: { ...i.books }, selectedPhotos: [...i.selectedPhotos] })),
  );

  useEffect(() => {
    const prev = prevBoundsRef.current;
    if (areBoundsEqual(prev, measurementBounds)) return;
    setFilters((f) => syncFiltersWithBounds(f, prev, measurementBounds));
    prevBoundsRef.current = measurementBounds;
  }, [measurementBounds]);

  const roles = useMemo(() => {
    const s = new Set<string>([...DEFAULT_PACKAGE_ROLES, ...(availableRoles ?? [])]);
    for (const it of draft) s.add(it.role);
    return Array.from(s);
  }, [availableRoles, draft]);

  const workingTodayIds = useMemo(
    () => getWorkingTodayIds(models, bookingEvents),
    [models, bookingEvents],
  );
  const smartListCounts = useMemo(
    () => getSmartListCounts(models, bookingEvents),
    [models, bookingEvents],
  );

  const filteredModels = useMemo(() => {
    const matched = filterModels(models, filters, {
      sets,
      activeSetId,
      activeSmartList,
      workingTodayIds,
      bounds: measurementBounds,
    });
    if (!onlySelected) return matched;
    const ids = new Set(draft.map((i) => i.modelId));
    return matched.filter((m) => ids.has(m.id));
  }, [models, filters, sets, activeSetId, activeSmartList, workingTodayIds, measurementBounds, onlySelected, draft]);

  const activeFilterCount =
    countActiveFilters(filters, measurementBounds) + (activeSetId ? 1 : 0) + (activeSmartList ? 1 : 0);

  const draftMap = useMemo(() => new Map(draft.map((i) => [i.modelId, i])), [draft]);

  const toggleModel = (model: Model) => {
    if (draftMap.has(model.id)) {
      setDraft((prev) => prev.filter((i) => i.modelId !== model.id));
    } else {
      setDraft((prev) => [
        ...prev,
        {
          modelId: model.id,
          role: defaultRole,
          books: { portfolio: true, digitals: true, video: Boolean(model.videoUrl) },
          selectedPhotos: model.photos.slice(0, 4),
          note: '',
        },
      ]);
    }
  };

  const selectAllVisible = () => {
    setDraft((prev) => {
      const existing = new Set(prev.map((i) => i.modelId));
      const additions: PackageModelItem[] = filteredModels
        .filter((m) => !existing.has(m.id))
        .map((m) => ({
          modelId: m.id,
          role: defaultRole,
          books: { portfolio: true, digitals: true, video: Boolean(m.videoUrl) },
          selectedPhotos: m.photos.slice(0, 4),
          note: '',
        }));
      return [...prev, ...additions];
    });
  };

  const toggleBook = (modelId: string, key: keyof PackageModelBooks) => {
    setDraft((prev) =>
      prev.map((i) =>
        i.modelId === modelId ? { ...i, books: { ...i.books, [key]: !i.books[key] } } : i,
      ),
    );
  };

  const updateRole = (modelId: string, role: string) => {
    setDraft((prev) => prev.map((i) => (i.modelId === modelId ? { ...i, role } : i)));
  };

  const resetAllFilters = () => {
    setFilters(buildDefaultFilters(measurementBounds));
    setActiveSetId(null);
    setActiveSmartList(null);
    setOnlySelected(false);
  };

  const visibleUnselectedCount = filteredModels.filter((m) => !draftMap.has(m.id)).length;

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center p-3 sm:p-5">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full max-w-[1260px] h-[90vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 h-14 border-b border-[#E5E5E5] shrink-0">
          <div className="min-w-0">
            <h3 className="text-[14px] font-semibold text-[#111111]">Add Models &amp; Selezione Book</h3>
            <p className="text-[11px] text-[#8A8A8A] whitespace-normal break-words leading-snug">
              Usa tutti i filtri fisici, misure, disponibilità, tag e Smart Sets per selezionare i talenti e i book.
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-[#F8F8F7] rounded-md shrink-0" aria-label="Chiudi">
            <X className="w-4 h-4 text-[#6B6B6B]" />
          </button>
        </div>

        {/* Toolbar */}
        <div className="px-5 py-2.5 border-b border-[#E5E5E5] bg-[#FAFAF9] flex flex-wrap items-center gap-2 shrink-0">
          <button
            onClick={() => setSidebarOpen((v) => !v)}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium rounded-lg border transition-colors ${
              sidebarOpen
                ? 'bg-[#111111] text-white border-[#111111]'
                : 'bg-white text-[#111111] border-[#E5E5E5] hover:bg-[#F8F8F7]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Filtri</span>
            {activeFilterCount > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold leading-none ${
                  sidebarOpen ? 'bg-white text-[#111111]' : 'bg-[#111111] text-white'
                }`}
              >
                {activeFilterCount}
              </span>
            )}
          </button>

          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={filters.query}
              onChange={(e) => setFilters({ ...filters, query: e.target.value })}
              placeholder="Cerca per nome, tag, booker, città o mother agency…"
              className="w-full pl-8 pr-3 py-1.5 text-[12px] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
            />
          </div>

          <label className="flex items-center gap-1.5 px-2.5 py-1 bg-white border border-[#E5E5E5] rounded-lg text-[11px] font-medium text-[#6B6B6B] shrink-0">
            <Calendar className="w-3.5 h-3.5 text-[#8A8A8A]" />
            <span className="hidden sm:inline">Disponibilità:</span>
            <input
              type="date"
              value={availabilityDate}
              onChange={(e) => setAvailabilityDate(e.target.value)}
              className="text-[11.5px] font-semibold text-[#111111] bg-transparent outline-none"
            />
          </label>

          <select
            value={defaultRole}
            onChange={(e) => setDefaultRole(e.target.value)}
            className="px-2.5 py-1.5 text-[12px] bg-white border border-[#E5E5E5] rounded-lg outline-none"
          >
            {roles.map((r) => (
              <option key={r} value={r}>Ruolo default: {r}</option>
            ))}
          </select>

          <button
            onClick={() => setOnlySelected((v) => !v)}
            className={`px-2.5 py-1.5 text-[11.5px] font-medium rounded-lg border transition-colors ${
              onlySelected
                ? 'bg-[#111111] text-white border-[#111111]'
                : 'bg-white text-[#6B6B6B] border-[#E5E5E5] hover:border-[#B0B0B0]'
            }`}
          >
            Solo selezionati ({draft.length})
          </button>

          <span className="text-[11px] font-bold uppercase tracking-wider text-[#8A8A8A] ml-auto">
            {filteredModels.length} {filteredModels.length === 1 ? 'model' : 'models'}
          </span>
        </div>

        {/* Body: FilterSidebar + Model Grid */}
        <div className="flex-1 flex overflow-hidden min-h-0">
          <FilterSidebar
            open={sidebarOpen}
            onClose={() => setSidebarOpen(false)}
            filters={filters}
            onChange={setFilters}
            onResetAll={resetAllFilters}
            resultCount={filteredModels.length}
            savedSearches={savedSearches}
            onSaveSearch={(name) => onSaveSearch?.(name, { ...filters })}
            onDeleteSavedSearch={(id) => onDeleteSavedSearch?.(id)}
            sets={sets}
            activeSetId={activeSetId}
            activeSmartList={activeSmartList}
            onOpenSet={(id) => {
              setActiveSetId(activeSetId === id ? null : id);
              setActiveSmartList(null);
            }}
            onAddSet={(name) => onAddSet?.(name)}
            onDeleteSet={(id) => {
              onDeleteSet?.(id);
              if (activeSetId === id) setActiveSetId(null);
            }}
            onOpenSmartList={(id) => {
              setActiveSmartList(activeSmartList === id ? null : id);
              setActiveSetId(null);
            }}
            smartListCounts={smartListCounts}
            bounds={measurementBounds}
          />

          <div className="flex-1 overflow-y-auto p-5 bg-[#F8F8F7] min-w-0">
            {(activeSetId || activeSmartList || visibleUnselectedCount > 0 || activeFilterCount > 0) && (
              <div className="mb-3.5 flex flex-wrap items-center gap-2">
                {(activeSetId || activeSmartList) && (
                  <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white border border-[#E5E5E5] text-[11.5px]">
                    <Bookmark className="w-3 h-3 text-[#8A8A8A]" />
                    <span className="font-medium text-[#111111]">
                      {activeSetId
                        ? sets.find((s) => s.id === activeSetId)?.name
                        : activeSmartList === 'today'
                          ? 'Models Working Today'
                          : activeSmartList === 'intown'
                            ? 'In Town'
                            : 'My Models'}
                    </span>
                    <button
                      onClick={() => {
                        setActiveSetId(null);
                        setActiveSmartList(null);
                      }}
                      className="ml-1 text-[#8A8A8A] hover:text-[#111111]"
                      aria-label="Rimuovi lista attiva"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}

                {activeFilterCount > 0 && (
                  <button
                    onClick={resetAllFilters}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#E5E5E5] text-[11px] text-[#6B6B6B] hover:text-[#111111] transition-colors"
                  >
                    <RotateCcw className="w-3 h-3" /> Azzera filtri
                  </button>
                )}

                {visibleUnselectedCount > 0 && (
                  <button
                    onClick={selectAllVisible}
                    className="ml-auto px-3 py-1 rounded-lg bg-white border border-[#E5E5E5] text-[11px] font-semibold text-[#111111] hover:border-[#111111] transition-colors"
                  >
                    + Aggiungi tutte le {visibleUnselectedCount} visibili
                  </button>
                )}
              </div>
            )}

            {filteredModels.length === 0 ? (
              <div className="py-20 text-center">
                <p className="text-[14px] font-medium text-[#111111]">
                  Nessuna modella corrisponde ai filtri selezionati.
                </p>
                <button
                  onClick={resetAllFilters}
                  className="mt-2.5 text-[12.5px] text-[#6B6B6B] underline hover:text-[#111111]"
                >
                  Azzera tutti i filtri
                </button>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {filteredModels.map((m) => {
                  const item = draftMap.get(m.id);
                  return (
                    <div
                      key={m.id}
                      className={`rounded-xl border p-3 transition-colors ${
                        item ? 'border-[#111111] bg-white shadow-sm' : 'border-[#E5E5E5] bg-white hover:border-[#C4C4C4]'
                      }`}
                    >
                      <button
                        onClick={() => toggleModel(m)}
                        className="w-full flex items-start gap-3 text-left"
                      >
                        <img
                          src={m.cover}
                          alt={m.name}
                          className="w-14 h-[74px] rounded-lg object-cover shrink-0 border border-[#E5E5E5]"
                        />
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <p className="text-[12.5px] font-semibold text-[#111111] whitespace-normal break-words leading-snug">{m.name}</p>
                          </div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`px-1.5 py-0.5 rounded-full text-[9.5px] font-semibold border ${STATUS_BADGE_STYLES[m.status]}`}
                            >
                              {STATUS_LABELS[m.status]}
                            </span>
                            {availabilityDate && (() => {
                              const entries = getModelDayEntries(bookingEvents, m.id, availabilityDate, true);
                              if (entries.length === 0) {
                                return (
                                  <span
                                    title={`Libera il ${availabilityDate}`}
                                    className="px-1.5 py-0.5 rounded-full text-[9.5px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200"
                                  >
                                    Libera
                                  </span>
                                );
                              }
                              const top = entries[0];
                              const isBusy = top.status === 'confirmed' || top.status === 'external' || top.status === 'travel';
                              const tooltip = entries
                                .map((en) => `${en.event.title} (${DAY_STATUS_LABELS[en.status]})`)
                                .join(' · ');
                              return (
                                <span
                                  title={tooltip}
                                  className={`px-1.5 py-0.5 rounded-full text-[9.5px] font-semibold border ${
                                    isBusy
                                      ? 'bg-red-50 text-red-700 border-red-200'
                                      : 'bg-amber-50 text-amber-800 border-amber-200'
                                  }`}
                                >
                                  {DAY_STATUS_LABELS[top.status]}
                                </span>
                              );
                            })()}
                            <span className="text-[10px] text-[#8A8A8A]">{m.division}</span>
                          </div>
                          <p className="text-[10.5px] text-[#6B6B6B] tabular-nums">
                            {m.heightCm} cm · {m.bust}-{m.waist}-{m.hips}
                            {m.shoe ? ` · ${formatShoeSizeFull(m.shoe)}` : ''}
                          </p>
                          <p className="text-[10px] text-[#8A8A8A] whitespace-normal break-words leading-snug">
                            {m.eyes} · {m.hair} · {m.hairstyle}{m.ethnicity ? ` · ${m.ethnicity}` : ''}
                            {m.sizes?.it ? ` · ${formatClothingSizeFull(m.sizes.it, m.division)}` : ''}
                          </p>
                          <p className="text-[10px] text-[#B0B0B0] whitespace-normal break-words leading-snug">{m.tags.join(' · ')}</p>
                        </div>
                        <span
                          className={`w-6 h-6 rounded-md border flex items-center justify-center shrink-0 mt-0.5 ${
                            item ? 'bg-[#111111] border-[#111111] text-white' : 'border-[#D4D4D4] text-transparent'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                        </span>
                      </button>

                      {item && (
                        <div className="mt-3 pt-2.5 border-t border-[#E5E5E5] space-y-2">
                          <select
                            value={item.role}
                            onChange={(e) => updateRole(m.id, e.target.value)}
                            className="w-full px-2 py-1 text-[11px] font-semibold bg-[#FAFAF9] border border-[#E5E5E5] rounded-md outline-none"
                          >
                            {roles.map((r) => (
                              <option key={r} value={r}>{r}</option>
                            ))}
                          </select>
                          <div className="flex gap-1">
                            {(['portfolio', 'digitals', 'video'] as Array<keyof PackageModelBooks>).map((key) => (
                              <button
                                key={key}
                                onClick={() => toggleBook(m.id, key)}
                                className={`flex-1 py-1 rounded-md text-[10px] font-semibold border capitalize transition-colors ${
                                  item.books[key]
                                    ? 'bg-[#111111] text-white border-[#111111]'
                                    : 'bg-white text-[#8A8A8A] border-[#E5E5E5]'
                                }`}
                              >
                                {key}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[#E5E5E5] flex items-center justify-between shrink-0 bg-white">
          <span className="text-[12px] text-[#6B6B6B]">
            <strong className="text-[#111111]">{draft.length}</strong> talenti selezionati per il package
          </span>
          <div className="flex gap-2">
            <button onClick={onClose} className="px-4 py-2 text-[12.5px] text-[#6B6B6B] hover:text-[#111111]">
              Annulla
            </button>
            <button
              onClick={() => {
                onSave(draft);
                onClose();
              }}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111111] text-white text-[12.5px] font-semibold hover:bg-[#2A2A2A]"
            >
              <Check className="w-3.5 h-3.5" /> Aggiorna roster package
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

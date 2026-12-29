import { useState } from 'react';
import { Check, Eye, Scissors, Ruler, Footprints, Bookmark, Sparkles, Plus } from 'lucide-react';
import { formatBoardDepartmentBadge, STATUS_LABELS, type Model, type ModelSet } from '../lib/types';
import AdaptiveCoverImg from './AdaptiveCoverImg';
import { formatClothingSizeFull, formatShoeSizeFull } from '../lib/sizeCharts';

const STATUS_STYLE: Record<Model['status'], string> = {
  'in-town': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'on-option': 'bg-amber-50 text-amber-700 border-amber-200',
  travelling: 'bg-sky-50 text-sky-700 border-sky-200',
  available: 'bg-neutral-100 text-neutral-700 border-neutral-200',
};

export function StatusBadge({ model }: { model: Model }) {
  const label = model.status === 'in-town' ? 'In Town' : (model.statusNote || STATUS_LABELS[model.status]);
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border w-auto max-w-full whitespace-normal break-words text-center leading-tight ${STATUS_STYLE[model.status]}`}>
      {label}
    </span>
  );
}

export interface LookalikeInfo {
  pct: number;
  why: string;
  matchedTraits?: string[];
  visualMatch?: boolean;
}

interface Props {
  model: Model;
  selected: boolean;
  selectionMode: boolean;
  lookalike?: LookalikeInfo;
  sets: ModelSet[];
  exclusivityBadge?: { category: string; client: string; expiresLabel: string } | null;
  onToggleInSet: (setId: string) => void;
  onQuickAddToPackage?: (model: Model) => void;
  onToggle: () => void;
  onOpen: () => void;
}

export default function ModelCard({
  model,
  selected,
  selectionMode,
  lookalike,
  sets,
  exclusivityBadge,
  onToggleInSet,
  onQuickAddToPackage,
  onToggle,
  onOpen,
}: Props) {
  const [hover, setHover] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const showCheckbox = selectionMode || selected;
  const inSomeSet = sets.some((s) => s.modelIds.includes(model.id));

  return (
    <div
      className="group relative rounded-xl overflow-hidden bg-white border border-[#E5E5E5] hover:shadow-lg transition-shadow duration-200 cursor-pointer flex flex-col"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => {
        setHover(false);
        setMenuOpen(false);
      }}
      onClick={() => (showCheckbox ? onToggle() : onOpen())}
    >
      <div className="relative aspect-[3/4] bg-[#F8F8F7] overflow-hidden">
        <AdaptiveCoverImg
          src={model.cover}
          alt={model.name}
          loading="lazy"
          className="w-full h-full transition-transform duration-300 group-hover:scale-[1.03]"
        />
        {showCheckbox && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onToggle();
            }}
            aria-label={selected ? 'Deseleziona' : 'Seleziona'}
            className={`absolute top-2.5 left-2.5 w-6 h-6 rounded-md flex items-center justify-center border transition-colors z-10 ${
              selected
                ? 'bg-[#111111] border-[#111111] text-white'
                : 'bg-white/90 border-[#D4D4D4] text-transparent hover:border-[#111111]'
            }`}
          >
            <Check className="w-3.5 h-3.5" strokeWidth={3} />
          </button>
        )}

        <div className={`absolute ${showCheckbox ? 'top-10' : 'top-2.5'} left-2.5 z-20`}>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen((v) => !v);
            }}
            aria-label={inSomeSet ? 'Gestisci liste' : 'Aggiungi a una lista'}
            className={`w-6 h-6 rounded-md flex items-center justify-center border transition-colors ${
              inSomeSet
                ? 'bg-[#111111] border-[#111111] text-white'
                : 'bg-white/90 border-[#D4D4D4] text-[#6B6B6B] hover:border-[#111111]'
            }`}
          >
            <Bookmark className={`w-3 h-3 ${inSomeSet ? 'fill-current' : ''}`} />
          </button>

          {menuOpen && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="mt-1.5 w-44 rounded-lg bg-white border border-[#E5E5E5] shadow-xl p-1.5"
            >
              <p className="px-2 py-1 text-[9.5px] font-semibold uppercase tracking-wider text-[#8A8A8A]">
                Salva in Set
              </p>
              {sets.map((s) => {
                const active = s.modelIds.includes(model.id);
                return (
                  <button
                    key={s.id}
                    onClick={() => onToggleInSet(s.id)}
                    className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-md text-[11.5px] text-[#111111] hover:bg-[#F8F8F7] transition-colors text-left"
                  >
                    <span className="whitespace-normal break-words leading-snug">{s.name}</span>
                    {active && <Check className="w-3.5 h-3.5 text-[#111111] shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="absolute top-2.5 right-2.5 flex flex-col items-end gap-1">
          <StatusBadge model={model} />
          {lookalike && (
            <span
              title={lookalike.visualMatch ? 'Confronto visivo Gemini Vision su foto portfolio' : 'Matching su metadati e tratti selezionati'}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border bg-[#111111] text-white border-[#111111] shadow-sm"
            >
              {lookalike.visualMatch && <Sparkles className="w-2.5 h-2.5 text-amber-300" />}
              {lookalike.pct}% Match
            </span>
          )}
          {exclusivityBadge && (
            <span
              title={`Esclusiva ${exclusivityBadge.category} con ${exclusivityBadge.client} fino al ${exclusivityBadge.expiresLabel}`}
              className="px-2 py-0.5 rounded-full text-[9.5px] font-bold border bg-red-50/95 text-red-700 border-red-200 backdrop-blur"
            >
              ⚠️ Exclusivity Active
            </span>
          )}
        </div>

        <div
          className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/50 to-transparent p-3 transition-opacity duration-200 ${
            hover ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-white text-[11px] font-medium">
            <span className="inline-flex items-center gap-1"><Ruler className="w-3.5 h-3.5" /> {model.heightCm} cm</span>
            <span className="text-white/50">·</span>
            <span>{model.bust}–{model.waist}–{model.hips}</span>
          </div>
          {(model.sizes?.it || model.shoe) && (
            <div className="flex flex-col gap-0.5 text-white/90 text-[10.5px] mt-1">
              {model.sizes?.it && (
                <span>Taglia: {formatClothingSizeFull(model.sizes.it, model.division)}</span>
              )}
              {model.shoe && (
                <span className="inline-flex items-center gap-1">
                  <Footprints className="w-3 h-3 shrink-0" /> {formatShoeSizeFull(model.shoe)}
                </span>
              )}
            </div>
          )}
          <div className="flex items-center gap-2 text-white/80 text-[10.5px] mt-1">
            <Eye className="w-3.5 h-3.5 shrink-0" /> {model.eyes}
            <span className="text-white/40">·</span>
            <Scissors className="w-3.5 h-3.5 shrink-0" /> {model.hair} · {model.hairstyle}
          </div>
        </div>
      </div>

      <div className="px-3 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[13px] font-semibold text-[#111111] tracking-tight whitespace-normal break-words leading-snug">{model.name}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 mt-1 min-w-0">
          <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-[#F5F5F4] border border-[#E5E5E5] text-[9.5px] font-bold uppercase tracking-wider text-[#111111] w-auto whitespace-normal break-words leading-tight">
            {formatBoardDepartmentBadge(model)}
          </span>
        </div>
        <p className="text-[11px] text-[#8A8A8A] whitespace-normal break-words mt-1 leading-snug">
          {model.heightCm > 0 ? `${model.heightCm} cm` : '—'}{model.city ? ` · ${model.city}` : ''}
        </p>
        {lookalike && (
          <div className="mt-2 pt-2 border-t border-[#F0F0EF] space-y-2">
            <p className="text-[10.5px] leading-snug text-[#4A4A4A] whitespace-normal break-words">
              {lookalike.matchedTraits && lookalike.matchedTraits.length > 0
                ? lookalike.matchedTraits.map((t) => `✓ ${t}`).join(' • ')
                : lookalike.why}
            </p>
            {onQuickAddToPackage && (
              <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                <button
                  onClick={() => onQuickAddToPackage(model)}
                  className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1 rounded-md bg-[#111111] text-white text-[10.5px] font-semibold hover:bg-[#2A2A2A] transition-colors"
                >
                  <Plus className="w-3 h-3" /> Add to Package
                </button>
                <button
                  onClick={() => setMenuOpen((v) => !v)}
                  className="px-2 py-1 rounded-md border border-[#E5E5E5] bg-white text-[#6B6B6B] text-[10.5px] font-medium hover:text-[#111111] hover:border-[#111111] transition-colors"
                >
                  Lista
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

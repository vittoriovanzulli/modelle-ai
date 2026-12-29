import { useState } from 'react';
import { Bookmark, Check } from 'lucide-react';
import { formatBoardDepartmentBadge, STATUS_LABELS, CURRENT_USER, type Model, type ModelSet } from '../lib/types';
import type { LookalikeInfo } from './ModelCard';
import { formatClothingSizeFull, formatShoeSizeFull } from '../lib/sizeCharts';

interface Props {
  models: Model[];
  selectedIds: string[];
  selectionMode: boolean;
  sets: ModelSet[];
  lookalikeFor: (id: string) => LookalikeInfo | undefined;
  onToggleInSet: (modelId: string, setId: string) => void;
  onQuickAddToPackage?: (m: Model) => void;
  onToggle: (id: string) => void;
  onOpen: (m: Model) => void;
}

const STATUS_DOT: Record<Model['status'], string> = {
  'in-town': 'bg-emerald-500',
  'on-option': 'bg-amber-500',
  travelling: 'bg-sky-500',
  available: 'bg-neutral-300',
};

export default function ModelList({
  models,
  selectedIds,
  selectionMode,
  sets,
  lookalikeFor,
  onToggleInSet,
  onQuickAddToPackage,
  onToggle,
  onOpen,
}: Props) {
  const [openBookmarkId, setOpenBookmarkId] = useState<string | null>(null);

  return (
    <div className="space-y-2.5 md:space-y-0 md:rounded-xl md:border md:border-[#E5E5E5] md:bg-white overflow-visible">
      {/* Compact Mobile Cards (< md) */}
      <div className="md:hidden space-y-2.5">
        {models.map((m) => {
          const lk = lookalikeFor(m.id);
          const inSomeSet = sets.some((s) => s.modelIds.includes(m.id));
          return (
            <div
              key={m.id}
              onClick={() => (selectionMode ? onToggle(m.id) : onOpen(m))}
              className={`rounded-xl border bg-white p-3 flex items-center gap-3 transition-colors ${
                selectedIds.includes(m.id) ? 'border-[#111111] bg-[#FAFAF9]' : 'border-[#E5E5E5]'
              }`}
            >
              {selectionMode && (
                <input
                  type="checkbox"
                  checked={selectedIds.includes(m.id)}
                  readOnly
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggle(m.id);
                  }}
                  className="w-4 h-4 accent-[#111111] shrink-0"
                />
              )}
              <img src={m.cover} alt={m.name} className="w-14 h-[74px] rounded-lg object-cover shrink-0 bg-[#F8F8F7]" />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-[13.5px] font-semibold text-[#111111] whitespace-normal break-words leading-snug">{m.name}</p>
                      <span className="px-1.5 py-0.5 rounded bg-[#F5F5F4] border border-[#E5E5E5] text-[9px] font-bold uppercase tracking-wider text-[#111111] whitespace-normal break-words leading-tight">
                        {formatBoardDepartmentBadge(m)}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#8A8A8A] whitespace-normal break-words leading-snug">
                      {m.heightCm > 0 ? `${m.heightCm} cm` : '—'} · {m.bust}-{m.waist}-{m.hips}
                    </p>
                    <p className="text-[10.5px] text-[#6B6B6B] whitespace-normal break-words leading-snug">
                      {m.hair} · {m.hairstyle} · Occhi {m.eyes}{m.ethnicity ? ` · ${m.ethnicity}` : ''}
                    </p>
                  </div>
                  {lk && (
                    <span className="px-1.5 py-0.5 rounded bg-[#111111] text-white text-[9.5px] font-bold shrink-0">
                      {lk.pct}%
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-[#525252] whitespace-normal break-words leading-snug">
                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${STATUS_DOT[m.status]}`} />
                    {m.status === 'in-town' ? 'In Town' : (m.statusNote || STATUS_LABELS[m.status])}
                  </span>
                  <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                    {lk && onQuickAddToPackage && (
                      <button
                        onClick={() => onQuickAddToPackage(m)}
                        className="px-2 py-1 min-h-[30px] rounded-md bg-[#111111] text-white text-[10px] font-semibold"
                      >
                        + Pkg
                      </button>
                    )}
                    <button
                      onClick={() => setOpenBookmarkId((prev) => (prev === m.id ? null : m.id))}
                      aria-label={inSomeSet ? 'Gestisci liste' : 'Salva in un set'}
                      className="p-1.5 rounded-md border border-[#E5E5E5] bg-white"
                    >
                      <Bookmark className={`w-3.5 h-3.5 ${inSomeSet ? 'fill-[#111111] text-[#111111]' : 'text-[#8A8A8A]'}`} />
                    </button>
                  </div>
                </div>
                {lk && (
                  <p className="text-[10.5px] text-[#525252] whitespace-normal break-words leading-snug">
                    {lk.matchedTraits?.length ? lk.matchedTraits.map((t) => `✓ ${t}`).join(' • ') : lk.why}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop Table (md+) */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="bg-[#F8F8F7] text-[10px] uppercase tracking-wider text-[#8A8A8A]">
              {selectionMode && <th className="pl-4 py-2.5 w-8" />}
              <th className="px-3 py-2.5 font-medium">Modella</th>
              <th className="px-3 py-2.5 font-medium">Board / Dept</th>
              <th className="px-3 py-2.5 font-medium">Ethnicity</th>
              <th className="px-3 py-2.5 font-medium">Capelli / Hairstyle</th>
              <th className="px-3 py-2.5 font-medium">Occhi</th>
              <th className="px-3 py-2.5 font-medium">Stato</th>
              <th className="px-3 py-2.5 font-medium">Misure</th>
              <th className="px-3 py-2.5 font-medium">Booker</th>
              <th className="px-3 py-2.5 font-medium">Mother Agency</th>
              <th className="px-3 py-2.5 font-medium">Edit By</th>
              <th className="px-3 py-2.5 font-medium w-10" />
            </tr>
          </thead>
          <tbody>
            {models.map((m) => {
              const lk = lookalikeFor(m.id);
              const inSomeSet = sets.some((s) => s.modelIds.includes(m.id));
              return (
                <tr
                  key={m.id}
                  onClick={() => (selectionMode ? onToggle(m.id) : onOpen(m))}
                  className={`border-t border-[#E5E5E5] text-[12px] cursor-pointer transition-colors ${
                    selectedIds.includes(m.id) ? 'bg-[#F8F8F7]' : 'hover:bg-[#FAFAF9]'
                  }`}
                >
                  {selectionMode && (
                    <td className="pl-4 py-2.5" onClick={(e) => { e.stopPropagation(); onToggle(m.id); }}>
                      <input type="checkbox" checked={selectedIds.includes(m.id)} readOnly className="w-3.5 h-3.5 accent-[#111111]" />
                    </td>
                  )}
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <img src={m.cover} alt="" className="w-8 h-11 rounded object-cover shrink-0" />
                      <div className="min-w-0">
                        <p className="font-semibold text-[#111111] flex flex-wrap items-center gap-1.5">
                          <span className="whitespace-normal break-words leading-snug">{m.name}</span>
                          {lk && (
                            <span className="px-1.5 py-0.5 rounded bg-[#111111] text-white text-[9px] font-bold shrink-0">
                              {lk.pct}% Match
                            </span>
                          )}
                        </p>
                        {lk && (
                          <p className="text-[10px] text-[#6B6B6B] whitespace-normal break-words leading-snug mt-0.5">
                            {lk.matchedTraits?.length
                              ? lk.matchedTraits.map((t) => `✓ ${t}`).join(' • ')
                              : lk.why}
                          </p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <span className="inline-flex items-center px-2 py-0.5 rounded bg-[#F5F5F4] border border-[#E5E5E5] text-[10px] font-bold uppercase tracking-wider text-[#111111]">
                      {formatBoardDepartmentBadge(m)}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-[#6B6B6B] whitespace-nowrap">{m.ethnicity || '—'}</td>
                  <td className="px-3 py-2.5 text-[#6B6B6B] whitespace-nowrap">
                    {m.hair} · {m.hairstyle}
                  </td>
                  <td className="px-3 py-2.5 text-[#6B6B6B] whitespace-nowrap">{m.eyes}</td>
                  <td className="px-3 py-2.5">
                    <span className="flex items-center gap-1.5 text-[#111111] whitespace-nowrap">
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${STATUS_DOT[m.status]}`} />
                      {m.status === 'in-town' ? 'In Town' : (m.statusNote || STATUS_LABELS[m.status])}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-[#6B6B6B] whitespace-nowrap">
                    <div>{m.heightCm} · {m.bust}–{m.waist}–{m.hips}</div>
                    {(m.sizes?.it || m.shoe) && (
                      <div className="text-[10.5px] text-[#8A8A8A] mt-0.5">
                        {m.sizes?.it ? formatClothingSizeFull(m.sizes.it, m.division) : ''}
                        {m.sizes?.it && m.shoe ? ' · ' : ''}
                        {m.shoe ? formatShoeSizeFull(m.shoe) : ''}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <span className={m.booker === CURRENT_USER ? 'font-semibold text-[#111111]' : 'text-[#6B6B6B]'}>{m.booker}</span>
                  </td>
                  <td className="px-3 py-2.5 text-[#6B6B6B] whitespace-nowrap">{m.motherAgency}</td>
                  <td className="px-3 py-2.5 text-[#8A8A8A] whitespace-nowrap">
                    {new Date(m.lastUpdated).toLocaleDateString('it-IT')}
                  </td>
                  <td
                    className="px-3 py-2.5 relative"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center gap-1.5">
                      {lk && onQuickAddToPackage && (
                        <button
                          onClick={() => onQuickAddToPackage(m)}
                          className="px-2 py-1 rounded-md bg-[#111111] text-white text-[10px] font-semibold hover:bg-[#2A2A2A] whitespace-nowrap"
                        >
                          + Package
                        </button>
                      )}
                      <button
                        onClick={() => setOpenBookmarkId((prev) => (prev === m.id ? null : m.id))}
                        aria-label={inSomeSet ? 'Gestisci liste' : 'Salva in un set'}
                        className="p-1 rounded-md hover:bg-[#EFEFED] transition-colors"
                      >
                        <Bookmark className={`w-3.5 h-3.5 ${inSomeSet ? 'fill-[#111111] text-[#111111]' : 'text-[#B0B0B0]'}`} />
                      </button>
                    </div>

                    {openBookmarkId === m.id && (
                      <div className="absolute right-3 top-10 z-30 w-44 rounded-lg bg-white border border-[#E5E5E5] shadow-xl p-1.5">
                        <p className="px-2 py-1 text-[9.5px] font-semibold uppercase tracking-wider text-[#8A8A8A]">
                          Salva in Set
                        </p>
                        {sets.map((s) => {
                          const active = s.modelIds.includes(m.id);
                          return (
                            <button
                              key={s.id}
                              onClick={() => onToggleInSet(m.id, s.id)}
                              className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-md text-[11.5px] text-[#111111] hover:bg-[#F8F8F7] transition-colors text-left"
                            >
                              <span className="whitespace-normal break-words leading-snug">{s.name}</span>
                              {active && <Check className="w-3.5 h-3.5 text-[#111111] shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {models.length === 0 && (
        <p className="text-[12.5px] text-[#8A8A8A] py-8 text-center">Nessun profilo trovato.</p>
      )}
      {selectionMode && (
        <div className="px-4 py-2 border-t border-[#E5E5E5] bg-[#FAFAF9] flex items-center gap-2 text-[11px] text-[#8A8A8A] rounded-b-xl">
          <Check className="w-3 h-3" /> {selectedIds.length} selezionat{selectedIds.length === 1 ? 'a' : 'e'} — clicca sulle righe per selezionare
        </div>
      )}
    </div>
  );
}

import { useState } from 'react';
import { CalendarPlus, Check, Heart, X } from 'lucide-react';
import type { Model } from '../../lib/types';
import type { ClientFeedbackState, PackageModelItem } from '../../lib/packageTypes';
import AdaptiveCoverImg from '../AdaptiveCoverImg';
import { formatClothingSizeFull, formatShoeSizeFull } from '../../lib/sizeCharts';

interface Props {
  models: Model[];
  itemsByModelId: Map<string, PackageModelItem>;
  feedbackFor: (modelId: string) => ClientFeedbackState | undefined;
  onToggleShortlist: (modelId: string) => void;
  onRequestOption: (modelId: string) => void;
  onRemoveFromCompare: (modelId: string) => void;
  onClose: () => void;
}

interface CompareRow {
  label: string;
  getValue: (m: Model) => string;
}

const COMPARE_ROWS: CompareRow[] = [
  { label: 'Altezza', getValue: (m) => `${m.heightCm} cm` },
  { label: 'Busto', getValue: (m) => `${m.bust} cm` },
  { label: 'Vita', getValue: (m) => `${m.waist} cm` },
  { label: 'Fianchi', getValue: (m) => `${m.hips} cm` },
  { label: 'Taglia', getValue: (m) => (m.sizes?.it ? formatClothingSizeFull(m.sizes.it, m.division) : '—') },
  { label: 'Scarpe', getValue: (m) => (m.shoe ? formatShoeSizeFull(m.shoe) : '—') },
  { label: 'Occhi', getValue: (m) => m.eyes },
  { label: 'Capelli', getValue: (m) => m.hair },
  { label: 'Hairstyle', getValue: (m) => m.hairstyle },
];

export default function ComparisonStudioModal({
  models,
  itemsByModelId,
  feedbackFor,
  onToggleShortlist,
  onRequestOption,
  onRemoveFromCompare,
  onClose,
}: Props) {
  const [globalTab, setGlobalTab] = useState<'portfolio' | 'digitals'>('portfolio');

  const isRowMatch = (row: CompareRow): boolean => {
    if (models.length < 2) return false;
    const values = models.map((m) => row.getValue(m).trim().toLowerCase());
    return new Set(values).size === 1;
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-6xl max-h-[92vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E5E5E5] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8A8A8A]">
              Side-by-Side Comparison Studio
            </p>
            <h2 className="text-[18px] font-semibold text-[#111111] tracking-tight">
              Confronto Affiancato ({models.length}/3)
            </h2>
          </div>

          <div className="flex items-center gap-3">
            {/* Synchronized global Portfolio / Digitals switch */}
            <div className="flex items-center rounded-lg bg-[#F8F8F7] p-0.5 border border-[#E5E5E5]">
              <button
                onClick={() => setGlobalTab('portfolio')}
                className={`px-3 py-1.5 rounded-md text-[11.5px] font-semibold transition-colors ${
                  globalTab === 'portfolio'
                    ? 'bg-[#111111] text-white shadow-sm'
                    : 'text-[#6B6B6B] hover:text-[#111111]'
                }`}
              >
                Portfolio (Tutte)
              </button>
              <button
                onClick={() => setGlobalTab('digitals')}
                className={`px-3 py-1.5 rounded-md text-[11.5px] font-semibold transition-colors ${
                  globalTab === 'digitals'
                    ? 'bg-[#111111] text-white shadow-sm'
                    : 'text-[#6B6B6B] hover:text-[#111111]'
                }`}
              >
                Digitals / Polaroids
              </button>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-lg hover:bg-[#F8F8F7] text-[#6B6B6B]"
              aria-label="Chiudi confronto"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 bg-[#F8F8F7]">
          <div className="overflow-x-auto">
            <div
              className="grid gap-4 min-w-[680px]"
              style={{
                gridTemplateColumns: `140px repeat(${models.length}, minmax(200px, 1fr))`,
              }}
            >
              {/* Top row: Photos */}
              <div className="flex flex-col justify-end pb-2">
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A]">
                  Vista attiva
                </p>
                <p className="text-[12px] font-semibold text-[#111111] capitalize mt-0.5">
                  {globalTab === 'portfolio' ? 'Portfolio' : 'Digitals / Polaroids'}
                </p>
                <p className="text-[10.5px] text-[#8A8A8A] mt-3 leading-snug">
                  Le righe evidenziate in verde indicano una corrispondenza esatta tra i profili.
                </p>
              </div>

              {models.map((m) => {
                const item = itemsByModelId.get(m.id);
                const img =
                  globalTab === 'digitals'
                    ? m.polaroids[0] || m.cover
                    : item?.selectedPhotos[0] || m.cover;
                return (
                  <div
                    key={m.id}
                    className="rounded-2xl bg-white border border-[#E5E5E5] overflow-hidden shadow-sm flex flex-col"
                  >
                    <div className="relative aspect-[3/4] bg-[#F0F0EF]">
                      <AdaptiveCoverImg src={img} alt={m.name} className="w-full h-full" />
                      <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-black/70 text-white text-[9.5px] font-bold uppercase tracking-wider">
                        {globalTab === 'digitals' ? 'Digital' : item?.role || 'MODEL'}
                      </span>
                      {models.length > 1 && (
                        <button
                          onClick={() => onRemoveFromCompare(m.id)}
                          className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-white/90 text-[#111111] flex items-center justify-center hover:bg-white shadow"
                          title="Rimuovi dal confronto"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="p-3.5">
                      <p className="text-[15px] font-semibold text-[#111111] tracking-tight whitespace-normal break-words leading-snug">
                        {m.name}
                      </p>
                      <p className="text-[11px] text-[#8A8A8A] whitespace-normal break-words leading-snug">
                        {m.city} · {m.division}
                      </p>
                    </div>
                  </div>
                );
              })}

              {/* Aligned Measurement Rows */}
              {COMPARE_ROWS.map((row) => {
                const matched = isRowMatch(row);
                return (
                  <div key={row.label} className="contents">
                    <div
                      className={`px-3 py-2.5 rounded-lg flex items-center justify-between text-[11px] font-bold uppercase tracking-wider ${
                        matched
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-white text-[#6B6B6B] border border-[#E5E5E5]'
                      }`}
                    >
                      <span>{row.label}</span>
                      {matched && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                    </div>
                    {models.map((m) => (
                      <div
                        key={`${row.label}-${m.id}`}
                        className={`px-4 py-2.5 rounded-lg text-[13px] font-semibold flex items-center justify-between ${
                          matched
                            ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                            : 'bg-white text-[#111111] border border-[#E5E5E5]'
                        }`}
                      >
                        <span>{row.getValue(m)}</span>
                        {matched && (
                          <span className="text-[9.5px] font-bold uppercase tracking-wider text-emerald-700">
                            Match
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                );
              })}

              {/* Action buttons row under each column */}
              <div className="pt-2" />
              {models.map((m) => {
                const isShortlisted = feedbackFor(m.id) === 'shortlist';
                return (
                  <div key={`actions-${m.id}`} className="pt-2 flex flex-col gap-2">
                    <button
                      onClick={() => onToggleShortlist(m.id)}
                      className={`w-full flex items-center justify-center gap-1.5 py-2 rounded-xl border text-[12px] font-semibold transition-colors ${
                        isShortlisted
                          ? 'bg-[#111111] border-[#111111] text-white'
                          : 'bg-white border-[#E5E5E5] text-[#111111] hover:border-[#111111]'
                      }`}
                    >
                      <Heart className={`w-3.5 h-3.5 ${isShortlisted ? 'fill-current' : ''}`} />
                      {isShortlisted ? 'In Shortlist' : 'Aggiungi a Shortlist'}
                    </button>
                    <button
                      onClick={() => {
                        onClose();
                        onRequestOption(m.id);
                      }}
                      className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl bg-amber-500 text-white text-[12px] font-semibold hover:bg-amber-600 transition-colors"
                    >
                      <CalendarPlus className="w-3.5 h-3.5" />
                      Richiedi Opzione
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

import { useMemo, useState } from 'react';
import {
  ArrowDown, ArrowUp, Eye, Globe, Lock, Sparkles, X,
} from 'lucide-react';
import { BOARDS, type AgencySettings, type Board, type Model } from '../../lib/types';
import type { BookingState } from '../../lib/bookingTypes';
import type { PermissionLevel, WebsiteDivision } from '../../lib/managementTypes';
import { optimizeWebsiteOrder } from '../../lib/managementAi';
import AdaptiveCoverImg from '../AdaptiveCoverImg';

interface Props {
  divisions: WebsiteDivision[];
  models: Model[];
  booking: BookingState;
  settings: AgencySettings;
  editPermission: PermissionLevel;
  onUpdateDivisions: (next: WebsiteDivision[]) => void;
  onToast: (msg: string) => void;
}

export default function WebsiteManagementView({
  divisions,
  models,
  booking,
  settings,
  editPermission,
  onUpdateDivisions,
  onToast,
}: Props) {
  const [selectedDivId, setSelectedDivId] = useState<string>(divisions[0]?.id ?? '');
  const [previewOpen, setPreviewOpen] = useState(false);

  const canEdit = editPermission !== 'NO_ACCESS';
  const activeDiv = divisions.find((d) => d.id === selectedDivId) ?? divisions[0];
  const modelMap = useMemo(() => new Map(models.map((m) => [m.id, m])), [models]);

  const groupedByBoard = useMemo(
    () =>
      BOARDS.map((board) => ({
        board,
        items: divisions.filter((d) => d.board === board),
      })),
    [divisions],
  );

  const togglePublished = (id: string) => {
    if (!canEdit) return;
    onUpdateDivisions(divisions.map((d) => (d.id === id ? { ...d, published: !d.published } : d)));
  };

  const toggleModelInDiv = (divId: string, modelId: string) => {
    if (!canEdit) return;
    onUpdateDivisions(
      divisions.map((d) => {
        if (d.id !== divId) return d;
        const exists = d.modelIds.includes(modelId);
        return {
          ...d,
          modelIds: exists ? d.modelIds.filter((x) => x !== modelId) : [...d.modelIds, modelId],
        };
      }),
    );
  };

  const moveModelInDiv = (divId: string, modelId: string, dir: -1 | 1) => {
    if (!canEdit) return;
    onUpdateDivisions(
      divisions.map((d) => {
        if (d.id !== divId) return d;
        const idx = d.modelIds.indexOf(modelId);
        const target = idx + dir;
        if (idx < 0 || target < 0 || target >= d.modelIds.length) return d;
        const nextIds = [...d.modelIds];
        const [item] = nextIds.splice(idx, 1);
        nextIds.splice(target, 0, item);
        return { ...d, modelIds: nextIds };
      }),
    );
  };

  const handleOptimize = () => {
    if (!canEdit) return;
    const res = optimizeWebsiteOrder(divisions, models, booking);
    onUpdateDivisions(res.divisions);
    onToast(res.summary);
  };

  const rosterCandidates = useMemo(() => {
    if (!activeDiv?.board) return models;
    return models.filter((m) => m.division === activeDiv.board);
  }, [models, activeDiv]);

  const divDisplayTitle = (div: WebsiteDivision) =>
    div.board ? `${div.board} — ${div.name}` : div.name;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[18px] font-semibold text-[#111111]">Website Management (CMS)</h2>
          <p className="text-[12.5px] text-[#8A8A8A]">
            Struttura gerarchica ufficiale del sito: <strong>Women</strong> e <strong>Men</strong> divisi in Image, Main e New Faces.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleOptimize}
            disabled={!canEdit}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#111111] bg-white text-[12px] font-semibold text-[#111111] hover:bg-[#F8F8F7] disabled:opacity-40"
          >
            <Sparkles className="w-3.5 h-3.5" /> Ottimizza Ordine &amp; Copertine Sito
          </button>
          <button
            onClick={() => setPreviewOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A]"
          >
            <Eye className="w-3.5 h-3.5" /> Preview Live Agency Website
          </button>
        </div>
      </div>

      {!canEdit && (
        <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[12px]">
          <Lock className="w-3.5 h-3.5" /> Modalità sola lettura: il ruolo simulato non ha il permesso EditWebsite.
        </div>
      )}

      <div className="grid lg:grid-cols-[290px_1fr] gap-5 items-start">
        {/* Hierarchical Board -> Department Tree */}
        <div className="rounded-xl border border-[#E5E5E5] bg-white overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E5E5E5] bg-[#FAFAF9]">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#8A8A8A]">Albero Board &amp; Dipartimenti</p>
          </div>
          <div>
            {groupedByBoard.map(({ board, items }) => (
              <div key={board} className="border-b border-[#EFEFED] last:border-b-0">
                <div className="px-4 py-2 bg-[#F8F8F7] flex items-center justify-between">
                  <span className="text-[10.5px] font-bold uppercase tracking-widest text-[#111111]">
                    {board}
                  </span>
                  <span className="text-[10px] font-semibold text-[#8A8A8A]">
                    {items.reduce((sum, d) => sum + d.modelIds.length, 0)} online
                  </span>
                </div>
                <div className="divide-y divide-[#EFEFED]">
                  {items.map((div) => {
                    const active = activeDiv?.id === div.id;
                    return (
                      <div
                        key={div.id}
                        onClick={() => setSelectedDivId(div.id)}
                        className={`pl-6 pr-3.5 py-2.5 flex items-center gap-2 cursor-pointer transition-colors ${
                          active ? 'bg-[#111111] text-white' : 'hover:bg-[#FAFAF9]'
                        }`}
                      >
                        <Globe
                          className={`w-3.5 h-3.5 shrink-0 ${
                            div.published
                              ? active ? 'text-emerald-300' : 'text-emerald-600'
                              : 'text-[#B0B0B0]'
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <p className={`text-[12.5px] font-semibold whitespace-normal break-words leading-snug ${active ? 'text-white' : 'text-[#111111]'}`}>
                            {div.name}
                          </p>
                          <p className={`text-[10.5px] ${active ? 'text-white/60' : 'text-[#8A8A8A]'}`}>
                            {div.modelIds.length} online · {div.published ? 'Pubblica' : 'Nascosta'}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Active Division Detail */}
        {activeDiv && (
          <div className="rounded-xl border border-[#E5E5E5] bg-white p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E5E5E5]">
              <div>
                <h3 className="text-[16px] font-semibold text-[#111111]">{divDisplayTitle(activeDiv)}</h3>
                <p className="text-[11.5px] text-[#8A8A8A]">/{activeDiv.slug}</p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={activeDiv.coverBook}
                  disabled={!canEdit}
                  onChange={(e) =>
                    onUpdateDivisions(
                      divisions.map((d) =>
                        d.id === activeDiv.id
                          ? { ...d, coverBook: e.target.value as 'portfolio' | 'digitals' }
                          : d,
                      ),
                    )
                  }
                  className="px-2.5 py-1.5 text-[12px] bg-[#F8F8F7] rounded-lg border border-[#E5E5E5] outline-none"
                >
                  <option value="portfolio">Copertina: Portfolio</option>
                  <option value="digitals">Copertina: Digitals</option>
                </select>
                <button
                  disabled={!canEdit}
                  onClick={() => togglePublished(activeDiv.id)}
                  className={`px-3 py-1.5 rounded-lg text-[11.5px] font-semibold border ${
                    activeDiv.published
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-neutral-100 text-neutral-600 border-neutral-200'
                  }`}
                >
                  {activeDiv.published ? 'Online' : 'Offline'}
                </button>
              </div>
            </div>

            {/* Ordered Published Models */}
            <div>
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#8A8A8A] mb-2.5">
                Talenti Pubblicati in ordine di uscita ({activeDiv.modelIds.length})
              </p>
              {activeDiv.modelIds.length === 0 ? (
                <p className="text-[12px] text-[#8A8A8A] py-4">Nessuna modella pubblicata in questa sezione. Aggiungi dal board qui sotto.</p>
              ) : (
                <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
                  {activeDiv.modelIds.map((id, idx) => {
                    const m = modelMap.get(id);
                    if (!m) return null;
                    const thumb = activeDiv.coverBook === 'digitals' && m.polaroids[0] ? m.polaroids[0] : m.cover;
                    return (
                      <div key={id} className="flex items-center gap-2.5 p-2 rounded-xl border border-[#E5E5E5] bg-[#FAFAF9]">
                        <span className="text-[10px] font-bold text-[#8A8A8A] w-5 text-center">{idx + 1}</span>
                        <img src={thumb} alt={m.name} className="w-10 h-13 rounded object-cover border border-[#E5E5E5] shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="text-[12px] font-semibold text-[#111111] whitespace-normal break-words leading-snug">{m.name}</p>
                          <p className="text-[10px] text-[#8A8A8A]">{m.heightCm > 0 ? `${m.heightCm} cm` : '—'}</p>
                        </div>
                        <div className="flex flex-col gap-0.5 shrink-0">
                          <button
                            disabled={!canEdit || idx === 0}
                            onClick={() => moveModelInDiv(activeDiv.id, id, -1)}
                            className="p-0.5 text-[#6B6B6B] hover:text-[#111111] disabled:opacity-25"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            disabled={!canEdit || idx === activeDiv.modelIds.length - 1}
                            onClick={() => moveModelInDiv(activeDiv.id, id, 1)}
                            className="p-0.5 text-[#6B6B6B] hover:text-[#111111] disabled:opacity-25"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                        </div>
                        <button
                          disabled={!canEdit}
                          onClick={() => toggleModelInDiv(activeDiv.id, id)}
                          className="p-1 text-[#B0B0B0] hover:text-red-600"
                          aria-label="Rimuovi"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Add/Remove Roster Pills matching this Board */}
            <div className="pt-4 border-t border-[#E5E5E5]">
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#8A8A8A] mb-2">
                Aggiungi o rimuovi talenti ({activeDiv.board ?? 'Roster'})
              </p>
              {rosterCandidates.length === 0 ? (
                <p className="text-[12px] text-[#8A8A8A]">Nessun talento presente nel board {activeDiv.board}.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {rosterCandidates.map((m) => {
                    const inc = activeDiv.modelIds.includes(m.id);
                    return (
                      <button
                        key={m.id}
                        disabled={!canEdit}
                        onClick={() => toggleModelInDiv(activeDiv.id, m.id)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
                          inc
                            ? 'bg-[#111111] text-white border-[#111111]'
                            : 'bg-white text-[#6B6B6B] border-[#E5E5E5] hover:border-[#111111]'
                        }`}
                      >
                        {inc ? '✓ ' : '+ '}{m.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Preview Live Agency Website Modal */}
      {previewOpen && (
        <div className="fixed inset-0 z-[90] bg-white flex flex-col overflow-hidden">
          <div className="h-16 px-8 border-b border-[#E5E5E5] flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              {settings.logoUrl && (
                <img
                  src={settings.logoUrl}
                  alt={settings.name}
                  className="h-8 max-w-[140px] object-contain"
                />
              )}
              <div>
                <p className="text-[15px] font-semibold tracking-[0.18em] uppercase text-[#111111]">
                  {settings.logoText}
                </p>
                <p className="text-[10px] tracking-widest uppercase text-[#8A8A8A]">Live Public Website Preview</p>
              </div>
            </div>
            <div className="hidden md:flex items-center gap-6 text-[11px] font-semibold uppercase tracking-widest text-[#6B6B6B]">
              {BOARDS.map((b: Board) => (
                <span key={b}>{b}</span>
              ))}
            </div>
            <button
              onClick={() => setPreviewOpen(false)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#111111] text-white text-[12px] font-semibold"
            >
              <X className="w-3.5 h-3.5" /> Chiudi Preview
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-8 py-10 space-y-14 max-w-[1380px] mx-auto w-full">
            {groupedByBoard.map(({ board, items }) => {
              const visibleItems = items.filter((d) => d.published);
              if (visibleItems.length === 0) return null;
              return (
                <div key={board} className="space-y-10">
                  <div className="border-b-2 border-[#111111] pb-2">
                    <h2 className="text-[32px] font-light tracking-tight uppercase text-[#111111]">{board}</h2>
                  </div>
                  {visibleItems.map((div) => (
                    <section key={div.id} className="space-y-5">
                      <div className="border-b border-[#E5E5E5] pb-2 flex items-end justify-between">
                        <h3 className="text-[20px] font-medium tracking-wide text-[#111111]">{div.name}</h3>
                        <p className="text-[12px] text-[#8A8A8A]">{div.tagline}</p>
                      </div>
                      {div.modelIds.length === 0 ? (
                        <p className="text-[12px] text-[#8A8A8A]">Nessun talento pubblicato in {board} — {div.name}.</p>
                      ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
                          {div.modelIds.map((id) => {
                            const m = modelMap.get(id);
                            if (!m) return null;
                            const img = div.coverBook === 'digitals' && m.polaroids[0] ? m.polaroids[0] : m.cover;
                            return (
                              <div key={id} className="space-y-2">
                                <div className="aspect-[3/4] overflow-hidden bg-[#F8F8F7]">
                                  <AdaptiveCoverImg src={img} alt={m.name} className="w-full h-full" />
                                </div>
                                <p className="text-[12px] font-medium uppercase tracking-wider text-[#111111]">{m.name}</p>
                                <p className="text-[10.5px] text-[#8A8A8A]">
                                  {m.heightCm > 0 ? `${m.heightCm} cm` : '—'} · {m.bust}-{m.waist}-{m.hips}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

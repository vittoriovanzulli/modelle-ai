import { useMemo, useState } from 'react';
import {
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Heart,
  Mail,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import type { AgencySettings, Model } from '../../lib/types';
import type { BookingEvent } from '../../lib/bookingTypes';
import type {
  ClientFeedbackState,
  CuratedPackage,
  PackageModelItem,
} from '../../lib/packageTypes';
import {
  runClientCastingCopilot,
  type CastingCopilotResult,
  type ClientRequest,
} from '../../lib/clientRequestsTypes';
import ComparisonStudioModal from './ComparisonStudioModal';
import ClientBookingRequestDrawer from './ClientBookingRequestDrawer';

interface Props {
  pkg: CuratedPackage;
  models: Model[];
  settings: AgencySettings;
  bookingEvents: BookingEvent[];
  initialRecipientId?: string;
  onBack: () => void;
  onTrackView: (recipientId: string, modelId: string, tab: 'portfolio' | 'digitals' | 'video') => void;
  onSubmitFeedback: (recipientId: string, modelId: string, state: ClientFeedbackState, comment: string) => void;
  onSubmitClientRequest: (request: ClientRequest) => void;
  onToast?: (msg: string) => void;
}

const COPILOT_SUGGESTIONS = [
  'Chi è più adatta per uno shooting beauty close-up a Milano?',
  'Confronta le due più alte',
  'Chi è disponibile in town per editorial runway?',
];

export default function ClientPortalView({
  pkg,
  models,
  settings,
  bookingEvents,
  initialRecipientId,
  onBack,
  onTrackView,
  onSubmitFeedback,
  onSubmitClientRequest,
  onToast,
}: Props) {
  const [recipientId, setRecipientId] = useState<string>(
    initialRecipientId ?? pkg.recipients[0]?.id ?? 'preview-guest',
  );
  const [viewerModelId, setViewerModelId] = useState<string | null>(null);
  const [spreadTab, setSpreadTab] = useState<'portfolio' | 'digitals' | 'video'>('portfolio');
  const [photoIdx, setPhotoIdx] = useState(0);
  const [commentDraft, setCommentDraft] = useState('');

  // Interactive B2B Casting Room states
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [bookingDrawerModelIds, setBookingDrawerModelIds] = useState<string[] | null>(null);

  // AI Casting Copilot states
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [copilotQuery, setCopilotQuery] = useState('');
  const [copilotResult, setCopilotResult] = useState<CastingCopilotResult | null>(null);

  const modelMap = useMemo(() => new Map(models.map((m) => [m.id, m])), [models]);

  const orderedItems = useMemo(
    () => pkg.items.filter((i) => modelMap.has(i.modelId)),
    [pkg.items, modelMap],
  );

  const itemsByModelId = useMemo(
    () => new Map(orderedItems.map((it) => [it.modelId, it])),
    [orderedItems],
  );

  const groupedByRole = useMemo(() => {
    const groups = new Map<string, PackageModelItem[]>();
    for (const item of orderedItems) {
      const list = groups.get(item.role) ?? [];
      list.push(item);
      groups.set(item.role, list);
    }
    return Array.from(groups.entries());
  }, [orderedItems]);

  const feedbackFor = (modelId: string) =>
    pkg.feedbacks.find((f) => f.recipientId === recipientId && f.modelId === modelId);

  const shortlistedIds = useMemo(
    () =>
      orderedItems
        .filter((it) => {
          const st = feedbackFor(it.modelId)?.state;
          return st === 'shortlist' || st === 'request_option';
        })
        .map((it) => it.modelId),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [orderedItems, pkg.feedbacks, recipientId],
  );

  const toggleCompare = (modelId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(modelId)) return prev.filter((id) => id !== modelId);
      if (prev.length >= 3) {
        onToast?.('Puoi confrontare al massimo 3 modelle contemporaneamente');
        return prev;
      }
      return [...prev, modelId];
    });
  };

  const runCopilot = (raw?: string) => {
    const text = (raw ?? copilotQuery).trim();
    if (!text) return;
    setCopilotQuery(text);
    const res = runClientCastingCopilot(text, orderedItems, models);
    setCopilotResult(res);
  };

  const openSpread = (modelId: string) => {
    const item = orderedItems.find((i) => i.modelId === modelId);
    const defaultTab: 'portfolio' | 'digitals' | 'video' = item?.books.portfolio
      ? 'portfolio'
      : item?.books.digitals
        ? 'digitals'
        : 'video';
    setViewerModelId(modelId);
    setSpreadTab(defaultTab);
    setPhotoIdx(0);
    setCommentDraft(feedbackFor(modelId)?.comment ?? '');
    onTrackView(recipientId, modelId, defaultTab);
  };

  const switchSpreadTab = (nextTab: 'portfolio' | 'digitals' | 'video') => {
    setSpreadTab(nextTab);
    setPhotoIdx(0);
    if (viewerModelId) onTrackView(recipientId, viewerModelId, nextTab);
  };

  const activeItem = viewerModelId ? orderedItems.find((i) => i.modelId === viewerModelId) : undefined;
  const activeModel = viewerModelId ? modelMap.get(viewerModelId) : undefined;
  const activeFeedback = viewerModelId ? feedbackFor(viewerModelId) : undefined;

  const spreadImages = useMemo(() => {
    if (!activeModel || !activeItem) return [];
    if (spreadTab === 'digitals') return activeModel.polaroids;
    if (spreadTab === 'portfolio') {
      return activeItem.selectedPhotos.length ? activeItem.selectedPhotos : activeModel.photos;
    }
    return [];
  }, [activeModel, activeItem, spreadTab]);

  const currentIdxInPackage = orderedItems.findIndex((i) => i.modelId === viewerModelId);
  const goPrevModel = () => {
    if (orderedItems.length < 2) return;
    const prev = orderedItems[(currentIdxInPackage - 1 + orderedItems.length) % orderedItems.length];
    openSpread(prev.modelId);
  };
  const goNextModel = () => {
    if (orderedItems.length < 2) return;
    const next = orderedItems[(currentIdxInPackage + 1) % orderedItems.length];
    openSpread(next.modelId);
  };

  const activeRecipient = pkg.recipients.find((r) => r.id === recipientId);
  const recipientName = activeRecipient?.name ?? `${pkg.client} Guest`;
  const recipientEmail = activeRecipient?.email ?? `casting@${pkg.client.toLowerCase().replace(/\s+/g, '')}.com`;

  const compareModels = compareIds
    .map((id) => modelMap.get(id))
    .filter((m): m is Model => Boolean(m));

  const bookingDrawerModels = (bookingDrawerModelIds ?? [])
    .map((id) => modelMap.get(id))
    .filter((m): m is Model => Boolean(m));

  const highlightedSet = new Set(copilotResult?.matchedModelIds ?? []);

  return (
    <div className="min-h-screen bg-[#F8F8F7] flex flex-col">
      {/* Minimalist Agency Branding Header + Casting Room Actions */}
      <header className="bg-white border-b border-[#E5E5E5] sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 min-h-[64px] flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-3 min-w-0">
            {settings.logoUrl ? (
              <div className="h-9 max-w-[120px] rounded-lg border border-[#E5E5E5] bg-white px-2 py-1 flex items-center justify-center shrink-0">
                <img src={settings.logoUrl} alt={settings.name} className="max-h-full max-w-full object-contain" />
              </div>
            ) : (
              <div
                className="w-8 h-8 rounded-lg text-white flex items-center justify-center text-[10px] font-bold tracking-wider shrink-0"
                style={{ backgroundColor: settings.accentColor || '#111111' }}
              >
                {settings.logoText.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-[#111111] tracking-tight truncate">{settings.name}</p>
              <p className="text-[11px] text-[#8A8A8A] truncate">Booker: {pkg.booker} · {settings.city}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap justify-end">
            <button
              onClick={() => setCopilotOpen((o) => !o)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11.5px] font-semibold transition-colors whitespace-nowrap ${
                copilotOpen || copilotResult
                  ? 'bg-[#111111] text-white border-[#111111]'
                  : 'bg-white text-[#111111] border-[#E5E5E5] hover:border-[#111111]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              AI Casting Copilot
            </button>

            {shortlistedIds.length > 0 && (
              <button
                onClick={() => setBookingDrawerModelIds(shortlistedIds)}
                className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 text-white text-[11.5px] font-semibold hover:bg-amber-600 transition-colors whitespace-nowrap"
              >
                <CalendarPlus className="w-3.5 h-3.5" />
                Opzione Shortlist ({shortlistedIds.length})
              </button>
            )}

            {pkg.recipients.length > 0 && (
              <select
                value={recipientId}
                onChange={(e) => setRecipientId(e.target.value)}
                title="Simula vista destinatario"
                className="hidden lg:block px-2.5 py-1.5 text-[11px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none text-[#111111]"
              >
                {pkg.recipients.map((r) => (
                  <option key={r.id} value={r.id}>Vista: {r.name}</option>
                ))}
              </select>
            )}

            <button
              onClick={onBack}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[12px] font-semibold text-[#111111] hover:bg-[#F8F8F7]"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Vista Agenzia
            </button>
          </div>
        </div>

        {/* AI Casting Copilot Bar */}
        {copilotOpen && (
          <div className="border-t border-[#E5E5E5] bg-[#FAFAF9]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 space-y-2.5">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Sparkles className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={copilotQuery}
                    onChange={(e) => setCopilotQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') runCopilot();
                    }}
                    placeholder="Chiedi all'AI: es. “Chi tra queste è più adatta per uno shooting beauty close-up a Milano?”"
                    className="w-full pl-9 pr-3 py-2 text-[12.5px] bg-white border border-[#E5E5E5] rounded-xl outline-none focus:border-[#111111]"
                  />
                </div>
                <button
                  onClick={() => runCopilot()}
                  className="px-4 py-2 rounded-xl bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A]"
                >
                  Chiedi
                </button>
                <button
                  onClick={() => setCopilotOpen(false)}
                  className="p-2 rounded-lg hover:bg-[#E5E5E5]/60 text-[#6B6B6B]"
                  aria-label="Chiudi AI Casting Copilot"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {COPILOT_SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => runCopilot(s)}
                    className="px-2.5 py-1 rounded-full bg-white border border-[#E5E5E5] text-[11px] text-[#525252] hover:border-[#111111] hover:text-[#111111] transition-colors"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Main */}
      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 pb-28 space-y-8">
        {/* Hero Info */}
        <div className="border-b border-[#E5E5E5] pb-6 flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-[10.5px] font-semibold uppercase tracking-widest text-[#8A8A8A]">
              Interactive B2B Casting Room · {pkg.client}
            </p>
            <h1 className="text-3xl font-semibold text-[#111111] tracking-tight mt-1">{pkg.title}</h1>
            {pkg.emailBody && (
              <p className="text-[13px] text-[#6B6B6B] mt-3 leading-relaxed whitespace-pre-line line-clamp-3">
                {pkg.emailBody}
              </p>
            )}
          </div>
          <div className="text-right text-[12px] text-[#8A8A8A] space-y-1">
            <p>Scadenza link: <strong className="text-[#111111]">{pkg.expiresAt}</strong></p>
            <p className="flex items-center justify-end gap-1.5">
              <Mail className="w-3.5 h-3.5" /> {pkg.booker} · {settings.city}
            </p>
            {activeRecipient && (
              <p className="text-[11px] text-[#B0B0B0]">Sessione tracciata: {activeRecipient.name}</p>
            )}
          </div>
        </div>

        {/* AI Copilot Result Banner */}
        {copilotResult && (
          <div className="rounded-2xl bg-white border border-[#111111] p-4 shadow-sm flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1 min-w-0 flex-1">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8A8A8A] flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-[#111111]" /> AI Casting Copilot
              </p>
              <p className="text-[13.5px] font-semibold text-[#111111]">{copilotResult.summary}</p>
              {copilotResult.reasoning.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {copilotResult.reasoning.map((r) => (
                    <span
                      key={r}
                      className="px-2 py-0.5 rounded-md bg-[#F8F8F7] border border-[#E5E5E5] text-[11px] text-[#525252]"
                    >
                      {r}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              {copilotResult.matchedModelIds.length >= 2 && (
                <button
                  onClick={() => {
                    setCompareIds(copilotResult.matchedModelIds.slice(0, 3));
                    setCompareOpen(true);
                  }}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A]"
                >
                  <Columns3 className="w-3.5 h-3.5" /> Confronta suggerite
                </button>
              )}
              {copilotResult.matchedModelIds.length > 0 && (
                <button
                  onClick={() => setBookingDrawerModelIds(copilotResult.matchedModelIds)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500 text-white text-[12px] font-semibold hover:bg-amber-600"
                >
                  <CalendarPlus className="w-3.5 h-3.5" /> Richiedi Opzione
                </button>
              )}
              <button
                onClick={() => setCopilotResult(null)}
                className="p-2 rounded-lg border border-[#E5E5E5] text-[#6B6B6B] hover:text-[#111111]"
                title="Rimuovi evidenziazione"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Grouped Editorial Grid */}
        {groupedByRole.map(([role, items]) => (
          <section key={role} className="space-y-4">
            <div className="flex items-center gap-3">
              <h2 className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#111111]">{role}</h2>
              <span className="flex-1 h-px bg-[#E5E5E5]" />
              <span className="text-[11px] text-[#8A8A8A]">{items.length}</span>
            </div>

            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((item) => {
                const m = modelMap.get(item.modelId);
                if (!m) return null;
                const fb = feedbackFor(m.id);
                const cover = item.selectedPhotos[0] || m.cover;
                const isComparing = compareIds.includes(m.id);
                const isHighlighted = highlightedSet.has(m.id);

                return (
                  <div
                    key={m.id}
                    className={`group rounded-2xl bg-white overflow-hidden transition-all ${
                      isHighlighted
                        ? 'border-2 border-[#111111] shadow-lg ring-2 ring-[#111111]/10'
                        : isComparing
                          ? 'border-2 border-sky-600 shadow-md'
                          : 'border border-[#E5E5E5] hover:shadow-lg'
                    }`}
                  >
                    <div className="relative">
                      {/* Compare Checkbox */}
                      <button
                        onClick={() => toggleCompare(m.id)}
                        className={`absolute top-2.5 left-2.5 z-10 flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10.5px] font-bold uppercase tracking-wider backdrop-blur transition-colors ${
                          isComparing
                            ? 'bg-sky-600 text-white shadow'
                            : 'bg-white/90 text-[#111111] border border-[#E5E5E5] hover:bg-white'
                        }`}
                      >
                        <span
                          className={`w-3.5 h-3.5 rounded flex items-center justify-center border ${
                            isComparing ? 'bg-white border-white text-sky-700' : 'border-[#B0B0B0]'
                          }`}
                        >
                          {isComparing && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                        </span>
                        Compare
                      </button>

                      {isHighlighted && (
                        <span className="absolute top-2.5 right-2.5 z-10 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#111111] text-white text-[10px] font-bold uppercase tracking-wider shadow">
                          <Sparkles className="w-3 h-3" /> AI Match
                        </span>
                      )}

                      <button onClick={() => openSpread(m.id)} className="block w-full text-left">
                        <div className="relative aspect-[3/4] bg-[#F0F0EF] overflow-hidden">
                          <img
                            src={cover}
                            alt={m.name}
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                          />
                          {item.note && (
                            <span className="absolute bottom-2.5 left-2.5 right-2.5 px-2.5 py-1.5 rounded-lg bg-black/75 text-white text-[10.5px] leading-snug backdrop-blur">
                              {item.note}
                            </span>
                          )}
                        </div>
                        <div className="px-4 pt-3.5 pb-2">
                          <p className="text-[15px] font-semibold text-[#111111] tracking-tight">{m.name}</p>
                          <p className="text-[11.5px] text-[#8A8A8A] mt-0.5">
                            {m.heightCm} cm · {m.bust}–{m.waist}–{m.hips} · Scarpa {m.shoe}
                          </p>
                          {item.aiMicroNote && (
                            <p className="text-[11px] text-[#6B6B6B] mt-1.5 leading-snug">{item.aiMicroNote}</p>
                          )}
                        </div>
                      </button>
                    </div>

                    <div className="px-4 pb-3.5 pt-2 flex items-center gap-2 border-t border-[#F4F4F2]">
                      <button
                        onClick={() =>
                          onSubmitFeedback(
                            recipientId,
                            m.id,
                            fb?.state === 'shortlist' ? 'none' : 'shortlist',
                            fb?.comment ?? '',
                          )
                        }
                        className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors ${
                          fb?.state === 'shortlist'
                            ? 'bg-[#111111] border-[#111111] text-white'
                            : 'border-[#E5E5E5] text-[#6B6B6B] hover:border-[#111111] hover:text-[#111111]'
                        }`}
                      >
                        <Heart className={`w-3.5 h-3.5 ${fb?.state === 'shortlist' ? 'fill-current' : ''}`} />
                        Shortlist
                      </button>
                      <button
                        onClick={() => setBookingDrawerModelIds([m.id])}
                        className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors ${
                          fb?.state === 'request_option'
                            ? 'bg-amber-500 border-amber-500 text-white'
                            : 'border-[#E5E5E5] text-[#6B6B6B] hover:border-amber-500 hover:text-amber-700'
                        }`}
                      >
                        <CalendarPlus className="w-3.5 h-3.5" />
                        Request Option / Book
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </main>

      {/* Floating Comparison Bar */}
      {compareIds.length > 0 && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 px-4 py-2.5 rounded-2xl bg-[#111111] text-white shadow-2xl flex items-center gap-3 border border-white/10 max-w-[95vw]">
          <div className="flex items-center -space-x-2">
            {compareModels.map((m) => (
              <img
                key={m.id}
                src={m.cover}
                alt={m.name}
                className="w-8 h-8 rounded-full object-cover border-2 border-[#111111]"
              />
            ))}
          </div>
          <span className="text-[12.5px] font-semibold whitespace-nowrap">
            Confronta Selezionate ({compareIds.length}/3)
          </span>
          <button
            onClick={() => setCompareOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white text-[#111111] text-[12px] font-bold hover:bg-neutral-100 whitespace-nowrap"
          >
            <Columns3 className="w-3.5 h-3.5" /> Apri Studio
          </button>
          <button
            onClick={() => setCompareIds([])}
            className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10"
            title="Svuota confronto"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Side-by-Side Comparison Studio Modal */}
      {compareOpen && compareModels.length > 0 && (
        <ComparisonStudioModal
          models={compareModels}
          itemsByModelId={itemsByModelId}
          feedbackFor={(id) => feedbackFor(id)?.state}
          onToggleShortlist={(id) => {
            const fb = feedbackFor(id);
            onSubmitFeedback(
              recipientId,
              id,
              fb?.state === 'shortlist' ? 'none' : 'shortlist',
              fb?.comment ?? '',
            );
          }}
          onRequestOption={(id) => setBookingDrawerModelIds([id])}
          onRemoveFromCompare={(id) =>
            setCompareIds((prev) => prev.filter((x) => x !== id))
          }
          onClose={() => setCompareOpen(false)}
        />
      )}

      {/* Self-Service Booking & Option Request Drawer */}
      {bookingDrawerModelIds && bookingDrawerModels.length > 0 && (
        <ClientBookingRequestDrawer
          pkgId={pkg.id}
          pkgTitle={pkg.title}
          projectId={pkg.projectId}
          client={pkg.client}
          recipientName={recipientName}
          recipientEmail={recipientEmail}
          selectedModels={bookingDrawerModels}
          bookingEvents={bookingEvents}
          onSubmit={(req) => {
            onSubmitClientRequest(req);
            req.modelIds.forEach((mid) => {
              onSubmitFeedback(
                recipientId,
                mid,
                'request_option',
                feedbackFor(mid)?.comment || req.notes,
              );
            });
          }}
          onClose={() => setBookingDrawerModelIds(null)}
        />
      )}

      {/* Double-Spread Viewer */}
      {activeModel && activeItem && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="relative w-full max-w-6xl h-[90vh] bg-white rounded-2xl shadow-2xl overflow-hidden flex">
            {/* Side index to jump between models */}
            <aside className="hidden md:flex w-52 shrink-0 border-r border-[#E5E5E5] bg-[#FAFAF9] flex-col overflow-y-auto p-3 space-y-1">
              <p className="px-2 py-1 text-[9.5px] font-bold uppercase tracking-widest text-[#8A8A8A]">
                Indice Talenti
              </p>
              {orderedItems.map((it) => {
                const mm = modelMap.get(it.modelId);
                if (!mm) return null;
                const active = it.modelId === activeModel.id;
                const fb = feedbackFor(mm.id);
                return (
                  <button
                    key={mm.id}
                    onClick={() => openSpread(mm.id)}
                    className={`w-full flex items-center gap-2 p-2 rounded-lg text-left transition-colors ${
                      active ? 'bg-[#111111] text-white' : 'hover:bg-white text-[#111111]'
                    }`}
                  >
                    <img src={mm.cover} alt="" className="w-7 h-9 rounded object-cover shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[11.5px] font-semibold truncate">{mm.name}</p>
                      <p className={`text-[9.5px] uppercase ${active ? 'text-white/60' : 'text-[#8A8A8A]'}`}>{it.role}</p>
                    </div>
                    {fb?.state === 'shortlist' && <Heart className="w-3 h-3 fill-current shrink-0" />}
                    {fb?.state === 'request_option' && <Star className="w-3 h-3 fill-amber-400 text-amber-400 shrink-0" />}
                  </button>
                );
              })}
            </aside>

            {/* Spread Content */}
            <div className="flex-1 flex flex-col overflow-hidden">
              {/* Measurements Header */}
              <div className="px-6 py-3.5 border-b border-[#E5E5E5] flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-[18px] font-semibold text-[#111111] tracking-tight">{activeModel.name}</h3>
                    <span className="px-2 py-0.5 rounded bg-[#F8F8F7] border border-[#E5E5E5] text-[9.5px] font-bold uppercase tracking-wider text-[#6B6B6B]">
                      {activeItem.role}
                    </span>
                  </div>
                  <p className="text-[11.5px] text-[#8A8A8A] mt-0.5">
                    {activeModel.heightCm} cm · {activeModel.bust}–{activeModel.waist}–{activeModel.hips} · Scarpa {activeModel.shoe} · Occhi {activeModel.eyes} · Capelli {activeModel.hair}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {/* Switcher Portfolio / Digitals / Video */}
                  <div className="flex rounded-lg bg-[#F8F8F7] p-0.5 border border-[#E5E5E5]">
                    {activeItem.books.portfolio && (
                      <button
                        onClick={() => switchSpreadTab('portfolio')}
                        className={`px-3 py-1 rounded-md text-[11px] font-semibold ${
                          spreadTab === 'portfolio' ? 'bg-white text-[#111111] shadow-sm' : 'text-[#8A8A8A]'
                        }`}
                      >
                        Portfolio
                      </button>
                    )}
                    {activeItem.books.digitals && (
                      <button
                        onClick={() => switchSpreadTab('digitals')}
                        className={`px-3 py-1 rounded-md text-[11px] font-semibold ${
                          spreadTab === 'digitals' ? 'bg-white text-[#111111] shadow-sm' : 'text-[#8A8A8A]'
                        }`}
                      >
                        Digitals
                      </button>
                    )}
                    {activeItem.books.video && (
                      <button
                        onClick={() => switchSpreadTab('video')}
                        className={`px-3 py-1 rounded-md text-[11px] font-semibold ${
                          spreadTab === 'video' ? 'bg-white text-[#111111] shadow-sm' : 'text-[#8A8A8A]'
                        }`}
                      >
                        Video
                      </button>
                    )}
                  </div>
                  <button onClick={() => setViewerModelId(null)} className="p-1.5 hover:bg-[#F8F8F7] rounded-md" aria-label="Chiudi">
                    <X className="w-5 h-5 text-[#6B6B6B]" />
                  </button>
                </div>
              </div>

              {/* Double-spread stage */}
              <div className="flex-1 overflow-y-auto p-6 bg-[#F8F8F7] flex flex-col justify-center">
                {activeItem.note && (
                  <div className="mb-4 px-3.5 py-2 rounded-xl bg-white border border-[#E5E5E5] text-[12px] text-[#111111] self-start">
                    <strong className="text-[10px] uppercase tracking-wider text-[#8A8A8A] mr-2">Nota Booker:</strong>
                    {activeItem.note}
                  </div>
                )}

                {spreadTab === 'video' ? (
                  <div className="max-w-3xl w-full mx-auto rounded-2xl overflow-hidden bg-black shadow-lg aspect-video">
                    <video src={activeModel.videoUrl} controls className="w-full h-full object-cover" />
                  </div>
                ) : (
                  <div className="relative flex-1 grid grid-cols-1 md:grid-cols-2 gap-4 items-center min-h-[320px]">
                    {[0, 1].map((offset) => {
                      const img = spreadImages[(photoIdx + offset) % Math.max(1, spreadImages.length)];
                      if (!img) return null;
                      return (
                        <div key={`${offset}-${img}`} className="h-[52vh] rounded-2xl overflow-hidden bg-white border border-[#E5E5E5] shadow-sm">
                          <img src={img} alt={activeModel.name} className="w-full h-full object-cover" />
                        </div>
                      );
                    })}
                    {spreadImages.length > 2 && (
                      <>
                        <button
                          onClick={() => setPhotoIdx((p) => (p - 2 + spreadImages.length) % spreadImages.length)}
                          className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 border border-[#E5E5E5] shadow flex items-center justify-center hover:bg-white"
                          aria-label="Foto precedenti"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setPhotoIdx((p) => (p + 2) % spreadImages.length)}
                          className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 border border-[#E5E5E5] shadow flex items-center justify-center hover:bg-white"
                          aria-label="Foto successive"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Footer: Client Feedback + Booking + Prev/Next model */}
              <div className="px-6 py-3.5 border-t border-[#E5E5E5] bg-white flex flex-wrap items-center gap-3 shrink-0">
                <button
                  onClick={() =>
                    onSubmitFeedback(
                      recipientId,
                      activeModel.id,
                      activeFeedback?.state === 'shortlist' ? 'none' : 'shortlist',
                      commentDraft,
                    )
                  }
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[12px] font-semibold transition-colors ${
                    activeFeedback?.state === 'shortlist'
                      ? 'bg-[#111111] border-[#111111] text-white'
                      : 'border-[#E5E5E5] text-[#111111]'
                  }`}
                >
                  <Heart className={`w-3.5 h-3.5 ${activeFeedback?.state === 'shortlist' ? 'fill-current' : ''}`} />
                  Shortlist
                </button>
                <button
                  onClick={() => setBookingDrawerModelIds([activeModel.id])}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 text-white text-[12px] font-semibold hover:bg-amber-600 transition-colors"
                >
                  <CalendarPlus className="w-3.5 h-3.5" />
                  Request Option
                </button>

                <input
                  value={commentDraft}
                  onChange={(e) => setCommentDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      onSubmitFeedback(
                        recipientId,
                        activeModel.id,
                        activeFeedback?.state ?? 'shortlist',
                        commentDraft,
                      );
                    }
                  }}
                  placeholder="Commento cliente su questa modella…"
                  className="flex-1 min-w-[180px] px-3 py-1.5 text-[12px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#E5E5E5]"
                />
                <button
                  onClick={() =>
                    onSubmitFeedback(
                      recipientId,
                      activeModel.id,
                      activeFeedback?.state ?? 'shortlist',
                      commentDraft,
                    )
                  }
                  className="px-3 py-1.5 rounded-lg bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A]"
                >
                  Salva nota
                </button>

                <div className="flex items-center gap-1 ml-auto">
                  <button
                    onClick={goPrevModel}
                    className="p-1.5 rounded-lg border border-[#E5E5E5] hover:bg-[#F8F8F7]"
                    aria-label="Modella precedente"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    onClick={goNextModel}
                    className="p-1.5 rounded-lg border border-[#E5E5E5] hover:bg-[#F8F8F7]"
                    aria-label="Modella successiva"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


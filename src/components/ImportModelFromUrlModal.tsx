import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  Check,
  ExternalLink,
  FileCode2,
  Globe,
  Images,
  Instagram,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import {
  buildDraftFromImportedProfile,
  importModelFromUrl,
  type ExtractedModelProfile,
} from '../lib/modelUrlImport';
import {
  BOARDS,
  ROSTER_DEPARTMENTS,
  type Board,
  type Model,
  type RosterDepartment,
} from '../lib/types';
import {
  translateEyeColor,
  translateHairColor,
  translateHairstyle,
  useI18n,
} from '../lib/i18n';

interface Props {
  open: boolean;
  onClose: () => void;
  onConfirmDraft: (draft: Partial<Model>) => void;
  defaultBoard?: Board;
  defaultDepartment?: RosterDepartment;
}

interface PreviewImageItem {
  url: string;
  section: 'portfolio' | 'digitals';
  selected: boolean;
  broken?: boolean;
}

export default function ImportModelFromUrlModal({
  open,
  onClose,
  onConfirmDraft,
  defaultBoard = 'Women',
  defaultDepartment = 'Main',
}: Props) {
  const { lang, tr } = useI18n();
  const [inputMode, setInputMode] = useState<'url' | 'paste'>('url');
  const [url, setUrl] = useState('');
  const [rawContent, setRawContent] = useState('');
  const [board, setBoard] = useState<Board>(defaultBoard);
  const [department, setDepartment] = useState<RosterDepartment>(defaultDepartment);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestPaste, setSuggestPaste] = useState(false);

  const [profile, setProfile] = useState<ExtractedModelProfile | null>(null);
  const [images, setImages] = useState<PreviewImageItem[]>([]);
  const [citations, setCitations] = useState<Array<{ url: string; title?: string }>>([]);
  const [fetchMode, setFetchMode] = useState<'html+gemini' | 'gemini_tools' | 'pasted_content' | null>(null);

  if (!open) return null;

  const handleAnalyze = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError(null);
    setSuggestPaste(false);

    const trimmedUrl = url.trim();
    const trimmedRaw = rawContent.trim();

    if (inputMode === 'url' && !trimmedUrl) {
      setError(
        tr(
          'Incolla l’URL pubblico della pagina profilo della modella.',
          'Paste the public URL of the model profile page.',
        ),
      );
      return;
    }
    if (inputMode === 'paste' && !trimmedRaw) {
      setError(
        tr(
          'Incolla il testo o il codice HTML della pagina profilo.',
          'Paste the text or HTML source of the profile page.',
        ),
      );
      return;
    }

    setLoading(true);
    try {
      const res = await importModelFromUrl({
        url: trimmedUrl || undefined,
        rawContent: inputMode === 'paste' ? trimmedRaw : undefined,
        board,
        department,
        lang,
      });

      const extracted = res.profile;
      const mergedImages: PreviewImageItem[] = [];
      const seen = new Set<string>();
      for (const u of extracted.portfolioImages) {
        if (!u || seen.has(u)) continue;
        seen.add(u);
        mergedImages.push({ url: u, section: 'portfolio', selected: true });
      }
      for (const u of extracted.digitalImages) {
        if (!u || seen.has(u)) continue;
        seen.add(u);
        mergedImages.push({ url: u, section: 'digitals', selected: true });
      }

      setProfile({ ...extracted, board, department });
      setImages(mergedImages);
      setCitations(res.citations ?? []);
      setFetchMode(res.fetchMode);

      if (!extracted.accessible && !extracted.fullName && mergedImages.length === 0) {
        setError(
          tr(
            'Il sito ha bloccato l’accesso diretto o non contiene dati pubblici leggibili. Usa la modalità "Incolla testo/HTML pagina".',
            'The website blocked direct access or had no readable public data. Try the "Paste page text/HTML" mode.',
          ),
        );
        setSuggestPaste(true);
      }
    } catch (err) {
      const typed = err as Error & { suggestPasteFallback?: boolean };
      setError(
        typed.message ||
          tr('Errore durante l’analisi dell’URL.', 'Error analyzing the URL.'),
      );
      if (typed.suggestPasteFallback || inputMode === 'url') {
        setSuggestPaste(true);
      }
    } finally {
      setLoading(false);
    }
  };

  const toggleImageSelected = (idx: number) => {
    setImages((prev) =>
      prev.map((img, i) => (i === idx ? { ...img, selected: !img.selected } : img)),
    );
  };

  const toggleImageSection = (idx: number) => {
    setImages((prev) =>
      prev.map((img, i) =>
        i === idx
          ? { ...img, section: img.section === 'portfolio' ? 'digitals' : 'portfolio' }
          : img,
      ),
    );
  };

  const markImageBroken = (idx: number) => {
    setImages((prev) =>
      prev.map((img, i) => (i === idx ? { ...img, broken: true, selected: false } : img)),
    );
  };

  const handleConfirm = () => {
    if (!profile) return;
    const selectedPortfolio = images
      .filter((i) => i.selected && !i.broken && i.section === 'portfolio')
      .map((i) => i.url);
    const selectedDigitals = images
      .filter((i) => i.selected && !i.broken && i.section === 'digitals')
      .map((i) => i.url);

    const draft = buildDraftFromImportedProfile(
      { ...profile, board, department },
      selectedPortfolio,
      selectedDigitals,
    );
    onConfirmDraft(draft);
    onClose();
  };

  const visibleImages = images.filter((i) => !i.broken);
  const selectedPortfolioCount = visibleImages.filter((i) => i.selected && i.section === 'portfolio').length;
  const selectedDigitalsCount = visibleImages.filter((i) => i.selected && i.section === 'digitals').length;

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={tr('Importa Scheda Modella da URL', 'Import Model Profile from URL')}
    >
      <div className="bg-white w-full max-w-3xl max-h-[90vh] rounded-2xl border border-[#E5E5E5] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 sm:px-6 py-4 border-b border-[#E5E5E5] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#111111] text-white flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-[16px] sm:text-[17px] font-semibold text-[#111111] tracking-tight whitespace-normal break-words leading-snug">
                {tr('Importa Scheda Modella da URL', 'Import Model Profile from URL')}
              </h2>
              <p className="text-[12px] text-[#737373] whitespace-normal break-words leading-snug">
                {tr(
                  'Estrazione automatica di misure, tratti, Instagram e foto da una pagina pubblica.',
                  'Automatic extraction of measurements, traits, Instagram and photos from a public page.',
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('Chiudi', 'Close')}
            className="w-9 h-9 rounded-lg border border-[#E5E5E5] flex items-center justify-center text-[#525252] hover:bg-[#F8F8F7] hover:text-[#111111] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
          {!profile ? (
            <form onSubmit={handleAnalyze} className="space-y-5">
              {/* Source mode switcher */}
              <div className="flex rounded-xl bg-[#F8F8F7] border border-[#E5E5E5] p-1 gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setInputMode('url');
                    setError(null);
                  }}
                  className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-[12px] font-semibold transition-colors ${
                    inputMode === 'url'
                      ? 'bg-[#111111] text-white shadow-sm'
                      : 'text-[#6B6B6B] hover:text-[#111111]'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  {tr('URL Pagina Web', 'Website URL')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInputMode('paste');
                    setError(null);
                  }}
                  className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-[12px] font-semibold transition-colors ${
                    inputMode === 'paste'
                      ? 'bg-[#111111] text-white shadow-sm'
                      : 'text-[#6B6B6B] hover:text-[#111111]'
                  }`}
                >
                  <FileCode2 className="w-3.5 h-3.5" />
                  {tr('Incolla testo/HTML pagina', 'Paste page text/HTML')}
                </button>
              </div>

              {inputMode === 'url' ? (
                <div className="space-y-1.5">
                  <label className="block text-[10.5px] font-bold uppercase tracking-wider text-[#6B6B6B]">
                    {tr('URL Profilo Pubblico Modella', 'Public Model Profile URL')}
                  </label>
                  <input
                    type="url"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="https://www.agenziamodella.com/models/elena-rossi"
                    autoFocus
                    className="w-full px-3.5 py-2.5 text-[13px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-xl outline-none focus:bg-white focus:border-[#111111] transition-colors text-[#111111] placeholder:text-[#A3A3A3]"
                  />
                  <p className="text-[11px] text-[#8A8A8A]">
                    {tr(
                      'Incolla il link pubblico del sito agenzia (es. scheda portfolio o digitals).',
                      'Paste the public agency website link (portfolio or digitals page).',
                    )}
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="space-y-1">
                    <label className="block text-[10.5px] font-bold uppercase tracking-wider text-[#6B6B6B]">
                      {tr('URL Originale (opzionale, per salvare link & immagini relative)', 'Original URL (optional, for website link & relative images)')}
                    </label>
                    <input
                      type="url"
                      value={url}
                      onChange={(e) => setUrl(e.target.value)}
                      placeholder="https://www.agenziamodella.com/models/elena-rossi"
                      className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-xl outline-none focus:bg-white focus:border-[#111111] text-[#111111] placeholder:text-[#A3A3A3]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[10.5px] font-bold uppercase tracking-wider text-[#6B6B6B]">
                      {tr('Testo o HTML della Pagina Profilo', 'Profile Page Text or HTML')}
                    </label>
                    <textarea
                      value={rawContent}
                      onChange={(e) => setRawContent(e.target.value)}
                      rows={6}
                      placeholder={tr(
                        'Incolla qui il testo copiato dalla pagina (Ctrl+A / Ctrl+C) oppure il codice sorgente HTML…',
                        'Paste text copied from the page or its HTML source code here…',
                      )}
                      className="w-full px-3.5 py-2.5 text-[12.5px] font-mono bg-[#F8F8F7] border border-[#E5E5E5] rounded-xl outline-none focus:bg-white focus:border-[#111111] text-[#111111] placeholder:text-[#A3A3A3] resize-y"
                    />
                  </div>
                </div>
              )}

              {/* Quick Board & Department Selectors */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div>
                  <label className="block text-[10.5px] font-bold uppercase tracking-wider text-[#6B6B6B] mb-1.5">
                    Board
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {BOARDS.map((b) => (
                      <button
                        key={b}
                        type="button"
                        onClick={() => setBoard(b)}
                        className={`py-2 px-3 rounded-xl border text-[12.5px] font-semibold transition-colors ${
                          board === b
                            ? 'bg-[#111111] text-white border-[#111111]'
                            : 'bg-white text-[#525252] border-[#E5E5E5] hover:border-[#111111]'
                        }`}
                      >
                        {b}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[10.5px] font-bold uppercase tracking-wider text-[#6B6B6B] mb-1.5">
                    {tr('Dipartimento', 'Department')}
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {ROSTER_DEPARTMENTS.map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDepartment(d)}
                        className={`py-2 px-2 rounded-xl border text-[11.5px] font-semibold transition-colors whitespace-nowrap ${
                          department === d
                            ? 'bg-[#111111] text-white border-[#111111]'
                            : 'bg-white text-[#525252] border-[#E5E5E5] hover:border-[#111111]'
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {error && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-[12.5px] text-amber-900 space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <p>{error}</p>
                  </div>
                  {suggestPaste && inputMode === 'url' && (
                    <button
                      type="button"
                      onClick={() => {
                        setInputMode('paste');
                        setError(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-[11.5px] font-semibold text-amber-900 hover:bg-amber-100 transition-colors"
                    >
                      <FileCode2 className="w-3.5 h-3.5" />
                      {tr('Passa a "Incolla testo/HTML pagina"', 'Switch to "Paste page text/HTML"')}
                    </button>
                  )}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#F0F0EF]">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl border border-[#E5E5E5] bg-white text-[12.5px] font-semibold text-[#525252] hover:text-[#111111] hover:border-[#111111]"
                >
                  {tr('Annulla', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#111111] text-white text-[12.5px] font-semibold hover:bg-[#2A2A2A] disabled:opacity-50 transition-colors"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {tr('Analisi & Estrazione…', 'Analyzing & Extracting…')}
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      {tr('Analizza & Estrai Dati', 'Analyze & Extract Data')}
                    </>
                  )}
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-5">
              {/* Preview Summary Banner */}
              <div className="rounded-2xl border border-[#E5E5E5] bg-[#FAFAF9] p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#8A8A8A]">
                      {tr('Anteprima Dati Estratti', 'Extracted Profile Preview')}
                      {fetchMode === 'pasted_content'
                        ? tr(' · Da testo/HTML', ' · From pasted content')
                        : fetchMode === 'html+gemini'
                          ? tr(' · Da pagina web', ' · From website HTML')
                          : ' · Web Context'}
                    </p>
                    <h3 className="text-[19px] font-semibold text-[#111111] tracking-tight mt-0.5">
                      {profile.fullName || tr('Nome non rilevato', 'Name not detected')}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[11.5px] text-[#525252]">
                      <span className="px-2 py-0.5 rounded-md bg-[#111111] text-white text-[10.5px] font-semibold">
                        {board} · {department}
                      </span>
                      {profile.city && <span>{profile.city}</span>}
                      {profile.nationality && <span>· {profile.nationality}</span>}
                      {profile.instagram && (
                        <a
                          href={profile.instagram.startsWith('http') ? profile.instagram : `https://www.instagram.com/${profile.instagram.replace(/^@/, '')}/`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[#111111] font-medium hover:underline"
                        >
                          <Instagram className="w-3 h-3" />
                          Instagram
                        </a>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setProfile(null)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11.5px] font-semibold text-[#525252] hover:text-[#111111] hover:border-[#111111]"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    {tr('Modifica sorgente', 'Edit source')}
                  </button>
                </div>

                {/* Measurements Grid */}
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-1">
                  {[
                    [tr('Altezza', 'Height'), profile.heightCm ? `${profile.heightCm} cm` : '—'],
                    [tr('Busto', 'Bust'), profile.bust ? `${profile.bust}` : '—'],
                    [tr('Vita', 'Waist'), profile.waist ? `${profile.waist}` : '—'],
                    [tr('Fianchi', 'Hips'), profile.hips ? `${profile.hips}` : '—'],
                    [tr('Taglia EU', 'Size EU'), profile.sizeEu || '—'],
                    [tr('Scarpe EU', 'Shoes EU'), profile.shoeEu || '—'],
                  ].map(([lbl, val]) => (
                    <div key={lbl} className="rounded-xl bg-white border border-[#E5E5E5] px-2.5 py-2 text-center">
                      <p className="text-[9.5px] font-bold uppercase tracking-wider text-[#8A8A8A]">{lbl}</p>
                      <p className="text-[13px] font-semibold text-[#111111] tabular-nums mt-0.5">{val}</p>
                    </div>
                  ))}
                </div>

                {/* Traits row */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <div className="rounded-xl bg-white border border-[#E5E5E5] px-3 py-2">
                    <p className="text-[9.5px] font-bold uppercase tracking-wider text-[#8A8A8A]">
                      {tr('Colore Occhi', 'Eye Color')}
                    </p>
                    <p className="text-[12.5px] font-semibold text-[#111111] mt-0.5">
                      {profile.eyes ? translateEyeColor(profile.eyes, lang) : '—'}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white border border-[#E5E5E5] px-3 py-2">
                    <p className="text-[9.5px] font-bold uppercase tracking-wider text-[#8A8A8A]">
                      {tr('Colore Capelli', 'Hair Color')}
                    </p>
                    <p className="text-[12.5px] font-semibold text-[#111111] mt-0.5">
                      {profile.hair ? translateHairColor(profile.hair, lang) : '—'}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white border border-[#E5E5E5] px-3 py-2 col-span-2 sm:col-span-1">
                    <p className="text-[9.5px] font-bold uppercase tracking-wider text-[#8A8A8A]">
                      Hairstyle
                    </p>
                    <p className="text-[12.5px] font-semibold text-[#111111] mt-0.5">
                      {profile.hairstyle ? translateHairstyle(profile.hairstyle, lang) : '—'}
                    </p>
                  </div>
                </div>

                {profile.description && (
                  <p className="text-[12px] text-[#525252] leading-relaxed bg-white border border-[#E5E5E5] rounded-xl px-3 py-2">
                    {profile.description}
                  </p>
                )}
              </div>

              {/* Extracted Images Preview */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Images className="w-4 h-4 text-[#111111]" />
                    <h4 className="text-[13px] font-semibold text-[#111111]">
                      {tr('Immagini Rilevate', 'Detected Images')} ({visibleImages.length})
                    </h4>
                  </div>
                  <div className="text-[11px] text-[#737373]">
                    Portfolio: <strong className="text-[#111111]">{selectedPortfolioCount}</strong> · Digitals:{' '}
                    <strong className="text-[#111111]">{selectedDigitalsCount}</strong>
                  </div>
                </div>

                {visibleImages.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#D6D6D2] bg-[#FAFAF9] p-6 text-center text-[12px] text-[#737373]">
                    {tr(
                      'Nessuna immagine diretta trovata. Potrai comunque aggiungere o caricare foto nell’editor completo.',
                      'No direct image URLs detected. You can still upload or add photos in the full editor.',
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {images.map((img, idx) => {
                      if (img.broken) return null;
                      return (
                        <div
                          key={`${img.url}-${idx}`}
                          className={`relative rounded-xl overflow-hidden border transition-all bg-[#F4F4F2] ${
                            img.selected
                              ? 'border-[#111111] ring-2 ring-[#111111]/10'
                              : 'border-[#E5E5E5] opacity-45'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => toggleImageSelected(idx)}
                            className="block w-full aspect-[3/4] overflow-hidden relative"
                            title={img.selected ? tr('Deseleziona foto', 'Deselect photo') : tr('Includi foto', 'Include photo')}
                          >
                            <img
                              src={img.url}
                              alt={`Extracted ${idx + 1}`}
                              referrerPolicy="no-referrer"
                              onError={() => markImageBroken(idx)}
                              className="w-full h-full object-cover"
                            />
                            <span
                              className={`absolute top-2 right-2 w-5 h-5 rounded-full flex items-center justify-center border ${
                                img.selected
                                  ? 'bg-[#111111] text-white border-[#111111]'
                                  : 'bg-white/90 text-transparent border-[#D6D6D2]'
                              }`}
                            >
                              <Check className="w-3 h-3" />
                            </span>
                            {img.selected && idx === images.findIndex((x) => x.selected && !x.broken && x.section === 'portfolio') && img.section === 'portfolio' && (
                              <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-[#111111] text-white text-[9px] font-bold uppercase tracking-wider">
                                Cover
                              </span>
                            )}
                          </button>
                          <div className="px-2 py-1.5 bg-white border-t border-[#EFEFED] flex items-center justify-between gap-1">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#6B6B6B]">
                              {img.section === 'portfolio' ? 'Portfolio' : 'Digitals'}
                            </span>
                            <button
                              type="button"
                              onClick={() => toggleImageSection(idx)}
                              title={tr('Sposta tra Portfolio e Digitals', 'Switch between Portfolio and Digitals')}
                              className="p-1 rounded hover:bg-[#F8F8F7] text-[#525252]"
                            >
                              <ArrowLeftRight className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Grounded Citations */}
              {citations.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#737373] pt-1">
                  <span className="font-semibold text-[#525252]">
                    {tr('Fonti:', 'Sources:')}
                  </span>
                  {citations.map((c) => (
                    <a
                      key={c.url}
                      href={c.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F8F8F7] border border-[#E5E5E5] hover:border-[#111111] hover:text-[#111111] w-auto min-w-fit"
                    >
                      <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                      <span className="whitespace-normal break-words">{c.title || new URL(c.url).hostname}</span>
                    </a>
                  ))}
                </div>
              )}

              {/* Footer Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#E5E5E5]">
                <button
                  type="button"
                  onClick={() => {
                    setInputMode('paste');
                    setProfile(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#6B6B6B] hover:text-[#111111]"
                >
                  <FileCode2 className="w-3.5 h-3.5" />
                  {tr('Dati incompleti? Incolla testo/HTML', 'Missing data? Paste text/HTML')}
                </button>

                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2.5 rounded-xl border border-[#E5E5E5] bg-white text-[12.5px] font-semibold text-[#525252] hover:text-[#111111]"
                  >
                    {tr('Annulla', 'Cancel')}
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirm}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#111111] text-white text-[12.5px] font-semibold hover:bg-[#2A2A2A] transition-colors"
                  >
                    <Check className="w-4 h-4" />
                    {tr("Conferma & Apri nell'Editor", 'Confirm & Open in Editor')}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

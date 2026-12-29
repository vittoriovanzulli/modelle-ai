import { useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Edit3,
  Image as ImageIcon,
  Loader2,
  Plus,
  Sparkles,
  Star,
  Upload,
  X,
} from 'lucide-react';
import type { Model } from '../lib/types';
import { compressImageFileToDataUrl } from '../lib/imageUtils';
import {
  LOOKALIKE_PRESETS,
  callGeminiLookalikeAnalyze,
  callGeminiLookalikeRank,
  computeWeightedTraitMatch,
  offlineImageFallbackAnalysis,
  presetToVisualAnalysis,
  type EditableVisualTrait,
  type LookalikeConstraints,
  type LookalikePreset,
  type LookalikeScoreEntry,
  type VisualAnalysisResult,
  type VisualTraitCategory,
} from '../lib/lookalike';

export interface LookalikeApplyPayload {
  analysis: VisualAnalysisResult;
  scores: Record<string, LookalikeScoreEntry>;
  constraints: LookalikeConstraints;
  previewImage: string | null;
  previewMimeType: string;
  visionModelsAnalyzed: number;
  rankingSource: 'gemini' | 'local';
}

interface Props {
  models: Model[];
  initialAnalysis?: VisualAnalysisResult | null;
  initialPreviewImage?: string | null;
  initialPreviewMimeType?: string;
  initialConstraints?: LookalikeConstraints;
  onClose: () => void;
  onApply: (payload: LookalikeApplyPayload) => void;
}

const CATEGORY_META: Record<VisualTraitCategory, { label: string; dot: string }> = {
  skin: { label: 'Pelle & Incarnato', dot: 'bg-amber-400' },
  ethnicity: { label: 'Ethnicity / Etnia', dot: 'bg-emerald-500' },
  hair: { label: 'Capelli', dot: 'bg-neutral-800' },
  eyes: { label: 'Occhi', dot: 'bg-sky-500' },
  face: { label: 'Struttura Viso', dot: 'bg-rose-400' },
  vibe: { label: 'Vibe / Estetica', dot: 'bg-violet-500' },
};

const CATEGORIES_ORDER: VisualTraitCategory[] = ['skin', 'ethnicity', 'hair', 'eyes', 'face', 'vibe'];

export default function LookalikeModal({
  models,
  initialAnalysis = null,
  initialPreviewImage = null,
  initialPreviewMimeType = 'image/jpeg',
  initialConstraints,
  onClose,
  onApply,
}: Props) {
  const [phase, setPhase] = useState<'pick' | 'analyzing' | 'ready' | 'ranking'>(
    initialAnalysis ? 'ready' : 'pick',
  );
  const [analysis, setAnalysis] = useState<VisualAnalysisResult | null>(initialAnalysis);
  const [uploaded, setUploaded] = useState<string | null>(initialPreviewImage);
  const [mimeType, setMimeType] = useState<string>(initialPreviewMimeType);
  const [dragOver, setDragOver] = useState(false);

  // Constraints
  const [minHeight, setMinHeight] = useState(initialConstraints?.minHeight ?? false);
  const [inTownOnly, setInTownOnly] = useState(initialConstraints?.inTownOnly ?? false);
  const [availableTomorrow, setAvailableTomorrow] = useState(
    initialConstraints?.availableTomorrow ?? false,
  );

  // Inline trait editing
  const [editingTraitId, setEditingTraitId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [addingTrait, setAddingTrait] = useState(false);
  const [newTraitCategory, setNewTraitCategory] = useState<VisualTraitCategory>('face');
  const [newTraitLabel, setNewTraitLabel] = useState('Dettaglio');
  const [newTraitValue, setNewTraitValue] = useState('');

  const fileRef = useRef<HTMLInputElement>(null);

  const pickPreset = (p: LookalikePreset) => {
    setUploaded(null);
    setMimeType('image/jpeg');
    setPhase('analyzing');
    setAnalysis(null);
    setTimeout(() => {
      setAnalysis(presetToVisualAnalysis(p));
      setPhase('ready');
    }, 450);
  };

  const onFile = async (f: File | undefined) => {
    if (!f || !f.type.startsWith('image/')) return;
    setPhase('analyzing');
    setAnalysis(null);

    try {
      const compressedDataUrl = await compressImageFileToDataUrl(f, 1024, 0.85);
      setUploaded(compressedDataUrl);
      setMimeType('image/jpeg');

      try {
        const result = await callGeminiLookalikeAnalyze(compressedDataUrl, 'image/jpeg');
        setAnalysis(result);
        setPhase('ready');
      } catch (err) {
        const notice =
          err instanceof Error
            ? `${err.message} — attivato fallback cromatico locale.`
            : 'Servizio Gemini non raggiungibile — attivato fallback cromatico locale.';
        const fallback = await offlineImageFallbackAnalysis(compressedDataUrl, f.name, notice);
        setAnalysis(fallback);
        setPhase('ready');
      }
    } catch {
      const reader = new FileReader();
      reader.onload = async () => {
        const rawUrl = reader.result as string;
        setUploaded(rawUrl);
        setMimeType(f.type || 'image/jpeg');
        const fallback = await offlineImageFallbackAnalysis(rawUrl, f.name);
        setAnalysis(fallback);
        setPhase('ready');
      };
      reader.readAsDataURL(f);
    }
  };

  const toggleTrait = (id: string) => {
    setAnalysis((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        editableTraits: prev.editableTraits.map((t) =>
          t.id === id ? { ...t, enabled: !t.enabled } : t,
        ),
      };
    });
  };

  const togglePriority = (id: string) => {
    setAnalysis((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        editableTraits: prev.editableTraits.map((t) =>
          t.id === id ? { ...t, weight: t.weight >= 2 ? 1 : 2, enabled: true } : t,
        ),
      };
    });
  };

  const startEditTrait = (t: EditableVisualTrait) => {
    setEditingTraitId(t.id);
    setEditDraft(t.value);
  };

  const saveEditTrait = () => {
    if (!editingTraitId) return;
    const trimmed = editDraft.trim();
    if (trimmed) {
      setAnalysis((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          editableTraits: prev.editableTraits.map((t) =>
            t.id === editingTraitId ? { ...t, value: trimmed, enabled: true } : t,
          ),
        };
      });
    }
    setEditingTraitId(null);
    setEditDraft('');
  };

  const addCustomTrait = () => {
    const val = newTraitValue.trim();
    if (!val) return;
    const trait: EditableVisualTrait = {
      id: `custom-${Date.now()}`,
      category: newTraitCategory,
      label: newTraitLabel.trim() || 'Nota',
      value: val,
      enabled: true,
      weight: 1,
    };
    setAnalysis((prev) =>
      prev ? { ...prev, editableTraits: [...prev.editableTraits, trait] } : prev,
    );
    setNewTraitValue('');
    setAddingTrait(false);
  };

  const handleApply = async () => {
    if (!analysis) return;
    const constraints: LookalikeConstraints = { minHeight, inTownOnly, availableTomorrow };

    // Filter candidate models by hard constraints before sending to Gemini ranking
    const eligibleModels = models.filter((m) => {
      if (minHeight && m.heightCm < 175) return false;
      if (inTownOnly && m.status !== 'in-town') return false;
      if (availableTomorrow && m.status !== 'in-town' && m.status !== 'available') return false;
      return true;
    });
    const rankingPool = eligibleModels.length > 0 ? eligibleModels : models;

    setPhase('ranking');
    let finalScores: Record<string, LookalikeScoreEntry>;
    let visionModelsAnalyzed = 0;
    let rankingSource: 'gemini' | 'local' = 'local';

    if (analysis.source === 'gemini' || (uploaded && analysis.source !== 'offline')) {
      try {
        const res = await callGeminiLookalikeRank({
          referenceImageDataUrl: uploaded,
          referenceMimeType: mimeType,
          analysis,
          models: rankingPool,
        });
        // Keep baseline scores for any models outside eligible pool too
        const baseline = computeWeightedTraitMatch(analysis, models);
        finalScores = { ...baseline, ...res.scores };
        visionModelsAnalyzed = res.visionModelsAnalyzed;
        rankingSource = 'gemini';
      } catch {
        finalScores = computeWeightedTraitMatch(analysis, models);
        rankingSource = 'local';
      }
    } else {
      finalScores = computeWeightedTraitMatch(analysis, models);
      rankingSource = 'local';
    }

    onApply({
      analysis,
      scores: finalScores,
      constraints,
      previewImage: uploaded,
      previewMimeType: mimeType,
      visionModelsAnalyzed,
      rankingSource,
    });
  };

  const enabledCount = analysis?.editableTraits.filter((t) => t.enabled).length ?? 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center md:p-4">
      <div className="absolute inset-0 bg-black/45 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative w-full h-full md:h-auto md:max-w-2xl bg-white rounded-none md:rounded-2xl shadow-2xl overflow-hidden flex flex-col md:max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 h-14 border-b border-[#E5E5E5] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-4 h-4 text-[#111111] shrink-0" />
            <h3 className="text-[14px] font-semibold text-[#111111] whitespace-nowrap">
              AI Visual Lookalike
            </h3>
            <span className="text-[11px] text-[#8A8A8A] whitespace-normal break-words hidden sm:inline">
              Gemini Vision · Analisi multimodale del volto
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-[#F8F8F7] rounded-md shrink-0 min-h-[40px] min-w-[40px] flex items-center justify-center"
            aria-label="Chiudi"
          >
            <X className="w-5 h-5 md:w-4 md:h-4 text-[#6B6B6B]" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 overflow-y-auto space-y-5 flex-1">
          {phase === 'pick' && (
            <>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  onFile(e.dataTransfer.files?.[0]);
                }}
                onClick={() => fileRef.current?.click()}
                className={`cursor-pointer rounded-xl border-2 border-dashed py-10 px-6 flex flex-col items-center text-center transition-colors ${
                  dragOver
                    ? 'border-[#111111] bg-[#F8F8F7]'
                    : 'border-[#E5E5E5] hover:border-[#111111]/60 hover:bg-[#FAFAF9]'
                }`}
              >
                <div className="w-11 h-11 rounded-xl bg-[#111111] text-white flex items-center justify-center mb-3">
                  <Upload className="w-5 h-5" />
                </div>
                <p className="text-[13.5px] font-semibold text-[#111111]">
                  Carica o trascina una foto di riferimento
                </p>
                <p className="text-[11.5px] text-[#8A8A8A] mt-1 max-w-sm">
                  Moodboard cliente, scatto editoriale o ritratto: Gemini Vision estrae incarnato, ethnicity, colore capelli, hairstyle, occhi, struttura viso ed estetica.
                </p>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => onFile(e.target.files?.[0])}
                />
              </div>

              <div>
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A] mb-2.5">
                  Oppure parti da un mood editoriale precaricato
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {LOOKALIKE_PRESETS.map((p) => (
                    <button
                      key={p.name}
                      onClick={() => pickPreset(p)}
                      className="group rounded-xl border border-[#E5E5E5] p-3.5 text-left hover:border-[#111111] hover:bg-[#FAFAF9] transition-colors"
                    >
                      <span className="w-8 h-8 rounded-lg bg-[#F8F8F7] flex items-center justify-center text-[#111111] mb-2 group-hover:bg-[#111111] group-hover:text-white transition-colors">
                        {p.emoji}
                      </span>
                      <p className="text-[12px] font-semibold text-[#111111] leading-snug">
                        {p.name}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {(phase === 'analyzing' || phase === 'ranking') && (
            <div className="py-10 flex flex-col items-center text-center">
              <div className="relative mb-5">
                {uploaded ? (
                  <img
                    src={uploaded}
                    alt="Analisi foto"
                    className="w-28 h-36 rounded-xl object-cover border border-[#E5E5E5] shadow-sm"
                  />
                ) : (
                  <span className="w-28 h-36 rounded-xl bg-[#F8F8F7] border border-[#E5E5E5] flex items-center justify-center">
                    <ImageIcon className="w-7 h-7 text-[#B0B0B0]" />
                  </span>
                )}
                <span className="absolute -bottom-2 -right-2 w-8 h-8 rounded-full bg-[#111111] text-white flex items-center justify-center shadow-md">
                  <Loader2 className="w-4 h-4 animate-spin" />
                </span>
              </div>
              <p className="text-[13.5px] font-semibold text-[#111111]">
                {phase === 'analyzing'
                  ? 'Analisi visiva multimodale in corso…'
                  : 'Confronto con il roster dell’agenzia…'}
              </p>
              <p className="text-[11.5px] text-[#8A8A8A] mt-1 max-w-sm">
                {phase === 'analyzing'
                  ? 'Estrazione di incarnato, ethnicity, colore capelli, hairstyle, occhi, struttura viso e vibe editoriale con Gemini Vision.'
                  : 'Ranking per affinità visiva e metadati scheda rispetto ai tratti selezionati.'}
              </p>
            </div>
          )}

          {phase === 'ready' && analysis && (
            <>
              {/* Preview & Summary Header */}
              <div className="flex flex-col sm:flex-row gap-4 p-4 rounded-xl bg-[#F8F8F7] border border-[#E5E5E5]">
                {uploaded ? (
                  <img
                    src={uploaded}
                    alt="Riferimento"
                    className="w-24 h-32 rounded-lg object-cover shrink-0 border border-[#E5E5E5] bg-white"
                  />
                ) : (
                  <span className="w-24 h-32 rounded-lg bg-[#111111] text-white flex items-center justify-center text-2xl shrink-0">
                    ✦
                  </span>
                )}
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      <p className="text-[14px] font-semibold text-[#111111] whitespace-normal break-words leading-snug">
                        {analysis.title}
                      </p>
                      {analysis.source === 'gemini' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#111111] text-white">
                          <Sparkles className="w-2.5 h-2.5" />
                          {analysis.modelUsed ? `Gemini · ${analysis.modelUsed}` : 'Gemini Vision'}
                        </span>
                      )}
                      {analysis.source === 'preset' && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white border border-[#E5E5E5] text-[#6B6B6B]">
                          Preset Editoriale
                        </span>
                      )}
                      {analysis.source === 'offline' && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 border border-amber-200 text-amber-800">
                          Fallback Offline
                        </span>
                      )}
                    </div>
                    <p className="text-[12px] text-[#6B6B6B] leading-relaxed">
                      {analysis.raw.subjectSummary}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {analysis.raw.vibe.suggestedTags.slice(0, 4).map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 rounded bg-white border border-[#E5E5E5] text-[10px] font-medium text-[#111111]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {analysis.errorNotice && (
                <div className="flex items-start gap-2 px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11.5px] text-amber-900">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                  <span>{analysis.errorNotice}</span>
                </div>
              )}

              {/* Interactive Visual Trait Tags */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <div>
                    <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#111111]">
                      Tratti visivi rilevati ({enabledCount}/{analysis.editableTraits.length} attivi)
                    </p>
                    <p className="text-[11px] text-[#8A8A8A]">
                      Clicca un tag per escluderlo, usa la stella per dargli priorità o modifica il testo.
                    </p>
                  </div>
                  <button
                    onClick={() => setAddingTrait((v) => !v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11px] font-semibold text-[#111111] hover:bg-[#F8F8F7] shrink-0"
                  >
                    <Plus className="w-3 h-3" /> Tratto
                  </button>
                </div>

                {addingTrait && (
                  <div className="mb-3 p-3 rounded-xl border border-[#E5E5E5] bg-[#FAFAF9] flex flex-wrap items-center gap-2">
                    <select
                      value={newTraitCategory}
                      onChange={(e) => setNewTraitCategory(e.target.value as VisualTraitCategory)}
                      className="px-2.5 py-1.5 text-[11.5px] bg-white border border-[#E5E5E5] rounded-lg outline-none"
                    >
                      {CATEGORIES_ORDER.map((c) => (
                        <option key={c} value={c}>
                          {CATEGORY_META[c].label}
                        </option>
                      ))}
                    </select>
                    <input
                      value={newTraitLabel}
                      onChange={(e) => setNewTraitLabel(e.target.value)}
                      placeholder="Etichetta"
                      className="w-24 px-2.5 py-1.5 text-[11.5px] bg-white border border-[#E5E5E5] rounded-lg outline-none"
                    />
                    <input
                      value={newTraitValue}
                      onChange={(e) => setNewTraitValue(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && addCustomTrait()}
                      placeholder="es. Capelli ricci, Sopracciglia folte…"
                      className="flex-1 min-w-[160px] px-2.5 py-1.5 text-[11.5px] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
                    />
                    <button
                      onClick={addCustomTrait}
                      className="px-3 py-1.5 rounded-lg bg-[#111111] text-white text-[11.5px] font-semibold hover:bg-[#2A2A2A]"
                    >
                      Aggiungi
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  {analysis.editableTraits.map((t) => {
                    const meta = CATEGORY_META[t.category];
                    const isEditing = editingTraitId === t.id;
                    if (isEditing) {
                      return (
                        <div
                          key={t.id}
                          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#111111] bg-white"
                        >
                          <span className="text-[10.5px] font-semibold text-[#8A8A8A]">
                            {t.label}:
                          </span>
                          <input
                            autoFocus
                            value={editDraft}
                            onChange={(e) => setEditDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') saveEditTrait();
                              if (e.key === 'Escape') setEditingTraitId(null);
                            }}
                            className="text-[11.5px] text-[#111111] outline-none w-36"
                          />
                          <button
                            onClick={saveEditTrait}
                            className="p-0.5 rounded bg-[#111111] text-white"
                            aria-label="Salva tratto"
                          >
                            <Check className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    }
                    return (
                      <div
                        key={t.id}
                        className={`inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1.5 rounded-lg border text-[11.5px] transition-colors ${
                          t.enabled
                            ? 'bg-[#111111] text-white border-[#111111]'
                            : 'bg-[#F8F8F7] text-[#8A8A8A] border-[#E5E5E5] line-through'
                        }`}
                      >
                        <button
                          onClick={() => toggleTrait(t.id)}
                          className="inline-flex items-center gap-1.5 text-left"
                          title={t.enabled ? 'Clicca per escludere dal match' : 'Clicca per riattivare'}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                              t.enabled ? meta.dot : 'bg-[#C4C4C4]'
                            }`}
                          />
                          <span className={t.enabled ? 'text-white/70 font-medium' : 'text-[#A3A3A3]'}>
                            {t.label}:
                          </span>
                          <span className="font-semibold">{t.value}</span>
                        </button>
                        {(t.category === 'skin' || t.category === 'hair' || t.category === 'eyes') && (
                          <button
                            onClick={() => togglePriority(t.id)}
                            title={t.weight >= 2 ? 'Priorità alta attiva (2×)' : 'Dai priorità doppia (2×)'}
                            className={`p-1 rounded transition-colors ${
                              t.weight >= 2 && t.enabled
                                ? 'text-amber-300'
                                : t.enabled
                                  ? 'text-white/40 hover:text-white'
                                  : 'text-[#B0B0B0] hover:text-[#111111]'
                            }`}
                          >
                            <Star className={`w-3 h-3 ${t.weight >= 2 && t.enabled ? 'fill-current' : ''}`} />
                          </button>
                        )}
                        <button
                          onClick={() => startEditTrait(t)}
                          title="Modifica questo tratto"
                          className={`p-1 rounded transition-colors ${
                            t.enabled
                              ? 'text-white/50 hover:text-white'
                              : 'text-[#B0B0B0] hover:text-[#111111]'
                          }`}
                        >
                          <Edit3 className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Constraints */}
              <div>
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A] mb-2">
                  Vincoli roster (opzionali)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {([
                    ['inTownOnly', 'Solo In Town', inTownOnly, () => setInTownOnly((v) => !v)],
                    ['minHeight', 'Altezza ≥ 175 cm', minHeight, () => setMinHeight((v) => !v)],
                    [
                      'availableTomorrow',
                      'Disponibili domani',
                      availableTomorrow,
                      () => setAvailableTomorrow((v) => !v),
                    ],
                  ] as const).map(([key, label, active, toggle]) => (
                    <button
                      key={key}
                      onClick={toggle}
                      className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border text-[11.5px] font-medium transition-colors ${
                        active
                          ? 'bg-[#111111] text-white border-[#111111]'
                          : 'bg-white text-[#6B6B6B] border-[#E5E5E5] hover:border-[#B0B0B0]'
                      }`}
                    >
                      <span className="whitespace-normal break-words">{label}</span>
                      <span
                        className={`w-6 h-3.5 rounded-full relative shrink-0 transition-colors ${
                          active ? 'bg-white/30' : 'bg-[#E5E5E5]'
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 w-2.5 h-2.5 rounded-full bg-white transition-all ${
                            active ? 'left-3' : 'left-0.5'
                          }`}
                        />
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#E5E5E5] flex items-center justify-between gap-2 shrink-0 bg-white">
          {phase === 'ready' && analysis ? (
            <>
              <button
                onClick={() => {
                  setPhase('pick');
                  setAnalysis(null);
                  setUploaded(null);
                }}
                className="px-3.5 py-2 min-h-[40px] text-[12.5px] text-[#6B6B6B] hover:text-[#111111] transition-colors"
              >
                Cambia foto
              </button>
              <button
                onClick={handleApply}
                className="flex items-center gap-1.5 px-4 py-2 min-h-[40px] bg-[#111111] text-white text-[12.5px] font-semibold rounded-lg hover:bg-[#2A2A2A] transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" /> Analizza &amp; Trova Simili
              </button>
            </>
          ) : phase === 'pick' ? (
            <div className="w-full flex justify-end">
              <button
                onClick={onClose}
                className="px-4 py-2 text-[12.5px] text-[#6B6B6B] hover:text-[#111111] transition-colors"
              >
                Annulla
              </button>
            </div>
          ) : (
            <div className="w-full flex justify-end">
              <span className="text-[11.5px] text-[#8A8A8A]">Attendere…</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

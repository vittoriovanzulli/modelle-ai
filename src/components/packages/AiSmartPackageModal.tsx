import { useState } from 'react';
import { Check, Loader2, Sparkles, X } from 'lucide-react';
import type { AgencySettings, Model } from '../../lib/types';
import type { BookingProject } from '../../lib/bookingTypes';
import { buildPackageFromBrief, SAMPLE_BRIEFS, type BriefBuildResult } from '../../lib/packageAi';

interface Props {
  models: Model[];
  projects: BookingProject[];
  settings: AgencySettings;
  initialBrief?: string;
  onCreateFromAI: (result: BriefBuildResult) => void;
  onClose: () => void;
}

export default function AiSmartPackageModal({
  models,
  projects,
  settings,
  initialBrief,
  onCreateFromAI,
  onClose,
}: Props) {
  const [brief, setBrief] = useState(initialBrief || SAMPLE_BRIEFS[0].text);
  const [phase, setPhase] = useState<'input' | 'thinking' | 'preview'>('input');
  const [result, setResult] = useState<BriefBuildResult | null>(null);

  const runAi = () => {
    if (!brief.trim()) return;
    setPhase('thinking');
    setTimeout(() => {
      const built = buildPackageFromBrief(brief, models, projects, settings);
      setResult(built);
      setPhase('preview');
    }, 650);
  };

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full max-w-2xl max-h-[88vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 h-14 border-b border-[#E5E5E5] shrink-0">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#111111]" />
            <h3 className="text-[14px] font-semibold text-[#111111]">AI Smart Package Builder</h3>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-[#F8F8F7] rounded-md" aria-label="Chiudi">
            <X className="w-4 h-4 text-[#6B6B6B]" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {phase === 'input' && (
            <>
              <div>
                <label className="text-[12px] font-semibold text-[#111111] block mb-1.5">
                  Incolla il brief o la mail del cliente
                </label>
                <textarea
                  rows={5}
                  value={brief}
                  onChange={(e) => setBrief(e.target.value)}
                  placeholder='Es. "Cerchiamo 4 volti editoriali per campagna eyewear a Milano settimana prossima, almeno una con taglio corto…"'
                  className="w-full px-3.5 py-3 text-[13px] bg-[#F8F8F7] border border-transparent rounded-xl outline-none focus:bg-white focus:border-[#E5E5E5] resize-none leading-relaxed"
                />
              </div>

              <div>
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A] mb-2">
                  Oppure prova un brief di esempio
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {SAMPLE_BRIEFS.map((sb) => (
                    <button
                      key={sb.label}
                      onClick={() => setBrief(sb.text)}
                      className="px-3 py-1.5 rounded-full border border-[#E5E5E5] bg-white text-[11.5px] font-medium text-[#111111] hover:border-[#111111] transition-colors"
                    >
                      {sb.label}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {phase === 'thinking' && (
            <div className="py-16 flex flex-col items-center justify-center text-center">
              <Loader2 className="w-6 h-6 animate-spin text-[#111111] mb-3" />
              <p className="text-[13.5px] font-semibold text-[#111111]">Analisi del brief in corso…</p>
              <p className="text-[12px] text-[#8A8A8A] mt-1">
                Selezione modelle in target, assegnazione ruoli, curatela scatti e pitch email.
              </p>
            </div>
          )}

          {phase === 'preview' && result && (
            <div className="space-y-4">
              <div className="rounded-xl bg-[#F8F8F7] border border-[#E5E5E5] p-4">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A]">
                  Package generato dall&apos;AI
                </p>
                <h4 className="text-[15px] font-semibold text-[#111111] mt-0.5">{result.title}</h4>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {result.matchedReasons.map((r) => (
                    <span
                      key={r}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-[#E5E5E5] text-[10.5px] font-medium text-[#111111]"
                    >
                      <Check className="w-3 h-3 text-emerald-600" /> {r}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A] mb-2">
                  Talenti selezionati ({result.items.length})
                </p>
                <div className="space-y-2">
                  {result.items.map((item) => {
                    const m = models.find((x) => x.id === item.modelId);
                    if (!m) return null;
                    return (
                      <div key={item.modelId} className="flex items-center gap-3 p-2.5 rounded-xl border border-[#E5E5E5] bg-white">
                        <img src={m.cover} alt={m.name} className="w-10 h-13 rounded-lg object-cover shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="text-[12.5px] font-semibold text-[#111111] truncate">{m.name}</p>
                            <span className="px-1.5 py-0.5 rounded bg-[#111111] text-white text-[9.5px] font-bold">
                              {item.role}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#6B6B6B] mt-0.5">{item.aiMicroNote}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-[#E5E5E5] p-3.5 bg-[#FAFAF9]">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A] mb-1">
                  Email di accompagnamento pre-compilata
                </p>
                <p className="text-[12px] font-semibold text-[#111111]">{result.emailSubject}</p>
                <p className="text-[11.5px] text-[#6B6B6B] whitespace-pre-line mt-1 leading-relaxed">
                  {result.emailBody}
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-[#E5E5E5] flex justify-end gap-2 shrink-0">
          {phase === 'input' && (
            <>
              <button onClick={onClose} className="px-4 py-2 text-[12.5px] text-[#6B6B6B]">
                Annulla
              </button>
              <button
                onClick={runAi}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111111] text-white text-[12.5px] font-semibold hover:bg-[#2A2A2A]"
              >
                <Sparkles className="w-3.5 h-3.5" /> Genera Package
              </button>
            </>
          )}
          {phase === 'preview' && result && (
            <>
              <button onClick={() => setPhase('input')} className="px-4 py-2 text-[12.5px] text-[#6B6B6B]">
                Modifica brief
              </button>
              <button
                onClick={() => onCreateFromAI(result)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111111] text-white text-[12.5px] font-semibold hover:bg-[#2A2A2A]"
              >
                <Check className="w-3.5 h-3.5" /> Crea Package Curato
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

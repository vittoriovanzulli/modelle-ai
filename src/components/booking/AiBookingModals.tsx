import { useMemo, useState } from 'react';
import {
  AlertTriangle, Check, Copy, Download, FileText, Mail, Sparkles, UserCheck, X,
} from 'lucide-react';
import type { AgencySettings, Model } from '../../lib/types';
import { DAY_STATUS_LABELS, type BookingEvent, type BookingProject } from '../../lib/bookingTypes';
import { generateCallSheet, type BookingConflict, type CallSheetMode } from '../../lib/bookingAi';

interface ConflictModalProps {
  conflicts: BookingConflict[];
  onApplyResolution: (conflict: BookingConflict) => void;
  onClose: () => void;
}

export function AiConflictResolverModal({ conflicts, onApplyResolution, onClose }: ConflictModalProps) {
  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full max-w-2xl max-h-[85vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 h-14 border-b border-[#E5E5E5] shrink-0">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#111111]" />
            <h3 className="text-[14px] font-semibold text-[#111111]">AI Conflict &amp; Option Resolver</h3>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
              conflicts.length ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-700'
            }`}>
              {conflicts.length} {conflicts.length === 1 ? 'conflitto' : 'conflitti'}
            </span>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-[#F8F8F7] rounded-md" aria-label="Chiudi">
            <X className="w-4 h-4 text-[#6B6B6B]" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-3 bg-[#F8F8F7]">
          {conflicts.length === 0 ? (
            <div className="py-12 text-center bg-white rounded-xl border border-[#E5E5E5]">
              <UserCheck className="w-8 h-8 text-emerald-600 mx-auto mb-3" />
              <p className="text-[14px] font-semibold text-[#111111]">Nessun conflitto attivo</p>
              <p className="text-[12.5px] text-[#8A8A8A] mt-1">
                Tutte le opzioni e i job confermati sono distribuiti senza sovrapposizioni.
              </p>
            </div>
          ) : (
            conflicts.map((cf) => (
              <div key={cf.id} className="rounded-xl bg-white border border-[#E5E5E5] p-4 space-y-3">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className={`w-4 h-4 shrink-0 mt-0.5 ${cf.severity === 'high' ? 'text-red-500' : 'text-amber-500'}`} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[13px] font-semibold text-[#111111]">{cf.modelName}</span>
                      <span className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold uppercase ${
                        cf.severity === 'high' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-800'
                      }`}>
                        {cf.severity === 'high' ? 'Alta priorità' : 'Opzioni sovrapposte'}
                      </span>
                      <span className="text-[11px] text-[#8A8A8A] ml-auto">{cf.date}</span>
                    </div>
                    <p className="text-[12px] text-[#6B6B6B] mt-1 leading-relaxed">{cf.summary}</p>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-2 text-[11px]">
                  <div className="px-3 py-2 rounded-lg bg-[#F8F8F7] border border-[#E5E5E5]">
                    <p className="text-[9.5px] uppercase tracking-wider text-[#8A8A8A] font-semibold">Mantieni (Priorità)</p>
                    <p className="font-semibold text-[#111111] mt-0.5">
                      {cf.primaryProject?.client ?? 'Progetto'} — {cf.primaryEvent.title}
                    </p>
                    <p className="text-[#6B6B6B]">{DAY_STATUS_LABELS[cf.primaryStatus]}</p>
                  </div>
                  <div className="px-3 py-2 rounded-lg bg-amber-50/50 border border-amber-200">
                    <p className="text-[9.5px] uppercase tracking-wider text-amber-800 font-semibold">Sovrapposto</p>
                    <p className="font-semibold text-[#111111] mt-0.5">
                      {cf.secondaryProject?.client ?? 'Progetto'} — {cf.secondaryEvent.title}
                    </p>
                    <p className="text-amber-800">{DAY_STATUS_LABELS[cf.secondaryStatus]}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#F0F0EF]">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    {cf.substituteModel && (
                      <img
                        src={cf.substituteModel.cover}
                        alt={cf.substituteModel.name}
                        className="w-8 h-10 rounded-md object-cover shrink-0 border border-[#E5E5E5]"
                      />
                    )}
                    <p className="text-[11.5px] text-[#111111] leading-snug">
                      <span className="font-semibold">Soluzione AI:</span> {cf.recommendation}
                    </p>
                  </div>
                  <button
                    onClick={() => onApplyResolution(cf)}
                    className="shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#111111] text-white text-[11.5px] font-semibold hover:bg-[#2A2A2A] transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5" /> Applica soluzione
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="px-6 py-3.5 border-t border-[#E5E5E5] flex justify-end shrink-0">
          <button onClick={onClose} className="px-4 py-2 text-[12.5px] font-medium text-[#111111] hover:bg-[#F8F8F7] rounded-lg">
            Chiudi
          </button>
        </div>
      </div>
    </div>
  );
}

interface CallSheetModalProps {
  project: BookingProject;
  event: BookingEvent;
  models: Model[];
  settings: AgencySettings;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export function AiCallSheetModal({ project, event, models, settings, onClose, onToast }: CallSheetModalProps) {
  const [mode, setMode] = useState<CallSheetMode>('callsheet');
  const [copied, setCopied] = useState(false);

  const text = useMemo(
    () => generateCallSheet(project, event, models, settings, mode),
    [project, event, models, settings, mode],
  );

  const copy = () => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(true);
    onToast('Documento copiato negli appunti');
    setTimeout(() => setCopied(false), 2000);
  };

  const download = () => {
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.client.toLowerCase().replace(/\s+/g, '-')}-${mode}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full max-w-2xl max-h-[88vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 h-14 border-b border-[#E5E5E5] shrink-0">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#111111]" />
            <h3 className="text-[14px] font-semibold text-[#111111]">AI Call Sheet &amp; Brief Generator</h3>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-[#F8F8F7] rounded-md" aria-label="Chiudi">
            <X className="w-4 h-4 text-[#6B6B6B]" />
          </button>
        </div>

        <div className="px-6 pt-4 flex items-center gap-1.5 shrink-0">
          {([
            ['callsheet', 'Call Sheet', FileText],
            ['email_client', 'Email Cliente', Mail],
            ['email_models', 'Email Modelle', Mail],
          ] as Array<[CallSheetMode, string, typeof FileText]>).map(([id, label, Icon]) => (
            <button
              key={id}
              onClick={() => setMode(id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold border transition-colors ${
                mode === id ? 'bg-[#111111] text-white border-[#111111]' : 'bg-white text-[#6B6B6B] border-[#E5E5E5] hover:border-[#B0B0B0]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          <pre className="whitespace-pre-wrap font-mono text-[12px] leading-relaxed text-[#111111] bg-[#F8F8F7] border border-[#E5E5E5] rounded-xl p-4">
            {text}
          </pre>
        </div>

        <div className="px-6 py-4 border-t border-[#E5E5E5] flex items-center justify-between shrink-0">
          <button
            onClick={download}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E5E5E5] text-[12px] font-medium text-[#111111] hover:bg-[#F8F8F7] transition-colors"
          >
            <Download className="w-3.5 h-3.5" /> Scarica .txt
          </button>
          <div className="flex gap-2">
            <button onClick={onClose} className="px-4 py-2 text-[12.5px] text-[#6B6B6B] hover:text-[#111111]">
              Chiudi
            </button>
            <button
              onClick={copy}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111111] text-white text-[12.5px] font-semibold hover:bg-[#2A2A2A] transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copiato' : 'Copia testo'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

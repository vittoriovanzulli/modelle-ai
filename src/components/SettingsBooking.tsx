import { useEffect, useRef, useState, type DragEvent } from 'react';
import { Check, Copy, Database, Download, ImagePlus, RotateCcw, SlidersHorizontal, Sparkle, Trash2, Upload } from 'lucide-react';
import type { AgencySettings } from '../lib/types';
import type { BookingSubtype } from '../lib/bookingTypes';
import { compressLogoFileToDataUrl } from '../lib/imageUtils';
import { isSeedDisabled } from '../lib/seedControl';

const ACCENTS = ['#111111', '#1D4ED8', '#047857', '#B45309', '#BE123C'];

export function SettingsView({
  settings,
  onSave,
  subtypes = [],
  onOpenSubtypes,
  onExportDatabase,
  onImportDatabase,
  onClearDemoData,
  onRestoreDemoData,
}: {
  settings: AgencySettings;
  onSave: (s: AgencySettings) => Promise<void>;
  subtypes?: BookingSubtype[];
  onOpenSubtypes?: () => void;
  onExportDatabase?: () => void;
  onImportDatabase?: (file: File) => void;
  onClearDemoData?: () => void;
  onRestoreDemoData?: () => void;
}) {
  const [draft, setDraft] = useState(settings);
  const [saved, setSaved] = useState(false);
  const [logoUploading, setLogoUploading] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [logoDragging, setLogoDragging] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [copiedCleanLink, setCopiedCleanLink] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const cleanModeActive = isSeedDisabled();
  const cleanStartUrl = typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}?clean=1` : '?clean=1';

  useEffect(() => setDraft(settings), [settings]);

  const save = async () => {
    await onSave(draft);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleLogoFile = async (file: File) => {
    setLogoError(null);
    setLogoUploading(true);
    try {
      const dataUrl = await compressLogoFileToDataUrl(file, 512);
      const next: AgencySettings = { ...draft, logoUrl: dataUrl };
      setDraft(next);
      await onSave(next);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : 'Impossibile caricare il logo.');
    } finally {
      setLogoUploading(false);
    }
  };

  const handleRemoveLogo = async () => {
    setLogoError(null);
    const next: AgencySettings = { ...draft, logoUrl: undefined };
    setDraft(next);
    await onSave(next);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleLogoDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setLogoDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleLogoFile(file);
  };

  return (
    <div className="px-6 sm:px-8 py-6 max-w-2xl mx-auto pb-16">
      <h1 className="text-xl font-semibold text-[#111111] tracking-tight">Settings &amp; Agency Brand</h1>
      <p className="text-[13px] text-[#8A8A8A] mt-1">Personalizza identità, branding, sottotipi Booking e backup del database locale.</p>

      <div className="mt-8 space-y-5">
        <div>
          <label className="text-[12px] font-medium text-[#111111] block mb-1.5">Nome agenzia</label>
          <input
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            className="w-full px-3.5 py-2.5 text-[13px] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
          />
        </div>
        <div>
          <label className="text-[12px] font-medium text-[#111111] block mb-1.5">Città</label>
          <input
            value={draft.city}
            onChange={(e) => setDraft({ ...draft, city: e.target.value })}
            className="w-full px-3.5 py-2.5 text-[13px] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
          />
        </div>
        {/* Custom Logo Upload */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-[12px] font-medium text-[#111111]">Logo agenzia (immagine)</label>
            {draft.logoUrl && (
              <button
                type="button"
                onClick={() => void handleRemoveLogo()}
                className="flex items-center gap-1 text-[11.5px] font-medium text-red-600 hover:text-red-700"
              >
                <Trash2 className="w-3.5 h-3.5" /> Rimuovi logo
              </button>
            )}
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setLogoDragging(true);
            }}
            onDragLeave={() => setLogoDragging(false)}
            onDrop={handleLogoDrop}
            className={`rounded-xl border border-dashed p-4 transition-colors ${
              logoDragging
                ? 'border-[#111111] bg-[#F4F4F2]'
                : 'border-[#D4D4D4] bg-white hover:border-[#A3A3A3]'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              {/* Preview boxes */}
              <div className="flex items-center gap-3 shrink-0">
                <div className="w-16 h-16 rounded-xl border border-[#E5E5E5] bg-[#FAFAF9] flex items-center justify-center overflow-hidden p-2">
                  {draft.logoUrl ? (
                    <img
                      src={draft.logoUrl}
                      alt={draft.name}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <div
                      className="w-10 h-10 rounded-lg flex items-center justify-center"
                      style={{ backgroundColor: draft.accentColor || '#111111' }}
                    >
                      <Sparkle className="w-5 h-5 text-white" />
                    </div>
                  )}
                </div>
                <div className="w-16 h-16 rounded-xl bg-[#111111] flex items-center justify-center overflow-hidden p-2">
                  {draft.logoUrl ? (
                    <img
                      src={draft.logoUrl}
                      alt={draft.name}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <span className="text-[11px] font-bold text-white tracking-wider">
                      {(draft.logoText || 'MN').slice(0, 2).toUpperCase()}
                    </span>
                  )}
                </div>
              </div>

              {/* Actions & help */}
              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={logoUploading}
                    onClick={() => logoInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A] disabled:opacity-50 transition-colors"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    {logoUploading
                      ? 'Caricamento…'
                      : draft.logoUrl
                        ? 'Sostituisci logo'
                        : 'Carica logo'}
                  </button>
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void handleLogoFile(file);
                      e.target.value = '';
                    }}
                  />
                  <span className="text-[11px] text-[#8A8A8A]">oppure trascina il file qui</span>
                </div>
                <p className="text-[11px] text-[#8A8A8A] leading-snug">
                  Formati PNG (consigliato trasparente), JPG, WebP o SVG · salvato automaticamente in sidebar, topbar, Portale Cliente, fatture e rendiconti.
                </p>
                {logoError && (
                  <p className="text-[11.5px] font-medium text-red-600">{logoError}</p>
                )}
              </div>
            </div>
          </div>
        </div>

        <div>
          <label className="text-[12px] font-medium text-[#111111] block mb-1.5">Logo (testo fallback)</label>
          <input
            value={draft.logoText}
            onChange={(e) => setDraft({ ...draft, logoText: e.target.value })}
            maxLength={12}
            className="w-full px-3.5 py-2.5 text-[13px] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
          />
        </div>
        <div>
          <label className="text-[12px] font-medium text-[#111111] block mb-2">Colore accento</label>
          <div className="flex gap-2">
            {ACCENTS.map((c) => (
              <button
                key={c}
                onClick={() => setDraft({ ...draft, accentColor: c })}
                aria-label={c}
                className={`w-8 h-8 rounded-lg border-2 transition-colors ${
                  draft.accentColor === c ? 'border-[#111111]' : 'border-transparent'
                }`}
                style={{ backgroundColor: c }}
              >
                {draft.accentColor === c && <Check className="w-4 h-4 text-white mx-auto" />}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-2">
          <button
            onClick={save}
            className="flex items-center gap-1.5 px-5 py-2.5 bg-[#111111] text-white text-[13px] font-semibold rounded-lg hover:bg-[#2A2A2A] transition-colors"
          >
            {saved ? <Check className="w-4 h-4" /> : null}
            {saved ? 'Salvato' : 'Salva impostazioni'}
          </button>
        </div>

        {onOpenSubtypes && (
          <div className="mt-8 pt-6 border-t border-[#E5E5E5]">
            <div className="rounded-xl border border-[#E5E5E5] bg-white p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-[14px] font-semibold text-[#111111]">Booking Event Subtypes</h2>
                  <p className="text-[12px] text-[#8A8A8A] mt-0.5">
                    Personalizza sottotipi (Direct Booking, Shows, Paid Test, Showroom) e codici colore Option/Job.
                  </p>
                </div>
                <button
                  onClick={onOpenSubtypes}
                  className="shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E5E5E5] text-[12px] font-semibold text-[#111111] hover:bg-[#F8F8F7] transition-colors"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" /> Gestisci
                </button>
              </div>
              {subtypes.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-4">
                  {subtypes.map((s) => (
                    <span
                      key={s.id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F8F8F7] border border-[#E5E5E5] text-[11px] font-medium text-[#111111]"
                    >
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: s.optionColor }} />
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: s.jobColor }} />
                      {s.name}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Database & Backup */}
        <div className="pt-4">
          <div className="rounded-xl border border-[#E5E5E5] bg-white p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#111111] text-white flex items-center justify-center shrink-0">
                <Database className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-[14.5px] font-semibold text-[#111111]">Database &amp; Backup</h2>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                      cleanModeActive
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-[#F8F8F7] text-[#6B6B6B] border-[#E5E5E5]'
                    }`}
                  >
                    {cleanModeActive ? 'Modalità pulita attiva' : 'Dati demo attivi'}
                  </span>
                </div>
                <p className="text-[12px] text-[#8A8A8A] mt-0.5">
                  I dati sono salvati in questo browser: usa <strong>Export JSON</strong> per scaricare un backup e <strong>Import JSON</strong> per trasferire i tuoi dati reali su un altro browser o sul link pubblicato.
                </p>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-2.5">
              {onExportDatabase && (
                <button
                  onClick={onExportDatabase}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#111111] text-white text-[12.5px] font-semibold hover:bg-[#2A2A2A] transition-colors"
                >
                  <Download className="w-4 h-4" /> Export Full Database (JSON)
                </button>
              )}
              {onImportDatabase && (
                <>
                  <button
                    onClick={() => importRef.current?.click()}
                    className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#E5E5E5] bg-white text-[#111111] text-[12.5px] font-semibold hover:border-[#111111] transition-colors"
                  >
                    <Upload className="w-4 h-4" /> Import Database (JSON)
                  </button>
                  <input
                    ref={importRef}
                    type="file"
                    accept="application/json,.json"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) onImportDatabase(f);
                      e.target.value = '';
                    }}
                  />
                </>
              )}
            </div>

            <div className="rounded-lg border border-[#E5E5E5] bg-[#FAFAF9] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold text-[#111111]">Link di avvio pulito (`?clean=1`)</p>
                <p className="text-[11px] text-[#8A8A8A] truncate">{cleanStartUrl}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(cleanStartUrl).catch(() => {});
                  setCopiedCleanLink(true);
                  setTimeout(() => setCopiedCleanLink(false), 2000);
                }}
                className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11.5px] font-semibold text-[#111111] hover:border-[#111111] transition-colors"
              >
                {copiedCleanLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedCleanLink ? 'Copiato' : 'Copia link'}
              </button>
            </div>

            <div className="pt-3 border-t border-[#EFEFED] space-y-2.5">
              {onClearDemoData && !confirmClear && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[12px] text-[#6B6B6B]">
                    Vuoi iniziare con l’agenzia reale? Svuota modelle, clienti, progetti e fatture demo.
                  </p>
                  <button
                    onClick={() => setConfirmClear(true)}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-200 bg-red-50 text-red-700 text-[12px] font-semibold hover:bg-red-100 whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Clear Demo Data (Start Clean)
                  </button>
                </div>
              )}

              {onClearDemoData && confirmClear && (
                <div className="rounded-xl border border-red-300 bg-red-50 p-3.5 space-y-2.5">
                  <p className="text-[12.5px] font-semibold text-red-900">
                    Confermi di voler eliminare tutti i dati demo (modelle, clienti, booking, packages, fatture, diritti)?
                  </p>
                  <p className="text-[11.5px] text-red-700">
                    Le impostazioni del brand, i sottotipi e i conti bancari resteranno intatti. Ti consigliamo prima un Export JSON.
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        onClearDemoData();
                        setConfirmClear(false);
                      }}
                      className="px-3.5 py-1.5 rounded-lg bg-red-600 text-white text-[12px] font-semibold hover:bg-red-700"
                    >
                      Sì, svuota e riparti da zero
                    </button>
                    <button
                      onClick={() => setConfirmClear(false)}
                      className="px-3.5 py-1.5 rounded-lg border border-red-200 bg-white text-red-800 text-[12px] font-medium"
                    >
                      Annulla
                    </button>
                  </div>
                </div>
              )}

              {onRestoreDemoData && !confirmRestore && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <p className="text-[11.5px] text-[#8A8A8A]">
                    Ripristina i dati dimostrativi iniziali di Maison Nova.
                  </p>
                  <button
                    onClick={() => setConfirmRestore(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E5E5] text-[#6B6B6B] text-[11.5px] font-medium hover:text-[#111111] hover:border-[#111111]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Restore Demo Data
                  </button>
                </div>
              )}

              {onRestoreDemoData && confirmRestore && (
                <div className="rounded-xl border border-[#E5E5E5] bg-[#F8F8F7] p-3.5 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[12px] font-medium text-[#111111]">Ripristinare il set completo di dati demo?</p>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        onRestoreDemoData();
                        setConfirmRestore(false);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#111111] text-white text-[11.5px] font-semibold"
                    >
                      Ripristina
                    </button>
                    <button
                      onClick={() => setConfirmRestore(false)}
                      className="px-3 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11.5px]"
                    >
                      Annulla
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

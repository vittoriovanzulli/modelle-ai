import { useEffect, useRef, useState, type DragEvent } from 'react';
import {
  Building2,
  Check,
  Copy,
  Database,
  Download,
  Globe,
  ImagePlus,
  Landmark,
  Mail,
  RefreshCw,
  RotateCcw,
  Sparkle,
  Trash2,
  Upload,
} from 'lucide-react';
import type { AgencySettings } from '../lib/types';
import { compressLogoFileToDataUrl, generateNegativeLogoDataUrl } from '../lib/imageUtils';
import { isSeedDisabled } from '../lib/seedControl';

const ACCENTS = ['#111111', '#1D4ED8', '#047857', '#B45309', '#BE123C'];

const INPUT_CLASS =
  'w-full px-3.5 py-2.5 text-[13px] bg-[#FAFAF9] border border-[#E5E5E5] rounded-lg outline-none focus:bg-white focus:border-[#111111] transition-colors';
const LABEL_CLASS =
  'text-[10.5px] font-bold uppercase tracking-wider text-[#6B6B6B] block mb-1.5';

export function SettingsView({
  settings,
  onSave,
  isAdmin = true,
  onExportDatabase,
  onImportDatabase,
  onClearDemoData,
  onRestoreDemoData,
}: {
  settings: AgencySettings;
  onSave: (s: AgencySettings) => Promise<void>;
  isAdmin?: boolean;
  onExportDatabase?: () => void;
  onImportDatabase?: (file: File) => void;
  onClearDemoData?: () => void;
  onRestoreDemoData?: () => void;
}) {
  const [draft, setDraft] = useState<AgencySettings>(settings);
  const [saved, setSaved] = useState(false);
  const [logoUploading, setLogoUploading] = useState(false);
  const [negativeLogoUploading, setNegativeLogoUploading] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [logoDragging, setLogoDragging] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [copiedCleanLink, setCopiedCleanLink] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const negativeLogoInputRef = useRef<HTMLInputElement>(null);
  const cleanModeActive = isSeedDisabled();
  const cleanStartUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?clean=1`
      : '?clean=1';

  useEffect(() => setDraft(settings), [settings]);

  const updateField = <K extends keyof AgencySettings>(key: K, value: AgencySettings[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const save = async () => {
    if (!isAdmin) return;
    await onSave(draft);
    setSaved(true);
    setTimeout(() => setSaved(false), 2400);
  };

  const handleLogoFile = async (file: File) => {
    if (!isAdmin) return;
    setLogoError(null);
    setLogoUploading(true);
    try {
      const dataUrl = await compressLogoFileToDataUrl(file, 512);
      let negativeDataUrl: string | undefined;
      try {
        negativeDataUrl = await generateNegativeLogoDataUrl(dataUrl, 512);
      } catch {
        negativeDataUrl = undefined;
      }
      const next: AgencySettings = {
        ...draft,
        logoUrl: dataUrl,
        logoNegativeUrl: negativeDataUrl,
      };
      setDraft(next);
      await onSave(next);
      setSaved(true);
      setTimeout(() => setSaved(false), 2200);
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : 'Impossibile caricare il logo.');
    } finally {
      setLogoUploading(false);
    }
  };

  const handleNegativeLogoFile = async (file: File) => {
    if (!isAdmin) return;
    setLogoError(null);
    setNegativeLogoUploading(true);
    try {
      const dataUrl = await compressLogoFileToDataUrl(file, 512);
      const next: AgencySettings = { ...draft, logoNegativeUrl: dataUrl };
      setDraft(next);
      await onSave(next);
      setSaved(true);
      setTimeout(() => setSaved(false), 2200);
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : 'Impossibile caricare il logo negativo.');
    } finally {
      setNegativeLogoUploading(false);
    }
  };

  const handleRegenerateNegativeLogo = async () => {
    if (!isAdmin || !draft.logoUrl) return;
    setLogoError(null);
    setNegativeLogoUploading(true);
    try {
      const negativeDataUrl = await generateNegativeLogoDataUrl(draft.logoUrl, 512);
      const next: AgencySettings = { ...draft, logoNegativeUrl: negativeDataUrl };
      setDraft(next);
      await onSave(next);
      setSaved(true);
      setTimeout(() => setSaved(false), 2200);
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : 'Impossibile rigenerare il logo negativo.');
    } finally {
      setNegativeLogoUploading(false);
    }
  };

  const handleRemoveLogo = async () => {
    if (!isAdmin) return;
    setLogoError(null);
    const next: AgencySettings = { ...draft, logoUrl: undefined, logoNegativeUrl: undefined };
    setDraft(next);
    await onSave(next);
    setSaved(true);
    setTimeout(() => setSaved(false), 2200);
  };

  const handleLogoDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setLogoDragging(false);
    if (!isAdmin) return;
    const file = e.dataTransfer.files?.[0];
    if (file) void handleLogoFile(file);
  };

  const fallbackWordmark = (draft.name || draft.logoText || 'Agenzia').trim();

  return (
    <div className="px-4 sm:px-8 py-6 max-w-4xl mx-auto pb-20 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-[#8A8A8A]">
            White-Label Workspace
          </p>
          <h1 className="text-[22px] font-semibold text-[#111111] tracking-tight mt-0.5">
            Agency Profile &amp; Branding
          </h1>
          <p className="text-[13px] text-[#6B6B6B] mt-1">
            Configura logo, dati societari, coordinate bancarie e firma email. Ogni modifica si riflette in tempo reale in header, login, Portale Cliente, fatture, estratti conto e Call Sheet.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => void save()}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#111111] text-white text-[13px] font-semibold rounded-lg hover:bg-[#2A2A2A] transition-colors shrink-0"
          >
            {saved ? <Check className="w-4 h-4 text-emerald-400" /> : null}
            {saved ? 'Salvato in tempo reale' : 'Salva Agency Profile'}
          </button>
        )}
      </div>

      {!isAdmin && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[12.5px] text-amber-900">
          La modifica dell&apos;identità agenzia e dei dati fiscali/bancari è riservata all&apos;account <strong>Admin</strong>.
        </div>
      )}

      {/* 1. Identità Visiva (Branding) */}
      <section className="rounded-2xl border border-[#E5E5E5] bg-white p-5 sm:p-6 space-y-5">
        <div className="flex items-center gap-2.5 pb-3 border-b border-[#EFEFED]">
          <div className="w-8 h-8 rounded-lg bg-[#111111] text-white flex items-center justify-center shrink-0">
            <Globe className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-[14.5px] font-semibold text-[#111111]">
              1. Identità Visiva (Branding)
            </h2>
            <p className="text-[11.5px] text-[#8A8A8A]">
              Logo, nome brand, contatti generali e colore accento mostrati nell&apos;app e nei link esterni.
            </p>
          </div>
        </div>

        {/* Custom Logo Upload */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label className={LABEL_CLASS + ' mb-0'}>Logo Agenzia (PNG / SVG / JPG)</label>
            {isAdmin && draft.logoUrl && (
              <button
                type="button"
                onClick={() => void handleRemoveLogo()}
                className="flex items-center gap-1 text-[11.5px] font-medium text-red-600 hover:text-red-700"
              >
                <Trash2 className="w-3.5 h-3.5" /> Rimuovi logo (usa tipografia)
              </button>
            )}
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              if (isAdmin) setLogoDragging(true);
            }}
            onDragLeave={() => setLogoDragging(false)}
            onDrop={handleLogoDrop}
            className={`rounded-xl border border-dashed p-4 transition-colors space-y-4 ${
              logoDragging
                ? 'border-[#111111] bg-[#F4F4F2]'
                : 'border-[#D4D4D4] bg-[#FAFAF9] hover:border-[#A3A3A3]'
            }`}
          >
            {/* Side-by-side Standard & Negative Previews */}
            <div className="grid sm:grid-cols-2 gap-3">
              {/* Standard (Positive) Logo Card */}
              <div className="rounded-xl border border-[#E5E5E5] bg-white p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#6B6B6B]">
                    Logo Standard (Positivo)
                  </span>
                  <span className="text-[10.5px] text-[#8A8A8A]">Su sfondo chiaro</span>
                </div>
                <div className="h-20 w-full px-4 rounded-lg border border-[#EFEFED] bg-white flex items-center justify-center overflow-hidden">
                  {draft.logoUrl ? (
                    <img
                      src={draft.logoUrl}
                      alt={`${fallbackWordmark} standard`}
                      className="max-h-14 max-w-full object-contain"
                    />
                  ) : (
                    <span className="font-serif text-[14px] tracking-[0.14em] uppercase text-[#111111] text-center leading-tight whitespace-normal break-words">
                      {fallbackWordmark}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={logoUploading || !isAdmin}
                    onClick={() => logoInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111111] text-white text-[11.5px] font-semibold hover:bg-[#2A2A2A] disabled:opacity-50 transition-colors min-w-fit"
                  >
                    <ImagePlus className="w-3.5 h-3.5 shrink-0" />
                    {logoUploading
                      ? 'Elaborazione…'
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
                  <span className="text-[11px] text-[#8A8A8A]">o trascina qui</span>
                </div>
              </div>

              {/* Negative (White / Inverse) Logo Card */}
              <div className="rounded-xl border border-[#111111] bg-[#111111] p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-white/80">
                    Logo Negativo (Bianco / Inverso)
                  </span>
                  <span className="text-[10.5px] text-white/55">Su foto / scuro</span>
                </div>
                <div className="h-20 w-full px-4 rounded-lg border border-white/15 bg-[#181818] flex items-center justify-center overflow-hidden">
                  {draft.logoNegativeUrl ? (
                    <img
                      src={draft.logoNegativeUrl}
                      alt={`${fallbackWordmark} negativo`}
                      className="max-h-14 max-w-full object-contain"
                    />
                  ) : draft.logoUrl ? (
                    <img
                      src={draft.logoUrl}
                      alt={`${fallbackWordmark} negativo`}
                      className="max-h-14 max-w-full object-contain brightness-0 invert"
                    />
                  ) : (
                    <span className="font-serif text-[14px] tracking-[0.14em] uppercase text-white text-center leading-tight whitespace-normal break-words">
                      {fallbackWordmark}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={negativeLogoUploading || !isAdmin}
                    onClick={() => negativeLogoInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-[#111111] text-[11.5px] font-semibold hover:bg-[#ECECEC] disabled:opacity-50 transition-colors min-w-fit"
                  >
                    <Upload className="w-3.5 h-3.5 shrink-0" />
                    {negativeLogoUploading ? 'Caricamento…' : 'Carica negativo'}
                  </button>
                  {draft.logoUrl && (
                    <button
                      type="button"
                      disabled={negativeLogoUploading || !isAdmin}
                      onClick={() => void handleRegenerateNegativeLogo()}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/25 text-white text-[11.5px] font-medium hover:bg-white/10 disabled:opacity-50 transition-colors min-w-fit"
                    >
                      <RefreshCw className="w-3 h-3 shrink-0" />
                      Rigenera da standard
                    </button>
                  )}
                  <input
                    ref={negativeLogoInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void handleNegativeLogoFile(file);
                      e.target.value = '';
                    }}
                  />
                </div>
              </div>
            </div>

            <p className="text-[11px] text-[#8A8A8A] leading-snug">
              Quando carichi il logo standard, il sistema genera in automatico anche la versione in negativo (bianca trasparente o invertita). Puoi comunque caricare un file negativo personalizzato in qualsiasi momento.
            </p>
            {logoError && (
              <p className="text-[11.5px] font-medium text-red-600">{logoError}</p>
            )}
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className={LABEL_CLASS}>Nome Brand / Agenzia *</label>
            <input
              value={draft.name}
              disabled={!isAdmin}
              onChange={(e) => updateField('name', e.target.value)}
              placeholder="Es. Maison Nova"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Testo Logo Compatto (fallback)</label>
            <input
              value={draft.logoText}
              disabled={!isAdmin}
              onChange={(e) => updateField('logoText', e.target.value)}
              maxLength={24}
              placeholder="Es. MAISON NOVA"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Sito Web</label>
            <input
              value={draft.website ?? ''}
              disabled={!isAdmin}
              onChange={(e) => updateField('website', e.target.value)}
              placeholder="Es. www.maisonnova.com"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Email Generale</label>
            <input
              type="email"
              value={draft.email ?? ''}
              disabled={!isAdmin}
              onChange={(e) => updateField('email', e.target.value)}
              placeholder="Es. booking@maisonnova.com"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Telefono Generale</label>
            <input
              value={draft.phone ?? ''}
              disabled={!isAdmin}
              onChange={(e) => updateField('phone', e.target.value)}
              placeholder="Es. +39 02 0000 1234"
              className={INPUT_CLASS}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={LABEL_CLASS}>
              URL Pubblico del Gestionale (Per Link Clienti &amp; Call Sheet)
            </label>
            <input
              type="url"
              value={draft.publicAppUrl ?? ''}
              disabled={!isAdmin}
              onChange={(e) => updateField('publicAppUrl', e.target.value)}
              placeholder="Es. https://tuo-link-pubblicato.run.app"
              className={INPUT_CLASS}
            />
            <p className="text-[11px] text-[#8A8A8A] mt-1 leading-snug">
              Usato automaticamente per tutti i link esterni di <strong>Call Sheet</strong> e <strong>Smart Packages</strong>. Se lasciato vuoto, verrà usato l&apos;indirizzo corrente del browser (consigliato impostare l&apos;URL pubblico per evitare di inviare link di sviluppo protetti da login).
            </p>
          </div>
          <div>
            <label className={LABEL_CLASS}>Colore Accento</label>
            <div className="flex items-center gap-2 h-[42px]">
              {ACCENTS.map((c) => (
                <button
                  key={c}
                  type="button"
                  disabled={!isAdmin}
                  onClick={() => updateField('accentColor', c)}
                  aria-label={c}
                  className={`w-8 h-8 rounded-lg border-2 transition-colors ${
                    draft.accentColor === c ? 'border-[#111111]' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: c }}
                >
                  {draft.accentColor === c && <Check className="w-4 h-4 text-white mx-auto" />}
                </button>
              ))}
              {!draft.logoUrl && (
                <div
                  className="ml-2 w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                  style={{ backgroundColor: draft.accentColor || '#111111' }}
                  title="Anteprima icona brand"
                >
                  <Sparkle className="w-4 h-4 text-white" />
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 2. Dati Societari & Fiscali */}
      <section className="rounded-2xl border border-[#E5E5E5] bg-white p-5 sm:p-6 space-y-5">
        <div className="flex items-center gap-2.5 pb-3 border-b border-[#EFEFED]">
          <div className="w-8 h-8 rounded-lg bg-[#111111] text-white flex items-center justify-center shrink-0">
            <Building2 className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-[14.5px] font-semibold text-[#111111]">
              2. Dati Societari &amp; Fiscali
            </h2>
            <p className="text-[11.5px] text-[#8A8A8A]">
              Stampati automaticamente nell&apos;intestazione delle fatture clienti, degli estratti conto e dei documenti amministrativi.
            </p>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className={LABEL_CLASS}>Ragione Sociale Completa</label>
            <input
              value={draft.legalName ?? ''}
              disabled={!isAdmin}
              onChange={(e) => updateField('legalName', e.target.value)}
              placeholder="Es. Maison Nova Management S.r.l."
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Partita IVA / VAT Number</label>
            <input
              value={draft.vatNumber ?? ''}
              disabled={!isAdmin}
              onChange={(e) => updateField('vatNumber', e.target.value)}
              placeholder="Es. IT 09876540152"
              className={INPUT_CLASS + ' font-mono'}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Codice Fiscale</label>
            <input
              value={draft.taxCode ?? ''}
              disabled={!isAdmin}
              onChange={(e) => updateField('taxCode', e.target.value)}
              placeholder="Es. 09876540152"
              className={INPUT_CLASS + ' font-mono'}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={LABEL_CLASS}>Indirizzo Sede Legale (Via e Numero)</label>
            <input
              value={draft.legalAddress ?? ''}
              disabled={!isAdmin}
              onChange={(e) => updateField('legalAddress', e.target.value)}
              placeholder="Es. Via Tortona 31"
              className={INPUT_CLASS}
            />
          </div>
          <div className="grid grid-cols-2 gap-3 sm:col-span-2 sm:grid-cols-3">
            <div>
              <label className={LABEL_CLASS}>CAP</label>
              <input
                value={draft.postalCode ?? ''}
                disabled={!isAdmin}
                onChange={(e) => updateField('postalCode', e.target.value)}
                placeholder="Es. 20144"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Città</label>
              <input
                value={draft.city}
                disabled={!isAdmin}
                onChange={(e) => updateField('city', e.target.value)}
                placeholder="Es. Milano"
                className={INPUT_CLASS}
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className={LABEL_CLASS}>Paese</label>
              <input
                value={draft.country ?? ''}
                disabled={!isAdmin}
                onChange={(e) => updateField('country', e.target.value)}
                placeholder="Es. Italia"
                className={INPUT_CLASS}
              />
            </div>
          </div>
          <div>
            <label className={LABEL_CLASS}>Codice SDI</label>
            <input
              value={draft.sdiCode ?? ''}
              disabled={!isAdmin}
              onChange={(e) => updateField('sdiCode', e.target.value.toUpperCase())}
              maxLength={7}
              placeholder="Es. M5UXCR1"
              className={INPUT_CLASS + ' font-mono uppercase'}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Indirizzo PEC</label>
            <input
              type="email"
              value={draft.pec ?? ''}
              disabled={!isAdmin}
              onChange={(e) => updateField('pec', e.target.value)}
              placeholder="Es. amministrazione@pec.agenzia.it"
              className={INPUT_CLASS}
            />
          </div>
        </div>
      </section>

      {/* 3. Coordinate Bancarie Agenzia */}
      <section className="rounded-2xl border border-[#E5E5E5] bg-white p-5 sm:p-6 space-y-5">
        <div className="flex items-center gap-2.5 pb-3 border-b border-[#EFEFED]">
          <div className="w-8 h-8 rounded-lg bg-[#111111] text-white flex items-center justify-center shrink-0">
            <Landmark className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-[14.5px] font-semibold text-[#111111]">
              3. Coordinate Bancarie Agenzia (Incassi Clienti)
            </h2>
            <p className="text-[11.5px] text-[#8A8A8A]">
              Riportate automaticamente nel riquadro modalità di pagamento delle fatture e nei solleciti email.
            </p>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className={LABEL_CLASS}>Nome Banca</label>
            <input
              value={draft.bankName ?? ''}
              disabled={!isAdmin}
              onChange={(e) => updateField('bankName', e.target.value)}
              placeholder="Es. Intesa Sanpaolo S.p.A."
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Intestatario Conto</label>
            <input
              value={draft.accountHolder ?? ''}
              disabled={!isAdmin}
              onChange={(e) => updateField('accountHolder', e.target.value)}
              placeholder="Es. Maison Nova Management S.r.l."
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>IBAN</label>
            <input
              value={draft.iban ?? ''}
              disabled={!isAdmin}
              onChange={(e) => updateField('iban', e.target.value)}
              placeholder="IT60 X030 6909 6061 0000 0123 456"
              className={INPUT_CLASS + ' font-mono'}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>BIC / SWIFT</label>
            <input
              value={draft.bic ?? ''}
              disabled={!isAdmin}
              onChange={(e) => updateField('bic', e.target.value.toUpperCase())}
              placeholder="Es. BCITITMM"
              className={INPUT_CLASS + ' font-mono uppercase'}
            />
          </div>
        </div>
      </section>

      {/* 4. Firma Email Predefinita */}
      <section className="rounded-2xl border border-[#E5E5E5] bg-white p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5 pb-3 border-b border-[#EFEFED]">
          <div className="w-8 h-8 rounded-lg bg-[#111111] text-white flex items-center justify-center shrink-0">
            <Mail className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-[14.5px] font-semibold text-[#111111]">
              4. Firma Email Predefinita
            </h2>
            <p className="text-[11.5px] text-[#8A8A8A]">
              Inserita automaticamente in calce alle email generate per Smart Packages, rinnovi diritti, Call Sheet e solleciti fatture.
            </p>
          </div>
        </div>

        <textarea
          rows={4}
          value={draft.emailSignature ?? ''}
          disabled={!isAdmin}
          onChange={(e) => updateField('emailSignature', e.target.value)}
          placeholder={'Es. Maison Nova Management\nVia Tortona 31, 20144 Milano\nbooking@maisonnova.com · www.maisonnova.com'}
          className={INPUT_CLASS + ' resize-y leading-relaxed'}
        />

        {isAdmin && (
          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11.5px] text-[#8A8A8A]">
              Salvataggio immediato in locale (`agencyProfile`) con aggiornamento istantaneo di tutte le viste.
            </span>
            <button
              type="button"
              onClick={() => void save()}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#111111] text-white text-[13px] font-semibold rounded-lg hover:bg-[#2A2A2A] transition-colors"
            >
              {saved ? <Check className="w-4 h-4 text-emerald-400" /> : null}
              {saved ? 'Salvato' : 'Salva Agency Profile & Branding'}
            </button>
          </div>
        )}
      </section>

      {/* Database & Backup */}
      <div className="rounded-2xl border border-[#E5E5E5] bg-white p-5 sm:p-6 space-y-4">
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
              type="button"
              onClick={onExportDatabase}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#111111] text-white text-[12.5px] font-semibold hover:bg-[#2A2A2A] transition-colors"
            >
              <Download className="w-4 h-4" /> Export Full Database (JSON)
            </button>
          )}
          {onImportDatabase && (
            <>
              <button
                type="button"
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
            <p className="text-[11px] text-[#8A8A8A] break-all">{cleanStartUrl}</p>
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
                type="button"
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
                  type="button"
                  onClick={() => {
                    onClearDemoData();
                    setConfirmClear(false);
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-red-600 text-white text-[12px] font-semibold hover:bg-red-700"
                >
                  Sì, svuota e riparti da zero
                </button>
                <button
                  type="button"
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
                Ripristina i dati dimostrativi iniziali di {settings.name || 'agenzia'}.
              </p>
              <button
                type="button"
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
                  type="button"
                  onClick={() => {
                    onRestoreDemoData();
                    setConfirmRestore(false);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#111111] text-white text-[11.5px] font-semibold"
                >
                  Ripristina
                </button>
                <button
                  type="button"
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
  );
}

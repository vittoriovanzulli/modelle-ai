import { useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Check, AlertTriangle, FileText, Plane, Landmark, Upload, Edit3, ExternalLink, Lock } from 'lucide-react';
import { daysUntil } from '../../lib/modelDetail';
import {
  formatModelTaxRegimeLabel,
  TAX_RESIDENCE_AREA_LABELS,
  type Model,
  type ModelDocumentRecord,
  type ModelDocumentType,
} from '../../lib/types';
import type { FullEditorTab } from '../ModelFullEditorModal';
import { useI18n, translateDocType } from '../../lib/i18n';

interface Props {
  model: Model;
  onToast: (m: string) => void;
  onEditSection?: (tab: FullEditorTab) => void;
  highlightDocTypes?: string[];
  canViewBankDetails?: boolean;
}

const DOC_TYPES_ORDER: ModelDocumentType[] = ['passport', 'id_card', 'visa', 'medical', 'contract'];

export default function DocsTab({ model, onToast, onEditSection, highlightDocTypes, canViewBankDetails = true }: Props) {
  const { lang, locale, tr } = useI18n();
  const [copied, setCopied] = useState<string | null>(null);
  const firstFlaggedRef = useRef<HTMLDivElement | null>(null);

  const highlightSet = useMemo(() => new Set(highlightDocTypes ?? []), [highlightDocTypes]);

  const docs = useMemo<ModelDocumentRecord[]>(() => {
    const existing = Array.isArray(model.documentsList) ? model.documentsList : [];
    const byType = new Map<ModelDocumentType, ModelDocumentRecord>();
    for (const d of existing) {
      byType.set(d.type, d);
    }
    return DOC_TYPES_ORDER.map((type) => {
      const saved = byType.get(type);
      if (saved) return saved;
      const legacyExpiry =
        type === 'passport'
          ? model.passportExpiry || ''
          : type === 'visa'
            ? model.visaExpiry || ''
            : '';
      const days = legacyExpiry ? daysUntil(legacyExpiry) : null;
      return {
        id: `doc-empty-${model.id}-${type}`,
        type,
        number: '',
        issuingCountry: '',
        issueDate: '',
        expiryDate: legacyExpiry,
        status: legacyExpiry
          ? days !== null && days < 0
            ? 'Scaduto'
            : 'Valido'
          : 'Mancante',
      };
    });
  }, [model.id, model.documentsList, model.passportExpiry, model.visaExpiry]);

  useEffect(() => {
    if (highlightDocTypes && highlightDocTypes.length > 0 && firstFlaggedRef.current) {
      firstFlaggedRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [model.id, highlightDocTypes]);

  const copy = (text: string, id: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(id);
    setTimeout(() => setCopied(null), 1600);
  };

  const hasTaxBank = Boolean(
    model.taxBank &&
      (model.taxBank.taxId || model.taxBank.vatNumber || model.taxBank.iban || model.taxBank.bankName),
  );

  const contactEntries = [
    model.email ? { id: 'email', label: 'Email', value: model.email } : null,
    model.phone ? { id: 'phone', label: tr('Telefono', 'Phone'), value: model.phone } : null,
    model.whatsapp ? { id: 'whatsapp', label: 'WhatsApp', value: model.whatsapp } : null,
    model.city ? { id: 'city', label: tr('Città / Paese di Residenza (Base)', 'City / Country of Residence (Base)'), value: model.city } : null,
    model.inTownAddress ? { id: 'inTownAddress', label: tr('Alloggio In Town', 'In Town Accommodation'), value: model.inTownAddress } : null,
    model.address ? { id: 'address', label: tr('Indirizzo di Residenza', 'Residence Address'), value: model.address } : null,
    model.booker ? { id: 'booker', label: tr('Booker di riferimento', 'Assigned Booker'), value: model.booker } : null,
  ].filter(Boolean) as Array<{ id: string; label: string; value: string }>;

  let assignedRef = false;

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center justify-between mb-2.5">
          <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[#8A8A8A]">{tr('Documenti Legali', 'Legal Documents')}</h3>
          <button
            onClick={() =>
              onEditSection
                ? onEditSection('documenti')
                : onToast(tr('Apri Edit Full Profile per gestire documenti e allegati.', 'Open Edit Full Profile to manage documents and attachments.'))
            }
            className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#E5E5E5] text-[11px] font-medium text-[#111111] hover:bg-[#F8F8F7] transition-colors"
          >
            <Upload className="w-3 h-3" /> {tr('Gestisci / Carica documenti', 'Manage / Upload docs')}
          </button>
        </div>
        <div className="space-y-2">
          {docs.map((d) => {
            const days = daysUntil(d.expiryDate || null);
            const missing = d.status === 'Mancante';
            const expired = d.status === 'Scaduto' || (!missing && days !== null && days < 0);
            const soon = !expired && !missing && days !== null && days >= 0 && days <= 30;
            const isHighlighted = highlightSet.has(d.type) && (missing || expired || soon);
            const refProp =
              isHighlighted && !assignedRef
                ? ((assignedRef = true), firstFlaggedRef)
                : undefined;
            return (
              <div
                key={d.id}
                ref={refProp}
                className={`flex items-center gap-3 px-3.5 py-3 rounded-lg border transition-all ${
                  isHighlighted
                    ? expired || missing
                      ? 'border-red-300 bg-red-50/50 ring-2 ring-red-400/70'
                      : 'border-amber-300 bg-amber-50/50 ring-2 ring-amber-400/70'
                    : 'border-[#E5E5E5]'
                }`}
              >
                <div className="w-9 h-9 rounded-lg bg-[#F8F8F7] flex items-center justify-center shrink-0">
                  {d.type === 'passport' || d.type === 'visa' ? (
                    <Plane className="w-4 h-4 text-[#6B6B6B]" />
                  ) : (
                    <FileText className="w-4 h-4 text-[#6B6B6B]" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-[12.5px] font-semibold text-[#111111]">{translateDocType(d.type, lang)}</p>
                    {isHighlighted && (
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold uppercase tracking-wider ${
                          expired || missing
                            ? 'bg-red-600 text-white'
                            : 'bg-amber-500 text-white'
                        }`}
                      >
                        {tr('Da verificare', 'Needs review')}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#8A8A8A]">
                    {d.number || tr('Da inserire', 'Not set')}
                    {d.issuingCountry ? ` · ${d.issuingCountry}` : ''}
                    {` · ${tr('Scadenza', 'Expires')}: `}
                    {d.expiryDate ? new Date(`${d.expiryDate}T00:00:00`).toLocaleDateString(locale) : '—'}
                  </p>
                  {d.attachmentUrl && (
                    <a
                      href={d.attachmentUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#111111] underline mt-0.5"
                    >
                      <ExternalLink className="w-3 h-3" /> {d.attachmentName || tr('Apri allegato', 'Open attachment')}
                    </a>
                  )}
                </div>
                {expired ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 border border-red-200 text-red-700 text-[10px] font-semibold shrink-0">
                    <AlertTriangle className="w-3 h-3" /> {tr('Scaduto', 'Expired')}
                  </span>
                ) : missing ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-neutral-100 border border-[#E5E5E5] text-[#6B6B6B] text-[10px] font-semibold shrink-0">
                    {tr('Mancante', 'Missing')}
                  </span>
                ) : soon ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-semibold shrink-0">
                    <AlertTriangle className="w-3 h-3" /> {days === 0 ? tr('Oggi', 'Today') : `${days}${tr('gg', 'd')}`}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-semibold shrink-0">
                    <Check className="w-3 h-3" /> {tr('Valido', 'Valid')}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-2.5">
          <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[#8A8A8A]">{tr('Dati Fiscali & Bancari', 'Tax & Bank Details')}</h3>
          {onEditSection && canViewBankDetails && (
            <button
              onClick={() => onEditSection('anagrafica')}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#E5E5E5] text-[11px] font-medium text-[#111111] hover:bg-[#F8F8F7]"
            >
              <Edit3 className="w-3 h-3" /> {hasTaxBank ? tr('Modifica', 'Edit') : tr('Inserisci dati', 'Add details')}
            </button>
          )}
        </div>
        {!canViewBankDetails ? (
          <div className="px-4 py-4 rounded-xl border border-[#E5E5E5] bg-[#FAFAF9] flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#EFEFED] flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4 text-[#737373]" />
            </div>
            <div className="min-w-0">
              <p className="text-[12px] font-semibold text-[#111111] font-mono tracking-wider">
                IBAN •••• •••• •••• •••• ••••
              </p>
              <p className="text-[11px] text-[#737373] mt-0.5">
                {tr('Dati bancari e fiscali protetti — accessibili solo a Admin e Accounting.', 'Bank and tax details are restricted to Admin and Accounting.')}
              </p>
            </div>
          </div>
        ) : hasTaxBank && model.taxBank ? (
          <div className="px-4 py-3.5 rounded-xl border border-[#E5E5E5] bg-[#FAFAF9] grid sm:grid-cols-2 gap-3 text-[12px]">
            <div>
              <p className="text-[10px] uppercase tracking-wider text-[#8A8A8A] font-semibold">
                {tr('Codice Fiscale / P.IVA', 'Tax ID / VAT')}
                {model.taxBank.fiscalArea ? ` · ${TAX_RESIDENCE_AREA_LABELS[model.taxBank.fiscalArea]}` : ''}
              </p>
              <p className="font-semibold text-[#111111] mt-0.5">
                {model.taxBank.taxId || '—'} {model.taxBank.vatNumber ? `· ${tr('P.IVA', 'VAT')} ${model.taxBank.vatNumber}` : ''}
              </p>
              <p className="text-[11px] text-[#6B6B6B] mt-0.5">
                {formatModelTaxRegimeLabel(model.taxBank) || tr('Regime non indicato', 'Tax regime not specified')}
                {typeof model.taxBank.withholdingPct === 'number' ? ` · ${tr('Ritenuta', 'Withholding')} ${model.taxBank.withholdingPct}%` : ''}
              </p>
              {model.taxBank.regimeCode === 'FOREIGN_NON_RES' && (
                <p className="text-[10.5px] mt-1 font-medium text-indigo-700">
                  {model.taxBank.taxResidencyCertUploaded
                    ? tr('Certificato residenza fiscale estera caricato', 'Foreign tax residency certificate uploaded')
                    : tr('Certificato residenza fiscale estera da caricare', 'Foreign tax residency certificate pending')}
                </p>
              )}
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-[#8A8A8A] font-semibold">{tr('Coordinate Bancarie', 'Bank Account')} ({model.taxBank.preferredCurrency || 'EUR'})</p>
              <p className="font-semibold text-[#111111] mt-0.5 font-mono text-[11.5px]">{model.taxBank.iban || '—'}</p>
              <p className="text-[11px] text-[#6B6B6B] mt-0.5">
                {model.taxBank.bankName || '—'} {model.taxBank.bicSwift ? `· BIC ${model.taxBank.bicSwift}` : ''}
              </p>
            </div>
          </div>
        ) : (
          <div className="px-4 py-5 rounded-xl border border-dashed border-[#D4D4D4] bg-[#FAFAF9] text-center space-y-1">
            <Landmark className="w-5 h-5 text-[#B0B0B0] mx-auto" />
            <p className="text-[12px] text-[#6B6B6B]">{tr('Nessun profilo fiscale o bancario salvato.', 'No tax or bank details saved.')}</p>
          </div>
        )}
      </div>

      <div>
        <div className="flex items-center justify-between mb-2.5">
          <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[#8A8A8A]">{tr('Contatti & Riferimenti', 'Contacts & Details')}</h3>
          {onEditSection && (
            <button
              onClick={() => onEditSection('anagrafica')}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#E5E5E5] text-[11px] font-medium text-[#111111] hover:bg-[#F8F8F7]"
            >
              <Edit3 className="w-3 h-3" /> {tr('Modifica Contatti', 'Edit Contacts')}
            </button>
          )}
        </div>
        {contactEntries.length === 0 ? (
          <div className="px-4 py-4 rounded-xl border border-dashed border-[#D4D4D4] bg-[#FAFAF9] text-center text-[12px] text-[#8A8A8A]">
            {tr('Nessun contatto registrato — completa la sezione Anagrafica.', 'No contact info recorded — complete the Profile section.')}
          </div>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {contactEntries.map((c) => (
              <div key={c.id} className="px-3.5 py-3 rounded-lg border border-[#E5E5E5] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10.5px] uppercase tracking-wider text-[#8A8A8A] font-medium">{c.label}</p>
                  <p className="text-[12.5px] font-semibold text-[#111111] mt-0.5 break-all">{c.value}</p>
                </div>
                <button
                  onClick={() => copy(c.value, c.id)}
                  className="shrink-0 p-1.5 rounded-md bg-[#F8F8F7] text-[#6B6B6B] hover:bg-[#EDEDEB] transition-colors"
                  aria-label={`Copia ${c.label}`}
                >
                  {copied === c.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

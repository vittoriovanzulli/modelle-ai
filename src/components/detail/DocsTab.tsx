import { useMemo, useState } from 'react';
import { Copy, Check, AlertTriangle, FileText, Plane, Landmark, Upload, Edit3, ExternalLink } from 'lucide-react';
import { makeDocs, makeContacts, makeBilling, daysUntil, type Contact, type BillingProfile } from '../../lib/modelDetail';
import type { Model, ModelDocumentType } from '../../lib/types';
import type { FullEditorTab } from '../ModelFullEditorModal';

interface Props {
  model: Model;
  onToast: (m: string) => void;
  onEditSection?: (tab: FullEditorTab) => void;
}

const DOC_LABEL_MAP: Record<ModelDocumentType, string> = {
  passport: 'Passaporto',
  id_card: 'Carta d’Identità',
  visa: 'Permesso di Soggiorno / Visto',
  medical: 'Certificato Medico',
  contract: 'Contratto Agenzia',
};

const KIND_LABEL: Record<Contact['kind'], string> = {
  personale: 'Indirizzo personale',
  estero: 'Appoggio all\u2019estero',
  emergenza: 'Contatto emergenza',
  agente: 'Agente / Booker',
};

export default function DocsTab({ model, onToast, onEditSection }: Props) {
  const fallbackDocs = useMemo(() => makeDocs(model), [model]);
  const contacts = useMemo(() => makeContacts(), []);
  const [billing, setBilling] = useState<BillingProfile[]>(makeBilling);
  const [copied, setCopied] = useState<string | null>(null);

  const savedDocs = model.documentsList && model.documentsList.length > 0 ? model.documentsList : null;

  const copy = (text: string, id: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(id);
    setTimeout(() => setCopied(null), 1600);
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center justify-between mb-2.5">
          <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[#8A8A8A]">Documenti Legali</h3>
          <button
            onClick={() =>
              onEditSection
                ? onEditSection('documenti')
                : onToast('Apri Edit Full Profile per gestire documenti e allegati.')
            }
            className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#E5E5E5] text-[11px] font-medium text-[#111111] hover:bg-[#F8F8F7] transition-colors"
          >
            <Upload className="w-3 h-3" /> Gestisci / Carica documenti
          </button>
        </div>
        <div className="space-y-2">
          {savedDocs
            ? savedDocs.map((d) => {
                const days = daysUntil(d.expiryDate || null);
                const expired = d.status === 'Scaduto' || (days !== null && days < 0);
                const missing = d.status === 'Mancante';
                const soon = !expired && !missing && days !== null && days >= 0 && days <= 60;
                return (
                  <div key={d.id} className="flex items-center gap-3 px-3.5 py-3 rounded-lg border border-[#E5E5E5]">
                    <div className="w-9 h-9 rounded-lg bg-[#F8F8F7] flex items-center justify-center shrink-0">
                      {d.type === 'passport' || d.type === 'visa' ? (
                        <Plane className="w-4 h-4 text-[#6B6B6B]" />
                      ) : (
                        <FileText className="w-4 h-4 text-[#6B6B6B]" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[12.5px] font-semibold text-[#111111]">{DOC_LABEL_MAP[d.type]}</p>
                      <p className="text-[11px] text-[#8A8A8A]">
                        {d.number || 'N. non inserito'} · {d.issuingCountry || '—'} · Scadenza:{' '}
                        {d.expiryDate ? new Date(d.expiryDate).toLocaleDateString('it-IT') : '—'}
                      </p>
                      {d.attachmentUrl && (
                        <a
                          href={d.attachmentUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#111111] underline mt-0.5"
                        >
                          <ExternalLink className="w-3 h-3" /> {d.attachmentName || 'Apri allegato'}
                        </a>
                      )}
                    </div>
                    {expired ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 border border-red-200 text-red-600 text-[10px] font-semibold shrink-0">
                        <AlertTriangle className="w-3 h-3" /> Scaduto
                      </span>
                    ) : missing ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-neutral-100 border border-neutral-200 text-neutral-600 text-[10px] font-semibold shrink-0">
                        Mancante
                      </span>
                    ) : soon ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-semibold shrink-0">
                        <AlertTriangle className="w-3 h-3" /> {days}gg
                      </span>
                    ) : (
                      <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                    )}
                  </div>
                );
              })
            : fallbackDocs.map((d) => {
                const days = daysUntil(d.expiry);
                const expired = days !== null && days < 0;
                const soon = days !== null && days >= 0 && days <= 60;
                return (
                  <div key={d.id} className="flex items-center gap-3 px-3.5 py-3 rounded-lg border border-[#E5E5E5]">
                    <div className="w-9 h-9 rounded-lg bg-[#F8F8F7] flex items-center justify-center shrink-0">
                      {d.type.includes('Passaporto') ? <Plane className="w-4 h-4 text-[#6B6B6B]" /> : <FileText className="w-4 h-4 text-[#6B6B6B]" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[12.5px] font-semibold text-[#111111]">{d.type}</p>
                      <p className="text-[11px] text-[#8A8A8A]">
                        {d.number} · {d.country} · Scadenza: {d.expiry ? new Date(d.expiry).toLocaleDateString('it-IT') : '—'}
                      </p>
                    </div>
                    {expired ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 border border-red-200 text-red-600 text-[10px] font-semibold shrink-0">
                        <AlertTriangle className="w-3 h-3" /> Scaduto
                      </span>
                    ) : soon ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-semibold shrink-0">
                        <AlertTriangle className="w-3 h-3" /> {days}gg
                      </span>
                    ) : (
                      <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                    )}
                  </div>
                );
              })}
        </div>
      </div>

      {model.taxBank && (model.taxBank.taxId || model.taxBank.vatNumber || model.taxBank.iban) && (
        <div>
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[#8A8A8A]">Dati Fiscali & Bancari Salvati</h3>
            {onEditSection && (
              <button
                onClick={() => onEditSection('anagrafica')}
                className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#E5E5E5] text-[11px] font-medium text-[#111111] hover:bg-[#F8F8F7]"
              >
                <Edit3 className="w-3 h-3" /> Modifica
              </button>
            )}
          </div>
          <div className="px-4 py-3.5 rounded-xl border border-[#E5E5E5] bg-[#FAFAF9] grid sm:grid-cols-2 gap-3 text-[12px]">
            <div>
              <p className="text-[10px] uppercase tracking-wider text-[#8A8A8A] font-semibold">Codice Fiscale / P.IVA</p>
              <p className="font-semibold text-[#111111] mt-0.5">
                {model.taxBank.taxId || '—'} {model.taxBank.vatNumber ? `· P.IVA ${model.taxBank.vatNumber}` : ''}
              </p>
              <p className="text-[11px] text-[#6B6B6B] mt-0.5">
                {model.taxBank.taxRegime || 'Regime non indicato'} · Ritenuta {model.taxBank.withholdingPct ?? 0}%
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-[#8A8A8A] font-semibold">Coordinate Bancarie ({model.taxBank.preferredCurrency || 'EUR'})</p>
              <p className="font-semibold text-[#111111] mt-0.5 font-mono text-[11.5px]">{model.taxBank.iban || '—'}</p>
              <p className="text-[11px] text-[#6B6B6B] mt-0.5">
                {model.taxBank.bankName || '—'} {model.taxBank.bicSwift ? `· BIC ${model.taxBank.bicSwift}` : ''}
              </p>
            </div>
          </div>
        </div>
      )}

      <div>
        <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[#8A8A8A] mb-2.5">Rubrica Connessioni</h3>
        <div className="grid gap-2 sm:grid-cols-2">
          {contacts.map((c) => (
            <div key={c.id} className="px-3.5 py-3 rounded-lg border border-[#E5E5E5]">
              <p className="text-[10.5px] uppercase tracking-wider text-[#8A8A8A] font-medium">{KIND_LABEL[c.kind]}</p>
              <p className="text-[12.5px] font-semibold text-[#111111] mt-0.5">{c.name}</p>
              <p className="text-[11.5px] text-[#6B6B6B] mt-0.5">{c.detail}</p>
              <div className="flex flex-wrap gap-1.5 mt-2">
                {[c.phone, c.email].map((v, i) => (
                  <button
                    key={i}
                    onClick={() => copy(v, `${c.id}-${i}`)}
                    className="flex items-center gap-1 px-2 py-1 rounded-md bg-[#F8F8F7] text-[11px] text-[#111111] hover:bg-[#EDEDEB] transition-colors"
                  >
                    {copied === `${c.id}-${i}` ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3 text-[#8A8A8A]" />}
                    {v}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div>
        <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[#8A8A8A] mb-2.5">Profili di Fatturazione</h3>
        <div className="space-y-2">
          {billing.map((b) => (
            <div key={b.id} className="px-3.5 py-3 rounded-lg border border-[#E5E5E5]">
              <div className="flex items-center gap-2.5">
                <Landmark className="w-4 h-4 text-[#6B6B6B]" />
                <p className="text-[12.5px] font-semibold text-[#111111] flex-1">{b.label}</p>
                <select
                  value={b.terms}
                  onChange={(e) =>
                    setBilling((prev) => prev.map((x) => (x.id === b.id ? { ...x, terms: e.target.value as BillingProfile['terms'] } : x)))
                  }
                  className="px-2 py-1 text-[11px] bg-[#F8F8F7] border border-transparent rounded-md outline-none text-[#111111]"
                >
                  <option value="NET 30">NET 30</option>
                  <option value="NET 60">NET 60</option>
                </select>
              </div>
              <p className="text-[11.5px] text-[#8A8A8A] mt-1.5">
                P.IVA {b.vat} · {b.address} · {b.country}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

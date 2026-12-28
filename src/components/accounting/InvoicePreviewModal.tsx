import { useState } from 'react';
import {
  Check, CheckCircle2, Copy, Pencil, Plus, Printer, Save, Sparkles, Trash2, X, AlertTriangle,
} from 'lucide-react';
import type { AgencySettings } from '../../lib/types';
import type { BookingProject } from '../../lib/bookingTypes';
import {
  computeDueDate,
  DEFAULT_PAYMENT_TERMS_OPTIONS,
  formatMoney,
  getInvoiceDaysOverdue,
  getInvoiceLineSection,
  getInvoiceSectionTotals,
  type BankAccount,
  type Invoice,
  type InvoiceLine,
  type InvoiceLineSection,
  type InvoiceStatus,
  type PaymentTerms,
} from '../../lib/accountingTypes';
import { generatePaymentReminder } from '../../lib/accountingAi';
import { ACCOUNTING_TODAY } from '../../lib/accountingSeed';

interface Props {
  invoice: Invoice;
  bankAccount: BankAccount | undefined;
  settings: AgencySettings;
  projects: BookingProject[];
  paymentTermsOptions?: string[];
  initialShowReminder?: boolean;
  initialEditMode?: boolean;
  onConfirmInvoice: (invoiceId: string, invoiceNumber: string, issueDate: string) => void;
  onTogglePaid: (invoiceId: string, paid: boolean, paidDate?: string) => void;
  onUpdateInvoice?: (invoice: Invoice) => void;
  onDeleteInvoice?: (invoiceId: string) => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export default function InvoicePreviewModal({
  invoice,
  bankAccount,
  settings,
  projects,
  paymentTermsOptions = [],
  initialShowReminder = false,
  initialEditMode = false,
  onConfirmInvoice,
  onTogglePaid,
  onUpdateInvoice,
  onDeleteInvoice,
  onClose,
  onToast,
}: Props) {
  const [confirmNum, setConfirmNum] = useState(invoice.invoiceNumber);
  const [confirmDate, setConfirmDate] = useState(invoice.issueDate);
  const [paidDate, setPaidDate] = useState(invoice.paidDate ?? ACCOUNTING_TODAY);
  const [reminderOpen, setReminderOpen] = useState(initialShowReminder);
  const [reminderCopy, setReminderCopy] = useState<{ subject: string; body: string } | null>(() =>
    initialShowReminder ? generatePaymentReminder(invoice, bankAccount, settings, projects) : null,
  );
  const [copiedField, setCopiedField] = useState<'subject' | 'body' | null>(null);
  const [editMode, setEditMode] = useState(initialEditMode);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [editNumber, setEditNumber] = useState(invoice.invoiceNumber);
  const [editIssueDate, setEditIssueDate] = useState(invoice.issueDate);
  const [editPaymentTerms, setEditPaymentTerms] = useState<PaymentTerms>(invoice.paymentTerms);
  const [editStatus, setEditStatus] = useState<InvoiceStatus>(invoice.status);
  const [editVatPct, setEditVatPct] = useState<number>(invoice.vatPct);
  const [editNotes, setEditNotes] = useState(invoice.notes ?? '');
  const [editLines, setEditLines] = useState<InvoiceLine[]>(() => invoice.lines.map((l) => ({ ...l })));

  const startEditMode = () => {
    setEditNumber(invoice.invoiceNumber);
    setEditIssueDate(invoice.issueDate);
    setEditPaymentTerms(invoice.paymentTerms);
    setEditStatus(invoice.status);
    setEditVatPct(invoice.vatPct);
    setEditNotes(invoice.notes ?? '');
    setEditLines(invoice.lines.map((l) => ({ ...l })));
    setEditMode(true);
  };

  const editSubtotal = Math.round(editLines.reduce((sum, l) => sum + (Number(l.amount) || 0), 0) * 100) / 100;
  const editVatAmount = Math.round(editSubtotal * (Math.max(0, editVatPct) / 100) * 100) / 100;
  const editTotal = Math.round((editSubtotal + editVatAmount) * 100) / 100;
  const editDueDate = computeDueDate(editIssueDate, editPaymentTerms);

  const updateEditLine = (lineId: string, patch: Partial<InvoiceLine>) => {
    setEditLines((prev) =>
      prev.map((l) => {
        if (l.id !== lineId) return l;
        const next = { ...l, ...patch };
        if (patch.section) {
          next.isAgencyFee = patch.section === 'agency_fee';
        }
        return next;
      }),
    );
  };

  const addEditLine = () => {
    setEditLines((prev) => [
      ...prev,
      {
        id: `line-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        description: 'Nuova voce fattura',
        category: 'work_day',
        amount: 0,
        section: 'honorarium',
        isAgencyFee: false,
      },
    ]);
  };

  const removeEditLine = (lineId: string) => {
    setEditLines((prev) => prev.filter((l) => l.id !== lineId));
  };

  const saveEdit = () => {
    if (!onUpdateInvoice) return;
    const cleanLines = editLines.map((l) => ({
      ...l,
      description: l.description.trim() || 'Voce',
      amount: Math.max(0, Math.round((Number(l.amount) || 0) * 100) / 100),
    }));
    const subtotal = Math.round(cleanLines.reduce((s, l) => s + l.amount, 0) * 100) / 100;
    const safeVat = Math.max(0, Math.min(100, Number(editVatPct) || 0));
    const vatAmount = Math.round(subtotal * (safeVat / 100) * 100) / 100;
    const total = Math.round((subtotal + vatAmount) * 100) / 100;
    const updated: Invoice = {
      ...invoice,
      invoiceNumber: editNumber.trim() || invoice.invoiceNumber,
      issueDate: editIssueDate || invoice.issueDate,
      paymentTerms: editPaymentTerms,
      dueDate: computeDueDate(editIssueDate || invoice.issueDate, editPaymentTerms),
      status: editStatus,
      paidDate: editStatus === 'paid' ? (invoice.paidDate ?? ACCOUNTING_TODAY) : undefined,
      vatPct: safeVat,
      notes: editNotes.trim() || undefined,
      lines: cleanLines,
      subtotal,
      vatAmount,
      total,
    };
    onUpdateInvoice(updated);
    setConfirmNum(updated.invoiceNumber);
    setConfirmDate(updated.issueDate);
    setEditMode(false);
  };

  const overdueDays = getInvoiceDaysOverdue(invoice, ACCOUNTING_TODAY);
  const feeLines = invoice.lines.filter((l) => getInvoiceLineSection(l) !== 'expense');
  const expenseLines = invoice.lines.filter((l) => getInvoiceLineSection(l) === 'expense');
  const sectionTotals = getInvoiceSectionTotals(invoice);
  const linkedProjects = invoice.projectIds
    .map((pid) => projects.find((p) => p.id === pid))
    .filter((p): p is BookingProject => Boolean(p));
  const linkedProjectTitles = linkedProjects.map((p) => p.title);
  const projectRefLabel = linkedProjectTitles.join(', ');
  const brandRefLabel = invoice.brandClient?.trim() ||
    Array.from(new Set(linkedProjects.map((p) => p.client.trim()).filter(Boolean))).join(', ');
  const hasDistinctBrand =
    Boolean(brandRefLabel) && brandRefLabel.toLowerCase() !== invoice.client.trim().toLowerCase();

  const openReminder = () => {
    setReminderCopy(generatePaymentReminder(invoice, bankAccount, settings, projects));
    setReminderOpen(true);
  };

  const copyText = (field: 'subject' | 'body', text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedField(field);
    onToast(field === 'subject' ? 'Oggetto email copiato' : 'Testo sollecito copiato');
    setTimeout(() => setCopiedField(null), 1800);
  };

  return (
    <div className="fixed inset-0 z-[85] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/55 print:hidden" onClick={onClose} />
      <div className="relative w-full max-w-4xl max-h-[92vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden print:shadow-none print:max-h-none print:rounded-none">
        {/* Top Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-3 border-b border-[#E5E5E5] bg-[#FAFAF9] shrink-0 print:hidden">
          <div className="flex items-center gap-2">
            <span className="text-[13.5px] font-semibold text-[#111111]">{invoice.invoiceNumber}</span>
            {invoice.status === 'paid' ? (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-50 text-emerald-700 border border-emerald-200">
                Paid
              </span>
            ) : invoice.status === 'draft' ? (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-neutral-100 text-neutral-700 border border-neutral-200">
                Draft
              </span>
            ) : overdueDays > 0 ? (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-red-50 text-red-700 border border-red-200 flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" /> Scaduta da {overdueDays} gg
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-50 text-amber-800 border border-amber-200">
                Not Paid
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onUpdateInvoice && !editMode && (
              <button
                onClick={startEditMode}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11.5px] font-semibold text-[#111111] hover:border-[#111111]"
              >
                <Pencil className="w-3.5 h-3.5" /> Modifica
              </button>
            )}
            {onDeleteInvoice && (
              confirmDelete ? (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-50 border border-red-200 text-[11.5px]">
                  <span className="font-semibold text-red-800">Eliminare?</span>
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteInvoice(invoice.id);
                      onClose();
                    }}
                    className="px-2 py-0.5 rounded bg-red-600 text-white font-semibold hover:bg-red-700"
                  >
                    Sì
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-2 py-0.5 rounded bg-white border border-red-200 text-red-800"
                  >
                    No
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11.5px] font-medium text-[#8A8A8A] hover:text-red-600 hover:bg-red-50 hover:border-red-200"
                  title="Elimina fattura e scollega le transazioni"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Elimina
                </button>
              )
            )}
            {invoice.status === 'issued' && !editMode && (
              <button
                onClick={openReminder}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#111111] text-[11.5px] font-semibold text-[#111111] bg-white hover:bg-[#F8F8F7]"
              >
                <Sparkles className="w-3.5 h-3.5" /> Genera Sollecito Cortese
              </button>
            )}
            {!editMode && (
              <button
                onClick={() => window.print()}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11.5px] font-medium text-[#111111] hover:bg-[#F8F8F7]"
              >
                <Printer className="w-3.5 h-3.5" /> Stampa / PDF
              </button>
            )}
            <button onClick={onClose} className="p-1.5 rounded-md hover:bg-[#E5E5E5]/60" aria-label="Chiudi">
              <X className="w-4 h-4 text-[#6B6B6B]" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5 bg-[#F8F8F7] print:bg-white print:p-0">
          {editMode && onUpdateInvoice && (
            <div className="rounded-xl border border-[#111111]/25 bg-white p-5 space-y-4 print:hidden">
              <div className="flex items-center justify-between border-b border-[#EFEFED] pb-3">
                <div>
                  <h3 className="text-[14px] font-semibold text-[#111111]">Modifica Fattura</h3>
                  <p className="text-[11.5px] text-[#8A8A8A]">
                    Aggiorna righe, importi, termini di pagamento, IVA e stato con ricalcolo immediato dei totali.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditMode(false)}
                  className="text-[11.5px] font-medium text-[#6B6B6B] hover:text-[#111111]"
                >
                  Chiudi editor
                </button>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <div>
                  <label className="text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-1">Numero</label>
                  <input
                    value={editNumber}
                    onChange={(e) => setEditNumber(e.target.value)}
                    className="w-full px-3 py-1.5 text-[12.5px] font-semibold bg-[#F8F8F7] rounded-lg border border-[#E5E5E5] outline-none focus:bg-white focus:border-[#111111]"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-1">Data Emissione</label>
                  <input
                    type="date"
                    value={editIssueDate}
                    onChange={(e) => setEditIssueDate(e.target.value)}
                    className="w-full px-3 py-1.5 text-[12.5px] bg-[#F8F8F7] rounded-lg border border-[#E5E5E5] outline-none focus:bg-white focus:border-[#111111]"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-1">Termini (Scad. {editDueDate})</label>
                  <select
                    value={editPaymentTerms}
                    onChange={(e) => setEditPaymentTerms(e.target.value as PaymentTerms)}
                    className="w-full px-3 py-1.5 text-[12.5px] bg-[#F8F8F7] rounded-lg border border-[#E5E5E5] outline-none focus:bg-white focus:border-[#111111]"
                  >
                    {Array.from(
                      new Set([
                        ...(paymentTermsOptions.length > 0 ? paymentTermsOptions : DEFAULT_PAYMENT_TERMS_OPTIONS),
                        ...(editPaymentTerms ? [editPaymentTerms] : []),
                      ]),
                    ).map((term) => (
                      <option key={term} value={term}>
                        {term}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-1">Stato</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as InvoiceStatus)}
                    className="w-full px-3 py-1.5 text-[12.5px] bg-[#F8F8F7] rounded-lg border border-[#E5E5E5] outline-none focus:bg-white focus:border-[#111111]"
                  >
                    <option value="draft">Draft</option>
                    <option value="issued">Not Paid (Emessa)</option>
                    <option value="paid">Paid (Incassata)</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-1">IVA (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={0.5}
                    value={editVatPct}
                    onChange={(e) => setEditVatPct(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-3 py-1.5 text-[12.5px] bg-[#F8F8F7] rounded-lg border border-[#E5E5E5] outline-none focus:bg-white focus:border-[#111111] tabular-nums"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[10.5px] font-bold uppercase tracking-wider text-[#8A8A8A]">Righe Fattura ({editLines.length})</label>
                  <button
                    type="button"
                    onClick={addEditLine}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E5E5E5] text-[11px] font-semibold text-[#111111] hover:border-[#111111]"
                  >
                    <Plus className="w-3 h-3" /> Aggiungi riga
                  </button>
                </div>
                <div className="space-y-1.5">
                  {editLines.map((line) => (
                    <div key={line.id} className="grid grid-cols-[1fr_140px_115px_32px] gap-2 items-center">
                      <input
                        value={line.description}
                        onChange={(e) => updateEditLine(line.id, { description: e.target.value })}
                        placeholder="Descrizione voce…"
                        className="px-2.5 py-1.5 text-[12px] bg-[#F8F8F7] rounded-lg border border-[#E5E5E5] outline-none focus:bg-white focus:border-[#111111]"
                      />
                      <select
                        value={getInvoiceLineSection(line)}
                        onChange={(e) => updateEditLine(line.id, { section: e.target.value as InvoiceLineSection })}
                        className="px-2 py-1.5 text-[11.5px] bg-[#F8F8F7] rounded-lg border border-[#E5E5E5] outline-none"
                      >
                        <option value="honorarium">Onorario</option>
                        <option value="agency_fee">Agency Fee</option>
                        <option value="expense">Rimborso Spesa</option>
                      </select>
                      <input
                        type="number"
                        step="0.01"
                        value={line.amount}
                        onChange={(e) => updateEditLine(line.id, { amount: Number(e.target.value) || 0 })}
                        className="px-2.5 py-1.5 text-[12px] text-right font-semibold tabular-nums bg-[#F8F8F7] rounded-lg border border-[#E5E5E5] outline-none focus:bg-white focus:border-[#111111]"
                      />
                      <button
                        type="button"
                        onClick={() => removeEditLine(line.id)}
                        className="p-1.5 text-[#B0B0B0] hover:text-red-600 rounded hover:bg-red-50"
                        aria-label="Elimina riga"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-1">Note Fattura</label>
                <textarea
                  rows={2}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full px-3 py-2 text-[12px] bg-[#F8F8F7] rounded-lg border border-[#E5E5E5] outline-none focus:bg-white focus:border-[#111111] resize-none"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#EFEFED]">
                <div className="flex flex-wrap items-center gap-4 text-[12px] text-[#6B6B6B]">
                  <span>Imponibile: <strong className="text-[#111111] tabular-nums">{formatMoney(editSubtotal, invoice.currency)}</strong></span>
                  <span>IVA ({editVatPct}%): <strong className="text-[#111111] tabular-nums">{formatMoney(editVatAmount, invoice.currency)}</strong></span>
                  <span className="text-[13.5px]">Totale: <strong className="text-[#111111] tabular-nums">{formatMoney(editTotal, invoice.currency)}</strong></span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditMode(false)}
                    className="px-3.5 py-2 rounded-lg border border-[#E5E5E5] text-[12px] font-semibold text-[#6B6B6B] hover:text-[#111111]"
                  >
                    Annulla
                  </button>
                  <button
                    type="button"
                    onClick={saveEdit}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A]"
                  >
                    <Save className="w-3.5 h-3.5" /> Salva Modifiche
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Confirm Draft or Toggle Paid Controls */}
          {!editMode && invoice.status === 'draft' && (
            <div className="rounded-xl border border-[#E5E5E5] bg-white p-4 flex flex-wrap items-end gap-3 print:hidden">
              <div>
                <label className="text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-1">
                  Conferma Numero
                </label>
                <input
                  value={confirmNum}
                  onChange={(e) => setConfirmNum(e.target.value)}
                  className="px-3 py-1.5 text-[12.5px] font-semibold bg-[#F8F8F7] rounded-lg border border-[#E5E5E5] outline-none"
                />
              </div>
              <div>
                <label className="text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-1">
                  Data Emissione
                </label>
                <input
                  type="date"
                  value={confirmDate}
                  onChange={(e) => setConfirmDate(e.target.value)}
                  className="px-3 py-1.5 text-[12.5px] bg-[#F8F8F7] rounded-lg border border-[#E5E5E5] outline-none"
                />
              </div>
              <button
                onClick={() => onConfirmInvoice(invoice.id, confirmNum, confirmDate)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A] ml-auto"
              >
                <Check className="w-3.5 h-3.5" /> Confirm Invoice
              </button>
            </div>
          )}

          {!editMode && invoice.status !== 'draft' && (
            <div className="rounded-xl border border-[#E5E5E5] bg-white p-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
              <div className="text-[12px]">
                <p className="font-semibold text-[#111111]">Gestione Incasso</p>
                <p className="text-[#8A8A8A]">
                  {invoice.status === 'paid'
                    ? `Incassata in data ${invoice.paidDate ?? '—'}`
                    : `In attesa di saldo (scadenza ${invoice.dueDate})`}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {invoice.status !== 'paid' && (
                  <input
                    type="date"
                    value={paidDate}
                    onChange={(e) => setPaidDate(e.target.value)}
                    className="px-2.5 py-1.5 text-[12px] bg-[#F8F8F7] rounded-lg border border-[#E5E5E5] outline-none"
                  />
                )}
                <button
                  onClick={() =>
                    invoice.status === 'paid'
                      ? onTogglePaid(invoice.id, false)
                      : onTogglePaid(invoice.id, true, paidDate)
                  }
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-[12px] font-semibold transition-colors ${
                    invoice.status === 'paid'
                      ? 'border border-[#E5E5E5] text-[#6B6B6B] hover:text-[#111111] bg-white'
                      : 'bg-emerald-600 text-white hover:bg-emerald-700'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {invoice.status === 'paid' ? 'Segna come Not Paid' : 'Segna come Paid'}
                </button>
              </div>
            </div>
          )}

          {/* AI Payment Reminder Composer */}
          {reminderOpen && reminderCopy && (
            <div className="rounded-xl border border-[#111111]/20 bg-white p-5 space-y-3 print:hidden">
              <div className="flex items-center justify-between">
                <p className="text-[12.5px] font-semibold text-[#111111] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" /> Email Sollecito AI — Pronta per l&apos;amministrazione
                </p>
                <button onClick={() => setReminderOpen(false)} className="text-[#8A8A8A] hover:text-[#111111]">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A]">Oggetto</span>
                  <button
                    onClick={() => copyText('subject', reminderCopy.subject)}
                    className="flex items-center gap-1 text-[11px] font-medium text-[#111111] hover:underline"
                  >
                    {copiedField === 'subject' ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                    Copia oggetto
                  </button>
                </div>
                <input
                  value={reminderCopy.subject}
                  onChange={(e) => setReminderCopy({ ...reminderCopy, subject: e.target.value })}
                  className="w-full px-3 py-2 text-[12.5px] font-medium bg-[#F8F8F7] rounded-lg border border-[#E5E5E5] outline-none"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A]">Corpo Email</span>
                  <button
                    onClick={() => copyText('body', reminderCopy.body)}
                    className="flex items-center gap-1 text-[11px] font-medium text-[#111111] hover:underline"
                  >
                    {copiedField === 'body' ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                    Copia email completa
                  </button>
                </div>
                <textarea
                  rows={10}
                  value={reminderCopy.body}
                  onChange={(e) => setReminderCopy({ ...reminderCopy, body: e.target.value })}
                  className="w-full px-3 py-2.5 text-[12px] leading-relaxed bg-[#F8F8F7] rounded-lg border border-[#E5E5E5] outline-none resize-none font-sans"
                />
              </div>
            </div>
          )}

          {/* Editorial Invoice Document */}
          <div className="bg-white rounded-xl border border-[#E5E5E5] p-8 sm:p-10 space-y-8 print:border-0 print:rounded-none">
            <div className="flex flex-wrap items-start justify-between gap-6 pb-6 border-b border-[#111111]">
              <div className="flex items-start gap-4">
                {settings.logoUrl && (
                  <img
                    src={settings.logoUrl}
                    alt={settings.name}
                    className="h-12 max-w-[140px] object-contain shrink-0"
                  />
                )}
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#8A8A8A]">Fattura / Invoice</p>
                  <h2 className="text-[26px] font-semibold tracking-tight text-[#111111] mt-1">
                    {settings.name}
                  </h2>
                  <p className="text-[12px] text-[#6B6B6B]">{settings.city}, Italia · P.IVA IT 09876540152</p>
                </div>
              </div>
              <div className="text-right space-y-1 text-[12px]">
                <p className="text-[18px] font-semibold text-[#111111]">{invoice.invoiceNumber}</p>
                <p className="text-[#6B6B6B]">Data emissione: <strong className="text-[#111111]">{invoice.issueDate}</strong></p>
                <p className="text-[#6B6B6B]">Scadenza ({invoice.paymentTerms}): <strong className="text-[#111111]">{invoice.dueDate}</strong></p>
                <p className="text-[#6B6B6B]">Valuta: <strong className="text-[#111111]">{invoice.currency}</strong></p>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-6 text-[12.5px]">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#8A8A8A] mb-1">Intestata a / Bill To</p>
                <p className="text-[15px] font-semibold text-[#111111]">{invoice.client}</p>
                <p className="text-[#6B6B6B] mt-0.5">{invoice.clientAddress}</p>
                <p className="text-[#6B6B6B] mt-0.5">P.IVA / VAT: {invoice.clientVat}</p>
                {hasDistinctBrand && (
                  <p className="text-[#111111] font-medium mt-2">
                    Rif. Brand / Referente:{' '}
                    <span className="font-semibold">{brandRefLabel}</span>
                  </p>
                )}
                {projectRefLabel && (
                  <p className={`text-[#111111] font-medium ${hasDistinctBrand ? 'mt-0.5' : 'mt-2'}`}>
                    {linkedProjectTitles.length === 1 ? 'Rif. Progetto:' : 'Rif. Progetti:'}{' '}
                    <span className="font-semibold">{projectRefLabel}</span>
                  </p>
                )}
              </div>
              <div className="sm:text-right">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#8A8A8A] mb-1">Coordinate Bancarie</p>
                <p className="font-semibold text-[#111111]">{bankAccount?.bankName ?? 'Intesa Sanpaolo S.p.A.'}</p>
                <p className="text-[#6B6B6B] font-mono text-[11.5px] mt-0.5">{bankAccount?.iban ?? 'IT60 X030 6909 6061 0000 0123 456'}</p>
                <p className="text-[#6B6B6B] text-[11.5px]">BIC/SWIFT: {bankAccount?.bic ?? 'BCITITMM'}</p>
              </div>
            </div>

            {(projectRefLabel || hasDistinctBrand) && (
              <div className="rounded-lg bg-[#F8F8F7] border border-[#E5E5E5] px-4 py-2.5 text-[12px] text-[#525252] print:bg-neutral-50">
                <strong className="text-[#111111]">Causale:</strong> Prestazioni professionali, onorari ed eventuali rimborsi spese relativi{' '}
                {projectRefLabel ? (
                  <>
                    {linkedProjectTitles.length === 1 ? 'al progetto' : 'ai progetti'}{' '}
                    <strong className="text-[#111111]">{projectRefLabel}</strong>
                  </>
                ) : null}
                {hasDistinctBrand ? (
                  <>
                    {projectRefLabel ? ' — ' : ''}Brand: <strong className="text-[#111111]">{brandRefLabel}</strong>
                  </>
                ) : null}
                .
              </div>
            )}

            <div className="space-y-6">
              {/* Section 1: Onorari & Agency Fee */}
              <div>
                <div className="flex items-center justify-between pb-2 border-b border-[#111111]">
                  <p className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#111111]">
                    1. Onorari &amp; Agency Fee
                  </p>
                  <p className="text-[11px] font-semibold text-[#111111] tabular-nums">
                    Subtotale: {formatMoney(sectionTotals.feesTotal, invoice.currency)}
                  </p>
                </div>
                <table className="w-full text-left border-collapse">
                  <tbody className="divide-y divide-[#EFEFED] text-[13px]">
                    {feeLines.length === 0 ? (
                      <tr>
                        <td className="py-3 text-[12px] text-[#8A8A8A]" colSpan={2}>Nessun onorario o agency fee in questa fattura.</td>
                      </tr>
                    ) : (
                      feeLines.map((line) => {
                        const isFee = getInvoiceLineSection(line) === 'agency_fee';
                        const isWorkDayUsages = !isFee && line.category === 'work_day_usages';
                        const isBuyout = !isFee && line.category === 'buyout';
                        return (
                          <tr key={line.id}>
                            <td className="py-3 pr-4 text-[#111111]">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span>{line.description}</span>
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-semibold border ${
                                    isFee
                                      ? 'bg-neutral-100 text-neutral-700 border-neutral-300'
                                      : isWorkDayUsages
                                        ? 'bg-indigo-50 text-indigo-800 border-indigo-200 uppercase tracking-wide'
                                        : isBuyout
                                          ? 'bg-violet-50 text-violet-800 border-violet-200'
                                          : 'bg-[#111111] text-white border-[#111111]'
                                  }`}
                                >
                                  {isFee
                                    ? 'Agency Fee'
                                    : isWorkDayUsages
                                      ? 'WORK DAY + USAGES'
                                      : isBuyout
                                        ? 'Usage / Buyout'
                                        : 'Onorario'}
                                </span>
                              </div>
                            </td>
                            <td className="py-3 px-2 text-right font-medium text-[#111111] tabular-nums w-32">
                              {formatMoney(line.amount, invoice.currency)}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Section 2: Rimborsi Spese Documentate */}
              {expenseLines.length > 0 && (
                <div>
                  <div className="flex items-center justify-between pb-2 border-b border-[#E5E5E5]">
                    <p className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#6B6B6B]">
                      2. Rimborsi Spese Documentate (Treni / Taxi / Viaggi)
                    </p>
                    <p className="text-[11px] font-semibold text-[#6B6B6B] tabular-nums">
                      Subtotale: {formatMoney(sectionTotals.expenses, invoice.currency)}
                    </p>
                  </div>
                  <table className="w-full text-left border-collapse">
                    <tbody className="divide-y divide-[#EFEFED] text-[13px]">
                      {expenseLines.map((line) => (
                        <tr key={line.id}>
                          <td className="py-3 pr-4 text-[#111111]">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span>{line.description}</span>
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold border bg-[#F8F8F7] text-[#6B6B6B] border-[#E5E5E5]">
                                Pass-Through
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-2 text-right font-medium text-[#111111] tabular-nums w-32">
                            {formatMoney(line.amount, invoice.currency)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-end justify-between gap-6 pt-4 border-t border-[#111111]">
              <div className="max-w-md text-[11.5px] text-[#6B6B6B] space-y-1">
                {invoice.notes && <p>{invoice.notes}</p>}
                {invoice.groupAgencyFees && (
                  <p className="text-[#8A8A8A]">Le commissioni di agenzia sono raggruppate in un&apos;unica voce riepilogativa.</p>
                )}
              </div>
              <div className="w-72 space-y-1.5 text-[12.5px]">
                <div className="flex justify-between text-[#6B6B6B]">
                  <span>Onorari &amp; Agency Fee</span>
                  <span className="tabular-nums text-[#111111] font-medium">
                    {formatMoney(sectionTotals.feesTotal, invoice.currency)}
                  </span>
                </div>
                <div className="flex justify-between text-[#6B6B6B]">
                  <span>Rimborsi Spese Documentate</span>
                  <span className="tabular-nums text-[#111111] font-medium">
                    {formatMoney(sectionTotals.expenses, invoice.currency)}
                  </span>
                </div>
                <div className="flex justify-between text-[#6B6B6B] pt-1 border-t border-[#E5E5E5]">
                  <span>Imponibile</span>
                  <span className="tabular-nums text-[#111111] font-medium">
                    {formatMoney(invoice.subtotal, invoice.currency)}
                  </span>
                </div>
                <div className="flex justify-between text-[#6B6B6B]">
                  <span>IVA ({invoice.vatPct}%)</span>
                  <span className="tabular-nums text-[#111111] font-medium">
                    {formatMoney(invoice.vatAmount, invoice.currency)}
                  </span>
                </div>
                <div className="flex justify-between text-[17px] font-semibold text-[#111111] pt-2 border-t border-[#E5E5E5]">
                  <span>Totale</span>
                  <span className="tabular-nums">{formatMoney(invoice.total, invoice.currency)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

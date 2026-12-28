import { useMemo, useState } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import type { BookingEvent, BookingProject } from '../../lib/bookingTypes';
import { formatMoney, type AccountingTransaction, type Invoice } from '../../lib/accountingTypes';
import type { UsageRightsContract } from '../../lib/usageRightsTypes';
import type { CuratedPackage } from '../../lib/packageTypes';

interface Props {
  project: BookingProject;
  projectEvents: BookingEvent[];
  projectTransactions: AccountingTransaction[];
  linkedInvoices: Invoice[];
  linkedRights: UsageRightsContract[];
  linkedPackages: CuratedPackage[];
  todosCount?: number;
  onConfirm: (options: { deletePackages: boolean }) => void;
  onClose: () => void;
}

export default function DeleteProjectModal({
  project,
  projectEvents,
  projectTransactions,
  linkedInvoices,
  linkedRights,
  linkedPackages,
  todosCount = 0,
  onConfirm,
  onClose,
}: Props) {
  const [deletePackages, setDeletePackages] = useState(false);
  const [ackPaidInvoices, setAckPaidInvoices] = useState(false);

  const paidInvoices = useMemo(
    () => linkedInvoices.filter((inv) => inv.status === 'paid'),
    [linkedInvoices],
  );
  const unpaidInvoices = useMemo(
    () => linkedInvoices.filter((inv) => inv.status !== 'paid'),
    [linkedInvoices],
  );

  const hasPaidInvoices = paidInvoices.length > 0;
  const canConfirm = !hasPaidInvoices || ackPaidInvoices;

  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-project-title"
        className="relative w-full max-w-lg max-h-[90vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="flex items-start justify-between gap-3 px-6 py-4 border-b border-[#E5E5E5] shrink-0">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-red-50 border border-red-200 flex items-center justify-center shrink-0">
              <Trash2 className="w-4 h-4 text-red-600" />
            </div>
            <div>
              <h3 id="delete-project-title" className="text-[15px] font-semibold text-[#111111]">
                Elimina Progetto
              </h3>
              <p className="text-[11.5px] text-[#8A8A8A]">
                {project.client} — {project.title}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md hover:bg-[#F8F8F7]"
            aria-label="Chiudi"
          >
            <X className="w-4 h-4 text-[#6B6B6B]" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4 text-[12.5px]">
          <p className="text-[#111111] leading-relaxed">
            Sei sicuro di voler eliminare definitivamente il progetto{' '}
            <strong>&apos;{project.title}&apos;</strong>? Verranno rimossi anche tutti gli eventi a
            calendario, le opzioni e le transazioni collegate.
          </p>

          {/* Cascade Impact Summary */}
          <div className="rounded-xl border border-[#E5E5E5] bg-[#FAFAF9] p-3.5 space-y-1.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#8A8A8A] mb-1">
              Riepilogo eliminazione a cascata
            </p>
            <div className="flex justify-between">
              <span className="text-[#6B6B6B]">Eventi / opzioni a calendario</span>
              <span className="font-semibold text-[#111111] tabular-nums">{projectEvents.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6B6B6B]">Transazioni contabili (Fees &amp; Expenses)</span>
              <span className="font-semibold text-[#111111] tabular-nums">{projectTransactions.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6B6B6B]">Contratti Usage Rights</span>
              <span className="font-semibold text-[#111111] tabular-nums">{linkedRights.length}</span>
            </div>
            {todosCount > 0 && (
              <div className="flex justify-between">
                <span className="text-[#6B6B6B]">Checklist / To-Do progetto</span>
                <span className="font-semibold text-[#111111] tabular-nums">{todosCount}</span>
              </div>
            )}
          </div>

          {/* Paid invoices warning */}
          {hasPaidInvoices && (
            <div className="rounded-xl border border-red-200 bg-red-50/70 p-3.5 space-y-2">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-[12px] font-semibold text-red-800">
                    Attenzione: {paidInvoices.length}{' '}
                    {paidInvoices.length === 1 ? 'fattura già pagata collegata' : 'fatture già pagate collegate'}
                  </p>
                  <p className="text-[11.5px] text-red-700 leading-snug">
                    Per integrità fiscale le fatture già pagate non verranno cancellate: resteranno
                    in archivio in <strong>Accounting → Invoices</strong> scollegate dal progetto.
                  </p>
                </div>
              </div>
              <ul className="pl-6 space-y-0.5 text-[11.5px] text-red-900">
                {paidInvoices.map((inv) => (
                  <li key={inv.id} className="tabular-nums">
                    <strong>{inv.invoiceNumber}</strong> — {formatMoney(inv.total, inv.currency)}
                    {inv.paidDate ? ` (pagata il ${inv.paidDate})` : ''}
                  </li>
                ))}
              </ul>
              <label className="flex items-start gap-2 pt-2 border-t border-red-200/80 cursor-pointer text-[11.5px] text-red-900">
                <input
                  type="checkbox"
                  checked={ackPaidInvoices}
                  onChange={(e) => setAckPaidInvoices(e.target.checked)}
                  className="mt-0.5 accent-red-600 shrink-0"
                />
                <span>
                  Ho compreso: mantieni in archivio le fatture già pagate (scollegate dal progetto)
                  ed elimina definitivamente il progetto.
                </span>
              </label>
            </div>
          )}

          {/* Unpaid / Draft invoices notice */}
          {unpaidInvoices.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-[11.5px] text-amber-900 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <strong>
                  {unpaidInvoices.length}{' '}
                  {unpaidInvoices.length === 1 ? 'fattura non pagata / bozza' : 'fatture non pagate / bozze'}
                </strong>{' '}
                resteranno in <strong>Accounting → Invoices</strong> scollegate dal progetto (
                {unpaidInvoices.map((inv) => inv.invoiceNumber).join(', ')}).
              </div>
            </div>
          )}

          {/* Linked Smart Packages handling */}
          {linkedPackages.length > 0 && (
            <div className="rounded-xl border border-[#E5E5E5] bg-white p-3.5 space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8A8A]">
                Smart Packages collegati ({linkedPackages.length})
              </p>
              <label className="flex items-start gap-2 cursor-pointer text-[12px] text-[#111111]">
                <input
                  type="radio"
                  name="pkgAction"
                  checked={!deletePackages}
                  onChange={() => setDeletePackages(false)}
                  className="mt-0.5 accent-[#111111]"
                />
                <span>
                  <strong>Scollega (consigliato):</strong> mantieni{' '}
                  {linkedPackages.length === 1 ? 'il package' : 'i package'} nel modulo{' '}
                  <em>Packages</em> senza il collegamento al progetto.
                </span>
              </label>
              <label className="flex items-start gap-2 cursor-pointer text-[12px] text-[#111111]">
                <input
                  type="radio"
                  name="pkgAction"
                  checked={deletePackages}
                  onChange={() => setDeletePackages(true)}
                  className="mt-0.5 accent-red-600"
                />
                <span>
                  <strong>Elimina anche i package:</strong> rimuovi definitivamente{' '}
                  {linkedPackages.map((p) => p.title).join(', ')}.
                </span>
              </label>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-[#E5E5E5] bg-white flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-[#E5E5E5] text-[12.5px] font-medium text-[#6B6B6B] hover:text-[#111111] hover:bg-[#F8F8F7] transition-colors"
          >
            Annulla
          </button>
          <button
            type="button"
            disabled={!canConfirm}
            onClick={() => {
              onConfirm({ deletePackages });
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 text-white text-[12.5px] font-semibold hover:bg-red-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Trash2 className="w-3.5 h-3.5" /> Elimina Progetto
          </button>
        </div>
      </div>
    </div>
  );
}

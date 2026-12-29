import { useMemo, useState } from 'react';
import { AlertTriangle, Calendar, Receipt, Trash2, X } from 'lucide-react';
import type { Model } from '../../lib/types';
import type { BookingEvent, BookingProject } from '../../lib/bookingTypes';
import { formatMoney, type AccountingTransaction } from '../../lib/accountingTypes';

interface Props {
  project: BookingProject;
  model: Model;
  projectEvents: BookingEvent[];
  projectTransactions: AccountingTransaction[];
  onConfirm: (options: { deleteUninvoicedTxIds: string[] }) => void;
  onClose: () => void;
}

export default function RemoveModelFromProjectModal({
  project,
  model,
  projectEvents,
  projectTransactions,
  onConfirm,
  onClose,
}: Props) {
  const [alsoDeleteUninvoiced, setAlsoDeleteUninvoiced] = useState(false);

  const affectedEvents = useMemo(
    () => projectEvents.filter((e) => e.assignments.some((a) => a.modelId === model.id)),
    [projectEvents, model.id],
  );

  const modelTxs = useMemo(
    () => projectTransactions.filter((t) => t.modelId === model.id),
    [projectTransactions, model.id],
  );

  const uninvoicedTxs = useMemo(
    () => modelTxs.filter((t) => !t.invoiced),
    [modelTxs],
  );

  const invoicedTxsCount = modelTxs.length - uninvoicedTxs.length;
  const totalTxAmount = useMemo(
    () => modelTxs.reduce((sum, t) => sum + t.amount, 0),
    [modelTxs],
  );

  const handleConfirm = () => {
    onConfirm({
      deleteUninvoicedTxIds: alsoDeleteUninvoiced
        ? uninvoicedTxs.map((t) => t.id)
        : [],
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-[1px]" onClick={onClose} />
      <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-[#E5E5E5] overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E5E5E5] flex items-start justify-between gap-3 bg-[#FAFAF9]">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={model.cover}
              alt={model.name}
              className="w-10 h-12 rounded-lg object-cover shrink-0 border border-[#E5E5E5]"
            />
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-red-600">
                Rimuovi dal Progetto
              </p>
              <h3 className="text-[15px] font-semibold text-[#111111] whitespace-normal break-words leading-snug">
                {model.name}
              </h3>
              <p className="text-[11.5px] text-[#6B6B6B] whitespace-normal break-words leading-snug">
                {project.client} — {project.title}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[#E5E5E5]/60 text-[#6B6B6B]"
            aria-label="Chiudi"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-4 space-y-3.5 text-[12.5px]">
          <p className="text-[#4A4A4A] leading-relaxed">
            Vuoi rimuovere <strong className="text-[#111111]">{model.name}</strong> dal roster di
            questo progetto? L&apos;operazione è immediata.
          </p>

          {/* Calendar Events Warning */}
          {affectedEvents.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 space-y-1.5">
              <p className="flex items-center gap-1.5 text-[12px] font-semibold text-amber-900">
                <Calendar className="w-3.5 h-3.5 shrink-0" />
                {affectedEvents.length}{' '}
                {affectedEvents.length === 1 ? 'evento in calendario' : 'eventi in calendario'}
              </p>
              <p className="text-[11.5px] text-amber-800 leading-snug">
                I suoi blocchi verranno rimossi automaticamente dal Booking Calendar per:
              </p>
              <ul className="text-[11px] text-amber-900/90 space-y-0.5 pl-4 list-disc max-h-24 overflow-y-auto">
                {affectedEvents.map((evt) => (
                  <li key={evt.id}>
                    <span className="font-semibold">{evt.title}</span> ({evt.startDate}
                    {evt.endDate !== evt.startDate ? ` → ${evt.endDate}` : ''})
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Fees & Expenses Warning */}
          {modelTxs.length > 0 && (
            <div className="rounded-xl border border-red-200 bg-red-50/60 p-3 space-y-2">
              <p className="flex items-center gap-1.5 text-[12px] font-semibold text-red-900">
                <Receipt className="w-3.5 h-3.5 shrink-0" />
                {modelTxs.length}{' '}
                {modelTxs.length === 1 ? 'movimento' : 'movimenti'} in Fees &amp; Expenses (
                {formatMoney(totalTxAmount)})
              </p>
              <p className="text-[11.5px] text-red-800 leading-snug">
                {invoicedTxsCount > 0
                  ? `${invoicedTxsCount} risultano già fatturati e resteranno sempre conservati per integrità contabile.`
                  : 'Per sicurezza i movimenti contabili resteranno conservati in Fees & Expenses.'}
              </p>

              {uninvoicedTxs.length > 0 && (
                <label className="flex items-start gap-2 pt-1 cursor-pointer text-[11.5px] text-red-900">
                  <input
                    type="checkbox"
                    checked={alsoDeleteUninvoiced}
                    onChange={(e) => setAlsoDeleteUninvoiced(e.target.checked)}
                    className="mt-0.5 accent-red-600 shrink-0"
                  />
                  <span>
                    Elimina anche {uninvoicedTxs.length}{' '}
                    {uninvoicedTxs.length === 1
                      ? 'movimento non fatturato'
                      : 'movimenti non fatturati'}
                  </span>
                </label>
              )}
            </div>
          )}

          {affectedEvents.length === 0 && modelTxs.length === 0 && (
            <div className="rounded-xl border border-[#E5E5E5] bg-[#FAFAF9] p-3 flex items-center gap-2 text-[11.5px] text-[#6B6B6B]">
              <AlertTriangle className="w-3.5 h-3.5 text-[#8A8A8A] shrink-0" />
              Nessun evento in calendario o movimento contabile collegato a questa modella.
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[#E5E5E5] bg-[#FAFAF9] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-[#E5E5E5] bg-white text-[12.5px] font-semibold text-[#6B6B6B] hover:text-[#111111]"
          >
            Annulla
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 text-white text-[12.5px] font-semibold hover:bg-red-700 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" /> Rimuovi dal Progetto
          </button>
        </div>
      </div>
    </div>
  );
}

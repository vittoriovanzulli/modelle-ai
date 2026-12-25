import { useMemo, useState } from 'react';
import {
  Check, CheckCircle2, CreditCard, Plus, Printer, X,
} from 'lucide-react';
import type { AgencySettings, Model } from '../../lib/types';
import {
  formatMoney,
  getTransactionModelNet,
  isExpenseCategory,
  round2,
  TRANSACTION_CATEGORY_BADGES,
  TRANSACTION_CATEGORY_LABELS,
  type AccountingTransaction,
  type ModelPayment,
} from '../../lib/accountingTypes';
import { ACCOUNTING_TODAY } from '../../lib/accountingSeed';

interface Props {
  model: Model;
  transactions: AccountingTransaction[];
  payments: ModelPayment[];
  settings: AgencySettings;
  onCreatePayment: (payment: ModelPayment) => void;
  onToggleClientPaid: (txId: string) => void;
  onAddFeeExpense?: () => void;
  onToast: (msg: string) => void;
}

export default function ModelStatementView({
  model,
  transactions,
  payments,
  settings,
  onCreatePayment,
  onToggleClientPaid,
  onAddFeeExpense,
  onToast,
}: Props) {
  const [printOpen, setPrintOpen] = useState(false);
  const [showTaxes, setShowTaxes] = useState(true);
  const [showBalances, setShowBalances] = useState(true);
  const [payOpen, setPayOpen] = useState(false);
  const [payMethod, setPayMethod] = useState<ModelPayment['method']>('SEPA');
  const [payDate, setPayDate] = useState(ACCOUNTING_TODAY);
  const [payRef, setPayRef] = useState(`SEPA-MN-${Date.now().toString().slice(-4)}`);
  const [payNotes, setPayNotes] = useState('');

  // Relevant model entries: Tipo A (work_day/buyout) + Tipo B expenses paid by the model (reimbursable)
  const modelTxs = useMemo(
    () =>
      transactions
        .filter((t) => {
          if (t.modelId !== model.id) return false;
          if (t.category === 'agency_fee') return false;
          if (isExpenseCategory(t.category)) return (t.paidBy ?? 'agency') === 'model';
          return true;
        })
        .sort((a, b) => b.date.localeCompare(a.date)),
    [transactions, model.id],
  );

  const payableTxs = useMemo(
    () => modelTxs.filter((t) => t.clientPaid && !t.modelPaid && getTransactionModelNet(t) > 0),
    [modelTxs],
  );

  const [selectedPayIds, setSelectedPayIds] = useState<string[]>([]);

  const kpis = useMemo(() => {
    const grossTotal = round2(
      modelTxs.filter((t) => !isExpenseCategory(t.category)).reduce((s, t) => s + t.amount, 0),
    );
    const retentionTotal = round2(
      modelTxs.filter((t) => !isExpenseCategory(t.category)).reduce((s, t) => s + t.agencyCommissionAmount, 0),
    );
    const reimbursementsTotal = round2(
      modelTxs.filter((t) => isExpenseCategory(t.category)).reduce((s, t) => s + t.amount, 0),
    );
    const availableBalance = round2(payableTxs.reduce((s, t) => s + getTransactionModelNet(t), 0));
    const billedPaid = round2(modelTxs.filter((t) => t.modelPaid).reduce((s, t) => s + getTransactionModelNet(t), 0));
    const pendingUnpaid = round2(modelTxs.filter((t) => !t.clientPaid).reduce((s, t) => s + getTransactionModelNet(t), 0));
    return { grossTotal, retentionTotal, reimbursementsTotal, availableBalance, billedPaid, pendingUnpaid };
  }, [modelTxs, payableTxs]);

  const modelPayments = useMemo(
    () => payments.filter((p) => p.modelId === model.id).sort((a, b) => b.date.localeCompare(a.date)),
    [payments, model.id],
  );

  const openPaymentModal = () => {
    setSelectedPayIds(payableTxs.map((t) => t.id));
    setPayRef(`SEPA-MN-${Date.now().toString().slice(-4)}`);
    setPayOpen(true);
  };

  const selectedPayTotal = round2(
    payableTxs
      .filter((t) => selectedPayIds.includes(t.id))
      .reduce((s, t) => s + getTransactionModelNet(t), 0),
  );

  const handleConfirmPayment = () => {
    if (selectedPayIds.length === 0 || selectedPayTotal <= 0) return;
    const payment: ModelPayment = {
      id: `mp-${Date.now()}`,
      modelId: model.id,
      date: payDate,
      amount: selectedPayTotal,
      method: payMethod,
      reference: payRef.trim() || `PAY-${Date.now().toString().slice(-4)}`,
      transactionIds: selectedPayIds,
      notes: payNotes.trim() || undefined,
    };
    onCreatePayment(payment);
    setPayOpen(false);
    setPayNotes('');
    onToast(`Pagamento di ${formatMoney(selectedPayTotal)} registrato per ${model.name}`);
  };

  return (
    <div className="space-y-5">
      {/* Model Statement Header */}
      <div className="rounded-xl border border-[#E5E5E5] bg-white p-5 flex flex-wrap items-center gap-4">
        <img
          src={model.cover}
          alt={model.name}
          className="w-14 h-[74px] rounded-lg object-cover border border-[#E5E5E5] shrink-0"
        />
        <div className="min-w-0 flex-1">
          <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#8A8A8A]">Estratto Conto Talento</p>
          <h2 className="text-[20px] font-semibold text-[#111111] tracking-tight">{model.name}</h2>
          <p className="text-[12px] text-[#6B6B6B]">
            {model.division} · Booker: {model.booker} · Mother Agency: {model.motherAgency}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {onAddFeeExpense && (
            <button
              onClick={onAddFeeExpense}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E5E5E5] bg-white text-[12px] font-semibold text-[#111111] hover:border-[#111111]"
            >
              <Plus className="w-3.5 h-3.5" /> Add Fee / Expense
            </button>
          )}
          <button
            onClick={() => setPrintOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E5E5E5] bg-white text-[12px] font-semibold text-[#111111] hover:bg-[#F8F8F7]"
          >
            <Printer className="w-3.5 h-3.5" /> Print Statement
          </button>
          <button
            onClick={openPaymentModal}
            disabled={payableTxs.length === 0}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A] disabled:opacity-40"
          >
            <CreditCard className="w-3.5 h-3.5" /> Create Model Payment
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-[#111111] bg-[#111111] text-white p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-white/60">Netto da Pagare (Disp.)</p>
          <p className="text-[22px] font-semibold mt-1 tabular-nums">{formatMoney(kpis.availableBalance)}</p>
          <p className="text-[10.5px] text-white/70 mt-1">{payableTxs.length} voci incassate pronte</p>
        </div>
        <div className="rounded-xl border border-[#E5E5E5] bg-white p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#8A8A8A]">Compensi Lordi</p>
          <p className="text-[22px] font-semibold text-[#111111] mt-1 tabular-nums">{formatMoney(kpis.grossTotal)}</p>
          <p className="text-[10.5px] text-[#8A8A8A] mt-1 tabular-nums">Trattenuta Ag.: -{formatMoney(kpis.retentionTotal)}</p>
        </div>
        <div className="rounded-xl border border-[#E5E5E5] bg-white p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#8A8A8A]">Rimborsi Spese</p>
          <p className="text-[22px] font-semibold text-emerald-700 mt-1 tabular-nums">{formatMoney(kpis.reimbursementsTotal)}</p>
          <p className="text-[10.5px] text-[#8A8A8A] mt-1">Spese anticipate dalla modella</p>
        </div>
        <div className="rounded-xl border border-[#E5E5E5] bg-white p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#8A8A8A]">Già Pagato / In Attesa</p>
          <p className="text-[17px] font-semibold text-emerald-700 mt-1 tabular-nums">{formatMoney(kpis.billedPaid)}</p>
          <p className="text-[10.5px] text-[#8A8A8A] mt-0.5 tabular-nums">In attesa cliente: {formatMoney(kpis.pendingUnpaid)}</p>
        </div>
      </div>

      {/* Movements Table */}
      <div className="rounded-xl border border-[#E5E5E5] bg-white overflow-hidden">
        <div className="px-5 py-3 border-b border-[#E5E5E5] bg-[#FAFAF9] flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#8A8A8A]">
            Movimenti Talento ({modelTxs.length})
          </p>
          <span className="text-[11px] text-[#8A8A8A]">
            Include solo compensi lavoro e spese anticipate direttamente dalla modella.
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[12px]">
            <thead>
              <tr className="border-b border-[#E5E5E5] text-[10px] font-bold uppercase tracking-wider text-[#8A8A8A]">
                <th className="px-4 py-2.5">Data</th>
                <th className="px-4 py-2.5">Cliente &amp; Voce</th>
                <th className="px-3 py-2.5 text-center">Incassato</th>
                <th className="px-3 py-2.5 text-right">Compenso Lordo</th>
                <th className="px-3 py-2.5 text-right">Trattenuta Ag.</th>
                <th className="px-3 py-2.5 text-right">Rimborso Spese</th>
                <th className="px-4 py-2.5 text-right">Netto Modella</th>
                <th className="px-4 py-2.5 text-center">Stato</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEFED]">
              {modelTxs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-[#8A8A8A]">
                    Nessun movimento contabile registrato per {model.name}.
                  </td>
                </tr>
              ) : (
                modelTxs.map((tx) => {
                  const isExp = isExpenseCategory(tx.category);
                  const netVal = getTransactionModelNet(tx);
                  return (
                    <tr key={tx.id} className="hover:bg-[#FAFAF9]">
                      <td className="px-4 py-3 text-[#6B6B6B] tabular-nums whitespace-nowrap">{tx.date}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-[#111111]">{tx.client}</span>
                          <span className={`px-1.5 py-0.5 rounded text-[9.5px] font-semibold border ${TRANSACTION_CATEGORY_BADGES[tx.category]}`}>
                            {TRANSACTION_CATEGORY_LABELS[tx.category]}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#8A8A8A] mt-0.5">{tx.description}</p>
                      </td>
                      <td className="px-3 py-3 text-center">
                        <button
                          onClick={() => onToggleClientPaid(tx.id)}
                          aria-label="Toggle incasso cliente"
                          className={`w-5 h-5 rounded border inline-flex items-center justify-center transition-colors ${
                            tx.clientPaid
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'border-[#D4D4D4] text-transparent hover:border-[#111111]'
                          }`}
                        >
                          <Check className="w-3 h-3" />
                        </button>
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-[#111111] whitespace-nowrap">
                        {isExp ? '—' : formatMoney(tx.amount)}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-[#8A8A8A] whitespace-nowrap">
                        {!isExp && tx.agencyCommissionAmount > 0 ? (
                          <span>
                            -{formatMoney(tx.agencyCommissionAmount)}
                            <span className="block text-[9.5px]">(-{tx.agencyCommissionPct}%)</span>
                          </span>
                        ) : '—'}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-emerald-700 whitespace-nowrap">
                        {isExp ? `+${formatMoney(tx.amount)}` : '—'}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-semibold text-[#111111] whitespace-nowrap">
                        {formatMoney(netVal)}
                      </td>
                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        {tx.modelPaid ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3" /> Pagata
                          </span>
                        ) : tx.clientPaid ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-50 text-sky-800 border border-sky-200">
                            Disponibile
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-neutral-100 text-neutral-600 border border-neutral-200">
                            In attesa
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Payment History */}
      {modelPayments.length > 0 && (
        <div className="rounded-xl border border-[#E5E5E5] bg-white p-4 space-y-2">
          <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#8A8A8A]">
            Storico Pagamenti Modella
          </p>
          <div className="divide-y divide-[#EFEFED]">
            {modelPayments.map((p) => (
              <div key={p.id} className="py-2 flex flex-wrap items-center gap-3 text-[12px]">
                <span className="text-[#8A8A8A] tabular-nums">{p.date}</span>
                <span className="font-semibold text-[#111111]">{p.reference}</span>
                <span className="px-2 py-0.5 rounded bg-[#F8F8F7] border border-[#E5E5E5] text-[10px] font-semibold text-[#6B6B6B]">
                  {p.method}
                </span>
                {p.notes && <span className="text-[#8A8A8A] text-[11px]">{p.notes}</span>}
                <span className="ml-auto font-semibold text-emerald-700 tabular-nums">{formatMoney(p.amount)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Print Statement Modal */}
      {printOpen && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/55 print:hidden" onClick={() => setPrintOpen(false)} />
          <div className="relative w-full max-w-3xl max-h-[90vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden print:shadow-none print:max-h-none">
            <div className="px-6 py-3 border-b border-[#E5E5E5] bg-[#FAFAF9] flex flex-wrap items-center gap-3 print:hidden">
              <span className="text-[13px] font-semibold text-[#111111]">Anteprima Estratto Conto</span>
              <label className="flex items-center gap-1.5 text-[11.5px] text-[#6B6B6B] ml-2 cursor-pointer">
                <input type="checkbox" checked={showTaxes} onChange={(e) => setShowTaxes(e.target.checked)} className="accent-[#111111]" />
                Mostra commissioni/tasse
              </label>
              <label className="flex items-center gap-1.5 text-[11.5px] text-[#6B6B6B] cursor-pointer">
                <input type="checkbox" checked={showBalances} onChange={(e) => setShowBalances(e.target.checked)} className="accent-[#111111]" />
                Mostra saldi
              </label>
              <div className="ml-auto flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111111] text-white text-[11.5px] font-semibold"
                >
                  <Printer className="w-3.5 h-3.5" /> Stampa / PDF
                </button>
                <button onClick={() => setPrintOpen(false)} className="p-1.5 rounded-md hover:bg-[#E5E5E5]/60">
                  <X className="w-4 h-4 text-[#6B6B6B]" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-8 space-y-6 bg-white">
              <div className="flex justify-between items-start border-b border-[#111111] pb-4">
                <div className="flex items-start gap-3.5">
                  {settings.logoUrl && (
                    <img
                      src={settings.logoUrl}
                      alt={settings.name}
                      className="h-11 max-w-[130px] object-contain shrink-0"
                    />
                  )}
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8A8A8A]">Model Statement</p>
                    <h3 className="text-[22px] font-semibold text-[#111111]">{settings.name}</h3>
                    <p className="text-[12px] text-[#6B6B6B]">Talento: <strong className="text-[#111111]">{model.name}</strong></p>
                  </div>
                </div>
                <div className="text-right text-[11.5px] text-[#6B6B6B]">
                  <p>Emesso il {ACCOUNTING_TODAY}</p>
                  <p>{settings.city}</p>
                </div>
              </div>
              {showBalances && (
                <div className="grid grid-cols-3 gap-4 text-[12px] bg-[#FAFAF9] border border-[#E5E5E5] rounded-xl p-4">
                  <div>
                    <p className="text-[10px] uppercase text-[#8A8A8A] font-semibold">Saldo Disponibile</p>
                    <p className="text-[16px] font-semibold text-[#111111]">{formatMoney(kpis.availableBalance)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-[#8A8A8A] font-semibold">Già Pagato</p>
                    <p className="text-[16px] font-semibold text-emerald-700">{formatMoney(kpis.billedPaid)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-[#8A8A8A] font-semibold">In Attesa Cliente</p>
                    <p className="text-[16px] font-semibold text-[#111111]">{formatMoney(kpis.pendingUnpaid)}</p>
                  </div>
                </div>
              )}
              <table className="w-full text-left border-collapse text-[12px]">
                <thead>
                  <tr className="border-y border-[#E5E5E5] text-[10px] uppercase text-[#8A8A8A]">
                    <th className="py-2">Data</th>
                    <th className="py-2">Cliente / Descrizione</th>
                    <th className="py-2 text-right">Lordo</th>
                    {showTaxes && <th className="py-2 text-right">Trattenuta</th>}
                    <th className="py-2 text-right">Rimborso</th>
                    <th className="py-2 text-right">Netto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEFED]">
                  {modelTxs.map((tx) => {
                    const isExp = isExpenseCategory(tx.category);
                    return (
                      <tr key={tx.id}>
                        <td className="py-2.5 text-[#6B6B6B]">{tx.date}</td>
                        <td className="py-2.5 text-[#111111]">
                          <strong>{tx.client}</strong> — {tx.description}
                        </td>
                        <td className="py-2.5 text-right tabular-nums">{isExp ? '—' : formatMoney(tx.amount)}</td>
                        {showTaxes && (
                          <td className="py-2.5 text-right tabular-nums text-[#8A8A8A]">
                            {!isExp && tx.agencyCommissionAmount > 0 ? `-${formatMoney(tx.agencyCommissionAmount)}` : '—'}
                          </td>
                        )}
                        <td className="py-2.5 text-right tabular-nums text-emerald-700">
                          {isExp ? `+${formatMoney(tx.amount)}` : '—'}
                        </td>
                        <td className="py-2.5 text-right tabular-nums font-semibold">
                          {formatMoney(getTransactionModelNet(tx))}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Create Model Payment Modal */}
      {payOpen && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setPayOpen(false)} />
          <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
            <div className="flex items-center justify-between px-6 h-14 border-b border-[#E5E5E5] shrink-0">
              <div>
                <h3 className="text-[14px] font-semibold text-[#111111]">Create Model Payment</h3>
                <p className="text-[11px] text-[#8A8A8A]">Seleziona le voci incassate da liquidare a {model.name}.</p>
              </div>
              <button onClick={() => setPayOpen(false)} className="p-1.5 rounded-md hover:bg-[#F8F8F7]">
                <X className="w-4 h-4 text-[#6B6B6B]" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
              <div className="rounded-xl border border-[#E5E5E5] divide-y divide-[#E5E5E5] overflow-hidden">
                {payableTxs.map((tx) => {
                  const checked = selectedPayIds.includes(tx.id);
                  return (
                    <label key={tx.id} className="flex items-center gap-3 px-3.5 py-2.5 text-[12px] cursor-pointer hover:bg-[#FAFAF9]">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedPayIds((prev) =>
                            prev.includes(tx.id) ? prev.filter((x) => x !== tx.id) : [...prev, tx.id],
                          )
                        }
                        className="accent-[#111111]"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-[#111111] truncate">{tx.client} — {tx.description}</p>
                        <p className="text-[10.5px] text-[#8A8A8A]">{tx.date}</p>
                      </div>
                      <span className="font-semibold text-[#111111] tabular-nums">{formatMoney(getTransactionModelNet(tx))}</span>
                    </label>
                  );
                })}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-semibold uppercase text-[#8A8A8A] block mb-1">Data</label>
                  <input type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} className="w-full px-3 py-2 text-[12px] bg-[#F8F8F7] rounded-lg outline-none" />
                </div>
                <div>
                  <label className="text-[10px] font-semibold uppercase text-[#8A8A8A] block mb-1">Metodo</label>
                  <select value={payMethod} onChange={(e) => setPayMethod(e.target.value as ModelPayment['method'])} className="w-full px-3 py-2 text-[12px] bg-[#F8F8F7] rounded-lg outline-none">
                    <option value="SEPA">SEPA</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Wire">Wire</option>
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="text-[10px] font-semibold uppercase text-[#8A8A8A] block mb-1">Riferimento / CRO</label>
                  <input value={payRef} onChange={(e) => setPayRef(e.target.value)} className="w-full px-3 py-2 text-[12px] bg-[#F8F8F7] rounded-lg outline-none" />
                </div>
                <div className="col-span-2">
                  <label className="text-[10px] font-semibold uppercase text-[#8A8A8A] block mb-1">Note</label>
                  <input value={payNotes} onChange={(e) => setPayNotes(e.target.value)} placeholder="Opzionale…" className="w-full px-3 py-2 text-[12px] bg-[#F8F8F7] rounded-lg outline-none" />
                </div>
              </div>
            </div>
            <div className="px-6 py-4 border-t border-[#E5E5E5] flex items-center justify-between bg-[#FAFAF9] shrink-0">
              <div className="text-[12px]">
                Totale da pagare: <strong className="text-[16px] text-[#111111] ml-1 tabular-nums">{formatMoney(selectedPayTotal)}</strong>
              </div>
              <button
                onClick={handleConfirmPayment}
                disabled={selectedPayIds.length === 0}
                className="px-4 py-2 rounded-lg bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A] disabled:opacity-40"
              >
                Registra Pagamento
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

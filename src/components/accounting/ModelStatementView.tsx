import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar, Check, CheckCircle2, CreditCard, Pencil, Plus, Printer, RotateCcw, Trash2, X,
} from 'lucide-react';
import {
  formatAgencyContactLine,
  formatAgencyFullAddress,
  formatBoardDepartmentBadge,
  getAgencyLegalName,
  TAX_RESIDENCE_AREA_LABELS,
  type AgencySettings,
  type Model,
} from '../../lib/types';
import type { BookingProject } from '../../lib/bookingTypes';
import {
  computeModelFiscalSettlement,
  formatMoney,
  getTransactionCategoryBadge,
  getTransactionCategoryLabel,
  getTransactionClientAgencyFee,
  getTransactionModelNet,
  getExpenseAllocation,
  isExpenseCategory,
  round2,
  type AccountingTransaction,
  type ModelPayment,
} from '../../lib/accountingTypes';
import { ACCOUNTING_TODAY } from '../../lib/accountingSeed';

type PaymentStatusFilter = 'all' | 'client_paid' | 'awaiting_client' | 'model_paid' | 'model_unpaid';

const PAYMENT_STATUS_OPTIONS: { id: PaymentStatusFilter; label: string }[] = [
  { id: 'all', label: 'Tutti' },
  { id: 'client_paid', label: 'Incassati da Cliente' },
  { id: 'awaiting_client', label: 'In Attesa Incasso' },
  { id: 'model_paid', label: 'Già Pagati alla Modella' },
  { id: 'model_unpaid', label: 'Da Pagare alla Modella' },
];

const UNASSIGNED_PROJECT_KEY = '__unassigned__';

function toIsoDate(year: number, monthIndex: number, day: number): string {
  const dt = new Date(year, monthIndex, day);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function formatIsoToIt(iso: string): string {
  if (!iso) return '';
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function getPeriodPresets(refIso: string): { id: string; label: string; from: string; to: string }[] {
  const [yStr, mStr] = refIso.split('-');
  const year = Number(yStr) || 2026;
  const monthIdx = (Number(mStr) || 1) - 1;
  const qStartMonth = Math.floor(monthIdx / 3) * 3;
  return [
    {
      id: 'current_month',
      label: 'Mese Corrente',
      from: toIsoDate(year, monthIdx, 1),
      to: toIsoDate(year, monthIdx + 1, 0),
    },
    {
      id: 'prev_month',
      label: 'Mese Scorso',
      from: toIsoDate(year, monthIdx - 1, 1),
      to: toIsoDate(year, monthIdx, 0),
    },
    {
      id: 'quarter',
      label: 'Trimestre',
      from: toIsoDate(year, qStartMonth, 1),
      to: toIsoDate(year, qStartMonth + 3, 0),
    },
    {
      id: 'current_year',
      label: 'Anno Corrente',
      from: toIsoDate(year, 0, 1),
      to: toIsoDate(year, 11, 31),
    },
  ];
}

interface Props {
  model: Model;
  transactions: AccountingTransaction[];
  payments: ModelPayment[];
  projects?: BookingProject[];
  settings: AgencySettings;
  onCreatePayment: (payment: ModelPayment) => void;
  onToggleClientPaid: (txId: string) => void;
  onAddFeeExpense?: () => void;
  onUpdateTransaction?: (tx: AccountingTransaction) => void;
  onDeleteTransaction?: (txId: string) => void;
  onUpdatePayment?: (payment: ModelPayment) => void;
  onDeletePayment?: (paymentId: string) => void;
  onToast: (msg: string) => void;
}

export default function ModelStatementView({
  model,
  transactions,
  payments,
  projects = [],
  settings,
  onCreatePayment,
  onToggleClientPaid,
  onAddFeeExpense,
  onUpdateTransaction,
  onDeleteTransaction,
  onUpdatePayment,
  onDeletePayment,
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
  const [editingPay, setEditingPay] = useState<ModelPayment | null>(null);
  const [confirmDeleteTxId, setConfirmDeleteTxId] = useState<string | null>(null);
  const [confirmDeletePayId, setConfirmDeletePayId] = useState<string | null>(null);

  // Advanced statement filters
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [filterClient, setFilterClient] = useState('all');
  const [filterProject, setFilterProject] = useState('all');
  const [filterStatus, setFilterStatus] = useState<PaymentStatusFilter>('all');

  // Granular row selection for targeted print
  const [selectedPrintIds, setSelectedPrintIds] = useState<string[]>([]);
  const selectAllRef = useRef<HTMLInputElement | null>(null);

  const periodPresets = useMemo(() => getPeriodPresets(ACCOUNTING_TODAY), []);

  // Reset filters and selection when switching to another model
  useEffect(() => {
    setDateFrom('');
    setDateTo('');
    setFilterClient('all');
    setFilterProject('all');
    setFilterStatus('all');
    setSelectedPrintIds([]);
    setConfirmDeleteTxId(null);
    setConfirmDeletePayId(null);
    setEditingPay(null);
  }, [model.id]);

  const projectMap = useMemo(() => {
    const map = new Map<string, BookingProject>();
    for (const p of projects) map.set(p.id, p);
    return map;
  }, [projects]);

  const getTxProjectKey = (tx: AccountingTransaction): string =>
    tx.projectId && tx.projectId.trim() ? tx.projectId : UNASSIGNED_PROJECT_KEY;

  const getTxProjectLabel = (tx: AccountingTransaction): string => {
    const key = getTxProjectKey(tx);
    if (key === UNASSIGNED_PROJECT_KEY) return 'Senza progetto';
    return projectMap.get(key)?.title ?? key;
  };

  // Relevant model entries: Tipo A (work_day/buyout) + Tipo B expenses affecting the model
  // (reimbursements when model paid herself, OR deductions when agency paid & charged to model)
  const modelTxs = useMemo(
    () =>
      transactions
        .filter((t) => {
          if (t.modelId !== model.id) return false;
          if (t.category === 'agency_fee') return false;
          if (isExpenseCategory(t.category)) {
            const { paidBy, chargedTo } = getExpenseAllocation(t);
            return paidBy === 'model' || chargedTo === 'model';
          }
          return true;
        })
        .sort((a, b) => b.date.localeCompare(a.date)),
    [transactions, model.id],
  );

  // Clean up deleted transaction IDs from selectedPrintIds
  useEffect(() => {
    const validIds = new Set(modelTxs.map((t) => t.id));
    setSelectedPrintIds((prev) => {
      const next = prev.filter((id) => validIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [modelTxs]);

  // Available client options derived from this model's transactions
  const clientOptions = useMemo(() => {
    const clients = new Set<string>();
    for (const tx of modelTxs) {
      if (tx.client) clients.add(tx.client);
    }
    return Array.from(clients).sort((a, b) => a.localeCompare(b));
  }, [modelTxs]);

  // Available project options derived from this model's transactions (filtered by client when active)
  const projectOptions = useMemo(() => {
    const map = new Map<string, { id: string; label: string; client: string }>();
    for (const tx of modelTxs) {
      if (filterClient !== 'all' && tx.client !== filterClient) continue;
      const key = getTxProjectKey(tx);
      if (!map.has(key)) {
        map.set(key, {
          id: key,
          label: key === UNASSIGNED_PROJECT_KEY ? 'Senza progetto' : (projectMap.get(key)?.title ?? key),
          client: tx.client,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label));
  }, [modelTxs, filterClient, projectMap]);

  // Reset project filter if selected client leaves it unavailable
  useEffect(() => {
    if (filterProject === 'all') return;
    if (!projectOptions.some((p) => p.id === filterProject)) {
      setFilterProject('all');
    }
  }, [filterProject, projectOptions]);

  // Filtered movements list
  const filteredTxs = useMemo(
    () =>
      modelTxs.filter((tx) => {
        if (dateFrom && tx.date < dateFrom) return false;
        if (dateTo && tx.date > dateTo) return false;
        if (filterClient !== 'all' && tx.client !== filterClient) return false;
        if (filterProject !== 'all' && getTxProjectKey(tx) !== filterProject) return false;
        if (filterStatus === 'client_paid' && !tx.clientPaid) return false;
        if (filterStatus === 'awaiting_client' && tx.clientPaid) return false;
        if (filterStatus === 'model_paid' && !tx.modelPaid) return false;
        if (filterStatus === 'model_unpaid' && tx.modelPaid) return false;
        return true;
      }),
    [modelTxs, dateFrom, dateTo, filterClient, filterProject, filterStatus],
  );

  const hasActiveFilters =
    Boolean(dateFrom) || Boolean(dateTo) || filterClient !== 'all' || filterProject !== 'all' || filterStatus !== 'all';

  const resetFilters = () => {
    setDateFrom('');
    setDateTo('');
    setFilterClient('all');
    setFilterProject('all');
    setFilterStatus('all');
  };

  // Selection intersected with currently filtered rows
  const selectedIdSet = useMemo(() => new Set(selectedPrintIds), [selectedPrintIds]);

  const selectedFilteredTxs = useMemo(
    () => filteredTxs.filter((tx) => selectedIdSet.has(tx.id)),
    [filteredTxs, selectedIdSet],
  );

  const selectedFilteredNetTotal = useMemo(
    () => round2(selectedFilteredTxs.reduce((s, t) => s + getTransactionModelNet(t), 0)),
    [selectedFilteredTxs],
  );

  const allFilteredSelected = filteredTxs.length > 0 && selectedFilteredTxs.length === filteredTxs.length;
  const someFilteredSelected = selectedFilteredTxs.length > 0 && !allFilteredSelected;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someFilteredSelected;
    }
  }, [someFilteredSelected]);

  const toggleSelectRow = (txId: string) => {
    setSelectedPrintIds((prev) =>
      prev.includes(txId) ? prev.filter((id) => id !== txId) : [...prev, txId],
    );
  };

  const toggleSelectAllFiltered = () => {
    const filteredIds = filteredTxs.map((t) => t.id);
    if (filteredIds.length === 0) return;
    if (allFilteredSelected) {
      const removeSet = new Set(filteredIds);
      setSelectedPrintIds((prev) => prev.filter((id) => !removeSet.has(id)));
    } else {
      setSelectedPrintIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
    }
  };

  // Rows included in Print Statement preview: manual selection if any, otherwise all filtered rows
  const isManualPrintSelection = selectedFilteredTxs.length > 0;
  const printTxs = isManualPrintSelection ? selectedFilteredTxs : filteredTxs;

  const isTxImmediateForModel = (t: AccountingTransaction): boolean => {
    if (!isExpenseCategory(t.category)) return false;
    const { paidBy, chargedTo } = getExpenseAllocation(t);
    return chargedTo === 'model' || (paidBy === 'model' && chargedTo === 'agency');
  };

  const printTotals = useMemo(() => {
    const grossTotal = round2(
      printTxs.filter((t) => !isExpenseCategory(t.category)).reduce((s, t) => s + t.amount, 0),
    );
    const retentionTotal = round2(
      printTxs.filter((t) => !isExpenseCategory(t.category)).reduce((s, t) => s + t.agencyCommissionAmount, 0),
    );
    const reimbursementsTotal = round2(
      printTxs
        .filter((t) => isExpenseCategory(t.category) && getExpenseAllocation(t).paidBy === 'model')
        .reduce((s, t) => s + t.amount, 0),
    );
    const deductionsTotal = round2(
      printTxs
        .filter((t) => isExpenseCategory(t.category) && getExpenseAllocation(t).paidBy === 'agency' && getExpenseAllocation(t).chargedTo === 'model')
        .reduce((s, t) => s + t.amount, 0),
    );
    const netTotal = round2(printTxs.reduce((s, t) => s + getTransactionModelNet(t), 0));
    const availableBalance = round2(
      printTxs
        .filter((t) => (isTxImmediateForModel(t) || t.clientPaid) && !t.modelPaid)
        .reduce((s, t) => s + getTransactionModelNet(t), 0),
    );
    const billedPaid = round2(printTxs.filter((t) => t.modelPaid).reduce((s, t) => s + getTransactionModelNet(t), 0));
    const pendingUnpaid = round2(
      printTxs
        .filter((t) => !isTxImmediateForModel(t) && !t.clientPaid)
        .reduce((s, t) => s + getTransactionModelNet(t), 0),
    );
    return {
      grossTotal,
      retentionTotal,
      reimbursementsTotal,
      deductionsTotal,
      netTotal,
      availableBalance,
      billedPaid,
      pendingUnpaid,
    };
  }, [printTxs]);

  const printPeriodLabel = useMemo(() => {
    if (dateFrom && dateTo) {
      return `${formatIsoToIt(dateFrom)} - ${formatIsoToIt(dateTo)}`;
    }
    if (dateFrom) return `Dal ${formatIsoToIt(dateFrom)}`;
    if (dateTo) return `Fino al ${formatIsoToIt(dateTo)}`;
    if (printTxs.length > 0) {
      const dates = printTxs.map((t) => t.date).sort();
      const minD = dates[0];
      const maxD = dates[dates.length - 1];
      return minD === maxD ? formatIsoToIt(minD) : `${formatIsoToIt(minD)} - ${formatIsoToIt(maxD)}`;
    }
    return 'Nessun periodo selezionato';
  }, [dateFrom, dateTo, printTxs]);

  const printScopeMeta = useMemo(() => {
    const items: { label: string; value: string }[] = [];
    if (filterClient !== 'all') {
      items.push({ label: 'Cliente', value: filterClient });
    } else {
      const uniqueClients = Array.from(new Set(printTxs.map((t) => t.client).filter(Boolean)));
      if (uniqueClients.length === 1) items.push({ label: 'Cliente', value: uniqueClients[0] });
    }
    if (filterProject !== 'all') {
      const found = projectOptions.find((p) => p.id === filterProject);
      items.push({ label: 'Progetto', value: found?.label ?? filterProject });
    } else {
      const uniqueProjKeys = Array.from(new Set(printTxs.map((t) => getTxProjectKey(t))));
      if (uniqueProjKeys.length === 1 && uniqueProjKeys[0] !== UNASSIGNED_PROJECT_KEY) {
        items.push({
          label: 'Progetto',
          value: projectMap.get(uniqueProjKeys[0])?.title ?? uniqueProjKeys[0],
        });
      }
    }
    if (filterStatus !== 'all') {
      const statusLabel = PAYMENT_STATUS_OPTIONS.find((o) => o.id === filterStatus)?.label;
      if (statusLabel) items.push({ label: 'Stato', value: statusLabel });
    }
    return items;
  }, [filterClient, filterProject, filterStatus, printTxs, projectOptions, projectMap]);

  const payableTxs = useMemo(
    () => modelTxs.filter((t) => (isTxImmediateForModel(t) || t.clientPaid) && !t.modelPaid),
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
      modelTxs
        .filter((t) => isExpenseCategory(t.category) && getExpenseAllocation(t).paidBy === 'model')
        .reduce((s, t) => s + t.amount, 0),
    );
    const deductionsTotal = round2(
      modelTxs
        .filter((t) => isExpenseCategory(t.category) && getExpenseAllocation(t).paidBy === 'agency' && getExpenseAllocation(t).chargedTo === 'model')
        .reduce((s, t) => s + t.amount, 0),
    );
    const availableBalance = round2(payableTxs.reduce((s, t) => s + getTransactionModelNet(t), 0));
    const billedPaid = round2(modelTxs.filter((t) => t.modelPaid).reduce((s, t) => s + getTransactionModelNet(t), 0));
    const pendingUnpaid = round2(
      modelTxs
        .filter((t) => !isTxImmediateForModel(t) && !t.clientPaid)
        .reduce((s, t) => s + getTransactionModelNet(t), 0),
    );
    return {
      grossTotal,
      retentionTotal,
      reimbursementsTotal,
      deductionsTotal,
      availableBalance,
      billedPaid,
      pendingUnpaid,
    };
  }, [modelTxs, payableTxs]);

  const settlement = useMemo(() => {
    const workTxs = modelTxs.filter((t) => !isExpenseCategory(t.category));
    const clientAgencyFee = round2(workTxs.reduce((s, t) => s + getTransactionClientAgencyFee(t), 0));
    return computeModelFiscalSettlement({
      model,
      honorariumNet: round2(kpis.grossTotal - kpis.retentionTotal),
      reimbursements: kpis.reimbursementsTotal,
      deductions: kpis.deductionsTotal,
      agencyCommission: kpis.retentionTotal,
      clientAgencyFee,
    });
  }, [model, modelTxs, kpis]);

  const printSettlement = useMemo(() => {
    const workTxs = printTxs.filter((t) => !isExpenseCategory(t.category));
    const clientAgencyFee = round2(workTxs.reduce((s, t) => s + getTransactionClientAgencyFee(t), 0));
    return computeModelFiscalSettlement({
      model,
      honorariumNet: round2(printTotals.grossTotal - printTotals.retentionTotal),
      reimbursements: printTotals.reimbursementsTotal,
      deductions: printTotals.deductionsTotal,
      agencyCommission: printTotals.retentionTotal,
      clientAgencyFee,
    });
  }, [model, printTxs, printTotals]);

  const selectedPayTxs = useMemo(
    () => payableTxs.filter((t) => selectedPayIds.includes(t.id)),
    [payableTxs, selectedPayIds],
  );

  const paySettlement = useMemo(() => {
    const workTxs = selectedPayTxs.filter((t) => !isExpenseCategory(t.category));
    const gross = round2(workTxs.reduce((s, t) => s + t.amount, 0));
    const comm = round2(workTxs.reduce((s, t) => s + t.agencyCommissionAmount, 0));
    const fee = round2(workTxs.reduce((s, t) => s + getTransactionClientAgencyFee(t), 0));
    const reimbursements = round2(
      selectedPayTxs
        .filter((t) => isExpenseCategory(t.category) && getExpenseAllocation(t).paidBy === 'model')
        .reduce((s, t) => s + t.amount, 0),
    );
    const deductions = round2(
      selectedPayTxs
        .filter((t) => isExpenseCategory(t.category) && getExpenseAllocation(t).paidBy === 'agency' && getExpenseAllocation(t).chargedTo === 'model')
        .reduce((s, t) => s + t.amount, 0),
    );
    return computeModelFiscalSettlement({
      model,
      honorariumNet: round2(gross - comm),
      reimbursements,
      deductions,
      agencyCommission: comm,
      clientAgencyFee: fee,
    });
  }, [model, selectedPayTxs]);

  const modelPayments = useMemo(
    () => payments.filter((p) => p.modelId === model.id).sort((a, b) => b.date.localeCompare(a.date)),
    [payments, model.id],
  );

  const openPaymentModal = () => {
    setSelectedPayIds(payableTxs.map((t) => t.id));
    setPayRef(`SEPA-MN-${Date.now().toString().slice(-4)}`);
    setPayOpen(true);
  };

  const selectedPayTotal = paySettlement.netPayableToModel;

  const handleConfirmPayment = () => {
    if (selectedPayIds.length === 0 || selectedPayTotal <= 0) return;
    const fiscalNoteParts: string[] = [];
    if (paySettlement.vatAmount > 0) fiscalNoteParts.push(`IVA +${formatMoney(paySettlement.vatAmount)}`);
    if (paySettlement.withholdingAmount > 0) fiscalNoteParts.push(`${paySettlement.withholdingLabel} -${formatMoney(paySettlement.withholdingAmount)}`);
    if (paySettlement.stampDutyApplies) fiscalNoteParts.push('Bollo €2,00');
    const autoNote = fiscalNoteParts.length > 0 ? `[${fiscalNoteParts.join(' · ')}]` : '';
    const mergedNotes = [payNotes.trim(), autoNote].filter(Boolean).join(' ');
    const payment: ModelPayment = {
      id: `mp-${Date.now()}`,
      modelId: model.id,
      date: payDate,
      amount: selectedPayTotal,
      method: payMethod,
      reference: payRef.trim() || `PAY-${Date.now().toString().slice(-4)}`,
      transactionIds: selectedPayIds,
      notes: mergedNotes || undefined,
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
            {[
              formatBoardDepartmentBadge(model),
              model.booker ? `Booker: ${model.booker}` : null,
              settlement.motherAgencyName
                ? `Mother Agency: ${settlement.motherAgencyName}${settlement.motherAgencySplitPct > 0 ? ` (${settlement.motherAgencySplitPct}% Split)` : ''}`
                : null,
            ].filter(Boolean).join(' · ')}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {settlement.fiscalArea && (
              <span className="px-2 py-0.5 rounded bg-[#111111] text-white text-[9.5px] font-bold uppercase tracking-wider">
                {TAX_RESIDENCE_AREA_LABELS[settlement.fiscalArea]}
              </span>
            )}
            <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-900 border border-sky-200 text-[10px] font-semibold">
              {settlement.shortRegimeLabel}
            </span>
            {settlement.missingTreatyCertWarning && (
              <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-300 text-[10px] font-semibold">
                Cert. residenza mancante → Ritenuta 30%
              </span>
            )}
            {settlement.stampDutyApplies && (
              <span className="px-2 py-0.5 rounded bg-neutral-100 text-neutral-700 border border-neutral-300 text-[10px] font-semibold">
                Marca da bollo €2,00
              </span>
            )}
          </div>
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
            disabled={printTxs.length === 0}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E5E5E5] bg-white text-[12px] font-semibold text-[#111111] hover:bg-[#F8F8F7] disabled:opacity-40"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>
              Print Statement{isManualPrintSelection ? ` (${selectedFilteredTxs.length})` : hasActiveFilters ? ` (${filteredTxs.length})` : ''}
            </span>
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
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#8A8A8A]">Rimborsi / Spese Mod.</p>
          <p className="text-[19px] font-semibold mt-1 tabular-nums flex flex-wrap items-baseline gap-x-2">
            <span className="text-emerald-700">+{formatMoney(kpis.reimbursementsTotal)}</span>
            {kpis.deductionsTotal > 0 && (
              <span className="text-amber-800 text-[15px]">−{formatMoney(kpis.deductionsTotal)}</span>
            )}
          </p>
          <p className="text-[10px] text-[#8A8A8A] mt-1">
            {kpis.deductionsTotal > 0 ? 'Rimborsi (+) e anticipi scalati (−)' : 'Spese anticipate da rimborsare'}
          </p>
        </div>
        <div className="rounded-xl border border-[#E5E5E5] bg-white p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#8A8A8A]">Già Pagato / In Attesa</p>
          <p className="text-[17px] font-semibold text-emerald-700 mt-1 tabular-nums">{formatMoney(kpis.billedPaid)}</p>
          <p className="text-[10px] text-[#8A8A8A] mt-0.5 tabular-nums">In attesa cliente: {formatMoney(kpis.pendingUnpaid)}</p>
        </div>
      </div>

      {/* Fiscal Settlement & Mother Agency Split */}
      <div className={`grid gap-3 ${settlement.motherAgencySplitPct > 0 || settlement.motherAgencyName ? 'lg:grid-cols-[1.4fr_1fr]' : 'grid-cols-1'}`}>
        <div className="rounded-xl border border-[#E5E5E5] bg-[#FAFAF9] p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#8A8A8A]">
                Riepilogo Fiscale Liquidazione Modella
              </p>
              <p className="text-[12px] font-semibold text-[#111111] mt-0.5">{settlement.regimeLabel}</p>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-white border border-[#E5E5E5] text-[11px] font-semibold text-[#111111] tabular-nums">
              Netto Reale da Bonificare: {formatMoney(settlement.netPayableToModel)}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11.5px]">
            <div className="rounded-lg bg-white border border-[#E5E5E5] px-3 py-2">
              <p className="text-[9.5px] uppercase font-bold text-[#8A8A8A]">Imponibile Compensi</p>
              <p className="font-semibold text-[#111111] tabular-nums mt-0.5">{formatMoney(settlement.honorariumNet)}</p>
            </div>
            <div className="rounded-lg bg-white border border-[#E5E5E5] px-3 py-2">
              <p className="text-[9.5px] uppercase font-bold text-[#8A8A8A]">IVA Modella</p>
              <p className={`font-semibold tabular-nums mt-0.5 ${settlement.vatAmount > 0 ? 'text-sky-700' : 'text-[#6B6B6B]'}`}>
                {settlement.vatAmount > 0 ? `+${formatMoney(settlement.vatAmount)}` : '€0,00'}
              </p>
              <p className="text-[9.5px] text-[#8A8A8A]">{settlement.vatPct > 0 ? `Aliquota ${settlement.vatPct}%` : 'Esente / 0%'}</p>
            </div>
            <div className="rounded-lg bg-white border border-[#E5E5E5] px-3 py-2">
              <p className="text-[9.5px] uppercase font-bold text-[#8A8A8A]">Ritenuta Fiscale</p>
              <p className={`font-semibold tabular-nums mt-0.5 ${settlement.withholdingAmount > 0 ? 'text-rose-700' : 'text-[#6B6B6B]'}`}>
                {settlement.withholdingAmount > 0 ? `-${formatMoney(settlement.withholdingAmount)}` : '€0,00'}
              </p>
              <p className="text-[9.5px] text-[#8A8A8A] whitespace-normal break-words leading-tight" title={settlement.withholdingLabel}>
                {settlement.withholdingPct > 0 ? `-${settlement.withholdingPct}%` : 'Zero ritenuta'}
              </p>
            </div>
            <div className="rounded-lg bg-white border border-[#E5E5E5] px-3 py-2">
              <p className="text-[9.5px] uppercase font-bold text-[#8A8A8A]">Rimborsi / Anticipi</p>
              <p className="font-semibold tabular-nums mt-0.5">
                {settlement.reimbursements > 0 ? (
                  <span className="text-emerald-700">+{formatMoney(settlement.reimbursements)}</span>
                ) : null}
                {settlement.reimbursements > 0 && settlement.deductions > 0 ? ' · ' : null}
                {settlement.deductions > 0 ? (
                  <span className="text-amber-800">−{formatMoney(settlement.deductions)}</span>
                ) : null}
                {settlement.reimbursements === 0 && settlement.deductions === 0 ? (
                  <span className="text-[#6B6B6B]">€0,00</span>
                ) : null}
              </p>
              <p className="text-[9.5px] text-[#8A8A8A]">Esenti IVA / comm.</p>
            </div>
          </div>
          {settlement.legalSummaryNote && (
            <p className={`text-[11px] rounded-lg px-3 py-1.5 border ${
              settlement.missingTreatyCertWarning
                ? 'bg-amber-50 border-amber-300 text-amber-900 font-medium'
                : 'bg-white border-[#E5E5E5] text-[#525252]'
            }`}>
              {settlement.legalSummaryNote}
            </p>
          )}
        </div>

        {(settlement.motherAgencySplitPct > 0 || settlement.motherAgencyName) && (
          <div className="rounded-xl border border-[#111111]/15 bg-[#F4F1EA] p-4 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#111111]/60">
                  Split Mother Agency
                </p>
                <p className="text-[12.5px] font-semibold text-[#111111] mt-0.5">
                  {settlement.motherAgencyName || 'Mother Agency'}
                </p>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-[#111111] text-white text-[10px] font-bold tabular-nums">
                {settlement.motherAgencySplitPct}% Split
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-[11px]">
              <div className="rounded-lg bg-white/80 border border-[#111111]/10 px-2.5 py-2">
                <p className="text-[9px] uppercase font-bold text-[#6B6B6B]">Margine Lordo</p>
                <p className="font-semibold text-[#111111] tabular-nums mt-0.5">{formatMoney(settlement.agencyGrossMargin)}</p>
              </div>
              <div className="rounded-lg bg-white border border-indigo-200 px-2.5 py-2">
                <p className="text-[9px] uppercase font-bold text-indigo-700">Quota MA</p>
                <p className="font-semibold text-indigo-700 tabular-nums mt-0.5">{formatMoney(settlement.motherAgencyShare)}</p>
              </div>
              <div className="rounded-lg bg-[#111111] text-white px-2.5 py-2">
                <p className="text-[9px] uppercase font-bold text-white/60">Netto Post-MA</p>
                <p className="font-semibold tabular-nums mt-0.5">{formatMoney(settlement.agencyNetAfterMa)}</p>
              </div>
            </div>
            <p className="text-[10.5px] text-[#525252]">
              Calcolato su Fee cliente + trattenuta modella
              {settlement.motherAgencyArea ? ` · Area MA: ${TAX_RESIDENCE_AREA_LABELS[settlement.motherAgencyArea]}` : ''}.
            </p>
          </div>
        )}
      </div>

      {/* Advanced Filter Bar */}
      <div className="rounded-xl border border-[#E5E5E5] bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-wrap items-end gap-2">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-[#8A8A8A] flex items-center gap-1 mb-1">
                <Calendar className="w-3 h-3" /> Dal
              </label>
              <input
                type="date"
                value={dateFrom}
                max={dateTo || undefined}
                onChange={(e) => setDateFrom(e.target.value)}
                className="px-2.5 py-1.5 text-[12px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111] tabular-nums"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-[#8A8A8A] block mb-1">Al</label>
              <input
                type="date"
                value={dateTo}
                min={dateFrom || undefined}
                onChange={(e) => setDateTo(e.target.value)}
                className="px-2.5 py-1.5 text-[12px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111] tabular-nums"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pb-0.5">
            {periodPresets.map((preset) => {
              const active = dateFrom === preset.from && dateTo === preset.to;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setDateFrom(preset.from);
                    setDateTo(preset.to);
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                    active
                      ? 'bg-[#111111] text-white border-[#111111]'
                      : 'bg-white text-[#525252] border-[#E5E5E5] hover:border-[#111111] hover:text-[#111111]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <div className="flex-1 min-w-[150px]">
            <label className="text-[10px] font-bold uppercase tracking-wider text-[#8A8A8A] block mb-1">Cliente</label>
            <select
              value={filterClient}
              onChange={(e) => setFilterClient(e.target.value)}
              className="w-full px-2.5 py-1.5 text-[12px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
            >
              <option value="all">Tutti i clienti ({clientOptions.length})</option>
              {clientOptions.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div className="flex-1 min-w-[170px]">
            <label className="text-[10px] font-bold uppercase tracking-wider text-[#8A8A8A] block mb-1">Progetto</label>
            <select
              value={filterProject}
              onChange={(e) => setFilterProject(e.target.value)}
              className="w-full px-2.5 py-1.5 text-[12px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
            >
              <option value="all">
                {filterClient !== 'all' ? `Tutti i progetti di ${filterClient} (${projectOptions.length})` : `Tutti i progetti (${projectOptions.length})`}
              </option>
              {projectOptions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}{filterClient === 'all' && p.client ? ` — ${p.client}` : ''}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={resetFilters}
            disabled={!hasActiveFilters}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11.5px] font-semibold border transition-colors ${
              hasActiveFilters
                ? 'border-[#111111] bg-white text-[#111111] hover:bg-[#111111] hover:text-white'
                : 'border-[#E5E5E5] bg-[#FAFAF9] text-[#A3A3A3] cursor-not-allowed'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset Filtri
          </button>
        </div>

        {/* Payment status pills */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#EFEFED]">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#8A8A8A] mr-1">Stato Pagamento:</span>
          {PAYMENT_STATUS_OPTIONS.map((opt) => {
            const active = filterStatus === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilterStatus(opt.id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                  active
                    ? 'bg-[#111111] text-white border-[#111111]'
                    : 'bg-[#FAFAF9] text-[#525252] border-[#E5E5E5] hover:border-[#111111] hover:text-[#111111]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Movements Table */}
      <div className="rounded-xl border border-[#E5E5E5] bg-white overflow-hidden">
        <div className="px-5 py-3 border-b border-[#E5E5E5] bg-[#FAFAF9] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#8A8A8A]">
              Movimenti Talento ({filteredTxs.length}{hasActiveFilters ? ` su ${modelTxs.length}` : ''})
            </p>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-[#E5E5E5] text-[11.5px] font-semibold text-[#111111] tabular-nums">
              {selectedFilteredTxs.length} {selectedFilteredTxs.length === 1 ? 'riga selezionata' : 'righe selezionate'}
              <span className="text-[#BDBDBD]">•</span>
              <span className="text-[#6B6B6B] font-medium">Totale Netto Selezionato:</span>
              <span>{formatMoney(selectedFilteredNetTotal)}</span>
            </span>
            {selectedFilteredTxs.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedPrintIds([])}
                className="text-[11px] font-semibold text-[#6B6B6B] hover:text-[#111111] underline underline-offset-2"
              >
                Deseleziona
              </button>
            )}
          </div>
          <span className="text-[11px] text-[#8A8A8A]">
            {isManualPrintSelection
              ? 'La stampa includerà solo le righe spuntate.'
              : 'Spunta singole righe per una stampa mirata, altrimenti saranno stampate tutte le righe filtrate.'}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[12px]">
            <thead>
              <tr className="border-b border-[#E5E5E5] text-[10px] font-bold uppercase tracking-wider text-[#8A8A8A]">
                <th className="pl-4 pr-2 py-2.5 w-10 text-center">
                  <input
                    ref={selectAllRef}
                    type="checkbox"
                    checked={allFilteredSelected}
                    disabled={filteredTxs.length === 0}
                    onChange={toggleSelectAllFiltered}
                    aria-label="Seleziona tutte le righe filtrate"
                    title="Seleziona tutte le righe filtrate"
                    className="w-4 h-4 accent-[#111111] rounded cursor-pointer disabled:opacity-40"
                  />
                </th>
                <th className="px-4 py-2.5">Data</th>
                <th className="px-4 py-2.5">Cliente &amp; Voce</th>
                <th className="px-3 py-2.5 text-center">Incassato</th>
                <th className="px-3 py-2.5 text-right">Compenso Lordo</th>
                <th className="px-3 py-2.5 text-right">Trattenuta Ag.</th>
                <th className="px-3 py-2.5 text-right">Spese Mod.</th>
                <th className="px-4 py-2.5 text-right">Netto Modella</th>
                <th className="px-4 py-2.5 text-center">Stato</th>
                {(onUpdateTransaction || onDeleteTransaction) && (
                  <th className="px-3 py-2.5 text-right">Azioni</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEFED]">
              {filteredTxs.length === 0 ? (
                <tr>
                  <td colSpan={onUpdateTransaction || onDeleteTransaction ? 10 : 9} className="px-4 py-10 text-center text-[#8A8A8A]">
                    {modelTxs.length === 0
                      ? `Nessun movimento contabile registrato per ${model.name}.`
                      : 'Nessun movimento corrisponde ai filtri selezionati.'}
                  </td>
                </tr>
              ) : (
                filteredTxs.map((tx) => {
                  const isExp = isExpenseCategory(tx.category);
                  const expAlloc = getExpenseAllocation(tx);
                  const isReimb = isExp && expAlloc.paidBy === 'model';
                  const isDed = isExp && !isReimb && expAlloc.chargedTo === 'model';
                  const isImmediate = isTxImmediateForModel(tx);
                  const netVal = getTransactionModelNet(tx);
                  const isChecked = selectedIdSet.has(tx.id);
                  const projectLabel = getTxProjectLabel(tx);
                  return (
                    <tr
                      key={tx.id}
                      className={`transition-colors ${isChecked ? 'bg-[#F4F1EA]/55 hover:bg-[#F4F1EA]/80' : 'hover:bg-[#FAFAF9]'}`}
                    >
                      <td className="pl-4 pr-2 py-3 text-center">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleSelectRow(tx.id)}
                          aria-label={`Seleziona ${tx.client} — ${tx.description}`}
                          className="w-4 h-4 accent-[#111111] rounded cursor-pointer"
                        />
                      </td>
                      <td className="px-4 py-3 text-[#6B6B6B] tabular-nums whitespace-nowrap">{tx.date}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-[#111111]">{tx.client}</span>
                          <span className={`px-1.5 py-0.5 rounded text-[9.5px] font-semibold border ${getTransactionCategoryBadge(tx.category)}`}>
                            {getTransactionCategoryLabel(tx.category)}
                          </span>
                          {isReimb && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold border bg-emerald-50 text-emerald-800 border-emerald-200">
                              Rimborso {expAlloc.chargedTo === 'agency' ? '(Agenzia)' : '(Cliente)'}
                            </span>
                          )}
                          {isDed && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold border bg-amber-50 text-amber-800 border-amber-300">
                              Anticipo da scalare
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#8A8A8A] mt-0.5">
                          {tx.description}
                          {projectLabel && projectLabel !== 'Senza progetto' && (
                            <span className="text-[#6B6B6B]"> · {projectLabel}</span>
                          )}
                        </p>
                      </td>
                      <td className="px-3 py-3 text-center">
                        {isImmediate ? (
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-semibold border ${isReimb ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-amber-50 text-amber-800 border-amber-300'}`}>
                            {isReimb ? 'Rimborso' : 'Anticipo'}
                          </span>
                        ) : (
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
                        )}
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
                      <td className={`px-3 py-3 text-right tabular-nums font-medium whitespace-nowrap ${isReimb ? 'text-emerald-700' : 'text-amber-800'}`}>
                        {isReimb ? `+${formatMoney(tx.amount)}` : isDed ? `−${formatMoney(tx.amount)}` : '—'}
                      </td>
                      <td className={`px-4 py-3 text-right tabular-nums font-semibold whitespace-nowrap ${netVal < 0 ? 'text-rose-700' : isReimb ? 'text-emerald-700' : 'text-[#111111]'}`}>
                        {netVal < 0 ? `−${formatMoney(Math.abs(netVal))}` : isReimb ? `+${formatMoney(netVal)}` : formatMoney(netVal)}
                      </td>
                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        {tx.modelPaid ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3" /> {isDed ? 'Scalata' : isReimb ? 'Rimborsata' : 'Pagata'}
                          </span>
                        ) : isDed ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-300">
                            Da scalare
                          </span>
                        ) : isReimb && expAlloc.chargedTo === 'agency' ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-50 text-sky-800 border border-sky-200">
                            Da rimborsare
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
                      {(onUpdateTransaction || onDeleteTransaction) && (
                        <td className="px-3 py-3 text-right whitespace-nowrap">
                          {confirmDeleteTxId === tx.id ? (
                            <div className="inline-flex items-center gap-1 text-[10.5px]">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteTransaction?.(tx.id);
                                  setConfirmDeleteTxId(null);
                                }}
                                className="px-2 py-0.5 rounded bg-red-600 text-white font-semibold"
                              >
                                Sì
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteTxId(null)}
                                className="px-2 py-0.5 rounded border border-[#E5E5E5] bg-white text-[#6B6B6B]"
                              >
                                No
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              {onUpdateTransaction && (
                                <button
                                  type="button"
                                  onClick={() => onUpdateTransaction(tx)}
                                  title="Modifica movimento"
                                  aria-label={`Modifica ${tx.description}`}
                                  className="p-1.5 rounded-lg text-[#8A8A8A] hover:text-[#111111] hover:bg-[#F0F0EF]"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {onDeleteTransaction && (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteTxId(tx.id)}
                                  title="Elimina movimento"
                                  aria-label={`Elimina ${tx.description}`}
                                  className="p-1.5 rounded-lg text-[#8A8A8A] hover:text-red-600 hover:bg-red-50"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      )}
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
            {modelPayments.map((p) => {
              const isEditingThis = editingPay?.id === p.id;
              if (isEditingThis && editingPay) {
                return (
                  <div key={p.id} className="py-3 space-y-2">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[12px]">
                      <input
                        type="date"
                        value={editingPay.date}
                        onChange={(e) => setEditingPay({ ...editingPay, date: e.target.value })}
                        className="px-2.5 py-1.5 bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none"
                      />
                      <select
                        value={editingPay.method}
                        onChange={(e) => setEditingPay({ ...editingPay, method: e.target.value as ModelPayment['method'] })}
                        className="px-2.5 py-1.5 bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none"
                      >
                        <option value="SEPA">SEPA</option>
                        <option value="Bank Transfer">Bank Transfer</option>
                        <option value="Wire">Wire</option>
                      </select>
                      <input
                        value={editingPay.reference}
                        onChange={(e) => setEditingPay({ ...editingPay, reference: e.target.value })}
                        placeholder="Riferimento"
                        className="px-2.5 py-1.5 bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none"
                      />
                      <input
                        type="number"
                        step="0.01"
                        value={editingPay.amount}
                        onChange={(e) => setEditingPay({ ...editingPay, amount: Math.max(0, parseFloat(e.target.value) || 0) })}
                        className="px-2.5 py-1.5 bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none font-semibold"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        value={editingPay.notes ?? ''}
                        onChange={(e) => setEditingPay({ ...editingPay, notes: e.target.value || undefined })}
                        placeholder="Note…"
                        className="flex-1 min-w-[180px] px-2.5 py-1.5 text-[12px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          onUpdatePayment?.(editingPay);
                          setEditingPay(null);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#111111] text-white text-[11.5px] font-semibold"
                      >
                        Salva
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingPay(null)}
                        className="px-3 py-1.5 rounded-lg border border-[#E5E5E5] text-[11.5px] text-[#6B6B6B]"
                      >
                        Annulla
                      </button>
                    </div>
                  </div>
                );
              }
              return (
                <div key={p.id} className="py-2 flex flex-wrap items-center gap-3 text-[12px]">
                  <span className="text-[#8A8A8A] tabular-nums">{p.date}</span>
                  <span className="font-semibold text-[#111111]">{p.reference}</span>
                  <span className="px-2 py-0.5 rounded bg-[#F8F8F7] border border-[#E5E5E5] text-[10px] font-semibold text-[#6B6B6B]">
                    {p.method}
                  </span>
                  {p.notes && <span className="text-[#8A8A8A] text-[11px]">{p.notes}</span>}
                  <span className="ml-auto font-semibold text-emerald-700 tabular-nums">{formatMoney(p.amount)}</span>
                  {(onUpdatePayment || onDeletePayment) && (
                    <div className="inline-flex items-center gap-1 shrink-0">
                      {confirmDeletePayId === p.id ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              onDeletePayment?.(p.id);
                              setConfirmDeletePayId(null);
                            }}
                            className="px-2 py-0.5 rounded bg-red-600 text-white text-[10.5px] font-semibold"
                          >
                            Sì
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeletePayId(null)}
                            className="px-2 py-0.5 rounded border border-[#E5E5E5] text-[10.5px] text-[#6B6B6B]"
                          >
                            No
                          </button>
                        </>
                      ) : (
                        <>
                          {onUpdatePayment && (
                            <button
                              type="button"
                              onClick={() => setEditingPay({ ...p })}
                              title="Modifica pagamento"
                              className="p-1 text-[#8A8A8A] hover:text-[#111111] rounded hover:bg-[#F0F0EF]"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {onDeletePayment && (
                            <button
                              type="button"
                              onClick={() => setConfirmDeletePayId(p.id)}
                              title="Elimina pagamento"
                              className="p-1 text-[#8A8A8A] hover:text-red-600 rounded hover:bg-red-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Print Statement Modal */}
      {printOpen && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center p-4 print:static print:p-0 print:block">
          <div className="absolute inset-0 bg-black/55 print:hidden" onClick={() => setPrintOpen(false)} />
          <div className="relative w-full max-w-3xl max-h-[90vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden print:shadow-none print:max-h-none print:max-w-none print:rounded-none">
            <div className="px-6 py-3 border-b border-[#E5E5E5] bg-[#FAFAF9] flex flex-wrap items-center gap-3 print:hidden">
              <span className="text-[13px] font-semibold text-[#111111]">
                Anteprima Estratto Conto ({printTxs.length} {printTxs.length === 1 ? 'riga' : 'righe'})
              </span>
              <label className="flex items-center gap-1.5 text-[11.5px] text-[#6B6B6B] ml-2 cursor-pointer">
                <input type="checkbox" checked={showTaxes} onChange={(e) => setShowTaxes(e.target.checked)} className="accent-[#111111]" />
                Mostra commissioni/tasse
              </label>
              <label className="flex items-center gap-1.5 text-[11.5px] text-[#6B6B6B] cursor-pointer">
                <input type="checkbox" checked={showBalances} onChange={(e) => setShowBalances(e.target.checked)} className="accent-[#111111]" />
                Mostra totali
              </label>
              <div className="ml-auto flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  disabled={printTxs.length === 0}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111111] text-white text-[11.5px] font-semibold disabled:opacity-40"
                >
                  <Printer className="w-3.5 h-3.5" /> Stampa / PDF
                </button>
                <button onClick={() => setPrintOpen(false)} className="p-1.5 rounded-md hover:bg-[#E5E5E5]/60">
                  <X className="w-4 h-4 text-[#6B6B6B]" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-8 space-y-6 bg-white print:p-4">
              <div className="flex justify-between items-start gap-4 border-b border-[#111111] pb-4">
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
                    <h3 className="text-[22px] font-semibold text-[#111111]">{getAgencyLegalName(settings)}</h3>
                    <p className="text-[12px] text-[#6B6B6B]">Talento: <strong className="text-[#111111]">{model.name}</strong></p>
                    <p className="text-[11.5px] text-[#111111] font-medium mt-1 tabular-nums">
                      Periodo: <span className="font-semibold">{printPeriodLabel}</span>
                    </p>
                    {printScopeMeta.length > 0 && (
                      <p className="text-[11px] text-[#6B6B6B] mt-0.5">
                        {printScopeMeta.map((item, idx) => (
                          <span key={item.label}>
                            {idx > 0 && ' · '}
                            {item.label}: <strong className="text-[#111111]">{item.value}</strong>
                          </span>
                        ))}
                      </p>
                    )}
                    {isManualPrintSelection && (
                      <p className="text-[10.5px] text-[#6B6B6B] mt-0.5">
                        Selezione mirata: {printTxs.length} moviment{printTxs.length === 1 ? 'o' : 'i'} inclus{printTxs.length === 1 ? 'o' : 'i'}
                      </p>
                    )}
                  </div>
                </div>
                <div className="text-right text-[11px] text-[#6B6B6B] shrink-0 space-y-0.5 max-w-[260px]">
                  <p className="font-medium text-[#111111]">Emesso il {formatIsoToIt(ACCOUNTING_TODAY)}</p>
                  <p>{formatAgencyFullAddress(settings) || settings.city}</p>
                  {settings.vatNumber && <p className="font-mono text-[10.5px]">P.IVA {settings.vatNumber}</p>}
                  {formatAgencyContactLine(settings) && (
                    <p className="text-[10.5px] text-[#8A8A8A]">{formatAgencyContactLine(settings)}</p>
                  )}
                </div>
              </div>
              {showBalances && (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[12px] bg-[#FAFAF9] border border-[#E5E5E5] rounded-xl p-4">
                    <div>
                      <p className="text-[10px] uppercase text-[#8A8A8A] font-semibold">Compenso Lordo</p>
                      <p className="text-[16px] font-semibold text-[#111111] tabular-nums">{formatMoney(printTotals.grossTotal)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase text-[#8A8A8A] font-semibold">Trattenuta Agenzia</p>
                      <p className="text-[16px] font-semibold text-[#6B6B6B] tabular-nums">
                        {printTotals.retentionTotal > 0 ? `-${formatMoney(printTotals.retentionTotal)}` : formatMoney(0)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase text-[#8A8A8A] font-semibold">Rimborsi / Spese Mod.</p>
                      <p className="text-[15px] font-semibold tabular-nums">
                        {printTotals.reimbursementsTotal > 0 && (
                          <span className="text-emerald-700">+{formatMoney(printTotals.reimbursementsTotal)}</span>
                        )}
                        {printTotals.reimbursementsTotal > 0 && printTotals.deductionsTotal > 0 && ' / '}
                        {printTotals.deductionsTotal > 0 && (
                          <span className="text-amber-800">−{formatMoney(printTotals.deductionsTotal)}</span>
                        )}
                        {printTotals.reimbursementsTotal === 0 && printTotals.deductionsTotal === 0 && (
                          <span className="text-[#6B6B6B]">{formatMoney(0)}</span>
                        )}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase text-[#8A8A8A] font-semibold">Netto da Bonificare</p>
                      <p className="text-[16px] font-semibold text-[#111111] tabular-nums">
                        {formatMoney(showTaxes ? printSettlement.netPayableToModel : printTotals.netTotal)}
                      </p>
                    </div>
                  </div>
                  {showTaxes && (printSettlement.vatAmount > 0 || printSettlement.withholdingAmount > 0 || printSettlement.stampDutyApplies || printSettlement.regimeCode) && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E5E5E5] bg-white px-4 py-2.5 text-[11px] text-[#525252]">
                      <span>
                        Regime: <strong className="text-[#111111]">{printSettlement.shortRegimeLabel}</strong>
                        {printSettlement.vatAmount > 0 && (
                          <> · IVA {printSettlement.vatPct}%: <strong className="text-sky-700 tabular-nums">+{formatMoney(printSettlement.vatAmount)}</strong></>
                        )}
                        {printSettlement.withholdingAmount > 0 && (
                          <> · {printSettlement.withholdingLabel}: <strong className="text-rose-700 tabular-nums">-{formatMoney(printSettlement.withholdingAmount)}</strong></>
                        )}
                        {printSettlement.stampDutyApplies && (
                          <> · <strong className="text-[#111111]">Marca da bollo €2,00 dovuta</strong></>
                        )}
                      </span>
                      {printSettlement.motherAgencySplitPct > 0 && (
                        <span className="text-[#6B6B6B]">
                          Quota MA ({printSettlement.motherAgencySplitPct}%): <strong className="text-[#111111] tabular-nums">{formatMoney(printSettlement.motherAgencyShare)}</strong>
                        </span>
                      )}
                    </div>
                  )}
                </div>
              )}
              <table className="w-full text-left border-collapse text-[12px]">
                <thead>
                  <tr className="border-y border-[#E5E5E5] text-[10px] uppercase text-[#8A8A8A]">
                    <th className="py-2 pr-2">Data</th>
                    <th className="py-2 pr-2">Cliente / Progetto / Descrizione</th>
                    <th className="py-2 px-2 text-right">Lordo</th>
                    {showTaxes && <th className="py-2 px-2 text-right">Trattenuta</th>}
                    <th className="py-2 px-2 text-right">Rimb. / Spese</th>
                    <th className="py-2 pl-2 text-right">Netto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEFED]">
                  {printTxs.length === 0 ? (
                    <tr>
                      <td colSpan={showTaxes ? 6 : 5} className="py-8 text-center text-[#8A8A8A]">
                        Nessun movimento incluso nella stampa.
                      </td>
                    </tr>
                  ) : (
                    printTxs.map((tx) => {
                      const isExp = isExpenseCategory(tx.category);
                      const expAlloc = getExpenseAllocation(tx);
                      const isReimb = isExp && expAlloc.paidBy === 'model';
                      const projectLabel = getTxProjectLabel(tx);
                      const rowNet = getTransactionModelNet(tx);
                      return (
                        <tr key={tx.id}>
                          <td className="py-2.5 pr-2 text-[#6B6B6B] tabular-nums whitespace-nowrap">{formatIsoToIt(tx.date)}</td>
                          <td className="py-2.5 pr-2 text-[#111111]">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <strong>{tx.client}</strong>
                              <span className={`px-1.5 py-0.5 rounded text-[8.5px] font-semibold border ${getTransactionCategoryBadge(tx.category)}`}>
                                {getTransactionCategoryLabel(tx.category)}
                              </span>
                              {isReimb && (
                                <span className="px-1.5 py-0.5 rounded text-[8.5px] font-semibold border bg-emerald-50 text-emerald-800 border-emerald-200">
                                  Rimborso
                                </span>
                              )}
                              {isExp && !isReimb && (
                                <span className="px-1.5 py-0.5 rounded text-[8.5px] font-semibold border bg-amber-50 text-amber-800 border-amber-300">
                                  Anticipo
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-[#525252] mt-0.5">
                              {projectLabel && projectLabel !== 'Senza progetto' && (
                                <span className="text-[#6B6B6B]">{projectLabel} · </span>
                              )}
                              <span>{tx.description}</span>
                            </p>
                          </td>
                          <td className="py-2.5 px-2 text-right tabular-nums whitespace-nowrap">{isExp ? '—' : formatMoney(tx.amount)}</td>
                          {showTaxes && (
                            <td className="py-2.5 px-2 text-right tabular-nums text-[#8A8A8A] whitespace-nowrap">
                              {!isExp && tx.agencyCommissionAmount > 0 ? `-${formatMoney(tx.agencyCommissionAmount)}` : '—'}
                            </td>
                          )}
                          <td className={`py-2.5 px-2 text-right tabular-nums whitespace-nowrap ${isReimb ? 'text-emerald-700' : 'text-amber-800'}`}>
                            {isReimb ? `+${formatMoney(tx.amount)}` : isExp ? `−${formatMoney(tx.amount)}` : '—'}
                          </td>
                          <td className={`py-2.5 pl-2 text-right tabular-nums font-semibold whitespace-nowrap ${rowNet < 0 ? 'text-rose-700' : isReimb ? 'text-emerald-700' : ''}`}>
                            {rowNet < 0 ? `−${formatMoney(Math.abs(rowNet))}` : isReimb ? `+${formatMoney(rowNet)}` : formatMoney(rowNet)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
                {printTxs.length > 0 && (
                  <tfoot>
                    <tr className="border-t-2 border-[#111111] bg-[#FAFAF9] font-semibold text-[#111111]">
                      <td colSpan={2} className="py-2.5 pr-2 uppercase text-[10.5px] tracking-wider">
                        Totale ({printTxs.length} {printTxs.length === 1 ? 'voce' : 'voci'})
                      </td>
                      <td className="py-2.5 px-2 text-right tabular-nums whitespace-nowrap">{formatMoney(printTotals.grossTotal)}</td>
                      {showTaxes && (
                        <td className="py-2.5 px-2 text-right tabular-nums text-[#6B6B6B] whitespace-nowrap">
                          {printTotals.retentionTotal > 0 ? `-${formatMoney(printTotals.retentionTotal)}` : '—'}
                        </td>
                      )}
                      <td className="py-2.5 px-2 text-right tabular-nums whitespace-nowrap">
                        {printTotals.reimbursementsTotal > 0 && (
                          <span className="text-emerald-700">+{formatMoney(printTotals.reimbursementsTotal)}</span>
                        )}
                        {printTotals.reimbursementsTotal > 0 && printTotals.deductionsTotal > 0 && ' '}
                        {printTotals.deductionsTotal > 0 && (
                          <span className="text-amber-800">−{formatMoney(printTotals.deductionsTotal)}</span>
                        )}
                        {printTotals.reimbursementsTotal === 0 && printTotals.deductionsTotal === 0 && '—'}
                      </td>
                      <td className="py-2.5 pl-2 text-right tabular-nums whitespace-nowrap">{formatMoney(printTotals.netTotal)}</td>
                    </tr>
                  </tfoot>
                )}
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
                        <p className="font-semibold text-[#111111] whitespace-normal break-words leading-snug">{tx.client} — {tx.description}</p>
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
            <div className="px-6 py-4 border-t border-[#E5E5E5] flex flex-wrap items-center justify-between gap-3 bg-[#FAFAF9] shrink-0">
              <div className="text-[12px]">
                <div>
                  Netto da bonificare: <strong className="text-[16px] text-[#111111] ml-1 tabular-nums">{formatMoney(selectedPayTotal)}</strong>
                </div>
                {(paySettlement.vatAmount > 0 || paySettlement.withholdingAmount > 0 || paySettlement.reimbursements > 0 || paySettlement.deductions > 0 || paySettlement.stampDutyApplies) && (
                  <p className="text-[10.5px] text-[#6B6B6B] mt-0.5 tabular-nums">
                    Imponibile {formatMoney(paySettlement.honorariumNet)}
                    {paySettlement.vatAmount > 0 ? ` + IVA ${formatMoney(paySettlement.vatAmount)}` : ''}
                    {paySettlement.withholdingAmount > 0 ? ` − Ritenuta ${paySettlement.withholdingPct}% (${formatMoney(paySettlement.withholdingAmount)})` : ''}
                    {paySettlement.reimbursements > 0 ? ` + Rimb. ${formatMoney(paySettlement.reimbursements)}` : ''}
                    {paySettlement.deductions > 0 ? ` − Spese Mod. ${formatMoney(paySettlement.deductions)}` : ''}
                    {paySettlement.stampDutyApplies ? ' · Bollo €2,00' : ''}
                  </p>
                )}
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

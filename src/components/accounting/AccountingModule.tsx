import { useMemo, useState } from 'react';
import {
  AlertTriangle, Check, CheckCircle2, Download, EyeOff, FileText, Plus, Sparkles, Trash2, TrendingUp, Users,
} from 'lucide-react';
import { DIVISIONS, type AgencySettings, type Model } from '../../lib/types';
import type { BookingState } from '../../lib/bookingTypes';
import {
  computeFourPillarsSummary,
  EXPENSE_PAID_BY_BADGES,
  EXPENSE_PAID_BY_LABELS,
  formatMoney,
  formatMoneyShort,
  getInvoiceDaysOverdue,
  getInvoiceSectionTotals,
  getTransactionAgencyProfit,
  getTransactionClientAgencyFee,
  getTransactionClientBilled,
  getTransactionModelNet,
  isExpenseCategory,
  isInvoiceOverdue,
  TRANSACTION_CATEGORY_BADGES,
  TRANSACTION_CATEGORY_LABELS,
  type AccountingState,
  type AccountingTab,
  type AccountingTransaction,
  type Invoice,
  type ModelPayment,
} from '../../lib/accountingTypes';
import { computeCashflowForecast } from '../../lib/accountingAi';
import { ACCOUNTING_TODAY } from '../../lib/accountingSeed';
import type { UsageRightsContract } from '../../lib/usageRightsTypes';
import AddTransactionModal from './AddTransactionModal';
import CreateInvoiceModal from './CreateInvoiceModal';
import InvoicePreviewModal from './InvoicePreviewModal';
import ModelStatementView from './ModelStatementView';

interface ExpiringRightsAlertItem {
  contract: UsageRightsContract;
  daysRemaining: number;
  modelName: string;
}

interface Props {
  accounting: AccountingState;
  booking: BookingState;
  models: Model[];
  settings: AgencySettings;
  activeTab: AccountingTab;
  onTabChange: (tab: AccountingTab) => void;
  searchQuery: string;
  expiringRights?: ExpiringRightsAlertItem[];
  onProposeRenewal?: (contract: UsageRightsContract) => void;
  onDismissRightsAlert?: (contractId: string) => void;
  onDeleteRightsContract?: (contractId: string) => void;
  onAddTransaction: (tx: AccountingTransaction) => void;
  onToggleBillable: (txId: string) => void;
  onToggleClientPaid: (txId: string) => void;
  onCreateInvoice: (invoice: Invoice, txIds: string[]) => void;
  onConfirmInvoice: (invoiceId: string, invoiceNumber: string, issueDate: string) => void;
  onToggleInvoicePaid: (invoiceId: string, paid: boolean, paidDate?: string) => void;
  onCreateModelPayment: (payment: ModelPayment) => void;
  onToast: (msg: string) => void;
}

type ReportScope = 'models' | 'clients' | 'bookers';

function downloadCsv(filename: string, rows: string[][]) {
  const escape = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const csv = rows.map((r) => r.map(escape).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function AccountingModule({
  accounting,
  booking,
  models,
  settings,
  activeTab,
  onTabChange,
  searchQuery,
  expiringRights = [],
  onProposeRenewal,
  onDismissRightsAlert,
  onDeleteRightsContract,
  onAddTransaction,
  onToggleBillable,
  onToggleClientPaid,
  onCreateInvoice,
  onConfirmInvoice,
  onToggleInvoicePaid,
  onCreateModelPayment,
  onToast,
}: Props) {
  const [addTxOpen, setAddTxOpen] = useState<{ mode: 'manual' | 'ai'; modelId?: string } | null>(null);
  const [createInvOpen, setCreateInvOpen] = useState<{ client?: string; ids?: string[] } | null>(null);
  const [previewInv, setPreviewInv] = useState<{ id: string; openReminder?: boolean } | null>(null);
  const [confirmDeleteRightsId, setConfirmDeleteRightsId] = useState<string | null>(null);

  // Billing tab filters
  const [billClient, setBillClient] = useState<string>('ALL');
  const [billPeriod, setBillPeriod] = useState<string>('ALL');
  const [billStatus, setBillStatus] = useState<'to_bill' | 'non_billable' | 'invoiced' | 'all'>('to_bill');
  const [billKind, setBillKind] = useState<'all' | 'jobs' | 'expenses'>('all');
  const [selectedBillIds, setSelectedBillIds] = useState<string[]>([]);

  // Model statements selection
  const [selectedModelId, setSelectedModelId] = useState<string>(
    () => models.find((m) => m.id === 'seed-lena-kowalski')?.id ?? models[0]?.id ?? '',
  );

  // Reports filters
  const [reportScope, setReportScope] = useState<ReportScope>('models');
  const [repMonth, setRepMonth] = useState<string>('ALL');
  const [repDivision, setRepDivision] = useState<string>('ALL');
  const [repBooker, setRepBooker] = useState<string>('ALL');
  const [repStatus, setRepStatus] = useState<'all' | 'paid' | 'unpaid'>('all');

  const modelMap = useMemo(() => new Map(models.map((m) => [m.id, m])), [models]);
  const forecast = useMemo(
    () => computeCashflowForecast(accounting, booking, ACCOUNTING_TODAY),
    [accounting, booking],
  );

  const clients = useMemo(
    () => Array.from(new Set(accounting.transactions.map((t) => t.client))).sort(),
    [accounting.transactions],
  );
  const periods = useMemo(
    () => Array.from(new Set(accounting.transactions.map((t) => t.date.slice(0, 7)))).sort().reverse(),
    [accounting.transactions],
  );
  const bookers = useMemo(
    () => Array.from(new Set(accounting.transactions.map((t) => t.booker))).sort(),
    [accounting.transactions],
  );

  // Billing filtered list
  const billingList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return accounting.transactions
      .filter((t) => {
        if (billClient !== 'ALL' && t.client !== billClient) return false;
        if (billPeriod !== 'ALL' && !t.date.startsWith(billPeriod)) return false;
        if (billStatus === 'to_bill' && !(t.billable && !t.invoiced)) return false;
        if (billStatus === 'non_billable' && (t.billable || t.invoiced)) return false;
        if (billStatus === 'invoiced' && !t.invoiced) return false;
        if (billKind === 'jobs' && isExpenseCategory(t.category)) return false;
        if (billKind === 'expenses' && !isExpenseCategory(t.category)) return false;
        if (q) {
          const mName = modelMap.get(t.modelId)?.name.toLowerCase() ?? '';
          if (
            !t.client.toLowerCase().includes(q) &&
            !t.description.toLowerCase().includes(q) &&
            !mName.includes(q)
          ) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [accounting.transactions, billClient, billPeriod, billStatus, billKind, searchQuery, modelMap]);

  const billingPillars = useMemo(
    () => computeFourPillarsSummary(billingList),
    [billingList],
  );

  const toBillCount = useMemo(
    () => accounting.transactions.filter((t) => t.billable && !t.invoiced).length,
    [accounting.transactions],
  );

  const openInvoicesCount = useMemo(
    () => accounting.invoices.filter((i) => i.status !== 'paid').length,
    [accounting.invoices],
  );

  // Model balances for statements sidebar (matches ModelStatementView to the cent)
  const modelBalances = useMemo(() => {
    const map = new Map<string, { available: number; totalCount: number }>();
    for (const m of models) map.set(m.id, { available: 0, totalCount: 0 });
    for (const tx of accounting.transactions) {
      if (tx.category === 'agency_fee') continue;
      if (isExpenseCategory(tx.category) && (tx.paidBy ?? 'agency') !== 'model') continue;
      const cur = map.get(tx.modelId);
      if (!cur) continue;
      cur.totalCount += 1;
      if (tx.clientPaid && !tx.modelPaid) cur.available += getTransactionModelNet(tx);
    }
    return map;
  }, [models, accounting.transactions]);

  // Reports data
  const reportTxs = useMemo(() => {
    return accounting.transactions.filter((t) => {
      if (repMonth !== 'ALL' && !t.date.startsWith(repMonth)) return false;
      if (repBooker !== 'ALL' && t.booker !== repBooker) return false;
      if (repDivision !== 'ALL') {
        const div = modelMap.get(t.modelId)?.division;
        if (div !== repDivision) return false;
      }
      if (repStatus === 'paid' && !t.clientPaid) return false;
      if (repStatus === 'unpaid' && t.clientPaid) return false;
      return true;
    });
  }, [accounting.transactions, repMonth, repBooker, repDivision, repStatus, modelMap]);

  const reportPillars = useMemo(
    () => computeFourPillarsSummary(reportTxs),
    [reportTxs],
  );

  const reportRows = useMemo(() => {
    const buckets = new Map<
      string,
      { key: string; label: string; sub: string; txs: AccountingTransaction[] }
    >();
    for (const t of reportTxs) {
      const m = modelMap.get(t.modelId);
      const key =
        reportScope === 'models' ? t.modelId : reportScope === 'clients' ? t.client : t.booker;
      const label =
        reportScope === 'models'
          ? m?.name ?? 'Sconosciuto'
          : reportScope === 'clients'
            ? t.client
            : t.booker;
      const sub =
        reportScope === 'models'
          ? m?.division ?? ''
          : reportScope === 'clients'
            ? t.booker
            : 'Booker';
      const bucket = buckets.get(key) ?? { key, label, sub, txs: [] };
      bucket.txs.push(t);
      buckets.set(key, bucket);
    }
    return Array.from(buckets.values())
      .map((b) => ({
        key: b.key,
        label: b.label,
        sub: b.sub,
        count: b.txs.length,
        summary: computeFourPillarsSummary(b.txs),
      }))
      .sort((a, b) => b.summary.clientTotalBilled - a.summary.clientTotalBilled);
  }, [reportTxs, reportScope, modelMap]);

  const handleExportCsv = () => {
    const header = [
      reportScope === 'models' ? 'Modella' : reportScope === 'clients' ? 'Cliente' : 'Booker',
      'Voci',
      'Fatturato Cliente (EUR)',
      'Spese Accessorie (EUR)',
      'Netto Modella (EUR)',
      'Guadagno Agenzia (EUR)',
      'Margine %',
    ];
    const rows = reportRows.map((r) => [
      r.label,
      String(r.count),
      r.summary.clientTotalBilled.toFixed(2),
      r.summary.passThroughExpenses.toFixed(2),
      r.summary.modelNetPayout.toFixed(2),
      r.summary.agencyNetProfit.toFixed(2),
      r.summary.agencyMarginPct.toFixed(1),
    ]);
    downloadCsv(`maison-nova-report-${reportScope}-${ACCOUNTING_TODAY}.csv`, [header, ...rows]);
    onToast('Report 4 pilastri esportato in CSV');
  };

  const activePreviewInvoice = previewInv
    ? accounting.invoices.find((i) => i.id === previewInv.id)
    : undefined;

  const activeStatementModel = models.find((m) => m.id === selectedModelId) ?? models[0];

  const handleOpenCreateInvoiceFromSelection = () => {
    const picked = billingList.filter((t) => selectedBillIds.includes(t.id) && t.billable && !t.invoiced);
    if (picked.length > 0) {
      const targetClient = picked[0].client;
      setCreateInvOpen({
        client: targetClient,
        ids: picked.filter((t) => t.client === targetClient).map((t) => t.id),
      });
    } else {
      setCreateInvOpen({});
    }
  };

  const AiForecastBanner = () => (
    <div className="rounded-2xl border border-[#111111]/15 bg-white p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#111111] text-white flex items-center justify-center shrink-0">
            <TrendingUp className="w-4 h-4" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#8A8A8A] flex items-center gap-1.5">
              <Sparkles className="w-3 h-3 text-[#111111]" /> AI Cashflow &amp; Margin Forecaster
            </p>
            <p className="text-[13px] text-[#111111] font-medium mt-0.5 max-w-3xl">
              {forecast.headlineInsight}
            </p>
          </div>
        </div>
        {forecast.overdueInvoices.length > 0 && (
          <button
            onClick={() =>
              setPreviewInv({ id: forecast.overdueInvoices[0].invoice.id, openReminder: true })
            }
            className="shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 text-white text-[12px] font-semibold hover:bg-amber-600 transition-colors"
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            Genera email sollecito AI
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 pt-1">
        <div className="rounded-xl bg-[#F8F8F7] px-3.5 py-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A]">Incassi 30 gg</p>
          <p className="text-[17px] font-semibold text-[#111111] tabular-nums">{formatMoneyShort(forecast.expected30d)}</p>
        </div>
        <div className="rounded-xl bg-[#F8F8F7] px-3.5 py-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A]">Incassi 60 gg</p>
          <p className="text-[17px] font-semibold text-[#111111] tabular-nums">{formatMoneyShort(forecast.expected60d)}</p>
        </div>
        <div className="rounded-xl bg-[#F8F8F7] px-3.5 py-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A]">Margine Agenzia 60 gg</p>
          <p className="text-[17px] font-semibold text-emerald-700 tabular-nums">{formatMoneyShort(forecast.projectedAgencyMargin60d)}</p>
        </div>
        <div className="rounded-xl bg-[#F8F8F7] px-3.5 py-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A]">Calendar Confermati</p>
          <p className="text-[17px] font-semibold text-[#111111] tabular-nums">{formatMoneyShort(forecast.unbilledConfirmedCalendarEstimate)}</p>
        </div>
      </div>
    </div>
  );

  const RightsRadarStrip = () => {
    if (expiringRights.length === 0) return null;
    const sentCount = expiringRights.filter((item) => Boolean(item.contract.renewalProposal)).length;
    const allSent = sentCount === expiringRights.length;
    return (
      <div
        className={`rounded-2xl border p-4 space-y-2.5 transition-colors ${
          allSent ? 'border-emerald-200 bg-emerald-50/60' : 'border-amber-300 bg-amber-50/70'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p
            className={`text-[10.5px] font-bold uppercase tracking-[0.18em] flex items-center gap-1.5 ${
              allSent ? 'text-emerald-800' : 'text-amber-800'
            }`}
          >
            {allSent ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
            Usage &amp; Exclusivity Radar — {allSent ? 'Proposte di rinnovo inviate' : 'Rinnovi Upsell (entro 30 gg)'}
          </p>
          <span
            className={`text-[10.5px] font-semibold px-2 py-0.5 rounded-full ${
              allSent ? 'text-emerald-900 bg-emerald-200/70' : 'text-amber-900 bg-amber-200/70'
            }`}
          >
            {allSent
              ? `${sentCount} ${sentCount === 1 ? 'inviata' : 'inviate'}`
              : `${expiringRights.length} ${expiringRights.length === 1 ? 'scadenza' : 'scadenze'}${sentCount > 0 ? ` · ${sentCount} ${sentCount === 1 ? 'inviata' : 'inviate'}` : ''}`}
          </span>
        </div>
        <div className="space-y-2">
          {expiringRights.map(({ contract, daysRemaining, modelName }) => {
            const proposal = contract.renewalProposal;
            const isConfirming = confirmDeleteRightsId === contract.id;
            return (
              <div
                key={contract.id}
                className={`rounded-xl border bg-white px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 ${
                  proposal ? 'border-emerald-200' : 'border-amber-200'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[12.5px] font-semibold text-[#111111]">
                      {proposal ? (
                        <>Proposta inviata: {contract.campaignTitle} per {modelName} ({contract.client})</>
                      ) : (
                        <>
                          Scadenza Diritti tra{' '}
                          <span className={daysRemaining <= 15 ? 'text-red-600' : 'text-amber-700'}>
                            {daysRemaining} giorni
                          </span>
                          : {contract.campaignTitle} per {modelName} ({contract.client})
                        </>
                      )}
                    </p>
                    {proposal && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold">
                        <CheckCircle2 className="w-3 h-3" /> {proposal.via} · +{proposal.extensionMonths}m · {formatMoney(proposal.proposedFeeEur, 'EUR')}
                      </span>
                    )}
                  </div>
                  {proposal && (
                    <p className="text-[11px] text-emerald-700">
                      Inviata il {new Date(proposal.sentAt).toLocaleDateString('it-IT')} · Scade tra {daysRemaining} gg
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {isConfirming ? (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-50 border border-red-200 text-[11px]">
                      <span className="font-semibold text-red-800">Eliminare?</span>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteRightsContract?.(contract.id);
                          setConfirmDeleteRightsId(null);
                        }}
                        className="px-2 py-0.5 rounded bg-red-600 text-white font-semibold"
                      >
                        Sì
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteRightsId(null)}
                        className="px-2 py-0.5 rounded bg-white border border-red-200 text-red-800"
                      >
                        No
                      </button>
                    </div>
                  ) : (
                    <>
                      {onProposeRenewal && (
                        <button
                          onClick={() => onProposeRenewal(contract)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11.5px] font-semibold whitespace-nowrap ${
                            proposal
                              ? 'bg-white border border-[#E5E5E5] text-[#111111] hover:border-[#111111]'
                              : 'bg-[#111111] text-white hover:bg-[#2A2A2A]'
                          }`}
                        >
                          <Sparkles className="w-3 h-3" /> {proposal ? 'Rinvia Proposta' : 'Proponi Rinnovo (Upsell)'}
                        </button>
                      )}
                      {onDismissRightsAlert && (
                        <button
                          type="button"
                          onClick={() => onDismissRightsAlert(contract.id)}
                          title="Nascondi avviso"
                          className="p-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[#6B6B6B] hover:text-[#111111] hover:border-[#111111]"
                        >
                          <EyeOff className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {onDeleteRightsContract && (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteRightsId(contract.id)}
                          title="Elimina avviso e contratto diritti"
                          className="p-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[#8A8A8A] hover:text-red-600 hover:bg-red-50 hover:border-red-200"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full overflow-hidden bg-[#F8F8F7]">
      {/* Sub-header tabs */}
      <div className="px-4 lg:px-6 py-2.5 min-h-[56px] bg-white border-b border-[#E5E5E5] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        <div className="flex flex-wrap items-center gap-1.5">
          {([
            ['billing', `Billing`, toBillCount],
            ['invoices', `Invoices`, openInvoicesCount],
            ['statements', `Model Statements`, 0],
            ['reports', `Reports`, 0],
          ] as Array<[AccountingTab, string, number]>).map(([id, label, badge]) => (
            <button
              key={id}
              onClick={() => onTabChange(id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-colors whitespace-nowrap ${
                activeTab === id
                  ? 'bg-[#111111] text-white'
                  : 'text-[#6B6B6B] hover:bg-[#F8F8F7] hover:text-[#111111]'
              }`}
            >
              <span>{label}</span>
              {badge > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[9.5px] font-bold leading-none ${
                    activeTab === id ? 'bg-white text-[#111111]' : 'bg-[#F8F8F7] text-[#6B6B6B] border border-[#E5E5E5]'
                  }`}
                >
                  {badge}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setAddTxOpen({ mode: 'ai' })}
            title="AI Expense Parser"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[12px] font-semibold text-[#111111] hover:border-[#111111] whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" /> AI Parser
          </button>
          <button
            onClick={() => setAddTxOpen({ mode: 'manual' })}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[12px] font-semibold text-[#111111] hover:border-[#111111] whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" /> Add Transaction
          </button>
          <button
            onClick={handleOpenCreateInvoiceFromSelection}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A] whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" /> Create Invoice
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-3.5 sm:px-6 py-4 sm:py-5 pb-24 md:pb-5">
        <div className="max-w-[1400px] mx-auto space-y-5">
          {activeTab === 'billing' && (
            <>
              <AiForecastBanner />
              <RightsRadarStrip />

              {/* Billing Filters */}
              <div className="flex flex-wrap items-center gap-2 bg-white border border-[#E5E5E5] rounded-xl p-3">
                <div className="flex rounded-lg bg-[#F8F8F7] p-0.5">
                  {([
                    ['to_bill', 'Pronti da fatturare'],
                    ['non_billable', 'Da sbloccare'],
                    ['invoiced', 'Già fatturati'],
                    ['all', 'Tutti'],
                  ] as const).map(([val, lbl]) => (
                    <button
                      key={val}
                      onClick={() => setBillStatus(val)}
                      className={`px-2.5 py-1 rounded-md text-[11.5px] font-semibold transition-colors ${
                        billStatus === val ? 'bg-white text-[#111111] shadow-sm' : 'text-[#8A8A8A] hover:text-[#111111]'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
                <select
                  value={billKind}
                  onChange={(e) => setBillKind(e.target.value as typeof billKind)}
                  className="px-2.5 py-1.5 text-[12px] bg-[#F8F8F7] rounded-lg outline-none"
                >
                  <option value="all">Jobs &amp; Expenses</option>
                  <option value="jobs">Solo Jobs / Fees</option>
                  <option value="expenses">Solo Model Expenses</option>
                </select>
                <select
                  value={billClient}
                  onChange={(e) => setBillClient(e.target.value)}
                  className="px-2.5 py-1.5 text-[12px] bg-[#F8F8F7] rounded-lg outline-none"
                >
                  <option value="ALL">Tutti i clienti</option>
                  {clients.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <select
                  value={billPeriod}
                  onChange={(e) => setBillPeriod(e.target.value)}
                  className="px-2.5 py-1.5 text-[12px] bg-[#F8F8F7] rounded-lg outline-none"
                >
                  <option value="ALL">Tutti i periodi</option>
                  {periods.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
                <span className="ml-auto text-[11px] font-bold uppercase tracking-wider text-[#8A8A8A]">
                  {billingList.length} voci · Fatturabile {formatMoney(billingPillars.clientTotalBilled)}
                </span>
              </div>

              {/* 4-Pillar Billing Summary Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
                <div className="rounded-xl border border-[#111111] bg-[#111111] text-white p-3.5">
                  <p className="text-[9.5px] font-bold uppercase tracking-wider text-white/60">Fatturato Cliente</p>
                  <p className="text-[19px] font-semibold tabular-nums mt-0.5">{formatMoney(billingPillars.clientTotalBilled)}</p>
                  <p className="text-[10px] text-white/70 tabular-nums">Lordo + Fee + Spese bill.</p>
                </div>
                <div className="rounded-xl border border-[#E5E5E5] bg-white p-3.5">
                  <p className="text-[9.5px] font-bold uppercase tracking-wider text-[#8A8A8A]">Spese Accessorie</p>
                  <p className="text-[19px] font-semibold text-[#111111] tabular-nums mt-0.5">{formatMoney(billingPillars.passThroughExpenses)}</p>
                  <p className="text-[10px] text-[#8A8A8A]">Pass-through · €0 margine</p>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5">
                  <p className="text-[9.5px] font-bold uppercase tracking-wider text-emerald-800">Netto Modella</p>
                  <p className="text-[19px] font-semibold text-emerald-700 tabular-nums mt-0.5">{formatMoney(billingPillars.modelNetPayout)}</p>
                  <p className="text-[10px] text-emerald-800/80 tabular-nums">Lordo − tratt. + rimborsi</p>
                </div>
                <div className="rounded-xl border border-[#111111]/20 bg-[#F4F1EA] p-3.5">
                  <div className="flex items-center justify-between">
                    <p className="text-[9.5px] font-bold uppercase tracking-wider text-[#111111]/70">Guadagno Agenzia</p>
                    <span className="px-1.5 py-0.5 rounded-full bg-[#111111] text-white text-[9px] font-bold tabular-nums">
                      {billingPillars.agencyMarginPct.toFixed(1)}%
                    </span>
                  </div>
                  <p className="text-[19px] font-semibold text-[#111111] tabular-nums mt-0.5">{formatMoney(billingPillars.agencyNetProfit)}</p>
                  <p className="text-[10px] text-[#6B6B6B] tabular-nums">
                    Fee {formatMoneyShort(billingPillars.clientAgencyFees)} + Tratt. {formatMoneyShort(billingPillars.modelCommissions)}
                  </p>
                </div>
              </div>

              {/* Billing Table */}
              <div className="rounded-xl border border-[#E5E5E5] bg-white overflow-x-auto">
                <table className="w-full text-left border-collapse text-[12px]">
                  <thead>
                    <tr className="bg-[#FAFAF9] border-b border-[#E5E5E5] text-[10px] font-bold uppercase tracking-wider text-[#8A8A8A]">
                      <th className="px-3.5 py-3 w-9" />
                      <th className="px-2.5 py-3">Data</th>
                      <th className="px-2.5 py-3">Cliente</th>
                      <th className="px-2.5 py-3">Modella</th>
                      <th className="px-2.5 py-3">Categoria / Descrizione</th>
                      <th className="px-2.5 py-3 text-center">Billable</th>
                      <th className="px-2.5 py-3 text-right">Fatt. Cliente</th>
                      <th className="px-2.5 py-3 text-right">Spese Acc.</th>
                      <th className="px-2.5 py-3 text-right">Netto Mod.</th>
                      <th className="px-2.5 py-3 text-right">Guadagno Ag.</th>
                      <th className="px-3.5 py-3 text-center">Stato</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEFED]">
                    {billingList.length === 0 ? (
                      <tr>
                        <td colSpan={11} className="px-4 py-12 text-center text-[#8A8A8A]">
                          Nessuna voce corrisponde ai filtri.
                        </td>
                      </tr>
                    ) : (
                      billingList.map((tx) => {
                        const m = modelMap.get(tx.modelId);
                        const checked = selectedBillIds.includes(tx.id);
                        const isExp = isExpenseCategory(tx.category);
                        const paidBy = tx.paidBy ?? 'agency';
                        const clientBilled = getTransactionClientBilled(tx, false);
                        const clientFee = getTransactionClientAgencyFee(tx);
                        const netModel = getTransactionModelNet(tx);
                        const agencyProfit = getTransactionAgencyProfit(tx);
                        return (
                          <tr key={tx.id} className="hover:bg-[#FAFAF9]">
                            <td className="px-3.5 py-3">
                              <input
                                type="checkbox"
                                disabled={!tx.billable || tx.invoiced}
                                checked={checked}
                                onChange={() =>
                                  setSelectedBillIds((prev) =>
                                    prev.includes(tx.id) ? prev.filter((x) => x !== tx.id) : [...prev, tx.id],
                                  )
                                }
                                className="accent-[#111111] disabled:opacity-30"
                              />
                            </td>
                            <td className="px-2.5 py-3 text-[#6B6B6B] tabular-nums whitespace-nowrap">{tx.date}</td>
                            <td className="px-2.5 py-3 font-semibold text-[#111111] whitespace-nowrap">{tx.client}</td>
                            <td className="px-2.5 py-3 whitespace-nowrap">
                              {m ? (
                                <div className="flex items-center gap-2">
                                  <img src={m.cover} alt={m.name} className="w-6 h-8 rounded object-cover" />
                                  <span className="text-[#111111]">{m.name}</span>
                                </div>
                              ) : (
                                '—'
                              )}
                            </td>
                            <td className="px-2.5 py-3 min-w-[200px]">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className={`px-1.5 py-0.5 rounded text-[9px] font-semibold border ${TRANSACTION_CATEGORY_BADGES[tx.category]}`}>
                                  {TRANSACTION_CATEGORY_LABELS[tx.category]}
                                </span>
                                {isExp && (
                                  <span className={`px-1.5 py-0.5 rounded text-[9px] font-semibold border ${EXPENSE_PAID_BY_BADGES[paidBy]}`}>
                                    {EXPENSE_PAID_BY_LABELS[paidBy]}
                                  </span>
                                )}
                              </div>
                              <p className="text-[#111111] text-[11.5px] mt-0.5">{tx.description}</p>
                            </td>
                            <td className="px-2.5 py-3 text-center">
                              <button
                                onClick={() => onToggleBillable(tx.id)}
                                disabled={tx.invoiced}
                                className={`w-5 h-5 rounded border inline-flex items-center justify-center transition-colors disabled:opacity-40 ${
                                  tx.billable
                                    ? 'bg-[#111111] border-[#111111] text-white'
                                    : 'border-[#D4D4D4] text-transparent hover:border-[#111111]'
                                }`}
                                aria-label="Toggle billable"
                              >
                                <Check className="w-3 h-3" />
                              </button>
                            </td>
                            <td className="px-2.5 py-3 text-right tabular-nums whitespace-nowrap">
                              <span className={`font-semibold ${tx.billable ? 'text-[#111111]' : 'text-[#A0A0A0] line-through'}`}>
                                {formatMoney(clientBilled)}
                              </span>
                              {!isExp && clientFee > 0 && (
                                <span className="block text-[9.5px] text-[#8A8A8A]">
                                  (incl. +{formatMoneyShort(clientFee)} fee)
                                </span>
                              )}
                            </td>
                            <td className="px-2.5 py-3 text-right tabular-nums text-[#6B6B6B] whitespace-nowrap">
                              {isExp ? formatMoney(tx.amount) : '—'}
                            </td>
                            <td className="px-2.5 py-3 text-right tabular-nums font-semibold text-emerald-700 whitespace-nowrap">
                              {netModel > 0 ? formatMoney(netModel) : '—'}
                            </td>
                            <td className="px-2.5 py-3 text-right tabular-nums font-semibold text-[#111111] whitespace-nowrap">
                              {agencyProfit > 0 ? formatMoney(agencyProfit) : <span className="text-[#A0A0A0] font-normal">€0,00</span>}
                            </td>
                            <td className="px-3.5 py-3 text-center whitespace-nowrap">
                              {tx.invoiced ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  {tx.clientPaid ? 'Incassato' : 'Fatturato'}
                                </span>
                              ) : tx.billable ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-50 text-sky-800 border border-sky-200">
                                  To Bill
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-neutral-100 text-neutral-600 border border-neutral-200">
                                  Hold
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
            </>
          )}

          {activeTab === 'invoices' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-[18px] font-semibold text-[#111111]">Fatture Clienti</h2>
                  <p className="text-[12.5px] text-[#8A8A8A]">Conferma bozze, separa Onorari/Agency Fee dai Rimborsi Spese e genera solleciti AI.</p>
                </div>
                <button
                  onClick={() => setCreateInvOpen({})}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A]"
                >
                  <Plus className="w-3.5 h-3.5" /> Nuova Fattura
                </button>
              </div>

              <div className="grid gap-3">
                {accounting.invoices
                  .slice()
                  .sort((a, b) => b.issueDate.localeCompare(a.issueDate))
                  .map((inv) => {
                    const overdue = isInvoiceOverdue(inv, ACCOUNTING_TODAY);
                    const overdueDays = getInvoiceDaysOverdue(inv, ACCOUNTING_TODAY);
                    const sec = getInvoiceSectionTotals(inv);
                    return (
                      <div
                        key={inv.id}
                        className="rounded-xl border border-[#E5E5E5] bg-white p-5 flex flex-wrap items-center gap-4 hover:shadow-sm transition-shadow"
                      >
                        <div className="w-36 shrink-0">
                          <p className="text-[14px] font-semibold text-[#111111]">{inv.invoiceNumber}</p>
                          <p className="text-[11px] text-[#8A8A8A]">{inv.issueDate}</p>
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[15px] font-semibold text-[#111111]">{inv.client}</p>
                          <p className="text-[11.5px] text-[#8A8A8A]">
                            {inv.paymentTerms} · Scadenza {inv.dueDate} · Onorari &amp; Fee{' '}
                            <strong className="text-[#111111] tabular-nums">{formatMoney(sec.feesTotal, inv.currency)}</strong>
                            {sec.expenses > 0 && (
                              <>
                                {' · '}Rimborsi{' '}
                                <strong className="text-[#6B6B6B] tabular-nums">{formatMoney(sec.expenses, inv.currency)}</strong>
                              </>
                            )}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-[16px] font-semibold text-[#111111] tabular-nums">
                            {formatMoney(inv.total, inv.currency)}
                          </p>
                          <p className="text-[10.5px] text-[#8A8A8A]">IVA {inv.vatPct}%</p>
                        </div>
                        <div className="shrink-0 w-32 flex justify-center">
                          {inv.status === 'paid' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <CheckCircle2 className="w-3 h-3" /> Paid
                            </span>
                          ) : inv.status === 'draft' ? (
                            <span className="px-2.5 py-1 rounded-full text-[10.5px] font-semibold bg-neutral-100 text-neutral-700 border border-neutral-200">
                              Draft
                            </span>
                          ) : overdue ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-semibold bg-red-50 text-red-700 border border-red-200">
                              <AlertTriangle className="w-3 h-3" /> +{overdueDays} gg
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-full text-[10.5px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                              Not Paid
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {inv.status === 'issued' && (
                            <button
                              onClick={() => setPreviewInv({ id: inv.id, openReminder: true })}
                              className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E5E5E5] text-[11.5px] font-semibold text-[#111111] hover:border-[#111111]"
                            >
                              <Sparkles className="w-3.5 h-3.5" /> Sollecito AI
                            </button>
                          )}
                          {inv.status === 'issued' && (
                            <button
                              onClick={() => onToggleInvoicePaid(inv.id, true, ACCOUNTING_TODAY)}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-[11.5px] font-semibold hover:bg-emerald-700"
                            >
                              Segna Paid
                            </button>
                          )}
                          <button
                            onClick={() => setPreviewInv({ id: inv.id })}
                            className="px-3 py-1.5 rounded-lg bg-[#111111] text-white text-[11.5px] font-semibold hover:bg-[#2A2A2A]"
                          >
                            Apri / PDF
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {activeTab === 'statements' && (
            <div className="grid lg:grid-cols-[290px_1fr] gap-5 items-start">
              <div className="rounded-xl border border-[#E5E5E5] bg-white overflow-hidden">
                <div className="px-4 py-3 border-b border-[#E5E5E5] bg-[#FAFAF9] flex items-center gap-2">
                  <Users className="w-3.5 h-3.5 text-[#8A8A8A]" />
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#8A8A8A]">
                    Roster Contabile
                  </span>
                </div>
                <div className="divide-y divide-[#EFEFED] max-h-[68vh] overflow-y-auto">
                  {models.map((m) => {
                    const stats = modelBalances.get(m.id) ?? { available: 0, totalCount: 0 };
                    const active = activeStatementModel?.id === m.id;
                    return (
                      <button
                        key={m.id}
                        onClick={() => setSelectedModelId(m.id)}
                        className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-left transition-colors ${
                          active ? 'bg-[#111111] text-white' : 'hover:bg-[#FAFAF9]'
                        }`}
                      >
                        <img src={m.cover} alt={m.name} className="w-9 h-11 rounded object-cover shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className={`text-[12.5px] font-semibold truncate ${active ? 'text-white' : 'text-[#111111]'}`}>
                            {m.name}
                          </p>
                          <p className={`text-[10.5px] ${active ? 'text-white/60' : 'text-[#8A8A8A]'}`}>
                            {stats.totalCount} moviment{stats.totalCount === 1 ? 'o' : 'i'}
                          </p>
                        </div>
                        {stats.available > 0 && (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                              active ? 'bg-emerald-500 text-white' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            }`}
                          >
                            {formatMoneyShort(stats.available)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {activeStatementModel && (
                <ModelStatementView
                  model={activeStatementModel}
                  transactions={accounting.transactions}
                  payments={accounting.modelPayments}
                  settings={settings}
                  onCreatePayment={onCreateModelPayment}
                  onToggleClientPaid={onToggleClientPaid}
                  onAddFeeExpense={() => setAddTxOpen({ mode: 'manual', modelId: activeStatementModel.id })}
                  onToast={onToast}
                />
              )}
            </div>
          )}

          {activeTab === 'reports' && (
            <>
              <AiForecastBanner />
              <RightsRadarStrip />

              {/* Report 4-Pillar KPI Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
                <div className="rounded-xl border border-[#111111] bg-[#111111] text-white p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-white/60">Fatturato Cliente</p>
                  <p className="text-[22px] font-semibold mt-1 tabular-nums">{formatMoney(reportPillars.clientTotalBilled)}</p>
                  <p className="text-[10.5px] text-white/70 mt-1 tabular-nums">
                    Lordo {formatMoneyShort(reportPillars.modelGrossFees)} + Fee {formatMoneyShort(reportPillars.clientAgencyFees)} + Spese {formatMoneyShort(reportPillars.billableExpenses)}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E5E5E5] bg-white p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#8A8A8A]">Spese Accessorie</p>
                  <p className="text-[22px] font-semibold text-[#111111] mt-1 tabular-nums">{formatMoney(reportPillars.passThroughExpenses)}</p>
                  <p className="text-[10.5px] text-[#8A8A8A] mt-1 tabular-nums">
                    Billable {formatMoneyShort(reportPillars.billableExpenses)} · Hold {formatMoneyShort(reportPillars.nonBillableExpenses)}
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">Netto Modella</p>
                  <p className="text-[22px] font-semibold text-emerald-700 mt-1 tabular-nums">{formatMoney(reportPillars.modelNetPayout)}</p>
                  <p className="text-[10.5px] text-emerald-800/80 mt-1 tabular-nums">
                    −{formatMoneyShort(reportPillars.modelCommissions)} tratt. + {formatMoneyShort(reportPillars.modelReimbursements)} rimb.
                  </p>
                </div>
                <div className="rounded-xl border border-[#111111]/25 bg-[#F4F1EA] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#111111]/70">Guadagno Agenzia</p>
                    <span className="px-2 py-0.5 rounded-full bg-[#111111] text-white text-[9.5px] font-bold tabular-nums">
                      {reportPillars.agencyMarginPct.toFixed(1)}%
                    </span>
                  </div>
                  <p className="text-[22px] font-semibold text-[#111111] mt-1 tabular-nums">{formatMoney(reportPillars.agencyNetProfit)}</p>
                  <p className="text-[10.5px] text-[#6B6B6B] mt-1 tabular-nums">
                    Fee {formatMoneyShort(reportPillars.clientAgencyFees)} + Tratt. {formatMoneyShort(reportPillars.modelCommissions)}
                  </p>
                </div>
              </div>

              {/* Report Switcher & Filters */}
              <div className="flex flex-wrap items-center gap-2 bg-white border border-[#E5E5E5] rounded-xl p-3">
                <div className="flex rounded-lg bg-[#F8F8F7] p-0.5">
                  {([
                    ['models', 'Models Report'],
                    ['clients', 'Clients Report'],
                    ['bookers', 'Bookers Report'],
                  ] as Array<[ReportScope, string]>).map(([id, lbl]) => (
                    <button
                      key={id}
                      onClick={() => setReportScope(id)}
                      className={`px-3 py-1 rounded-md text-[11.5px] font-semibold transition-colors ${
                        reportScope === id ? 'bg-white text-[#111111] shadow-sm' : 'text-[#8A8A8A] hover:text-[#111111]'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
                <select value={repMonth} onChange={(e) => setRepMonth(e.target.value)} className="px-2.5 py-1.5 text-[12px] bg-[#F8F8F7] rounded-lg outline-none">
                  <option value="ALL">Tutti i mesi</option>
                  {periods.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
                <select value={repDivision} onChange={(e) => setRepDivision(e.target.value)} className="px-2.5 py-1.5 text-[12px] bg-[#F8F8F7] rounded-lg outline-none">
                  <option value="ALL">Tutti i dipartimenti</option>
                  {DIVISIONS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
                <select value={repBooker} onChange={(e) => setRepBooker(e.target.value)} className="px-2.5 py-1.5 text-[12px] bg-[#F8F8F7] rounded-lg outline-none">
                  <option value="ALL">Tutti i booker</option>
                  {bookers.map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
                <select value={repStatus} onChange={(e) => setRepStatus(e.target.value as typeof repStatus)} className="px-2.5 py-1.5 text-[12px] bg-[#F8F8F7] rounded-lg outline-none">
                  <option value="all">Stato: All</option>
                  <option value="paid">Solo Paid</option>
                  <option value="unpaid">Solo Unpaid</option>
                </select>
                <button
                  onClick={handleExportCsv}
                  className="ml-auto flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A]"
                >
                  <Download className="w-3.5 h-3.5" /> Export to CSV
                </button>
              </div>

              {/* Report Table — Exact 4 Columns */}
              <div className="rounded-xl border border-[#E5E5E5] bg-white overflow-x-auto">
                <table className="w-full text-left border-collapse text-[12.5px]">
                  <thead>
                    <tr className="bg-[#FAFAF9] border-b border-[#E5E5E5] text-[10px] font-bold uppercase tracking-wider text-[#8A8A8A]">
                      <th className="px-5 py-3">
                        {reportScope === 'models' ? 'Modella' : reportScope === 'clients' ? 'Cliente' : 'Booker'}
                      </th>
                      <th className="px-4 py-3 text-center">Voci</th>
                      <th className="px-4 py-3 text-right">Fatturato Cliente</th>
                      <th className="px-4 py-3 text-right">Spese Accessorie</th>
                      <th className="px-4 py-3 text-right">Netto Modella</th>
                      <th className="px-5 py-3 text-right">Guadagno Agenzia</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEFED]">
                    {reportRows.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-5 py-12 text-center text-[#8A8A8A]">
                          Nessun dato per i filtri selezionati.
                        </td>
                      </tr>
                    ) : (
                      reportRows.map((row) => (
                        <tr key={row.key} className="hover:bg-[#FAFAF9]">
                          <td className="px-5 py-3.5">
                            <p className="font-semibold text-[#111111]">{row.label}</p>
                            {row.sub && <p className="text-[11px] text-[#8A8A8A]">{row.sub}</p>}
                          </td>
                          <td className="px-4 py-3.5 text-center text-[#6B6B6B]">{row.count}</td>
                          <td className="px-4 py-3.5 text-right tabular-nums font-semibold text-[#111111]">
                            {formatMoney(row.summary.clientTotalBilled)}
                          </td>
                          <td className="px-4 py-3.5 text-right tabular-nums text-[#6B6B6B]">
                            {formatMoney(row.summary.passThroughExpenses)}
                          </td>
                          <td className="px-4 py-3.5 text-right tabular-nums font-semibold text-emerald-700">
                            {formatMoney(row.summary.modelNetPayout)}
                          </td>
                          <td className="px-5 py-3.5 text-right tabular-nums">
                            <span className="font-semibold text-[#111111]">
                              {formatMoney(row.summary.agencyNetProfit)}
                            </span>
                            <span className="block text-[10px] text-[#8A8A8A]">
                              {row.summary.agencyMarginPct.toFixed(1)}%
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  {reportRows.length > 0 && (
                    <tfoot>
                      <tr className="bg-[#111111] text-white font-semibold">
                        <td className="px-5 py-3.5">Totale Generale</td>
                        <td className="px-4 py-3.5 text-center tabular-nums">{reportTxs.length}</td>
                        <td className="px-4 py-3.5 text-right tabular-nums">
                          {formatMoney(reportPillars.clientTotalBilled)}
                        </td>
                        <td className="px-4 py-3.5 text-right tabular-nums text-white/80">
                          {formatMoney(reportPillars.passThroughExpenses)}
                        </td>
                        <td className="px-4 py-3.5 text-right tabular-nums text-emerald-300">
                          {formatMoney(reportPillars.modelNetPayout)}
                        </td>
                        <td className="px-5 py-3.5 text-right tabular-nums">
                          {formatMoney(reportPillars.agencyNetProfit)}
                          <span className="block text-[10px] text-white/70 font-normal">
                            {reportPillars.agencyMarginPct.toFixed(1)}%
                          </span>
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Modals */}
      {addTxOpen && (
        <AddTransactionModal
          models={models}
          projects={booking.projects}
          defaultModelId={addTxOpen.modelId}
          initialMode={addTxOpen.mode}
          onAdd={(tx) => {
            onAddTransaction(tx);
            onToast(`Transazione "${tx.description}" salvata`);
          }}
          onClose={() => setAddTxOpen(null)}
        />
      )}

      {createInvOpen && (
        <CreateInvoiceModal
          transactions={accounting.transactions}
          models={models}
          bankAccounts={accounting.bankAccounts}
          existingInvoicesCount={accounting.invoices.length}
          initialClient={createInvOpen.client}
          initialSelectedIds={createInvOpen.ids}
          onCreate={(inv, ids) => {
            onCreateInvoice(inv, ids);
            setSelectedBillIds([]);
            onTabChange('invoices');
            setPreviewInv({ id: inv.id });
            onToast(`Bozza fattura ${inv.invoiceNumber} creata`);
          }}
          onClose={() => setCreateInvOpen(null)}
        />
      )}

      {activePreviewInvoice && (
        <InvoicePreviewModal
          invoice={activePreviewInvoice}
          bankAccount={accounting.bankAccounts.find((b) => b.id === activePreviewInvoice.bankAccountId)}
          settings={settings}
          projects={booking.projects}
          initialShowReminder={previewInv?.openReminder}
          onConfirmInvoice={onConfirmInvoice}
          onTogglePaid={onToggleInvoicePaid}
          onClose={() => setPreviewInv(null)}
          onToast={onToast}
        />
      )}
    </div>
  );
}

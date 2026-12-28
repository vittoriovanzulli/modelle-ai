import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CalendarCheck2,
  CalendarDays,
  CheckCircle2,
  Clock,
  Command,
  EyeOff,
  FileText,
  Inbox,
  MapPin,
  Package,
  Pencil,
  Receipt,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
  TrendingUp,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import type { DashboardMetrics, TodayOnSetItem } from '../../lib/dashboardAnalytics';
import { formatMoney, type Invoice } from '../../lib/accountingTypes';
import type { UsageRightsContract } from '../../lib/usageRightsTypes';
import type { Model } from '../../lib/types';
import type { TodoTask } from '../../lib/modelDetail';
import PersistentTodoCard from '../PersistentTodoCard';

export interface ExpiringRightsAlertItem {
  contract: UsageRightsContract;
  daysRemaining: number;
  modelName: string;
}

interface Props {
  metrics: DashboardMetrics;
  userName: string;
  agencyName: string;
  expiringRights?: ExpiringRightsAlertItem[];
  onProposeRenewal?: (contract: UsageRightsContract) => void;
  onDismissRightsAlert?: (contractId: string) => void;
  onEditRightsContract?: (contract: UsageRightsContract) => void;
  onDeleteRightsContract?: (contractId: string) => void;
  onOpenCommandBar: () => void;
  onOpenClientRequests: () => void;
  onConfirmOptionEvent: (eventId: string) => void;
  onOpenConflictResolver: () => void;
  onOpenCompliance: () => void;
  onSendInvoiceReminder: (invoice: Invoice) => void;
  onOpenCallSheet: (item: TodayOnSetItem) => void;
  onOpenModel: (model: Model) => void;
  onOpenBooking: () => void;
  onOpenPackages: () => void;
  onOpenAccounting: () => void;
  onOpenAiPackageBuilder: () => void;
  agencyTodos?: TodoTask[];
  onToggleAgencyTodo?: (todoId: string) => void;
  onAddAgencyTodo?: (task: Omit<TodoTask, 'id'>) => void;
  onDeleteAgencyTodo?: (todoId: string) => void;
  onUpdateAgencyTodo?: (todoId: string, patch: Partial<Omit<TodoTask, 'id'>>) => void;
}

const DISMISSED_URGENT_KEY = 'dismissedUrgentActions';

function loadDismissedUrgentActions(): string[] {
  try {
    const raw = localStorage.getItem(DISMISSED_URGENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function saveDismissedUrgentActions(ids: string[]): void {
  try {
    localStorage.setItem(DISMISSED_URGENT_KEY, JSON.stringify(ids));
  } catch {
    // ignore quota/private mode errors
  }
}

export default function DashboardView({
  metrics,
  userName,
  agencyName,
  expiringRights,
  onProposeRenewal,
  onDismissRightsAlert,
  onEditRightsContract,
  onDeleteRightsContract,
  onOpenCommandBar,
  onOpenClientRequests,
  onConfirmOptionEvent,
  onOpenConflictResolver,
  onOpenCompliance,
  onSendInvoiceReminder,
  onOpenCallSheet,
  onOpenModel,
  onOpenBooking,
  onOpenPackages,
  onOpenAccounting,
  onOpenAiPackageBuilder,
  agencyTodos = [],
  onToggleAgencyTodo,
  onAddAgencyTodo,
  onDeleteAgencyTodo,
  onUpdateAgencyTodo,
}: Props) {
  const [leaderboardTab, setLeaderboardTab] = useState<'models' | 'bookers'>('models');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [dismissedIds, setDismissedIds] = useState<string[]>(() => loadDismissedUrgentActions());
  const [showDismissed, setShowDismissed] = useState(false);
  const [undoToast, setUndoToast] = useState<{ id: string; label: string } | null>(null);
  const undoTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
      }
    };
  }, []);

  const dismissedSet = new Set(dismissedIds);

  const dismissUrgentAction = (id: string, label: string) => {
    setDismissedIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      saveDismissedUrgentActions(next);
      return next;
    });
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
    }
    setUndoToast({ id, label });
    undoTimerRef.current = window.setTimeout(() => {
      setUndoToast(null);
      undoTimerRef.current = null;
    }, 5000);
  };

  const restoreUrgentAction = (id: string) => {
    setDismissedIds((prev) => {
      const next = prev.filter((x) => x !== id);
      saveDismissedUrgentActions(next);
      return next;
    });
    if (undoToast?.id === id) {
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
        undoTimerRef.current = null;
      }
      setUndoToast(null);
    }
  };

  const restoreAllVisibleDismissed = () => {
    const activeFeedIds = new Set(allUrgentIds);
    setDismissedIds((prev) => {
      const next = prev.filter((id) => !activeFeedIds.has(id));
      saveDismissedUrgentActions(next);
      return next;
    });
    setShowDismissed(false);
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    setUndoToast(null);
  };

  const activeExpiringRights = expiringRights ?? metrics.urgent.expiringRights ?? [];

  const firstName = userName.split(' ')[0] || userName;
  const allUrgentIds = [
    ...metrics.urgent.pendingRequests.map((req) => `req:${req.id}`),
    ...metrics.urgent.conflicts.map((cf) => `conflict:${cf.id}`),
    ...metrics.urgent.optionsToConfirm.map((item) => `option:${item.event.id}`),
    ...metrics.urgent.overdueInvoices.map((inv) => `invoice:${inv.id}`),
    ...metrics.urgent.complianceAlerts.map((al) => `compliance:${al.model.id}`),
    ...activeExpiringRights.map((r) => `rights:${r.contract.id}`),
  ];

  const hiddenCount = allUrgentIds.filter((id) => dismissedSet.has(id)).length;
  const totalUrgent = allUrgentIds.length - hiddenCount;
  const displayedCount = showDismissed ? allUrgentIds.length : totalUrgent;

  const visibleRequests = metrics.urgent.pendingRequests.filter(
    (req) => showDismissed || !dismissedSet.has(`req:${req.id}`),
  );
  const visibleConflicts = metrics.urgent.conflicts.filter(
    (cf) => showDismissed || !dismissedSet.has(`conflict:${cf.id}`),
  );
  const visibleOptions = metrics.urgent.optionsToConfirm.filter(
    (item) => showDismissed || !dismissedSet.has(`option:${item.event.id}`),
  );
  const visibleInvoices = metrics.urgent.overdueInvoices.filter(
    (inv) => showDismissed || !dismissedSet.has(`invoice:${inv.id}`),
  );
  const visibleCompliance = metrics.urgent.complianceAlerts.filter(
    (al) => showDismissed || !dismissedSet.has(`compliance:${al.model.id}`),
  );
  const visibleRights = activeExpiringRights.filter(
    (r) => showDismissed || !dismissedSet.has(`rights:${r.contract.id}`),
  );

  return (
    <main className="flex-1 overflow-y-auto px-3.5 sm:px-7 py-4 sm:py-6 pb-24 md:pb-6 bg-[#F8F8F7]">
      <div className="max-w-[1380px] mx-auto space-y-6 pb-12">
        {/* 1. Editorial Hero Banner "Morning Briefing" */}
        <section className="rounded-2xl bg-[#111111] text-white p-6 sm:p-8 shadow-sm relative overflow-hidden">
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-2.5 max-w-3xl">
              <div className="flex flex-wrap items-center gap-2 text-[10.5px] font-bold uppercase tracking-[0.2em] text-white/60">
                <Sparkles className="w-3.5 h-3.5 text-white" />
                <span>AI Morning Briefing · {agencyName}</span>
                <span>·</span>
                <span>{metrics.greetingDateLabel}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight leading-tight">
                Buongiorno, {firstName}.
              </h1>
              <p className="text-[13.5px] sm:text-[14px] text-white/75 leading-relaxed">
                Oggi hai{' '}
                <strong className="text-white">
                  {metrics.modelsOnSetToday}{' '}
                  {metrics.modelsOnSetToday === 1 ? 'modella sul set' : 'modelle sul set'}
                </strong>
                ,{' '}
                <strong className="text-white">
                  {metrics.optionsExpiringSoon}{' '}
                  {metrics.optionsExpiringSoon === 1 ? 'opzione' : 'opzioni'} in scadenza
                </strong>{' '}
                nei prossimi giorni,{' '}
                <strong className="text-white">
                  {metrics.pendingRequestsCount}{' '}
                  {metrics.pendingRequestsCount === 1 ? 'richiesta cliente' : 'richieste cliente'}
                </strong>{' '}
                in attesa nella Inbox e{' '}
                <strong className="text-white">
                  {formatMoney(metrics.projectedWeekRevenue, 'EUR')}
                </strong>{' '}
                di commissioni previste in settimana.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                onClick={onOpenCommandBar}
                className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white text-[#111111] text-[12px] font-semibold hover:bg-neutral-100 transition-colors"
              >
                <Command className="w-3.5 h-3.5" />
                AI Command Bar (⌘K)
              </button>
              <button
                onClick={onOpenClientRequests}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/15 text-white text-[12px] font-semibold hover:bg-white/15 transition-colors"
              >
                <Inbox className="w-3.5 h-3.5" />
                Inbox ({metrics.pendingRequestsCount})
              </button>
              <button
                onClick={onOpenAiPackageBuilder}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/15 text-white text-[12px] font-semibold hover:bg-white/15 transition-colors"
              >
                <Package className="w-3.5 h-3.5" />
                AI Package
              </button>
            </div>
          </div>
          <div className="pointer-events-none absolute -right-16 -top-20 w-72 h-72 rounded-full bg-white/[0.04] blur-2xl" />
        </section>

        {/* Usage & Exclusivity Radar */}
        {activeExpiringRights.length > 0 && (() => {
          const sentCount = activeExpiringRights.filter((item) => Boolean(item.contract.renewalProposal)).length;
          const pendingCount = activeExpiringRights.length - sentCount;
          const allSent = pendingCount === 0;
          return (
            <section
              className={`rounded-2xl border p-4 sm:p-5 space-y-3 transition-colors ${
                allSent
                  ? 'border-emerald-200 bg-emerald-50/60'
                  : 'border-amber-300 bg-amber-50/70'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                      allSent
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {allSent ? <CheckCircle2 className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
                  </span>
                  <div>
                    <p
                      className={`text-[10px] font-bold uppercase tracking-[0.18em] ${
                        allSent ? 'text-emerald-800' : 'text-amber-800'
                      }`}
                    >
                      Usage &amp; Exclusivity Radar
                    </p>
                    <p className="text-[12.5px] font-semibold text-[#111111]">
                      {allSent
                        ? `${sentCount} ${sentCount === 1 ? 'proposta di rinnovo inviata' : 'proposte di rinnovo inviate'} — in attesa di risposta cliente`
                        : `${pendingCount} ${pendingCount === 1 ? 'diritto d’uso in scadenza' : 'diritti d’uso in scadenza'} entro 30 giorni${sentCount > 0 ? ` · ${sentCount} ${sentCount === 1 ? 'proposta inviata' : 'proposte inviate'}` : ''}`}
                    </p>
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold uppercase tracking-wider ${
                    allSent
                      ? 'bg-emerald-200/70 text-emerald-900'
                      : 'bg-amber-200/70 text-amber-900'
                  }`}
                >
                  {allSent ? 'Proposte Inviate' : 'Upsell Attivo'}
                </span>
              </div>

              <div className="space-y-2">
                {activeExpiringRights.map(({ contract, daysRemaining, modelName }) => {
                  const proposal = contract.renewalProposal;
                  const isConfirming = confirmDeleteId === contract.id;
                  return (
                    <div
                      key={contract.id}
                      className={`rounded-xl border bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-3 transition-colors ${
                        proposal ? 'border-emerald-200' : 'border-amber-200'
                      }`}
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-[13px] font-semibold text-[#111111]">
                            {proposal ? (
                              <>
                                Proposta di rinnovo inviata: {contract.campaignTitle} per {modelName}
                              </>
                            ) : (
                              <>
                                Scadenza Diritti tra{' '}
                                <span className={daysRemaining <= 15 ? 'text-red-600' : 'text-amber-700'}>
                                  {daysRemaining} giorni
                                </span>
                                : {contract.campaignTitle} per {modelName}
                              </>
                            )}
                          </p>
                          {proposal && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold">
                              <CheckCircle2 className="w-3 h-3" /> Inviata via {proposal.via}
                            </span>
                          )}
                        </div>
                        <p className="text-[11.5px] text-[#6B6B6B]">
                          Cliente: <strong>{contract.client}</strong> · Scade tra{' '}
                          <strong>{daysRemaining} gg</strong> · Territorio: {contract.territory}
                          {contract.exclusivityEnabled && contract.exclusivityCategory
                            ? ` · Esclusiva: ${contract.exclusivityCategory}`
                            : ''}
                        </p>
                        {proposal && (
                          <p className="text-[11px] font-medium text-emerald-700">
                            Proposta inviata il {new Date(proposal.sentAt).toLocaleDateString('it-IT')} · Estensione +{proposal.extensionMonths} mesi · {formatMoney(proposal.proposedFeeEur, 'EUR')}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {isConfirming ? (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-red-50 border border-red-200 text-[11px]">
                            <span className="font-semibold text-red-800">Eliminare avviso?</span>
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteRightsContract?.(contract.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2 py-0.5 rounded bg-red-600 text-white font-semibold hover:bg-red-700"
                            >
                              Sì
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-0.5 rounded bg-white border border-red-200 text-red-800 font-medium"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <>
                            {onProposeRenewal && (
                              <button
                                onClick={() => onProposeRenewal(contract)}
                                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-[11.5px] font-semibold transition-colors whitespace-nowrap ${
                                  proposal
                                    ? 'bg-white border border-[#E5E5E5] text-[#111111] hover:border-[#111111]'
                                    : 'bg-[#111111] text-white hover:bg-[#2A2A2A]'
                                }`}
                              >
                                <Sparkles className="w-3.5 h-3.5" />
                                {proposal ? 'Rinvia Proposta' : 'Proponi Rinnovo (Upsell)'}
                              </button>
                            )}
                            {onDismissRightsAlert && (
                              <button
                                type="button"
                                onClick={() => onDismissRightsAlert(contract.id)}
                                title="Nascondi avviso (il contratto e l’esclusiva restano attivi)"
                                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-[#E5E5E5] bg-white text-[11.5px] font-medium text-[#6B6B6B] hover:text-[#111111] hover:border-[#111111] transition-colors whitespace-nowrap"
                              >
                                <EyeOff className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Nascondi</span>
                              </button>
                            )}
                            {onEditRightsContract && (
                              <button
                                type="button"
                                onClick={() => onEditRightsContract(contract)}
                                title="Modifica contratto diritti"
                                className="p-2 rounded-lg border border-[#E5E5E5] bg-white text-[#6B6B6B] hover:text-[#111111] hover:border-[#111111] transition-colors"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {onDeleteRightsContract && (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(contract.id)}
                                title="Elimina avviso e contratto diritti"
                                className="p-2 rounded-lg border border-[#E5E5E5] bg-white text-[#8A8A8A] hover:text-red-600 hover:bg-red-50 hover:border-red-200 transition-colors"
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
            </section>
          );
        })()}

        {/* 2. Four Minimalist Strategic KPI Cards */}
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl bg-white border border-[#E5E5E5] p-5 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#8A8A8A]">
                Active Bookings &amp; Jobs
              </p>
              <CalendarDays className="w-4 h-4 text-[#8A8A8A]" />
            </div>
            <div className="flex items-baseline gap-2.5">
              <span className="text-3xl font-semibold text-[#111111] tracking-tight tabular-nums">
                {metrics.kpis.activeBookingsCount}
              </span>
              <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-md">
                <TrendingUp className="w-3 h-3" />+{metrics.kpis.activeBookingsDeltaPct}%
              </span>
            </div>
            <p className="text-[11.5px] text-[#8A8A8A]">Mese corrente · vs mese scorso</p>
          </div>

          <div className="rounded-2xl bg-white border border-[#E5E5E5] p-5 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#8A8A8A]">
                Option-to-Job Rate
              </p>
              <CalendarCheck2 className="w-4 h-4 text-[#8A8A8A]" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-semibold text-[#111111] tracking-tight tabular-nums">
                {metrics.kpis.conversionRatePct}%
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#F0F0EF] overflow-hidden">
              <div
                className="h-full bg-[#111111] rounded-full transition-all duration-500"
                style={{ width: `${metrics.kpis.conversionRatePct}%` }}
              />
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-[#E5E5E5] p-5 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#8A8A8A]">
                Projected Agency Revenue
              </p>
              <Receipt className="w-4 h-4 text-[#8A8A8A]" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-semibold text-[#111111] tracking-tight tabular-nums">
                {formatMoney(metrics.kpis.projectedAgencyRevenue, 'EUR')}
              </span>
            </div>
            <button
              onClick={onOpenAccounting}
              className="text-left text-[11.5px] text-[#6B6B6B] hover:text-[#111111] inline-flex items-center gap-1 font-medium"
            >
              Margine reale da movimenti <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>

          <div className="rounded-2xl bg-white border border-[#E5E5E5] p-5 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#8A8A8A]">
                Roster Utilization
              </p>
              <Users className="w-4 h-4 text-[#8A8A8A]" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-semibold text-[#111111] tracking-tight tabular-nums">
                {metrics.kpis.rosterUtilizationPct}%
              </span>
              <span className="text-[11.5px] text-[#8A8A8A]">
                ({metrics.kpis.inTownBusy}/{metrics.kpis.inTownTotal} In Town)
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#F0F0EF] overflow-hidden">
              <div
                className="h-full bg-emerald-600 rounded-full transition-all duration-500"
                style={{ width: `${metrics.kpis.rosterUtilizationPct}%` }}
              />
            </div>
          </div>
        </section>

        {/* 3. Middle Grid: Actionable Urgent Feed + Today on Set */}
        <section className="grid gap-5 lg:grid-cols-12">
          {/* Urgent Action Feed */}
          <div className="lg:col-span-7 rounded-2xl bg-white border border-[#E5E5E5] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EFEFED] flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8A8A8A]">
                  Coda Operativa Prioritaria
                </p>
                <h2 className="text-[15.5px] font-semibold text-[#111111] tracking-tight mt-0.5">
                  Urgent Action Feed ({totalUrgent})
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {hiddenCount > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowDismissed((prev) => !prev)}
                      className="text-[11px] font-semibold text-[#6B6B6B] hover:text-[#111111] underline underline-offset-2 whitespace-nowrap"
                    >
                      {showDismissed
                        ? `Nascondi archiviate (${hiddenCount})`
                        : `Mostra nascoste (${hiddenCount})`}
                    </button>
                    <button
                      type="button"
                      onClick={restoreAllVisibleDismissed}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#111111] hover:text-[#525252] whitespace-nowrap"
                    >
                      <RotateCcw className="w-3 h-3" /> Ripristina avvisi
                    </button>
                  </>
                )}
                <button
                  onClick={onOpenBooking}
                  className="text-[11.5px] font-semibold text-[#6B6B6B] hover:text-[#111111] inline-flex items-center gap-1 whitespace-nowrap"
                >
                  Calendario <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="p-4 space-y-2.5 flex-1 overflow-y-auto max-h-[430px]">
              {displayedCount === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                  <p className="text-[13.5px] font-semibold text-[#111111]">
                    Tutte le priorità sono sotto controllo!
                  </p>
                  <p className="text-[12px] text-[#8A8A8A]">
                    Nessuna richiesta, conflitto o fattura scaduta in sospeso.
                  </p>
                  {hiddenCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowDismissed(true)}
                      className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E5E5] bg-[#FAFAF9] text-[11.5px] font-semibold text-[#111111] hover:border-[#111111]"
                    >
                      Mostra nascoste ({hiddenCount})
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {/* Pending Client Requests */}
                  {visibleRequests.map((req) => {
                    const actionId = `req:${req.id}`;
                    const isDismissed = dismissedSet.has(actionId);
                    return (
                      <div
                        key={req.id}
                        className={`rounded-xl border border-amber-200 bg-amber-50/40 p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                          isDismissed ? 'opacity-65' : ''
                        }`}
                      >
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <span className="w-8 h-8 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                            <Inbox className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                                Client Request · {req.client}
                              </p>
                              {isDismissed && (
                                <span className="px-1.5 py-0.5 rounded bg-stone-200 text-stone-700 text-[9px] font-bold uppercase">
                                  Nascosta
                                </span>
                              )}
                            </div>
                            <p className="text-[13px] font-semibold text-[#111111] truncate">
                              {`${req.optionType === 'Direct Booking' ? 'Confirmed Job' : req.optionType === 'Casting Request' ? 'Casting' : req.optionType} — ${req.dates.join(', ')}`}
                            </p>
                            <p className="text-[11px] text-[#6B6B6B] truncate">
                              Da {req.recipientName} · {req.modelIds.length}{' '}
                              {req.modelIds.length === 1 ? 'modella' : 'modelle'}
                              {req.offeredFeeEur ? ` · Budget €${req.offeredFeeEur.toLocaleString('it-IT')}` : ''}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={onOpenClientRequests}
                            className="px-3 py-1.5 rounded-lg bg-[#111111] text-white text-[11.5px] font-semibold hover:bg-[#2A2A2A] whitespace-nowrap"
                          >
                            Apri Inbox
                          </button>
                          {isDismissed ? (
                            <button
                              type="button"
                              onClick={() => restoreUrgentAction(actionId)}
                              title="Ripristina avviso"
                              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11px] font-semibold text-[#111111] hover:border-[#111111]"
                            >
                              <RotateCcw className="w-3 h-3" /> Ripristina
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => dismissUrgentAction(actionId, `Client Request ${req.client}`)}
                              title="Ignora / Elimina dall'elenco"
                              aria-label={`Ignora richiesta cliente ${req.client}`}
                              className="p-1.5 rounded-lg border border-transparent text-[#8A8A8A] hover:text-red-600 hover:bg-red-50 hover:border-red-200 transition-colors"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {/* Booking Conflicts */}
                  {visibleConflicts.map((cf) => {
                    const actionId = `conflict:${cf.id}`;
                    const isDismissed = dismissedSet.has(actionId);
                    return (
                      <div
                        key={cf.id}
                        className={`rounded-xl border border-red-200 bg-red-50/30 p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                          isDismissed ? 'opacity-65' : ''
                        }`}
                      >
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <span className="w-8 h-8 rounded-lg bg-red-100 text-red-700 flex items-center justify-center shrink-0">
                            <AlertTriangle className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-red-700">
                                Conflitto Calendario · {cf.date}
                              </p>
                              {isDismissed && (
                                <span className="px-1.5 py-0.5 rounded bg-stone-200 text-stone-700 text-[9px] font-bold uppercase">
                                  Nascosta
                                </span>
                              )}
                            </div>
                            <p className="text-[13px] font-semibold text-[#111111] truncate">
                              {cf.modelName} — {cf.primaryEvent.title} / {cf.secondaryEvent.title}
                            </p>
                            <p className="text-[11px] text-[#6B6B6B] line-clamp-1">{cf.recommendation}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={onOpenConflictResolver}
                            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-600 text-white text-[11.5px] font-semibold hover:bg-red-700 whitespace-nowrap"
                          >
                            <Sparkles className="w-3 h-3" /> Risolvi con AI
                          </button>
                          {isDismissed ? (
                            <button
                              type="button"
                              onClick={() => restoreUrgentAction(actionId)}
                              title="Ripristina avviso"
                              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11px] font-semibold text-[#111111] hover:border-[#111111]"
                            >
                              <RotateCcw className="w-3 h-3" /> Ripristina
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => dismissUrgentAction(actionId, `Conflitto ${cf.modelName}`)}
                              title="Ignora / Elimina dall'elenco"
                              aria-label={`Ignora conflitto ${cf.modelName}`}
                              className="p-1.5 rounded-lg border border-transparent text-[#8A8A8A] hover:text-red-600 hover:bg-red-50 hover:border-red-200 transition-colors"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {/* Options to confirm */}
                  {visibleOptions.map((item) => {
                    const actionId = `option:${item.event.id}`;
                    const isDismissed = dismissedSet.has(actionId);
                    return (
                      <div
                        key={item.event.id}
                        className={`rounded-xl border border-[#E5E5E5] bg-[#FAFAF9] p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                          isDismissed ? 'opacity-65' : ''
                        }`}
                      >
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <span className="w-8 h-8 rounded-lg bg-white border border-[#E5E5E5] text-[#111111] flex items-center justify-center shrink-0">
                            <Clock className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-[#8A8A8A]">
                                Opzione da confermare ·{' '}
                                {item.daysUntil <= 0
                                  ? 'Oggi'
                                  : item.daysUntil === 1
                                    ? 'Domani'
                                    : `Tra ${item.daysUntil} gg`}
                              </p>
                              {isDismissed && (
                                <span className="px-1.5 py-0.5 rounded bg-stone-200 text-stone-700 text-[9px] font-bold uppercase">
                                  Nascosta
                                </span>
                              )}
                            </div>
                            <p className="text-[13px] font-semibold text-[#111111] truncate">
                              {item.project.client} — {item.event.title}
                            </p>
                            <p className="text-[11px] text-[#6B6B6B] truncate">
                              {item.models.map((m) => m.name).join(', ') || 'Nessuna modella'} ·{' '}
                              {item.event.startDate}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() => onConfirmOptionEvent(item.event.id)}
                            className="px-3 py-1.5 rounded-lg bg-[#111111] text-white text-[11.5px] font-semibold hover:bg-[#2A2A2A] whitespace-nowrap"
                          >
                            Confirm Job
                          </button>
                          {isDismissed ? (
                            <button
                              type="button"
                              onClick={() => restoreUrgentAction(actionId)}
                              title="Ripristina avviso"
                              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11px] font-semibold text-[#111111] hover:border-[#111111]"
                            >
                              <RotateCcw className="w-3 h-3" /> Ripristina
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => dismissUrgentAction(actionId, `Opzione ${item.event.title}`)}
                              title="Ignora / Elimina dall'elenco"
                              aria-label={`Ignora opzione ${item.event.title}`}
                              className="p-1.5 rounded-lg border border-transparent text-[#8A8A8A] hover:text-red-600 hover:bg-red-50 hover:border-red-200 transition-colors"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {/* Overdue Invoices */}
                  {visibleInvoices.map((inv) => {
                    const actionId = `invoice:${inv.id}`;
                    const isDismissed = dismissedSet.has(actionId);
                    return (
                      <div
                        key={inv.id}
                        className={`rounded-xl border border-red-200 bg-white p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                          isDismissed ? 'opacity-65' : ''
                        }`}
                      >
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <span className="w-8 h-8 rounded-lg bg-red-50 text-red-700 flex items-center justify-center shrink-0">
                            <Receipt className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-red-700">
                                Fattura Scaduta · {inv.invoiceNumber}
                              </p>
                              {isDismissed && (
                                <span className="px-1.5 py-0.5 rounded bg-stone-200 text-stone-700 text-[9px] font-bold uppercase">
                                  Nascosta
                                </span>
                              )}
                            </div>
                            <p className="text-[13px] font-semibold text-[#111111] truncate">
                              {inv.client} — {formatMoney(inv.total, inv.currency)}
                            </p>
                            <p className="text-[11px] text-[#6B6B6B]">Scaduta il {inv.dueDate}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() => onSendInvoiceReminder(inv)}
                            className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 text-red-800 text-[11.5px] font-semibold hover:bg-red-100 whitespace-nowrap"
                          >
                            <Sparkles className="w-3 h-3" /> Invia Sollecito AI
                          </button>
                          {isDismissed ? (
                            <button
                              type="button"
                              onClick={() => restoreUrgentAction(actionId)}
                              title="Ripristina avviso"
                              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11px] font-semibold text-[#111111] hover:border-[#111111]"
                            >
                              <RotateCcw className="w-3 h-3" /> Ripristina
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => dismissUrgentAction(actionId, `Fattura ${inv.invoiceNumber}`)}
                              title="Ignora / Elimina dall'elenco"
                              aria-label={`Ignora fattura ${inv.invoiceNumber}`}
                              className="p-1.5 rounded-lg border border-transparent text-[#8A8A8A] hover:text-red-600 hover:bg-red-50 hover:border-red-200 transition-colors"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {/* Compliance Alerts */}
                  {visibleCompliance.map((al) => {
                    const actionId = `compliance:${al.model.id}`;
                    const isDismissed = dismissedSet.has(actionId);
                    const isCritical = al.severity === 'critical';
                    return (
                      <div
                        key={al.model.id}
                        className={`rounded-xl border bg-white p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                          isCritical ? 'border-red-200' : 'border-amber-200'
                        } ${isDismissed ? 'opacity-65' : ''}`}
                      >
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <span
                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                              isCritical ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            <ShieldAlert className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p
                                className={`text-[10px] font-bold uppercase tracking-wider ${
                                  isCritical ? 'text-red-700' : 'text-amber-700'
                                }`}
                              >
                                Compliance · {isCritical ? 'Critico' : 'Attenzione'}
                              </p>
                              {isDismissed && (
                                <span className="px-1.5 py-0.5 rounded bg-stone-200 text-stone-700 text-[9px] font-bold uppercase">
                                  Nascosta
                                </span>
                              )}
                            </div>
                            <p className="text-[13px] font-semibold text-[#111111] truncate">
                              {al.model.name} — {al.missingItems.join(', ')}
                            </p>
                            <p className="text-[11px] text-[#6B6B6B] line-clamp-1">
                              {al.upcomingConfirmedEventTitle
                                ? `Evento confermato: ${al.upcomingConfirmedEventTitle}${al.upcomingDate ? ` (${al.upcomingDate})` : ''}`
                                : 'Verifica documentazione nella scheda modella o in Management'}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onOpenModel(al.model)}
                            className="px-2.5 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11.5px] font-semibold text-[#111111] hover:border-[#111111] whitespace-nowrap"
                          >
                            Apri Scheda
                          </button>
                          <button
                            onClick={onOpenCompliance}
                            className={`px-3 py-1.5 rounded-lg border text-[11.5px] font-semibold whitespace-nowrap ${
                              isCritical
                                ? 'border-red-200 bg-red-50 text-red-800 hover:bg-red-100'
                                : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                            }`}
                          >
                            Verifica
                          </button>
                          {isDismissed ? (
                            <button
                              type="button"
                              onClick={() => restoreUrgentAction(actionId)}
                              title="Ripristina avviso"
                              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11px] font-semibold text-[#111111] hover:border-[#111111]"
                            >
                              <RotateCcw className="w-3 h-3" /> Ripristina
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => dismissUrgentAction(actionId, `Compliance ${al.model.name}`)}
                              title="Ignora / Elimina dall'elenco"
                              aria-label={`Ignora alert compliance ${al.model.name}`}
                              className="p-1.5 rounded-lg border border-transparent text-[#8A8A8A] hover:text-red-600 hover:bg-red-50 hover:border-red-200 transition-colors"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {/* Expiring Rights Renewals */}
                  {visibleRights.map(({ contract, daysRemaining, modelName }) => {
                    const actionId = `rights:${contract.id}`;
                    const isDismissed = dismissedSet.has(actionId);
                    const proposal = contract.renewalProposal;
                    return (
                      <div
                        key={actionId}
                        className={`rounded-xl border bg-white p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                          proposal ? 'border-emerald-200' : 'border-amber-200'
                        } ${isDismissed ? 'opacity-65' : ''}`}
                      >
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <span
                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                              proposal ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            <FileText className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p
                                className={`text-[10px] font-bold uppercase tracking-wider ${
                                  proposal ? 'text-emerald-700' : 'text-amber-700'
                                }`}
                              >
                                {proposal ? 'Rinnovo Proposto' : `Rinnovo Diritti · ${daysRemaining} gg`}
                              </p>
                              {isDismissed && (
                                <span className="px-1.5 py-0.5 rounded bg-stone-200 text-stone-700 text-[9px] font-bold uppercase">
                                  Nascosta
                                </span>
                              )}
                            </div>
                            <p className="text-[13px] font-semibold text-[#111111] truncate">
                              {contract.campaignTitle} — {modelName}
                            </p>
                            <p className="text-[11px] text-[#6B6B6B] truncate">
                              {contract.client} · {contract.territory}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {onProposeRenewal && (
                            <button
                              onClick={() => onProposeRenewal(contract)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#111111] text-white text-[11.5px] font-semibold hover:bg-[#2A2A2A] whitespace-nowrap"
                            >
                              <Sparkles className="w-3 h-3" /> {proposal ? 'Rinvia' : 'Rinnova'}
                            </button>
                          )}
                          {onEditRightsContract && (
                            <button
                              type="button"
                              onClick={() => onEditRightsContract(contract)}
                              title="Modifica contratto diritti"
                              aria-label={`Modifica diritti ${contract.campaignTitle}`}
                              className="p-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[#6B6B6B] hover:text-[#111111] hover:border-[#111111] transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {isDismissed ? (
                            <button
                              type="button"
                              onClick={() => restoreUrgentAction(actionId)}
                              title="Ripristina avviso"
                              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11px] font-semibold text-[#111111] hover:border-[#111111]"
                            >
                              <RotateCcw className="w-3 h-3" /> Ripristina
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => dismissUrgentAction(actionId, `Rinnovo ${contract.campaignTitle}`)}
                              title="Ignora / Elimina dall'elenco"
                              aria-label={`Ignora rinnovo diritti ${contract.campaignTitle}`}
                              className="p-1.5 rounded-lg border border-transparent text-[#8A8A8A] hover:text-red-600 hover:bg-red-50 hover:border-red-200 transition-colors"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </>
              )}
            </div>
          </div>

          {/* Today on Set (Live Agenda) */}
          <div className="lg:col-span-5 rounded-2xl bg-white border border-[#E5E5E5] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EFEFED] flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8A8A8A]">
                  Live Agenda
                </p>
                <h2 className="text-[15.5px] font-semibold text-[#111111] tracking-tight mt-0.5">
                  Today on Set
                </h2>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live
              </span>
            </div>

            <div className="p-4 space-y-3 flex-1 overflow-y-auto max-h-[430px]">
              {metrics.todayOnSet.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <CalendarDays className="w-8 h-8 text-[#C5C5C5] mx-auto" />
                  <p className="text-[13px] font-medium text-[#111111]">
                    Nessuno shooting confermato per oggi.
                  </p>
                </div>
              ) : (
                metrics.todayOnSet.map((item) => (
                  <div
                    key={item.event.id}
                    className="rounded-xl border border-[#E5E5E5] bg-[#FAFAF9] p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold uppercase tracking-wider ${
                              item.isToday
                                ? 'bg-[#111111] text-white'
                                : 'bg-white border border-[#E5E5E5] text-[#6B6B6B]'
                            }`}
                          >
                            {item.dateLabel}
                          </span>
                          <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#8A8A8A]">
                            {item.project.client}
                          </span>
                        </div>
                        <p className="text-[13px] font-semibold text-[#111111] mt-1 truncate">
                          {item.event.title}
                        </p>
                      </div>
                      <span className="text-[11px] font-bold text-[#111111] bg-white border border-[#E5E5E5] px-2 py-1 rounded-lg whitespace-nowrap shrink-0">
                        {item.event.startTime}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-[11px] text-[#6B6B6B]">
                      <MapPin className="w-3.5 h-3.5 shrink-0 text-[#8A8A8A]" />
                      <span className="truncate">{item.event.location}</span>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <div className="flex items-center -space-x-1.5">
                        {item.models.slice(0, 4).map((m) => (
                          <button
                            key={m.id}
                            onClick={() => onOpenModel(m)}
                            title={m.name}
                            className="w-7 h-7 rounded-full overflow-hidden border-2 border-white hover:z-10 transition-transform hover:scale-110"
                          >
                            <img src={m.cover} alt={m.name} className="w-full h-full object-cover" />
                          </button>
                        ))}
                        {item.models.length === 0 && (
                          <span className="text-[11px] text-[#8A8A8A]">Nessun talento assegnato</span>
                        )}
                      </div>
                      <button
                        onClick={() => onOpenCallSheet(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11px] font-semibold text-[#111111] hover:border-[#111111] transition-colors whitespace-nowrap"
                      >
                        <FileText className="w-3 h-3" /> Open Call Sheet
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        {/* 4. Bottom Grid: Visual Pipeline Funnel + Leaderboard */}
        <section className="grid gap-5 lg:grid-cols-12">
          {/* Pipeline Funnel */}
          <div className="lg:col-span-7 rounded-2xl bg-white border border-[#E5E5E5] p-5 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8A8A8A]">
                  Pipeline Commerciale
                </p>
                <h2 className="text-[15.5px] font-semibold text-[#111111] tracking-tight mt-0.5">
                  Funnel di Conversione Casting → Job
                </h2>
              </div>
              <button
                onClick={onOpenPackages}
                className="text-[11.5px] font-semibold text-[#6B6B6B] hover:text-[#111111] inline-flex items-center gap-1"
              >
                Packages <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-3.5">
              {metrics.pipeline.map((stage, idx) => (
                <div key={stage.id} className="space-y-1.5">
                  <div className="flex items-baseline justify-between text-[12px]">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold text-[#8A8A8A] tabular-nums">
                        0{idx + 1}
                      </span>
                      <span className="font-semibold text-[#111111]">{stage.label}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {stage.stepConversionPct !== null && (
                        <span className="text-[10.5px] text-[#8A8A8A]">
                          {stage.stepConversionPct}% conv.
                        </span>
                      )}
                      <span className="text-[15px] font-bold text-[#111111] tabular-nums">
                        {stage.count}
                      </span>
                    </div>
                  </div>
                  <div className="h-3 w-full rounded-full bg-[#F4F4F2] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        idx === 0
                          ? 'bg-neutral-300'
                          : idx === 1
                            ? 'bg-neutral-500'
                            : idx === 2
                              ? 'bg-amber-500'
                              : 'bg-[#111111]'
                      }`}
                      style={{ width: `${stage.pctOfFirst}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Top Models & Bookers Leaderboard */}
          <div className="lg:col-span-5 rounded-2xl bg-white border border-[#E5E5E5] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#111111]" />
                <h2 className="text-[15.5px] font-semibold text-[#111111] tracking-tight">
                  Leaderboard
                </h2>
              </div>
              <div className="flex rounded-lg bg-[#F8F8F7] p-0.5 border border-[#E5E5E5]">
                <button
                  onClick={() => setLeaderboardTab('models')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                    leaderboardTab === 'models'
                      ? 'bg-white text-[#111111] shadow-sm'
                      : 'text-[#8A8A8A]'
                  }`}
                >
                  Top Models
                </button>
                <button
                  onClick={() => setLeaderboardTab('bookers')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                    leaderboardTab === 'bookers'
                      ? 'bg-white text-[#111111] shadow-sm'
                      : 'text-[#8A8A8A]'
                  }`}
                >
                  Top Bookers
                </button>
              </div>
            </div>

            {leaderboardTab === 'models' ? (
              <div className="space-y-2">
                {metrics.topModels.map((entry, idx) => (
                  <button
                    key={entry.model.id}
                    onClick={() => onOpenModel(entry.model)}
                    className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-[#F8F8F7] transition-colors text-left"
                  >
                    <span className="w-5 text-[11px] font-bold text-[#8A8A8A] tabular-nums">
                      #{idx + 1}
                    </span>
                    <img
                      src={entry.model.cover}
                      alt={entry.model.name}
                      className="w-8 h-10 rounded-lg object-cover shrink-0 border border-[#E5E5E5]"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-semibold text-[#111111] truncate">
                        {entry.model.name}
                      </p>
                      <p className="text-[11px] text-[#8A8A8A]">
                        {entry.bookingsCount} booking · {entry.shortlistsCount} shortlist
                      </p>
                    </div>
                    <span className="px-2 py-0.5 rounded-md bg-[#F8F8F7] border border-[#E5E5E5] text-[10.5px] font-bold text-[#111111] tabular-nums">
                      {entry.score} pt
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="space-y-2">
                {metrics.topBookers.map((entry, idx) => (
                  <div
                    key={entry.name}
                    className="flex items-center gap-3 p-2.5 rounded-xl bg-[#FAFAF9] border border-[#EFEFED]"
                  >
                    <span className="w-5 text-[11px] font-bold text-[#8A8A8A] tabular-nums">
                      #{idx + 1}
                    </span>
                    <div className="w-8 h-8 rounded-full bg-[#111111] text-white flex items-center justify-center text-[10.5px] font-bold shrink-0">
                      {entry.name
                        .split(' ')
                        .map((p) => p[0])
                        .join('')
                        .slice(0, 2)
                        .toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-semibold text-[#111111] truncate">
                        {entry.name}
                      </p>
                      <p className="text-[11px] text-[#8A8A8A]">
                        {entry.bookingsCount} eventi · {entry.projectsCount} progetti
                      </p>
                    </div>
                    <span className="text-[12px] font-bold text-[#111111] tabular-nums">
                      {formatMoney(entry.revenueEstimate, 'EUR')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {onToggleAgencyTodo && onAddAgencyTodo && onDeleteAgencyTodo && (
          <section>
            <PersistentTodoCard
              title="To-Do List Agenzia"
              subtitle="Attività operative condivise e personali, salvate automaticamente."
              todos={agencyTodos}
              onToggle={onToggleAgencyTodo}
              onAdd={onAddAgencyTodo}
              onDelete={onDeleteAgencyTodo}
              onUpdate={onUpdateAgencyTodo}
              placeholder="Aggiungi un task operativo per il team…"
            />
          </section>
        )}
      </div>

      {undoToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 right-4 md:right-6 left-4 md:left-auto z-[75] px-4 py-3 bg-[#111111] text-white text-[13px] font-medium rounded-xl shadow-2xl flex items-center justify-between gap-4"
        >
          <span className="truncate">
            Azione nascosta: <strong className="font-semibold">{undoToast.label}</strong>
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => restoreUrgentAction(undoToast.id)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white text-[#111111] text-[12px] font-semibold hover:bg-white/90 transition-colors"
            >
              <RotateCcw className="w-3 h-3" /> Annulla
            </button>
            <button
              type="button"
              onClick={() => {
                if (undoTimerRef.current !== null) {
                  window.clearTimeout(undoTimerRef.current);
                  undoTimerRef.current = null;
                }
                setUndoToast(null);
              }}
              aria-label="Chiudi notifica"
              className="p-1 rounded text-white/60 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </main>
  );
}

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
import { useI18n } from '../../lib/i18n';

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
  onOpenProject?: (projectId: string) => void;
  onMoveProjectToBillable?: (projectId: string) => void;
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
  onOpenProject,
  onMoveProjectToBillable,
  onOpenPackages,
  onOpenAccounting,
  onOpenAiPackageBuilder,
  agencyTodos = [],
  onToggleAgencyTodo,
  onAddAgencyTodo,
  onDeleteAgencyTodo,
  onUpdateAgencyTodo,
}: Props) {
  const { locale, tr } = useI18n();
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
  const completedToBillable = metrics.urgent.completedToBillable ?? [];

  const firstName = userName.split(' ')[0] || userName;
  const allUrgentIds = [
    ...completedToBillable.map((item) => `billable:${item.project.id}`),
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
  const visibleCompletedToBillable = completedToBillable.filter(
    (item) => showDismissed || !dismissedSet.has(`billable:${item.project.id}`),
  );

  const formatShortDateIt = (iso: string): string => {
    if (!iso) return '';
    const [y, m, d] = iso.slice(0, 10).split('-');
    if (!y || !m || !d) return iso;
    return `${d}/${m}/${y}`;
  };

  return (
    <main className="relative z-10 flex-1 overflow-y-auto px-3.5 sm:px-7 py-4 sm:py-6 pb-24 md:pb-6 bg-[#F8F8F7]">
      <div className="max-w-[1380px] mx-auto space-y-6 pb-12">
        {/* 1. Editorial Hero Banner "Morning Briefing" */}
        <section className="rounded-2xl bg-[#111111] text-white p-6 sm:p-8 shadow-sm relative overflow-hidden">
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-2.5 max-w-3xl">
              <div className="flex flex-wrap items-center gap-2 text-[10.5px] font-bold uppercase tracking-[0.2em] text-white/60">
                <Sparkles className="w-3.5 h-3.5 text-white" />
                <span>{tr('AI Morning Briefing', 'AI Morning Briefing')} · {agencyName}</span>
                <span>·</span>
                <span>{metrics.greetingDateLabel}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight leading-tight">
                {tr(`Buongiorno, ${firstName}.`, `Good morning, ${firstName}.`)}
              </h1>
              <p className="text-[13.5px] sm:text-[14px] text-white/75 leading-relaxed">
                {tr('Oggi hai', 'Today you have')}{' '}
                <strong className="text-white">
                  {metrics.modelsOnSetToday}{' '}
                  {tr(
                    metrics.modelsOnSetToday === 1 ? 'modella sul set' : 'modelle sul set',
                    metrics.modelsOnSetToday === 1 ? 'model on set' : 'models on set',
                  )}
                </strong>
                ,{' '}
                <strong className="text-white">
                  {metrics.optionsExpiringSoon}{' '}
                  {tr(
                    metrics.optionsExpiringSoon === 1 ? 'opzione in scadenza' : 'opzioni in scadenza',
                    metrics.optionsExpiringSoon === 1 ? 'expiring option' : 'expiring options',
                  )}
                </strong>{' '}
                {tr('nei prossimi giorni,', 'over the next few days,')}{' '}
                <strong className="text-white">
                  {metrics.pendingRequestsCount}{' '}
                  {tr(
                    metrics.pendingRequestsCount === 1 ? 'richiesta cliente' : 'richieste cliente',
                    metrics.pendingRequestsCount === 1 ? 'client request' : 'client requests',
                  )}
                </strong>{' '}
                {tr('in attesa nella Inbox e', 'pending in your Inbox, and')}{' '}
                <strong className="text-white">
                  {formatMoney(metrics.projectedWeekRevenue, 'EUR')}
                </strong>{' '}
                {tr('di commissioni previste in settimana.', 'in projected commissions this week.')}
                {metrics.urgent.overdueInvoices.length > 0 && (
                  <>
                    {' '}
                    <strong className="text-red-300">
                      {metrics.urgent.overdueInvoices.length}{' '}
                      {tr(
                        metrics.urgent.overdueInvoices.length === 1 ? 'fattura scaduta' : 'fatture scadute',
                        metrics.urgent.overdueInvoices.length === 1 ? 'overdue invoice' : 'overdue invoices',
                      )}
                    </strong>{' '}
                    {tr('da sollecitare.', 'requiring follow-up.')}
                  </>
                )}
                {completedToBillable.length > 0 && (
                  <>
                    {' '}
                    <strong className="text-amber-300">
                      {completedToBillable.length}{' '}
                      {tr(
                        completedToBillable.length === 1
                          ? 'progetto concluso da spostare in Billable'
                          : 'progetti conclusi da spostare in Billable',
                        completedToBillable.length === 1
                          ? 'completed project to move to Billable'
                          : 'completed projects to move to Billable',
                      )}
                    </strong>
                    .
                  </>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                onClick={onOpenCommandBar}
                className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white text-[#111111] text-[12px] font-semibold hover:bg-neutral-100 transition-colors"
              >
                <Command className="w-3.5 h-3.5" />
                {tr('AI Command Bar (⌘K)', 'AI Command Bar (⌘K)')}
              </button>
              <button
                onClick={onOpenClientRequests}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/15 text-white text-[12px] font-semibold hover:bg-white/15 transition-colors"
              >
                <Inbox className="w-3.5 h-3.5" />
                {tr('Inbox', 'Inbox')} ({metrics.pendingRequestsCount})
              </button>
              <button
                onClick={onOpenAiPackageBuilder}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/15 text-white text-[12px] font-semibold hover:bg-white/15 transition-colors"
              >
                <Package className="w-3.5 h-3.5" />
                {tr('AI Package', 'AI Package')}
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
                        ? tr(
                            `${sentCount} ${sentCount === 1 ? 'proposta di rinnovo inviata' : 'proposte di rinnovo inviate'} — in attesa di risposta cliente`,
                            `${sentCount} ${sentCount === 1 ? 'renewal proposal sent' : 'renewal proposals sent'} — awaiting client response`,
                          )
                        : tr(
                            `${pendingCount} ${pendingCount === 1 ? 'diritto d’uso in scadenza' : 'diritti d’uso in scadenza'} entro 30 giorni${sentCount > 0 ? ` · ${sentCount} ${sentCount === 1 ? 'proposta inviata' : 'proposte inviate'}` : ''}`,
                            `${pendingCount} ${pendingCount === 1 ? 'usage right expiring' : 'usage rights expiring'} within 30 days${sentCount > 0 ? ` · ${sentCount} ${sentCount === 1 ? 'proposal sent' : 'proposals sent'}` : ''}`,
                          )}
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
                  {allSent ? tr('Proposte Inviate', 'Proposals Sent') : tr('Upsell Attivo', 'Active Upsell')}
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
                                {tr('Proposta di rinnovo inviata:', 'Renewal proposal sent:')} {contract.campaignTitle} {tr('per', 'for')} {modelName}
                              </>
                            ) : (
                              <>
                                {tr('Scadenza Diritti tra', 'Rights Expiring in')}{' '}
                                <span className={daysRemaining <= 15 ? 'text-red-600' : 'text-amber-700'}>
                                  {daysRemaining} {tr('giorni', 'days')}
                                </span>
                                : {contract.campaignTitle} {tr('per', 'for')} {modelName}
                              </>
                            )}
                          </p>
                          {proposal && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold">
                              <CheckCircle2 className="w-3 h-3" /> {tr('Inviata via', 'Sent via')} {proposal.via}
                            </span>
                          )}
                        </div>
                        <p className="text-[11.5px] text-[#6B6B6B]">
                          {tr('Cliente:', 'Client:')} <strong>{contract.client}</strong> · {tr('Scade tra', 'Expires in')}{' '}
                          <strong>{daysRemaining} {tr('gg', 'd')}</strong> · {tr('Territorio:', 'Territory:')} {contract.territory}
                          {contract.exclusivityEnabled && contract.exclusivityCategory
                            ? ` · ${tr('Esclusiva:', 'Exclusivity:')} ${contract.exclusivityCategory}`
                            : ''}
                        </p>
                        {proposal && (
                          <p className="text-[11px] font-medium text-emerald-700">
                            {tr('Proposta inviata il', 'Proposal sent on')} {new Date(proposal.sentAt).toLocaleDateString(locale)} · {tr('Estensione', 'Extension')} +{proposal.extensionMonths} {tr('mesi', 'months')} · {formatMoney(proposal.proposedFeeEur, 'EUR')}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {isConfirming ? (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-red-50 border border-red-200 text-[11px]">
                            <span className="font-semibold text-red-800">{tr('Eliminare avviso?', 'Delete alert?')}</span>
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteRightsContract?.(contract.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2 py-0.5 rounded bg-red-600 text-white font-semibold hover:bg-red-700"
                            >
                              {tr('Sì', 'Yes')}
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
                                {proposal ? tr('Rinvia Proposta', 'Resend Proposal') : tr('Proponi Rinnovo (Upsell)', 'Propose Renewal (Upsell)')}
                              </button>
                            )}
                            {onDismissRightsAlert && (
                              <button
                                type="button"
                                onClick={() => onDismissRightsAlert(contract.id)}
                                title={tr('Nascondi avviso (il contratto e l’esclusiva restano attivi)', 'Hide alert (contract and exclusivity remain active)')}
                                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-[#E5E5E5] bg-white text-[11.5px] font-medium text-[#6B6B6B] hover:text-[#111111] hover:border-[#111111] transition-colors whitespace-nowrap"
                              >
                                <EyeOff className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">{tr('Nascondi', 'Hide')}</span>
                              </button>
                            )}
                            {onEditRightsContract && (
                              <button
                                type="button"
                                onClick={() => onEditRightsContract(contract)}
                                title={tr('Modifica contratto diritti', 'Edit rights contract')}
                                className="p-2 rounded-lg border border-[#E5E5E5] bg-white text-[#6B6B6B] hover:text-[#111111] hover:border-[#111111] transition-colors"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {onDeleteRightsContract && (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(contract.id)}
                                title={tr('Elimina avviso e contratto diritti', 'Delete alert and rights contract')}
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
            </div>
            <p className="text-[11.5px] text-[#8A8A8A] whitespace-normal break-words leading-snug">
              {tr(
                `${metrics.kpis.jobsThisWeekCount} Job a calendario questa settimana • ${metrics.kpis.pendingOptionsCount} Opzioni in attesa`,
                `${metrics.kpis.jobsThisWeekCount} Jobs on calendar this week • ${metrics.kpis.pendingOptionsCount} Pending options`,
              )}
            </p>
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
              {tr('Margine reale da movimenti', 'Real margin from ledger')} <ArrowUpRight className="w-3 h-3" />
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
                  {tr('Coda Operativa Prioritaria', 'Priority Action Queue')}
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
                        ? tr(`Nascondi archiviate (${hiddenCount})`, `Hide dismissed (${hiddenCount})`)
                        : tr(`Mostra nascoste (${hiddenCount})`, `Show hidden (${hiddenCount})`)}
                    </button>
                    <button
                      type="button"
                      onClick={restoreAllVisibleDismissed}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#111111] hover:text-[#525252] whitespace-nowrap"
                    >
                      <RotateCcw className="w-3 h-3" /> {tr('Ripristina avvisi', 'Restore alerts')}
                    </button>
                  </>
                )}
                <button
                  onClick={onOpenBooking}
                  className="text-[11.5px] font-semibold text-[#6B6B6B] hover:text-[#111111] inline-flex items-center gap-1 whitespace-nowrap"
                >
                  {tr('Calendario', 'Calendar')} <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="p-4 space-y-2.5 flex-1 overflow-y-auto max-h-[430px]">
              {displayedCount === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                  <p className="text-[13.5px] font-semibold text-[#111111]">
                    {tr('Tutte le priorità sono sotto controllo!', 'All priorities are under control!')}
                  </p>
                  <p className="text-[12px] text-[#8A8A8A]">
                    {tr('Nessuna richiesta, conflitto o fattura scaduta in sospeso.', 'No pending requests, conflicts, or overdue invoices.')}
                  </p>
                  {hiddenCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowDismissed(true)}
                      className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E5E5] bg-[#FAFAF9] text-[11.5px] font-semibold text-[#111111] hover:border-[#111111]"
                    >
                      {tr(`Mostra nascoste (${hiddenCount})`, `Show hidden (${hiddenCount})`)}
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {/* Completed Projects Needing Move to Billable */}
                  {visibleCompletedToBillable.map((item) => {
                    const actionId = `billable:${item.project.id}`;
                    const isDismissed = dismissedSet.has(actionId);
                    const billingLabel = item.project.billingClient?.trim() || item.project.client;
                    return (
                      <div
                        key={actionId}
                        className={`rounded-xl border-2 border-amber-300 bg-gradient-to-r from-amber-50 to-yellow-50/60 p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                          isDismissed ? 'opacity-65' : ''
                        }`}
                      >
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <span className="w-8 h-8 rounded-lg bg-amber-200/80 text-amber-900 flex items-center justify-center shrink-0">
                            <Receipt className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-amber-900">
                                {tr('Da Spostare in Billable', 'Move to Billable')}
                              </p>
                              {isDismissed && (
                                <span className="px-1.5 py-0.5 rounded bg-stone-200 text-stone-700 text-[9px] font-bold uppercase">
                                  {tr('Nascosta', 'Hidden')}
                                </span>
                              )}
                            </div>
                            <p className="text-[12.5px] font-semibold text-[#111111] whitespace-normal break-words leading-snug mt-0.5">
                              {tr(
                                `Progetto concluso: '${item.project.title}' (${billingLabel}) è passato in Concluso il ${formatShortDateIt(item.endDate)}. Spostalo in Billable per avviare la fatturazione.`,
                                `Completed project: '${item.project.title}' (${billingLabel}) ended on ${formatShortDateIt(item.endDate)}. Move it to Billable to start invoicing.`,
                              )}
                            </p>
                            {item.unbilledTxCount > 0 && (
                              <p className="text-[11px] text-amber-900/80 mt-0.5">
                                {item.unbilledTxCount}{' '}
                                {tr(
                                  item.unbilledTxCount === 1
                                    ? 'voce pronta da marcare Billable'
                                    : 'voci pronte da marcare Billable',
                                  item.unbilledTxCount === 1
                                    ? 'entry ready to mark Billable'
                                    : 'entries ready to mark Billable',
                                )}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {onMoveProjectToBillable && (
                            <button
                              type="button"
                              onClick={() => onMoveProjectToBillable(item.project.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 text-white text-[11.5px] font-semibold hover:bg-amber-700 whitespace-nowrap transition-colors"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span>{tr('Sposta in Billable', 'Move to Billable')}</span>
                            </button>
                          )}
                          {onOpenProject && (
                            <button
                              type="button"
                              onClick={() => onOpenProject(item.project.id)}
                              className="px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-[11.5px] font-semibold text-amber-900 hover:bg-amber-100/60 whitespace-nowrap"
                            >
                              {tr('Apri', 'Open')}
                            </button>
                          )}
                          {isDismissed ? (
                            <button
                              type="button"
                              onClick={() => restoreUrgentAction(actionId)}
                              title={tr('Ripristina avviso', 'Restore alert')}
                              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11px] font-semibold text-[#111111] hover:border-[#111111]"
                            >
                              <RotateCcw className="w-3 h-3" /> {tr('Ripristina', 'Restore')}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                dismissUrgentAction(actionId, `Progetto ${item.project.title}`)
                              }
                              title={tr("Nascondi dall'elenco", 'Hide from feed')}
                              aria-label={tr(`Nascondi avviso ${item.project.title}`, `Dismiss alert ${item.project.title}`)}
                              className="p-1.5 rounded-lg border border-transparent text-amber-900/60 hover:text-amber-900 hover:bg-amber-100/80 transition-colors"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}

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
                                  {tr('Nascosta', 'Hidden')}
                                </span>
                              )}
                            </div>
                            <p className="text-[13px] font-semibold text-[#111111] whitespace-normal break-words leading-snug">
                              {`${req.optionType === 'Direct Booking' ? 'Confirmed Job' : req.optionType === 'Casting Request' ? 'Casting' : req.optionType} — ${req.dates.join(', ')}`}
                            </p>
                            <p className="text-[11px] text-[#6B6B6B] whitespace-normal break-words leading-snug">
                              {tr('Da', 'From')} {req.recipientName} · {req.modelIds.length}{' '}
                              {tr(req.modelIds.length === 1 ? 'modella' : 'modelle', req.modelIds.length === 1 ? 'model' : 'models')}
                              {req.offeredFeeEur ? ` · Budget €${req.offeredFeeEur.toLocaleString(locale)}` : ''}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={onOpenClientRequests}
                            className="px-3 py-1.5 rounded-lg bg-[#111111] text-white text-[11.5px] font-semibold hover:bg-[#2A2A2A] whitespace-nowrap"
                          >
                            {tr('Apri Inbox', 'Open Inbox')}
                          </button>
                          {isDismissed ? (
                            <button
                              type="button"
                              onClick={() => restoreUrgentAction(actionId)}
                              title={tr('Ripristina avviso', 'Restore alert')}
                              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11px] font-semibold text-[#111111] hover:border-[#111111]"
                            >
                              <RotateCcw className="w-3 h-3" /> {tr('Ripristina', 'Restore')}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => dismissUrgentAction(actionId, `Client Request ${req.client}`)}
                              title={tr("Ignora / Elimina dall'elenco", 'Dismiss / Remove from list')}
                              aria-label={tr(`Ignora richiesta cliente ${req.client}`, `Dismiss client request ${req.client}`)}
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
                                {tr('Conflitto Calendario', 'Calendar Conflict')} · {cf.date}
                              </p>
                              {isDismissed && (
                                <span className="px-1.5 py-0.5 rounded bg-stone-200 text-stone-700 text-[9px] font-bold uppercase">
                                  {tr('Nascosta', 'Hidden')}
                                </span>
                              )}
                            </div>
                            <p className="text-[13px] font-semibold text-[#111111] whitespace-normal break-words leading-snug">
                              {cf.modelName} — {cf.primaryEvent.title} / {cf.secondaryEvent.title}
                            </p>
                            <p className="text-[11px] text-[#6B6B6B] whitespace-normal break-words leading-snug">{cf.recommendation}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={onOpenConflictResolver}
                            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-600 text-white text-[11.5px] font-semibold hover:bg-red-700 whitespace-nowrap"
                          >
                            <Sparkles className="w-3 h-3" /> {tr('Risolvi con AI', 'Resolve with AI')}
                          </button>
                          {isDismissed ? (
                            <button
                              type="button"
                              onClick={() => restoreUrgentAction(actionId)}
                              title={tr('Ripristina avviso', 'Restore alert')}
                              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11px] font-semibold text-[#111111] hover:border-[#111111]"
                            >
                              <RotateCcw className="w-3 h-3" /> {tr('Ripristina', 'Restore')}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => dismissUrgentAction(actionId, `${tr('Conflitto', 'Conflict')} ${cf.modelName}`)}
                              title={tr("Ignora / Elimina dall'elenco", 'Dismiss / Remove from list')}
                              aria-label={tr(`Ignora conflitto ${cf.modelName}`, `Dismiss conflict ${cf.modelName}`)}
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
                                {tr('Opzione da confermare', 'Option to confirm')} ·{' '}
                                {item.daysUntil <= 0
                                  ? tr('Oggi', 'Today')
                                  : item.daysUntil === 1
                                    ? tr('Domani', 'Tomorrow')
                                    : tr(`Tra ${item.daysUntil} gg`, `In ${item.daysUntil} d`)}
                              </p>
                              {isDismissed && (
                                <span className="px-1.5 py-0.5 rounded bg-stone-200 text-stone-700 text-[9px] font-bold uppercase">
                                  {tr('Nascosta', 'Hidden')}
                                </span>
                              )}
                            </div>
                            <p className="text-[13px] font-semibold text-[#111111] whitespace-normal break-words leading-snug">
                              {item.project.client} — {item.event.title}
                            </p>
                            <p className="text-[11px] text-[#6B6B6B] whitespace-normal break-words leading-snug">
                              {item.models.map((m) => m.name).join(', ') || tr('Nessuna modella', 'No models')} ·{' '}
                              {item.event.startDate}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() => onConfirmOptionEvent(item.event.id)}
                            className="px-3 py-1.5 rounded-lg bg-[#111111] text-white text-[11.5px] font-semibold hover:bg-[#2A2A2A] whitespace-nowrap"
                          >
                            {tr('Conferma Job', 'Confirm Job')}
                          </button>
                          {isDismissed ? (
                            <button
                              type="button"
                              onClick={() => restoreUrgentAction(actionId)}
                              title={tr('Ripristina avviso', 'Restore alert')}
                              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11px] font-semibold text-[#111111] hover:border-[#111111]"
                            >
                              <RotateCcw className="w-3 h-3" /> {tr('Ripristina', 'Restore')}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => dismissUrgentAction(actionId, `${tr('Opzione', 'Option')} ${item.event.title}`)}
                              title={tr("Ignora / Elimina dall'elenco", 'Dismiss / Remove from list')}
                              aria-label={tr(`Ignora opzione ${item.event.title}`, `Dismiss option ${item.event.title}`)}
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
                                {tr('Fattura Scaduta', 'Overdue Invoice')} · {inv.invoiceNumber}
                              </p>
                              {isDismissed && (
                                <span className="px-1.5 py-0.5 rounded bg-stone-200 text-stone-700 text-[9px] font-bold uppercase">
                                  {tr('Nascosta', 'Hidden')}
                                </span>
                              )}
                            </div>
                            <p className="text-[13px] font-semibold text-[#111111] whitespace-normal break-words leading-snug">
                              {inv.client} — {formatMoney(inv.total, inv.currency)}
                            </p>
                            <p className="text-[11px] text-[#6B6B6B]">
                              {tr('Scaduta il', 'Due on')} {inv.dueDate}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() => onSendInvoiceReminder(inv)}
                            className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 text-red-800 text-[11.5px] font-semibold hover:bg-red-100 whitespace-nowrap"
                          >
                            <Sparkles className="w-3 h-3" /> {tr('Apri / Sollecito AI', 'Open / AI Reminder')}
                          </button>
                          {isDismissed ? (
                            <button
                              type="button"
                              onClick={() => restoreUrgentAction(actionId)}
                              title={tr('Ripristina avviso', 'Restore alert')}
                              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11px] font-semibold text-[#111111] hover:border-[#111111]"
                            >
                              <RotateCcw className="w-3 h-3" /> {tr('Ripristina', 'Restore')}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => dismissUrgentAction(actionId, `${tr('Fattura', 'Invoice')} ${inv.invoiceNumber}`)}
                              title={tr("Ignora / Elimina dall'elenco", 'Dismiss / Remove from list')}
                              aria-label={tr(`Ignora fattura ${inv.invoiceNumber}`, `Dismiss invoice ${inv.invoiceNumber}`)}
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
                                Compliance · {isCritical ? tr('Critico', 'Critical') : tr('Attenzione', 'Warning')}
                              </p>
                              {isDismissed && (
                                <span className="px-1.5 py-0.5 rounded bg-stone-200 text-stone-700 text-[9px] font-bold uppercase">
                                  {tr('Nascosta', 'Hidden')}
                                </span>
                              )}
                            </div>
                            <p className="text-[13px] font-semibold text-[#111111] whitespace-normal break-words leading-snug">
                              {al.model.name} — {al.missingItems.join(', ')}
                            </p>
                            <p className="text-[11px] text-[#6B6B6B] whitespace-normal break-words leading-snug">
                              {al.upcomingConfirmedEventTitle
                                ? `${tr('Evento confermato:', 'Confirmed event:')} ${al.upcomingConfirmedEventTitle}${al.upcomingDate ? ` (${al.upcomingDate})` : ''}`
                                : tr('Verifica documentazione nella scheda modella o in Management', 'Check documents in model profile or Management')}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onOpenModel(al.model)}
                            className="px-2.5 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11.5px] font-semibold text-[#111111] hover:border-[#111111] whitespace-nowrap"
                          >
                            {tr('Apri Scheda', 'Open Profile')}
                          </button>
                          <button
                            onClick={onOpenCompliance}
                            className={`px-3 py-1.5 rounded-lg border text-[11.5px] font-semibold whitespace-nowrap ${
                              isCritical
                                ? 'border-red-200 bg-red-50 text-red-800 hover:bg-red-100'
                                : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                            }`}
                          >
                            {tr('Verifica', 'Review')}
                          </button>
                          {isDismissed ? (
                            <button
                              type="button"
                              onClick={() => restoreUrgentAction(actionId)}
                              title={tr('Ripristina avviso', 'Restore alert')}
                              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11px] font-semibold text-[#111111] hover:border-[#111111]"
                            >
                              <RotateCcw className="w-3 h-3" /> {tr('Ripristina', 'Restore')}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => dismissUrgentAction(actionId, `Compliance ${al.model.name}`)}
                              title={tr("Ignora / Elimina dall'elenco", 'Dismiss / Remove from list')}
                              aria-label={tr(`Ignora alert compliance ${al.model.name}`, `Dismiss compliance alert ${al.model.name}`)}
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
                                {proposal
                                  ? tr('Rinnovo Proposto', 'Renewal Proposed')
                                  : tr(`Rinnovo Diritti · ${daysRemaining} gg`, `Rights Renewal · ${daysRemaining} d`)}
                              </p>
                              {isDismissed && (
                                <span className="px-1.5 py-0.5 rounded bg-stone-200 text-stone-700 text-[9px] font-bold uppercase">
                                  {tr('Nascosta', 'Hidden')}
                                </span>
                              )}
                            </div>
                            <p className="text-[13px] font-semibold text-[#111111] whitespace-normal break-words leading-snug">
                              {contract.campaignTitle} — {modelName}
                            </p>
                            <p className="text-[11px] text-[#6B6B6B] whitespace-normal break-words leading-snug">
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
                              <Sparkles className="w-3 h-3" /> {proposal ? tr('Rinvia', 'Resend') : tr('Rinnova', 'Renew')}
                            </button>
                          )}
                          {onEditRightsContract && (
                            <button
                              type="button"
                              onClick={() => onEditRightsContract(contract)}
                              title={tr('Modifica contratto diritti', 'Edit rights contract')}
                              aria-label={tr(`Modifica diritti ${contract.campaignTitle}`, `Edit rights ${contract.campaignTitle}`)}
                              className="p-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[#6B6B6B] hover:text-[#111111] hover:border-[#111111] transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {isDismissed ? (
                            <button
                              type="button"
                              onClick={() => restoreUrgentAction(actionId)}
                              title={tr('Ripristina avviso', 'Restore alert')}
                              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11px] font-semibold text-[#111111] hover:border-[#111111]"
                            >
                              <RotateCcw className="w-3 h-3" /> {tr('Ripristina', 'Restore')}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => dismissUrgentAction(actionId, `${tr('Rinnovo', 'Renewal')} ${contract.campaignTitle}`)}
                              title={tr("Ignora / Elimina dall'elenco", 'Dismiss / Remove from list')}
                              aria-label={tr(`Ignora rinnovo diritti ${contract.campaignTitle}`, `Dismiss rights renewal ${contract.campaignTitle}`)}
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
                    {tr('Nessuno shooting confermato per oggi.', 'No confirmed shoots for today.')}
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
                        <p className="text-[13px] font-semibold text-[#111111] mt-1 whitespace-normal break-words leading-snug">
                          {item.event.title}
                        </p>
                      </div>
                      <span className="text-[11px] font-bold text-[#111111] bg-white border border-[#E5E5E5] px-2 py-1 rounded-lg whitespace-nowrap shrink-0">
                        {item.event.startTime}
                      </span>
                    </div>

                    <div className="flex items-start gap-1.5 text-[11px] text-[#6B6B6B]">
                      <MapPin className="w-3.5 h-3.5 shrink-0 text-[#8A8A8A] mt-0.5" />
                      <span className="whitespace-normal break-words leading-snug">{item.event.location}</span>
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
                          <span className="text-[11px] text-[#8A8A8A]">{tr('Nessun talento assegnato', 'No talent assigned')}</span>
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
                  {tr('Pipeline Commerciale', 'Commercial Pipeline')}
                </p>
                <h2 className="text-[15.5px] font-semibold text-[#111111] tracking-tight mt-0.5">
                  {tr('Funnel di Conversione Casting → Job', 'Casting → Job Conversion Funnel')}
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
                      <p className="text-[13px] font-semibold text-[#111111] whitespace-normal break-words leading-snug">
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
                      <p className="text-[13px] font-semibold text-[#111111] whitespace-normal break-words leading-snug">
                        {entry.name}
                      </p>
                      <p className="text-[11px] text-[#8A8A8A]">
                        {entry.bookingsCount} {tr('eventi', 'events')} · {entry.projectsCount} {tr('progetti', 'projects')}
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
              title={tr('To-Do List Agenzia', 'Agency To-Do List')}
              subtitle={tr('Attività operative condivise e personali, salvate automaticamente.', 'Shared and personal operational tasks, saved automatically.')}
              todos={agencyTodos}
              onToggle={onToggleAgencyTodo}
              onAdd={onAddAgencyTodo}
              onDelete={onDeleteAgencyTodo}
              onUpdate={onUpdateAgencyTodo}
              placeholder={tr('Aggiungi un task operativo per il team…', 'Add an operational task for the team…')}
              emptyText={tr(
                'Nessuna attività in programma — Aggiungi un promemoria per il team',
                'No scheduled tasks — Add a reminder for the team',
              )}
              addButtonLabel={tr('Aggiungi Task', 'Add Task')}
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
          <span className="whitespace-normal break-words leading-snug">
            {tr('Azione nascosta:', 'Action hidden:')} <strong className="font-semibold">{undoToast.label}</strong>
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => restoreUrgentAction(undoToast.id)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white text-[#111111] text-[12px] font-semibold hover:bg-white/90 transition-colors"
            >
              <RotateCcw className="w-3 h-3" /> {tr('Annulla', 'Undo')}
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
              aria-label={tr('Chiudi notifica', 'Close notification')}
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

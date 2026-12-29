import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Ban,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Plus,
  Receipt,
  RotateCcw,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import type { Model } from '../../lib/types';
import { isBillingClientValid, type ClientBrand } from '../../lib/contactsTypes';
import {
  PROJECT_STATUS_BADGE_STYLES,
  PROJECT_STATUS_LABELS,
  PROJECT_STATUS_ORDER,
  PROJECT_STATUS_SHORT_LABELS,
  getEffectiveProjectStatus,
  getProjectBillingClient,
  isProjectNeedingMoveToBillable,
  type BookingEvent,
  type BookingProject,
  type ProjectStatus,
} from '../../lib/bookingTypes';
import type { AccountingTransaction, Invoice } from '../../lib/accountingTypes';
import { useI18n, translateProjectStatus } from '../../lib/i18n';

interface Props {
  projects: BookingProject[];
  events: BookingEvent[];
  models: Model[];
  clients?: ClientBrand[];
  transactions: AccountingTransaction[];
  invoices: Invoice[];
  globalSearchQuery?: string;
  onChangeProjectStatus: (projectId: string, nextStatus: ProjectStatus) => void;
  onMoveProjectToBillable?: (projectId: string) => void;
  onOpenProject: (projectId: string) => void;
  onNewProject: () => void;
}

type InvoiceRollupState = 'none' | 'to_bill' | 'invoiced' | 'paid';

const INVOICE_STATE_META: Record<InvoiceRollupState, { label: string; cls: string }> = {
  none: { label: 'Nessuna voce', cls: 'bg-[#F8F8F7] text-[#8A8A8A] border-[#E5E5E5]' },
  to_bill: { label: 'Da fatturare', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  invoiced: { label: 'Fatturato', cls: 'bg-sky-50 text-sky-800 border-sky-200' },
  paid: { label: 'Pagato', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
};

function formatEur(amount: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatDateIt(iso: string): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

export default function ProjectsView({
  projects,
  events,
  models,
  clients = [],
  transactions,
  invoices,
  globalSearchQuery = '',
  onChangeProjectStatus,
  onMoveProjectToBillable,
  onOpenProject,
  onNewProject,
}: Props) {
  const { lang, locale, tr } = useI18n();
  const invLabels: Record<InvoiceRollupState, string> = {
    none: tr('Nessuna voce', 'No entries'),
    to_bill: tr('Da fatturare', 'To Bill'),
    invoiced: tr('Fatturato', 'Invoiced'),
    paid: tr('Pagato', 'Paid'),
  };
  const [activeTab, setActiveTab] = useState<ProjectStatus>('request');
  const [search, setSearch] = useState('');
  const [brandFilter, setBrandFilter] = useState('ALL');
  const [billingClientFilter, setBillingClientFilter] = useState('ALL');
  const [modelFilter, setModelFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const modelMap = useMemo(() => new Map(models.map((m) => [m.id, m])), [models]);

  const enriched = useMemo(() => {
    return projects.map((project) => {
      const projEvents = events.filter((e) => e.projectId === project.id);
      const activeEvents = projEvents.filter((e) => !e.canceled);
      const status = getEffectiveProjectStatus(project, events);
      const billingClient = getProjectBillingClient(project);
      const billingCheck = isBillingClientValid({
        clientId: project.billingClientId,
        clientName: billingClient,
        clients,
      });
      const billingIncomplete = !billingClient || !billingCheck.valid;

      const modelIdSet = new Set<string>(project.modelIds ?? []);
      for (const ev of projEvents) {
        for (const a of ev.assignments) {
          modelIdSet.add(a.modelId);
        }
      }
      const assignedModels = Array.from(modelIdSet)
        .map((id) => modelMap.get(id))
        .filter((m): m is Model => Boolean(m));

      const dates = projEvents.flatMap((e) => [e.startDate, e.endDate]).filter(Boolean).sort();
      const startDate = dates[0] ?? project.createdAt;
      const endDate = dates[dates.length - 1] ?? startDate;

      const projTxs = transactions.filter((t) => t.projectId === project.id);
      const projInvoices = invoices.filter((i) => i.projectIds.includes(project.id));
      const billableTxs = projTxs.filter((t) => t.billable);
      const totalClientBilled = billableTxs.reduce((sum, t) => sum + (t.clientBilledAmount ?? t.amount ?? 0), 0);
      const hasUnbilled = billableTxs.some((t) => !t.invoiced);
      const hasOpenInvoice = projInvoices.some((i) => i.status !== 'paid');
      const allPaid =
        (projInvoices.length > 0 && projInvoices.every((i) => i.status === 'paid') && !hasUnbilled) ||
        (billableTxs.length > 0 && billableTxs.every((t) => t.clientPaid));

      let invoiceState: InvoiceRollupState = 'none';
      if (allPaid) invoiceState = 'paid';
      else if (hasUnbilled && (status === 'confirmed' || status === 'completed')) invoiceState = 'to_bill';
      else if (hasOpenInvoice || billableTxs.some((t) => t.invoiced)) invoiceState = 'invoiced';

      const needsMoveToBillable = isProjectNeedingMoveToBillable({
        project,
        events,
        transactions,
        invoices,
      });

      return {
        project,
        status,
        billingClient,
        billingIncomplete,
        needsMoveToBillable,
        projEvents,
        activeEvents,
        assignedModels,
        startDate,
        endDate,
        totalClientBilled,
        invoiceState,
      };
    });
  }, [projects, events, modelMap, transactions, invoices, clients]);

  const brands = useMemo(
    () => Array.from(new Set(projects.map((p) => p.client).filter(Boolean))).sort(),
    [projects],
  );
  const billingClients = useMemo(
    () => Array.from(new Set(projects.map((p) => getProjectBillingClient(p)).filter(Boolean))).sort(),
    [projects],
  );

  const effectiveQuery = (search || globalSearchQuery).trim().toLowerCase();

  const matchesFilters = (item: (typeof enriched)[number]): boolean => {
    if (brandFilter !== 'ALL' && item.project.client !== brandFilter) return false;
    if (billingClientFilter !== 'ALL' && item.billingClient !== billingClientFilter) return false;
    if (modelFilter !== 'ALL' && !item.assignedModels.some((m) => m.id === modelFilter)) return false;
    if (dateFrom && item.endDate < dateFrom) return false;
    if (dateTo && item.startDate > dateTo) return false;
    if (effectiveQuery) {
      const hay = [
        item.project.title,
        item.project.client,
        item.billingClient,
        item.project.category,
        item.project.booker,
        ...item.assignedModels.map((m) => m.name),
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(effectiveQuery)) return false;
    }
    return true;
  };

  const filteredAll = useMemo(() => enriched.filter(matchesFilters), [
    enriched,
    brandFilter,
    billingClientFilter,
    modelFilter,
    dateFrom,
    dateTo,
    effectiveQuery,
  ]);

  const counts = useMemo<Record<ProjectStatus, number>>(() => {
    const c: Record<ProjectStatus, number> = {
      request: 0,
      option: 0,
      confirmed: 0,
      completed: 0,
      canceled: 0,
    };
    for (const item of filteredAll) c[item.status] += 1;
    return c;
  }, [filteredAll]);

  const tabItems = useMemo(
    () =>
      filteredAll
        .filter((item) => item.status === activeTab)
        .sort((a, b) => b.startDate.localeCompare(a.startDate)),
    [filteredAll, activeTab],
  );

  const hasActiveFilters =
    Boolean(search.trim()) ||
    brandFilter !== 'ALL' ||
    billingClientFilter !== 'ALL' ||
    modelFilter !== 'ALL' ||
    Boolean(dateFrom) ||
    Boolean(dateTo);

  const resetFilters = () => {
    setSearch('');
    setBrandFilter('ALL');
    setBillingClientFilter('ALL');
    setModelFilter('ALL');
    setDateFrom('');
    setDateTo('');
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col min-w-0 bg-[#F8F8F7]">
      {/* Filter Bar */}
      <div className="px-4 lg:px-6 py-3 bg-white border-b border-[#E5E5E5] space-y-3 shrink-0">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tr('Cerca nome progetto, brand, fatturazione o modella…', 'Search project, brand, billing client or model…')}
              className="w-full pl-8 pr-3 py-1.5 text-[12px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#E5E5E5]"
            />
          </div>

          <select
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
            aria-label={tr('Filtra per Brand o Referente', 'Filter by Brand or Contact')}
            className="px-2.5 py-1.5 text-[11.5px] bg-white border border-[#E5E5E5] rounded-lg text-[#111111] outline-none"
          >
            <option value="ALL">{tr('Brand / Referente: Tutti', 'Brand / Contact: All')}</option>
            {brands.map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>

          <select
            value={billingClientFilter}
            onChange={(e) => setBillingClientFilter(e.target.value)}
            aria-label={tr('Filtra per Cliente Fatturazione', 'Filter by Billing Client')}
            className="px-2.5 py-1.5 text-[11.5px] bg-white border border-[#E5E5E5] rounded-lg text-[#111111] outline-none"
          >
            <option value="ALL">{tr('Fatturazione: Tutti', 'Billing: All')}</option>
            {billingClients.map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>

          <select
            value={modelFilter}
            onChange={(e) => setModelFilter(e.target.value)}
            aria-label={tr('Filtra per Modella', 'Filter by Model')}
            className="px-2.5 py-1.5 text-[11.5px] bg-white border border-[#E5E5E5] rounded-lg text-[#111111] outline-none"
          >
            <option value="ALL">{tr('Modella: Tutte', 'Model: All')}</option>
            {models.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>

          <div className="flex items-center gap-1.5 text-[11px] text-[#6B6B6B]">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="Data inizio"
              className="px-2 py-1.5 text-[11px] bg-white border border-[#E5E5E5] rounded-lg outline-none"
            />
            <span>–</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="Data fine"
              className="px-2 py-1.5 text-[11px] bg-white border border-[#E5E5E5] rounded-lg outline-none"
            />
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11px] font-medium text-[#6B6B6B] hover:text-[#111111]"
            >
              <RotateCcw className="w-3 h-3" /> {tr('Azzera', 'Reset')}
            </button>
          )}

          <button
            type="button"
            onClick={onNewProject}
            className="ml-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111111] text-white text-[11.5px] font-semibold hover:bg-[#2A2A2A] transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" /> {tr('Nuovo Progetto', 'New Project')}
          </button>
        </div>

        {/* 4 Status Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          {PROJECT_STATUS_ORDER.map((st) => {
            const active = activeTab === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setActiveTab(st)}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-[12px] font-semibold border transition-colors w-auto min-w-fit whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#111111] text-white border-[#111111]'
                    : 'bg-white text-[#6B6B6B] border-[#E5E5E5] hover:border-[#B0B0B0] hover:text-[#111111]'
                }`}
              >
                <span>{translateProjectStatus(st, lang) || PROJECT_STATUS_LABELS[st]}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none tabular-nums ${
                    active ? 'bg-white/20 text-white' : 'bg-[#F3F3F1] text-[#111111]'
                  }`}
                >
                  {counts[st]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Project Cards List */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 lg:p-6 pb-24">
        {tabItems.length === 0 ? (
          <div className="max-w-lg mx-auto my-12 py-12 px-6 rounded-2xl border border-dashed border-[#D4D4D4] bg-white text-center space-y-2.5">
            <Sparkles className="w-6 h-6 text-[#B0B0B0] mx-auto" />
            <p className="text-[14px] font-semibold text-[#111111]">
              {tr(`Nessun progetto in "${translateProjectStatus(activeTab, lang)}"`, `No projects in "${translateProjectStatus(activeTab, lang)}"`)}
            </p>
            <p className="text-[12px] text-[#8A8A8A]">
              {hasActiveFilters
                ? tr('Prova a rimuovere o modificare i filtri attivi.', 'Try adjusting or clearing your active filters.')
                : tr('I progetti spostati o creati in questo stato compariranno qui automaticamente.', 'Projects created or moved into this status will appear here automatically.')}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {tabItems.map((item) => {
              const invMeta = INVOICE_STATE_META[item.invoiceState];
              return (
                <article
                  key={item.project.id}
                  className="rounded-2xl border border-[#E5E5E5] bg-white p-4 sm:p-5 flex flex-col gap-3.5 hover:border-[#C8C8C4] transition-colors shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
                >
                  {/* Header row */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${PROJECT_STATUS_BADGE_STYLES[item.status]}`}
                        >
                          {PROJECT_STATUS_SHORT_LABELS[item.status]}
                        </span>
                        <span className="text-[10.5px] font-medium text-[#8A8A8A] uppercase tracking-wider">
                          {item.project.category}
                        </span>
                        {item.needsMoveToBillable && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-bold whitespace-nowrap">
                            <AlertTriangle className="w-3 h-3 shrink-0" />
                            {tr('Da Spostare in Billable', 'Move to Billable')}
                          </span>
                        )}
                      </div>
                        <button
                        type="button"
                        onClick={() => onOpenProject(item.project.id)}
                        className="text-left text-[15px] font-semibold text-[#111111] hover:underline whitespace-normal break-words leading-snug block"
                      >
                        {item.project.title}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenProject(item.project.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E5E5E5] text-[11px] font-semibold text-[#111111] hover:bg-[#F8F8F7] shrink-0 whitespace-nowrap"
                    >
                      {tr('Apri', 'Open')} <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Brand & Billing Client */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11.5px]">
                    <div className="px-3 py-2 rounded-lg bg-[#FAFAF9] border border-[#EFEFED]">
                      <p className="text-[9.5px] font-semibold uppercase tracking-wider text-[#8A8A8A]">
                        {tr('Brand / Referente', 'Brand / Contact')}
                      </p>
                      <p className="font-semibold text-[#111111] whitespace-normal break-words leading-snug mt-0.5">
                        {item.project.client || '—'}
                      </p>
                    </div>
                    <div className="px-3 py-2 rounded-lg bg-[#FAFAF9] border border-[#EFEFED]">
                      <p className="text-[9.5px] font-semibold uppercase tracking-wider text-[#8A8A8A] flex items-center gap-1">
                        <Building2 className="w-3 h-3 shrink-0" /> {tr('Fatturazione', 'Billing Client')}
                      </p>
                      <p className={`font-semibold whitespace-normal break-words leading-snug mt-0.5 ${item.billingClient ? 'text-[#111111]' : 'text-[#8A8A8A] italic font-medium'}`}>
                        {item.billingClient || tr('Da definire in seguito', 'To be defined later')}
                      </p>
                      {item.billingIncomplete && (
                        <span className="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-[9.5px] font-medium text-amber-800 whitespace-normal leading-tight">
                          <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
                          {tr('Dati fatturazione cliente da completare', 'Client billing details incomplete')}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Dates, events, models, financials */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex flex-wrap items-center gap-3 text-[11.5px] text-[#6B6B6B]">
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarDays className="w-3.5 h-3.5 text-[#8A8A8A]" />
                        {formatDateIt(item.startDate)}
                        {item.endDate !== item.startDate ? ` → ${formatDateIt(item.endDate)}` : ''}
                      </span>
                      <span className="text-[#8A8A8A]">
                        {item.activeEvents.length}/{item.projEvents.length} eventi attivi
                      </span>
                    </div>

                    <div className="flex items-center -space-x-1.5">
                      {item.assignedModels.slice(0, 5).map((m) => (
                        <img
                          key={m.id}
                          src={m.cover}
                          alt={m.name}
                          title={m.name}
                          className="w-7 h-7 rounded-full object-cover border-2 border-white shadow-sm"
                        />
                      ))}
                      {item.assignedModels.length > 5 && (
                        <span className="w-7 h-7 rounded-full bg-[#111111] text-white text-[10px] font-bold flex items-center justify-center border-2 border-white">
                          +{item.assignedModels.length - 5}
                        </span>
                      )}
                      {item.assignedModels.length === 0 && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#8A8A8A]">
                          <Users className="w-3.5 h-3.5" /> Nessuna modella
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Economics & Quick Status Actions */}
                  <div className="pt-3 border-t border-[#EFEFED] flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#111111] tabular-nums">
                        <Receipt className="w-3.5 h-3.5 text-[#8A8A8A]" />
                        {formatEur(item.totalClientBilled, locale)}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${invMeta.cls}`}
                      >
                        {item.status === 'canceled'
                          ? tr('Escluso To Bill', 'Excluded from Billing')
                          : (item.status === 'request' || item.status === 'option') && item.invoiceState === 'none'
                            ? tr('In attesa conferma', 'Awaiting Confirmation')
                            : invLabels[item.invoiceState]}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {item.status === 'request' && (
                        <>
                          <button
                            type="button"
                            onClick={() => onChangeProjectStatus(item.project.id, 'option')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-800 text-[11px] font-semibold hover:bg-amber-100 transition-colors"
                          >
                            <Sparkles className="w-3.5 h-3.5" /> {tr('Metti in Opzione', 'Set to Option')}
                          </button>
                          <button
                            type="button"
                            onClick={() => onChangeProjectStatus(item.project.id, 'confirmed')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-700 transition-colors"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> {tr('Conferma Job', 'Confirm Job')}
                          </button>
                          <button
                            type="button"
                            onClick={() => onChangeProjectStatus(item.project.id, 'canceled')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50 text-red-700 text-[11px] font-semibold hover:bg-red-100 transition-colors"
                          >
                            <Ban className="w-3.5 h-3.5" /> {tr('Cancella', 'Cancel')}
                          </button>
                        </>
                      )}

                      {item.status === 'option' && (
                        <>
                          <button
                            type="button"
                            onClick={() => onChangeProjectStatus(item.project.id, 'request')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 text-[11px] font-semibold hover:bg-slate-100 transition-colors"
                          >
                            <RotateCcw className="w-3.5 h-3.5" /> {tr('Riporta in Richiesta', 'Move to Request')}
                          </button>
                          <button
                            type="button"
                            onClick={() => onChangeProjectStatus(item.project.id, 'confirmed')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-700 transition-colors"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> {tr('Conferma Job', 'Confirm Job')}
                          </button>
                          <button
                            type="button"
                            onClick={() => onChangeProjectStatus(item.project.id, 'canceled')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50 text-red-700 text-[11px] font-semibold hover:bg-red-100 transition-colors"
                          >
                            <Ban className="w-3.5 h-3.5" /> {tr('Cancella', 'Cancel')}
                          </button>
                        </>
                      )}

                      {item.status === 'confirmed' && (
                        <>
                          <button
                            type="button"
                            onClick={() => onChangeProjectStatus(item.project.id, 'option')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-800 text-[11px] font-semibold hover:bg-amber-100 transition-colors"
                          >
                            <RotateCcw className="w-3.5 h-3.5" /> {tr('Riporta in Opzione', 'Move to Option')}
                          </button>
                          <button
                            type="button"
                            onClick={() => onChangeProjectStatus(item.project.id, 'request')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 text-[11px] font-semibold hover:bg-slate-100 transition-colors"
                          >
                            <RotateCcw className="w-3.5 h-3.5" /> {tr('Richiesta', 'Request')}
                          </button>
                          <button
                            type="button"
                            onClick={() => onChangeProjectStatus(item.project.id, 'completed')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-600 text-white text-[11px] font-semibold hover:bg-sky-700 transition-colors"
                          >
                            <Archive className="w-3.5 h-3.5" /> {tr('Concluso', 'Complete')}
                          </button>
                          <button
                            type="button"
                            onClick={() => onChangeProjectStatus(item.project.id, 'canceled')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50 text-red-700 text-[11px] font-semibold hover:bg-red-100 transition-colors"
                          >
                            <Ban className="w-3.5 h-3.5" /> {tr('Cancella', 'Cancel')}
                          </button>
                        </>
                      )}

                      {item.status === 'completed' && (
                        <>
                          {item.needsMoveToBillable && onMoveProjectToBillable && (
                            <button
                              type="button"
                              onClick={() => onMoveProjectToBillable(item.project.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-600 text-white text-[11px] font-semibold hover:bg-amber-700 transition-colors whitespace-nowrap"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              {tr('Sposta in Billable', 'Move to Billable')}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onChangeProjectStatus(item.project.id, 'option')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-800 text-[11px] font-semibold hover:bg-amber-100 transition-colors"
                          >
                            <RotateCcw className="w-3.5 h-3.5" /> {tr('Riporta in Opzione', 'Move to Option')}
                          </button>
                          <button
                            type="button"
                            onClick={() => onChangeProjectStatus(item.project.id, 'confirmed')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[#111111] text-[11px] font-semibold hover:bg-[#F8F8F7] transition-colors"
                          >
                            <RotateCcw className="w-3.5 h-3.5" /> {tr('Riapri Confermato', 'Reopen Confirmed')}
                          </button>
                          <button
                            type="button"
                            onClick={() => onChangeProjectStatus(item.project.id, 'canceled')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50 text-red-700 text-[11px] font-semibold hover:bg-red-100 transition-colors"
                          >
                            <Ban className="w-3.5 h-3.5" /> {tr('Cancella', 'Cancel')}
                          </button>
                        </>
                      )}

                      {item.status === 'canceled' && (
                        <>
                          <button
                            type="button"
                            onClick={() => onChangeProjectStatus(item.project.id, 'option')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-800 text-[11px] font-semibold hover:bg-amber-100 transition-colors"
                          >
                            <RotateCcw className="w-3.5 h-3.5" /> {tr('Riporta in Opzione', 'Move to Option')}
                          </button>
                          <button
                            type="button"
                            onClick={() => onChangeProjectStatus(item.project.id, 'request')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 text-[11px] font-semibold hover:bg-slate-100 transition-colors"
                          >
                            <RotateCcw className="w-3.5 h-3.5" /> {tr('Riporta in Richiesta', 'Move to Request')}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

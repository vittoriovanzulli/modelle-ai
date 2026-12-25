import { useMemo, useState } from 'react';
import {
  ChevronDown, ChevronLeft, Copy, Check, DollarSign, ExternalLink, Package as PackageIcon,
  Plus, Sparkles, Trash2, Users, Calendar, MapPin, FileText,
} from 'lucide-react';
import type { Model, Package as SmartPkg } from '../../lib/types';
import {
  DAY_STATUS_LABELS,
  DAY_STATUS_SHORT,
  EVENT_TYPE_LABELS,
  formatShortDay,
  getDateRange,
  type BookingEvent,
  type BookingProject,
  type ModelDayStatus,
  type ProjectExpense,
} from '../../lib/bookingTypes';
import {
  computeFourPillarsSummary,
  EXPENSE_PAID_BY_BADGES,
  EXPENSE_PAID_BY_LABELS,
  formatMoney,
  getTransactionAgencyProfit,
  getTransactionClientAgencyFee,
  getTransactionModelNet,
  isExpenseCategory,
  TRANSACTION_CATEGORY_BADGES,
  TRANSACTION_CATEGORY_LABELS,
  type AccountingTransaction,
} from '../../lib/accountingTypes';
import AddTransactionModal from '../accounting/AddTransactionModal';

export type ProjectDetailTab = 'overview' | 'matrix' | 'packages' | 'fees';

interface Props {
  project: BookingProject;
  projectEvents: BookingEvent[];
  models: Model[];
  packages: SmartPkg[];
  initialTab?: ProjectDetailTab;
  onBack: () => void;
  onUpdateProject: (projectId: string, patch: Partial<BookingProject>) => void;
  onUpdateEvent: (eventId: string, patch: Partial<BookingEvent>) => void;
  onOpenEventDrawer: (eventId: string) => void;
  onAddEvent: (projectId: string) => void;
  onOpenCallSheet: (event: BookingEvent) => void;
  onOpenConflicts: () => void;
  onCreatePackageFromModels: (title: string, note: string, modelIds: string[]) => Promise<void>;
  onOpenCasting: (pkg: SmartPkg) => void;
  allProjects?: BookingProject[];
  accountingTransactions?: AccountingTransaction[];
  onAddAccountingTx?: (tx: AccountingTransaction) => void;
  onToggleTxBillable?: (txId: string) => void;
  onSetAllProjectBillable?: (projectId: string) => void;
  onDeleteAccountingTx?: (txId: string) => void;
  onOpenAccounting?: () => void;
}

const MATRIX_CYCLE: ModelDayStatus[] = ['option-1', 'option-2', 'option-3', 'option-4', 'confirmed', 'casting', 'canceled'];

function cellStyle(st?: ModelDayStatus): string {
  switch (st) {
    case 'confirmed':
      return 'bg-[#111111] text-white border-[#111111]';
    case 'option-1':
      return 'bg-amber-500 text-white border-amber-500';
    case 'option-2':
      return 'bg-amber-100 text-amber-900 border-amber-300';
    case 'option-3':
      return 'bg-orange-50 text-orange-800 border-orange-200';
    case 'option-4':
      return 'bg-stone-100 text-stone-700 border-stone-300';
    case 'casting':
      return 'bg-sky-50 text-sky-800 border-sky-200';
    case 'external':
      return 'bg-violet-50 text-violet-800 border-violet-200';
    case 'travel':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'accommodation':
      return 'bg-stone-100 text-stone-700 border-stone-300';
    case 'canceled':
      return 'bg-red-50 text-red-600 border-red-200 line-through';
    default:
      return 'bg-[#FAFAF9] text-[#D4D4D4] border-[#EFEFED]';
  }
}

export default function ProjectDetailView({
  project,
  projectEvents,
  models,
  packages,
  initialTab = 'overview',
  onBack,
  onUpdateProject,
  onUpdateEvent,
  onOpenEventDrawer,
  onAddEvent,
  onOpenCallSheet,
  onOpenConflicts,
  onCreatePackageFromModels,
  onOpenCasting,
  allProjects,
  accountingTransactions = [],
  onAddAccountingTx,
  onToggleTxBillable,
  onSetAllProjectBillable,
  onDeleteAccountingTx,
  onOpenAccounting,
}: Props) {
  const [tab, setTab] = useState<ProjectDetailTab>(initialTab);
  const [newRecipient, setNewRecipient] = useState('');
  const [expLabel, setExpLabel] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expCat, setExpCat] = useState<ProjectExpense['category']>('Travel');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedTxId, setExpandedTxId] = useState<string | null>(null);
  const [addTxModal, setAddTxModal] = useState<{ mode: 'manual' | 'ai'; kind: 'work' | 'expense' } | null>(null);
  const [showLegacyEstimate, setShowLegacyEstimate] = useState(false);

  const projectTxs = useMemo(
    () =>
      accountingTransactions
        .filter((t) => t.projectId === project.id)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [accountingTransactions, project.id],
  );
  const workTxs = useMemo(
    () => projectTxs.filter((t) => !isExpenseCategory(t.category) && t.category !== 'agency_fee'),
    [projectTxs],
  );
  const legacyFeeTxs = useMemo(
    () => projectTxs.filter((t) => t.category === 'agency_fee'),
    [projectTxs],
  );
  const expenseTxs = useMemo(
    () => projectTxs.filter((t) => isExpenseCategory(t.category)),
    [projectTxs],
  );
  const pillars = useMemo(() => computeFourPillarsSummary(projectTxs), [projectTxs]);
  const unbilledNotBillableCount = projectTxs.filter((t) => !t.billable && !t.invoiced).length;

  const involvedModelIds = useMemo(() => {
    const ids = new Set<string>();
    for (const evt of projectEvents) {
      for (const a of evt.assignments) ids.add(a.modelId);
    }
    return Array.from(ids);
  }, [projectEvents]);

  const involvedModels = useMemo(
    () => models.filter((m) => involvedModelIds.includes(m.id)),
    [models, involvedModelIds],
  );

  const projectDates = useMemo(() => {
    const set = new Set<string>();
    for (const evt of projectEvents) {
      for (const d of getDateRange(evt.startDate, evt.endDate)) set.add(d);
    }
    return Array.from(set).sort();
  }, [projectEvents]);

  const projectPackages = useMemo(
    () => packages.filter((p) => project.packageIds.includes(p.id) || p.title.toLowerCase().includes(project.client.toLowerCase())),
    [packages, project.packageIds, project.client],
  );

  const totalExpenses = project.expenses.reduce((sum, e) => sum + e.amount, 0);
  const commissionAmount = Math.round((project.estimatedFee * project.commissionPct) / 100);
  const netTalent = project.estimatedFee - commissionAmount;

  const primaryEvent = projectEvents.find((e) => !e.canceled) ?? projectEvents[0];

  const cycleMatrixCell = (modelId: string, date: string) => {
    const matching = projectEvents.find(
      (evt) =>
        evt.assignments.some((a) => a.modelId === modelId) &&
        getDateRange(evt.startDate, evt.endDate).includes(date),
    );
    if (!matching) return;
    const nextAssignments = matching.assignments.map((a) => {
      if (a.modelId !== modelId) return a;
      const cur = a.dayStatuses[date] ?? 'option-1';
      const idx = MATRIX_CYCLE.indexOf(cur);
      const next = MATRIX_CYCLE[(idx + 1) % MATRIX_CYCLE.length];
      return { ...a, dayStatuses: { ...a.dayStatuses, [date]: next } };
    });
    onUpdateEvent(matching.id, { assignments: nextAssignments });
  };

  const addRecipient = () => {
    const email = newRecipient.trim();
    if (!email) return;
    onUpdateProject(project.id, { recipients: Array.from(new Set([...project.recipients, email])) });
    setNewRecipient('');
  };

  const removeRecipient = (email: string) => {
    onUpdateProject(project.id, { recipients: project.recipients.filter((r) => r !== email) });
  };

  const addExpense = () => {
    const amount = parseFloat(expAmount);
    if (!expLabel.trim() || Number.isNaN(amount) || amount <= 0) return;
    onUpdateProject(project.id, {
      expenses: [
        ...project.expenses,
        { id: `exp-${Date.now()}`, label: expLabel.trim(), amount, category: expCat },
      ],
    });
    setExpLabel('');
    setExpAmount('');
  };

  const removeExpense = (id: string) => {
    onUpdateProject(project.id, { expenses: project.expenses.filter((e) => e.id !== id) });
  };

  return (
    <div className="flex h-full overflow-hidden bg-[#F8F8F7]">
      {/* Left Project Info Sidebar */}
      <aside className="w-[290px] shrink-0 bg-white border-r border-[#E5E5E5] flex flex-col overflow-y-auto p-5 space-y-5">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 text-[12px] text-[#8A8A8A] hover:text-[#111111] transition-colors"
        >
          <ChevronLeft className="w-4 h-4" /> Torna al Calendario
        </button>

        <div>
          <span className="px-2 py-0.5 rounded-full bg-[#F8F8F7] border border-[#E5E5E5] text-[10px] font-semibold uppercase tracking-wider text-[#6B6B6B]">
            {project.category}
          </span>
          <h1 className="text-[20px] font-semibold text-[#111111] tracking-tight mt-2">{project.client}</h1>
          <p className="text-[13px] text-[#6B6B6B]">{project.title}</p>
        </div>

        <div className="space-y-3 pt-3 border-t border-[#E5E5E5] text-[12px]">
          <div className="flex justify-between">
            <span className="text-[#8A8A8A]">Booker</span>
            <span className="font-semibold text-[#111111]">{project.booker}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#8A8A8A]">Eventi</span>
            <span className="font-semibold text-[#111111]">{projectEvents.length}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#8A8A8A]">Estimated Fee</span>
            <span className="font-semibold text-[#111111]">€{project.estimatedFee.toLocaleString('it-IT')}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#8A8A8A]">Spese</span>
            <span className="font-semibold text-[#111111]">€{totalExpenses.toLocaleString('it-IT')}</span>
          </div>
        </div>

        <div className="pt-3 border-t border-[#E5E5E5]">
          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A] mb-2.5 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" /> Roster coinvolto ({involvedModels.length})
          </p>
          <div className="space-y-2">
            {involvedModels.map((m) => (
              <div key={m.id} className="flex items-center gap-2.5">
                <img src={m.cover} alt={m.name} className="w-7 h-9 rounded object-cover shrink-0" />
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold text-[#111111] truncate">{m.name}</p>
                  <p className="text-[10px] text-[#8A8A8A]">{m.division} · {m.heightCm} cm</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="pt-3 border-t border-[#E5E5E5] space-y-2 mt-auto">
          {primaryEvent && (
            <button
              onClick={() => onOpenCallSheet(primaryEvent)}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A] transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" /> Call Sheet / Email AI
            </button>
          )}
          <button
            onClick={onOpenConflicts}
            className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5E5E5] text-[12px] font-medium text-[#111111] hover:bg-[#F8F8F7] transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5" /> AI Conflict Resolver
          </button>
        </div>
      </aside>

      {/* Main Tabbed Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="px-6 h-14 bg-white border-b border-[#E5E5E5] flex items-center gap-1 shrink-0">
          {([
            ['overview', 'Overview / Timeline'],
            ['matrix', 'Models Availability Matrix'],
            ['packages', 'Smart Packages'],
            ['fees', 'Fees & Expenses'],
          ] as Array<[ProjectDetailTab, string]>).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`px-3.5 py-1.5 rounded-lg text-[12px] font-semibold transition-colors ${
                tab === id ? 'bg-[#111111] text-white' : 'text-[#6B6B6B] hover:bg-[#F8F8F7] hover:text-[#111111]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          <div className="max-w-5xl mx-auto">
            {tab === 'overview' && (
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-[16px] font-semibold text-[#111111]">Timeline Progetto</h2>
                    <p className="text-[12.5px] text-[#8A8A8A]">Tutti i casting, job, opzioni e logistica collegati a {project.client}.</p>
                  </div>
                  <button
                    onClick={() => onAddEvent(project.id)}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A] transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" /> Nuovo evento
                  </button>
                </div>

                <div className="space-y-2.5">
                  {projectEvents
                    .slice()
                    .sort((a, b) => a.startDate.localeCompare(b.startDate))
                    .map((evt) => (
                      <div
                        key={evt.id}
                        className={`rounded-xl border border-[#E5E5E5] bg-white p-4 flex items-center gap-4 hover:shadow-sm transition-shadow cursor-pointer ${
                          evt.canceled ? 'opacity-60' : ''
                        }`}
                        onClick={() => onOpenEventDrawer(evt.id)}
                      >
                        <div className="w-24 shrink-0">
                          <span className="px-2 py-0.5 rounded-full bg-[#F8F8F7] border border-[#E5E5E5] text-[10px] font-bold uppercase text-[#111111]">
                            {EVENT_TYPE_LABELS[evt.type]}
                          </span>
                          <p className="text-[11px] text-[#8A8A8A] mt-1">{evt.startTime}–{evt.endTime}</p>
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className={`text-[14px] font-semibold text-[#111111] ${evt.canceled ? 'line-through' : ''}`}>
                            {evt.title}
                          </p>
                          <p className="text-[12px] text-[#8A8A8A] flex items-center gap-3 mt-0.5 flex-wrap">
                            <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> {evt.startDate}{evt.endDate !== evt.startDate ? ` → ${evt.endDate}` : ''}</span>
                            {evt.location && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {evt.location}</span>}
                          </p>
                        </div>
                        <div className="flex -space-x-2 shrink-0">
                          {evt.assignments.slice(0, 4).map((a) => {
                            const m = models.find((x) => x.id === a.modelId);
                            if (!m) return null;
                            return <img key={m.id} src={m.cover} alt={m.name} className="w-8 h-8 rounded-full object-cover border-2 border-white" />;
                          })}
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenCallSheet(evt);
                          }}
                          className="shrink-0 px-2.5 py-1.5 rounded-lg border border-[#E5E5E5] text-[11px] font-semibold text-[#111111] hover:bg-[#F8F8F7]"
                        >
                          Call Sheet
                        </button>
                      </div>
                    ))}
                </div>

                <div className="rounded-xl border border-[#E5E5E5] bg-white p-4">
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-2">
                    Note generali progetto
                  </label>
                  <textarea
                    rows={3}
                    value={project.notes}
                    onChange={(e) => onUpdateProject(project.id, { notes: e.target.value })}
                    className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#E5E5E5] resize-none"
                  />
                </div>
              </div>
            )}

            {tab === 'matrix' && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-[16px] font-semibold text-[#111111]">Models Availability Matrix</h2>
                  <p className="text-[12.5px] text-[#8A8A8A]">Clicca una cella per aggiornare istantaneamente lo stato (1ª / 2ª / 3ª / 4ª / Confirmed).</p>
                </div>
                <div className="rounded-xl border border-[#E5E5E5] bg-white overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F8F8F7] border-b border-[#E5E5E5]">
                        <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A] min-w-[200px]">
                          Modella
                        </th>
                        {projectDates.map((d) => {
                          const info = formatShortDay(d);
                          return (
                            <th key={d} className="px-2 py-3 text-center text-[10px] text-[#8A8A8A] min-w-[84px]">
                              <div className="uppercase">{info.weekday}</div>
                              <div className="text-[12px] font-semibold text-[#111111]">{info.day} {info.month}</div>
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody>
                      {involvedModels.map((m) => (
                        <tr key={m.id} className="border-t border-[#E5E5E5]">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              <img src={m.cover} alt={m.name} className="w-8 h-10 rounded object-cover" />
                              <div>
                                <p className="text-[12.5px] font-semibold text-[#111111]">{m.name}</p>
                                <p className="text-[10.5px] text-[#8A8A8A]">{m.heightCm} cm · IT {m.sizes.it}</p>
                              </div>
                            </div>
                          </td>
                          {projectDates.map((d) => {
                            const evt = projectEvents.find(
                              (e) => e.assignments.some((a) => a.modelId === m.id) && e.assignments.find((a) => a.modelId === m.id)?.dayStatuses[d],
                            );
                            const status = evt?.assignments.find((a) => a.modelId === m.id)?.dayStatuses[d];
                            return (
                              <td key={d} className="px-1.5 py-2 text-center">
                                {status ? (
                                  <button
                                    onClick={() => cycleMatrixCell(m.id, d)}
                                    title={`${evt?.title}: ${DAY_STATUS_LABELS[status]}`}
                                    className={`w-full py-2 px-1 rounded-lg border text-[10.5px] font-bold transition-colors ${cellStyle(status)}`}
                                  >
                                    {DAY_STATUS_SHORT[status]}
                                  </button>
                                ) : (
                                  <span className="inline-block w-full py-2 rounded-lg border border-dashed border-[#EFEFED] text-[10px] text-[#D4D4D4]">
                                    —
                                  </span>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === 'packages' && (
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-[16px] font-semibold text-[#111111]">Smart Packages &amp; Destinatari</h2>
                    <p className="text-[12.5px] text-[#8A8A8A]">Pacchetti inviati ai casting director per {project.client}.</p>
                  </div>
                  <button
                    onClick={() =>
                      onCreatePackageFromModels(
                        `${project.client} — ${project.title}`,
                        `Selezione modelle per ${project.client} (${project.category}).`,
                        involvedModelIds,
                      )
                    }
                    disabled={involvedModelIds.length === 0}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A] disabled:opacity-40 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" /> Crea Package dal Roster
                  </button>
                </div>

                <div className="rounded-xl border border-[#E5E5E5] bg-white p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8A8A] mb-2">
                    Destinatari cliente
                  </p>
                  <div className="flex flex-wrap gap-1.5 mb-3">
                    {project.recipients.map((email) => (
                      <span
                        key={email}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F8F8F7] border border-[#E5E5E5] text-[11.5px] text-[#111111]"
                      >
                        {email}
                        <button
                          onClick={() => removeRecipient(email)}
                          className="text-[#8A8A8A] hover:text-red-600"
                          aria-label={`Rimuovi ${email}`}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={newRecipient}
                      onChange={(e) => setNewRecipient(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') addRecipient();
                      }}
                      placeholder="Aggiungi email destinatario…"
                      className="flex-1 px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg border border-transparent outline-none focus:bg-white focus:border-[#E5E5E5]"
                    />
                    <button
                      onClick={addRecipient}
                      className="px-3.5 py-2 rounded-lg border border-[#E5E5E5] text-[12px] font-semibold text-[#111111] hover:bg-[#F8F8F7]"
                    >
                      Aggiungi
                    </button>
                  </div>
                </div>

                {projectPackages.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#D4D4D4] p-8 text-center">
                    <PackageIcon className="w-6 h-6 text-[#B0B0B0] mx-auto mb-2" />
                    <p className="text-[13px] text-[#6B6B6B]">Nessun Smart Package collegato a questo progetto.</p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {projectPackages.map((pkg) => (
                      <div key={pkg.id} className="rounded-xl border border-[#E5E5E5] bg-white p-4 flex items-center gap-4">
                        <div className="flex -space-x-2">
                          {models
                            .filter((m) => pkg.modelIds.includes(m.id))
                            .slice(0, 4)
                            .map((m) => (
                              <img key={m.id} src={m.cover} alt={m.name} className="w-9 h-9 rounded-lg object-cover border-2 border-white" />
                            ))}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[13px] font-semibold text-[#111111] truncate">{pkg.title}</p>
                          <p className="text-[11.5px] text-[#8A8A8A]">{pkg.modelIds.length} modelle incluse</p>
                        </div>
                        <button
                          onClick={() => {
                            const url = `${window.location.origin}${window.location.pathname}#/casting/${pkg.id}`;
                            navigator.clipboard?.writeText(url).catch(() => {});
                            setCopiedId(pkg.id);
                            setTimeout(() => setCopiedId(null), 2000);
                          }}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E5E5] text-[11.5px] font-medium text-[#111111] hover:bg-[#F8F8F7]"
                        >
                          {copiedId === pkg.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                          {copiedId === pkg.id ? 'Copiato' : 'Copia link'}
                        </button>
                        <button
                          onClick={() => onOpenCasting(pkg)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111111] text-white text-[11.5px] font-semibold hover:bg-[#2A2A2A]"
                        >
                          <ExternalLink className="w-3.5 h-3.5" /> Apri
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === 'fees' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-[16px] font-semibold text-[#111111]">Fees &amp; Expenses — 4 Pilastri Contabili</h2>
                    <p className="text-[12.5px] text-[#8A8A8A]">
                      Scomposizione trasparente tra fatturato cliente, netto modella, spese vive rimborsabili e guadagno reale agenzia.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {onSetAllProjectBillable && (
                      <button
                        onClick={() => onSetAllProjectBillable(project.id)}
                        disabled={unbilledNotBillableCount === 0}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[12px] font-semibold text-[#111111] hover:border-[#111111] disabled:opacity-40"
                      >
                        <Check className="w-3.5 h-3.5" /> Rendi tutte Billable
                        {unbilledNotBillableCount > 0 && ` (${unbilledNotBillableCount})`}
                      </button>
                    )}
                    {onAddAccountingTx && (
                      <>
                        <button
                          onClick={() => setAddTxModal({ mode: 'ai', kind: 'expense' })}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[12px] font-semibold text-[#111111] hover:border-[#111111]"
                        >
                          <Sparkles className="w-3.5 h-3.5" /> AI Parser
                        </button>
                        <button
                          onClick={() => setAddTxModal({ mode: 'manual', kind: 'work' })}
                          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A]"
                        >
                          <Plus className="w-3.5 h-3.5" /> Add Transaction
                        </button>
                      </>
                    )}
                    {onOpenAccounting && (
                      <button
                        onClick={onOpenAccounting}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[12px] font-medium text-[#6B6B6B] hover:text-[#111111]"
                      >
                        <FileText className="w-3.5 h-3.5" /> Apri Accounting
                      </button>
                    )}
                  </div>
                </div>

                {/* 4 Pillar KPI Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="rounded-xl border border-[#111111] bg-[#111111] text-white p-4">
                    <p className="text-[10px] uppercase tracking-[0.16em] text-white/60 font-bold">
                      1. Fatturato Cliente
                    </p>
                    <p className="text-[22px] font-semibold mt-1 tabular-nums">
                      {formatMoney(pillars.clientTotalBilled)}
                    </p>
                    <p className="text-[10.5px] text-white/70 mt-1 tabular-nums">
                      Lordo {formatMoney(pillars.modelGrossFees)} + Fee {formatMoney(pillars.clientAgencyFees)} + Spese {formatMoney(pillars.billableExpenses)}
                    </p>
                  </div>

                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                    <p className="text-[10px] uppercase tracking-[0.16em] text-emerald-800 font-bold">
                      2. Netto Modella
                    </p>
                    <p className="text-[22px] font-semibold text-emerald-700 mt-1 tabular-nums">
                      {formatMoney(pillars.modelNetPayout)}
                    </p>
                    <p className="text-[10.5px] text-emerald-800/80 mt-1 tabular-nums">
                      Lordo − {formatMoney(pillars.modelCommissions)} trattenuta
                      {pillars.modelReimbursements > 0 ? ` + ${formatMoney(pillars.modelReimbursements)} rimb.` : ''}
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#E5E5E5] bg-white p-4">
                    <p className="text-[10px] uppercase tracking-[0.16em] text-[#8A8A8A] font-bold">
                      3. Spese Accessorie
                    </p>
                    <p className="text-[22px] font-semibold text-[#111111] mt-1 tabular-nums">
                      {formatMoney(pillars.passThroughExpenses)}
                    </p>
                    <p className="text-[10.5px] text-[#8A8A8A] mt-1 tabular-nums">
                      Pass-through ({formatMoney(pillars.billableExpenses)} bill. · {formatMoney(pillars.nonBillableExpenses)} hold) · €0 margine
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#111111]/25 bg-[#F4F1EA] p-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[10px] uppercase tracking-[0.16em] text-[#111111]/70 font-bold">
                        4. Guadagno Agenzia
                      </p>
                      <span className="px-2 py-0.5 rounded-full bg-[#111111] text-white text-[9.5px] font-bold tabular-nums">
                        {pillars.agencyMarginPct.toFixed(1)}%
                      </span>
                    </div>
                    <p className="text-[22px] font-semibold text-[#111111] mt-1 tabular-nums">
                      {formatMoney(pillars.agencyNetProfit)}
                    </p>
                    <p className="text-[10.5px] text-[#6B6B6B] mt-1 tabular-nums">
                      Fee cliente {formatMoney(pillars.clientAgencyFees)} + Tratt. {formatMoney(pillars.modelCommissions)}
                    </p>
                  </div>
                </div>

                {/* Section A: Compensi Lavoro & Diritti (Tipo A) */}
                {onAddAccountingTx && (
                  <div className="rounded-xl border border-[#E5E5E5] bg-white overflow-hidden">
                    <div className="px-4 py-3 border-b border-[#E5E5E5] bg-[#FAFAF9] flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#111111]">
                          Tipo A — Compensi Lavoro &amp; Diritti ({workTxs.length + legacyFeeTxs.length})
                        </p>
                        <p className="text-[11px] text-[#8A8A8A]">
                          Work Day e Buyout con Agency Fee addebitata al cliente e trattenuta alla modella.
                        </p>
                      </div>
                      <button
                        onClick={() => setAddTxModal({ mode: 'manual', kind: 'work' })}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E5E5E5] bg-white text-[11px] font-semibold text-[#111111] hover:border-[#111111]"
                      >
                        <Plus className="w-3 h-3" /> Nuovo Compenso
                      </button>
                    </div>
                    {workTxs.length === 0 && legacyFeeTxs.length === 0 ? (
                      <p className="px-4 py-6 text-[12px] text-[#8A8A8A] text-center">
                        Nessun compenso lavoro registrato per questo progetto.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-[12px]">
                          <thead>
                            <tr className="border-b border-[#EFEFED] text-[9.5px] font-bold uppercase tracking-wider text-[#8A8A8A]">
                              <th className="px-4 py-2.5">Data</th>
                              <th className="px-3 py-2.5">Modella &amp; Descrizione</th>
                              <th className="px-3 py-2.5 text-right">Lordo Mod.</th>
                              <th className="px-3 py-2.5 text-right">Fee Cliente</th>
                              <th className="px-3 py-2.5 text-right">Tratt. Mod.</th>
                              <th className="px-3 py-2.5 text-right">Netto Mod.</th>
                              <th className="px-3 py-2.5 text-right">Guadagno Ag.</th>
                              <th className="px-3 py-2.5 text-center">Fatturabile</th>
                              <th className="px-4 py-2.5 text-center">Stato</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#EFEFED]">
                            {[...workTxs, ...legacyFeeTxs].map((tx) => {
                              const m = models.find((x) => x.id === tx.modelId);
                              const clientFee = getTransactionClientAgencyFee(tx);
                              const netModel = getTransactionModelNet(tx);
                              const agencyProfit = getTransactionAgencyProfit(tx);
                              const expanded = expandedTxId === tx.id;
                              return (
                                <tr
                                  key={tx.id}
                                  onClick={() => setExpandedTxId(expanded ? null : tx.id)}
                                  className="hover:bg-[#FAFAF9] cursor-pointer"
                                >
                                  <td className="px-4 py-3 text-[11px] text-[#6B6B6B] tabular-nums whitespace-nowrap">
                                    {tx.date}
                                  </td>
                                  <td className="px-3 py-3 min-w-[200px]">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-semibold border ${TRANSACTION_CATEGORY_BADGES[tx.category]}`}>
                                        {TRANSACTION_CATEGORY_LABELS[tx.category]}
                                      </span>
                                      {m && <span className="font-semibold text-[#111111]">{m.name}</span>}
                                    </div>
                                    <p className="text-[11px] text-[#6B6B6B] mt-0.5">{tx.description}</p>
                                    {expanded && tx.notes && (
                                      <p className="text-[10.5px] text-[#8A8A8A] mt-1 italic">Note: {tx.notes}</p>
                                    )}
                                  </td>
                                  <td className="px-3 py-3 text-right tabular-nums text-[#111111] whitespace-nowrap">
                                    {tx.category === 'agency_fee' ? '—' : formatMoney(tx.amount)}
                                  </td>
                                  <td className="px-3 py-3 text-right tabular-nums text-[#111111] whitespace-nowrap">
                                    {clientFee > 0 ? (
                                      <span>
                                        +{formatMoney(clientFee)}
                                        {tx.category !== 'agency_fee' && typeof tx.clientAgencyFeePct === 'number' && (
                                          <span className="block text-[9.5px] text-[#8A8A8A]">({tx.clientAgencyFeePct}%)</span>
                                        )}
                                      </span>
                                    ) : '—'}
                                  </td>
                                  <td className="px-3 py-3 text-right tabular-nums text-[#6B6B6B] whitespace-nowrap">
                                    {tx.agencyCommissionAmount > 0 ? (
                                      <span>
                                        -{formatMoney(tx.agencyCommissionAmount)}
                                        <span className="block text-[9.5px] text-[#8A8A8A]">({tx.agencyCommissionPct}%)</span>
                                      </span>
                                    ) : '—'}
                                  </td>
                                  <td className="px-3 py-3 text-right tabular-nums font-semibold text-emerald-700 whitespace-nowrap">
                                    {formatMoney(netModel)}
                                  </td>
                                  <td className="px-3 py-3 text-right tabular-nums font-semibold text-[#111111] whitespace-nowrap">
                                    {formatMoney(agencyProfit)}
                                  </td>
                                  <td className="px-3 py-3 text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                    {onToggleTxBillable && !tx.invoiced ? (
                                      <button
                                        onClick={() => onToggleTxBillable(tx.id)}
                                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border transition-colors ${
                                          tx.billable
                                            ? 'bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100'
                                            : 'bg-neutral-100 text-neutral-600 border-neutral-200 hover:bg-neutral-200'
                                        }`}
                                      >
                                        {tx.billable ? 'Sì' : 'No'}
                                      </button>
                                    ) : (
                                      <span className="text-[11px] font-semibold text-[#6B6B6B]">{tx.billable ? 'Sì' : 'No'}</span>
                                    )}
                                  </td>
                                  <td className="px-4 py-3 text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                    <div className="inline-flex items-center gap-1.5">
                                      <span
                                        className={`px-2 py-0.5 rounded-full text-[9.5px] font-semibold border ${
                                          tx.invoiced
                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                            : tx.billable
                                              ? 'bg-sky-50 text-sky-800 border-sky-200'
                                              : 'bg-neutral-100 text-neutral-600 border-neutral-200'
                                        }`}
                                      >
                                        {tx.invoiced ? (tx.clientPaid ? 'Incassato' : 'Fatturato') : tx.billable ? 'To Bill' : 'Hold'}
                                      </span>
                                      {onDeleteAccountingTx && !tx.invoiced && (
                                        <button
                                          onClick={() => onDeleteAccountingTx(tx.id)}
                                          className="p-1 text-[#B0B0B0] hover:text-red-600"
                                          aria-label="Elimina compenso"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {/* Section B: Spese Accessorie & Rimborsi (Tipo B — Pass-Through) */}
                {onAddAccountingTx && (
                  <div className="rounded-xl border border-[#E5E5E5] bg-white overflow-hidden">
                    <div className="px-4 py-3 border-b border-[#E5E5E5] bg-[#FAFAF9] flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#111111]">
                          Tipo B — Spese Accessorie &amp; Rimborsi ({expenseTxs.length})
                        </p>
                        <p className="text-[11px] text-[#8A8A8A]">
                          Treni, taxi, voli, hotel, H&amp;M e catering. Costi vivi pass-through: non generano mai guadagno agenzia (€0,00).
                        </p>
                      </div>
                      <button
                        onClick={() => setAddTxModal({ mode: 'manual', kind: 'expense' })}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E5E5E5] bg-white text-[11px] font-semibold text-[#111111] hover:border-[#111111]"
                      >
                        <Plus className="w-3 h-3" /> Nuova Spesa
                      </button>
                    </div>
                    {expenseTxs.length === 0 ? (
                      <p className="px-4 py-6 text-[12px] text-[#8A8A8A] text-center">
                        Nessuna spesa accessoria registrata per questo progetto.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-[12px]">
                          <thead>
                            <tr className="border-b border-[#EFEFED] text-[9.5px] font-bold uppercase tracking-wider text-[#8A8A8A]">
                              <th className="px-4 py-2.5">Data</th>
                              <th className="px-3 py-2.5">Categoria &amp; Descrizione</th>
                              <th className="px-3 py-2.5">Modella</th>
                              <th className="px-3 py-2.5 text-center">Pagata da</th>
                              <th className="px-3 py-2.5 text-center">Fatturabile Cliente</th>
                              <th className="px-3 py-2.5 text-right">Importo</th>
                              <th className="px-3 py-2.5 text-right">Margine Ag.</th>
                              <th className="px-4 py-2.5 text-center">Stato</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#EFEFED]">
                            {expenseTxs.map((tx) => {
                              const m = models.find((x) => x.id === tx.modelId);
                              const paidBy = tx.paidBy ?? 'agency';
                              return (
                                <tr key={tx.id} className="hover:bg-[#FAFAF9]">
                                  <td className="px-4 py-3 text-[11px] text-[#6B6B6B] tabular-nums whitespace-nowrap">
                                    {tx.date}
                                  </td>
                                  <td className="px-3 py-3 min-w-[200px]">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-semibold border ${TRANSACTION_CATEGORY_BADGES[tx.category]}`}>
                                        {TRANSACTION_CATEGORY_LABELS[tx.category]}
                                      </span>
                                      <span className="text-[#111111] font-medium">{tx.description}</span>
                                    </div>
                                    {(tx.receiptName || tx.notes) && (
                                      <p className="text-[10.5px] text-[#8A8A8A] mt-0.5">
                                        {tx.receiptName ? `Ricevuta: ${tx.receiptName}` : ''}
                                        {tx.receiptName && tx.notes ? ' · ' : ''}
                                        {tx.notes ?? ''}
                                      </p>
                                    )}
                                  </td>
                                  <td className="px-3 py-3 text-[#6B6B6B] whitespace-nowrap">
                                    {m?.name ?? '—'}
                                  </td>
                                  <td className="px-3 py-3 text-center whitespace-nowrap">
                                    <span className={`px-2 py-0.5 rounded-full text-[9.5px] font-semibold border ${EXPENSE_PAID_BY_BADGES[paidBy]}`}>
                                      {EXPENSE_PAID_BY_LABELS[paidBy]}
                                    </span>
                                  </td>
                                  <td className="px-3 py-3 text-center whitespace-nowrap">
                                    {onToggleTxBillable && !tx.invoiced ? (
                                      <button
                                        onClick={() => onToggleTxBillable(tx.id)}
                                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold border transition-colors ${
                                          tx.billable
                                            ? 'bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100'
                                            : 'bg-neutral-100 text-neutral-600 border-neutral-200 hover:bg-neutral-200'
                                        }`}
                                      >
                                        {tx.billable ? 'Sì (Pass-Through)' : 'No (Hold)'}
                                      </button>
                                    ) : (
                                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${tx.billable ? 'bg-sky-50 text-sky-800 border-sky-200' : 'bg-neutral-100 text-neutral-600 border-neutral-200'}`}>
                                        {tx.billable ? 'Sì' : 'No'}
                                      </span>
                                    )}
                                  </td>
                                  <td className="px-3 py-3 text-right tabular-nums font-semibold text-[#111111] whitespace-nowrap">
                                    {formatMoney(tx.amount)}
                                  </td>
                                  <td className="px-3 py-3 text-right tabular-nums text-[#8A8A8A] whitespace-nowrap">
                                    €0,00
                                  </td>
                                  <td className="px-4 py-3 text-center whitespace-nowrap">
                                    <div className="inline-flex items-center gap-1.5">
                                      <span
                                        className={`px-2 py-0.5 rounded-full text-[9.5px] font-semibold border ${
                                          tx.invoiced
                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                            : tx.billable
                                              ? 'bg-sky-50 text-sky-800 border-sky-200'
                                              : 'bg-neutral-100 text-neutral-600 border-neutral-200'
                                        }`}
                                      >
                                        {tx.invoiced ? (tx.clientPaid ? 'Incassato' : 'Fatturato') : tx.billable ? 'To Bill' : 'Hold'}
                                      </span>
                                      {onDeleteAccountingTx && !tx.invoiced && (
                                        <button
                                          onClick={() => onDeleteAccountingTx(tx.id)}
                                          className="p-1 text-[#B0B0B0] hover:text-red-600"
                                          aria-label="Elimina spesa"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {/* Collapsible Initial Project Estimate & Quick Scratchpad */}
                <div className="rounded-xl border border-[#E5E5E5] bg-white overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setShowLegacyEstimate((v) => !v)}
                    className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-[#FAFAF9]"
                  >
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#8A8A8A]">
                        Stima Iniziale Progetto &amp; Appunti Budget
                      </p>
                      <p className="text-[11px] text-[#8A8A8A]">
                        Preventivo interno: {formatMoney(project.estimatedFee)} · Comm. default: {project.commissionPct}% · Spese appunti: {formatMoney(totalExpenses)}
                      </p>
                    </div>
                    <ChevronDown className={`w-4 h-4 text-[#8A8A8A] transition-transform ${showLegacyEstimate ? 'rotate-180' : ''}`} />
                  </button>
                  {showLegacyEstimate && (
                    <div className="border-t border-[#E5E5E5] p-4 space-y-4">
                      <div className="grid sm:grid-cols-2 gap-4">
                        <div>
                          <label className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-1.5">
                            Estimated Fee (€)
                          </label>
                          <div className="relative">
                            <DollarSign className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              type="number"
                              value={project.estimatedFee}
                              onChange={(e) => onUpdateProject(project.id, { estimatedFee: Math.max(0, Number(e.target.value) || 0) })}
                              className="w-full pl-8 pr-3 py-2 text-[13px] font-medium bg-[#F8F8F7] rounded-lg border border-transparent outline-none focus:bg-white focus:border-[#E5E5E5]"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-1.5">
                            Trattenuta Modella Default (%)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={50}
                            value={project.commissionPct}
                            onChange={(e) => onUpdateProject(project.id, { commissionPct: Math.min(50, Math.max(0, Number(e.target.value) || 0)) })}
                            className="w-full px-3 py-2 text-[13px] font-medium bg-[#F8F8F7] rounded-lg border border-transparent outline-none focus:bg-white focus:border-[#E5E5E5]"
                          />
                        </div>
                      </div>
                      <p className="text-[11px] text-[#8A8A8A]">
                        Anteprima stima iniziale: Comm. {formatMoney(commissionAmount)} · Netto talento stimato {formatMoney(netTalent)}.
                      </p>
                      <div className="rounded-xl border border-[#E5E5E5] overflow-hidden">
                        <div className="divide-y divide-[#E5E5E5]">
                          {project.expenses.length === 0 ? (
                            <p className="px-4 py-4 text-[12px] text-[#8A8A8A] text-center">Nessun appunto spesa.</p>
                          ) : (
                            project.expenses.map((ex) => (
                              <div key={ex.id} className="px-4 py-2.5 flex items-center gap-3 text-[12px]">
                                <span className="px-2 py-0.5 rounded bg-[#F8F8F7] border border-[#E5E5E5] text-[10px] font-semibold text-[#6B6B6B]">
                                  {ex.category}
                                </span>
                                <span className="flex-1 font-medium text-[#111111]">{ex.label}</span>
                                <span className="font-semibold text-[#111111] tabular-nums">{formatMoney(ex.amount)}</span>
                                <button
                                  onClick={() => removeExpense(ex.id)}
                                  aria-label={`Elimina ${ex.label}`}
                                  className="p-1 text-[#B0B0B0] hover:text-red-600"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ))
                          )}
                        </div>
                        <div className="p-3 border-t border-[#E5E5E5] bg-[#FAFAF9] flex flex-wrap gap-2">
                          <select
                            value={expCat}
                            onChange={(e) => setExpCat(e.target.value as ProjectExpense['category'])}
                            className="px-2.5 py-1.5 text-[12px] bg-white border border-[#E5E5E5] rounded-lg outline-none"
                          >
                            {(['Travel', 'Accommodation', 'Styling', 'Catering', 'Other'] as const).map((c) => (
                              <option key={c} value={c}>{c}</option>
                            ))}
                          </select>
                          <input
                            value={expLabel}
                            onChange={(e) => setExpLabel(e.target.value)}
                            placeholder="Appunto spesa…"
                            className="flex-1 min-w-[160px] px-3 py-1.5 text-[12px] bg-white border border-[#E5E5E5] rounded-lg outline-none"
                          />
                          <input
                            type="number"
                            value={expAmount}
                            onChange={(e) => setExpAmount(e.target.value)}
                            placeholder="€"
                            className="w-24 px-3 py-1.5 text-[12px] bg-white border border-[#E5E5E5] rounded-lg outline-none"
                          />
                          <button
                            onClick={addExpense}
                            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A]"
                          >
                            <Plus className="w-3.5 h-3.5" /> Aggiungi
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {addTxModal && onAddAccountingTx && (
        <AddTransactionModal
          models={models}
          projects={allProjects ?? [project]}
          defaultProjectId={project.id}
          initialMode={addTxModal.mode}
          initialKind={addTxModal.kind}
          onAdd={onAddAccountingTx}
          onClose={() => setAddTxModal(null)}
        />
      )}
    </div>
  );
}

import { useMemo, useState } from 'react';
import {
  AlertTriangle, CheckCircle2, ChevronDown, ChevronLeft, Copy, Check, ExternalLink,
  Package as PackageIcon, Pencil, Plus, RotateCcw, Send, Sparkles, Trash2, Users, Calendar, MapPin, FileText, X,
} from 'lucide-react';
import type { AgencySettings, Model, Package as SmartPkg } from '../../lib/types';
import {
  buildArchiveTogglePatch,
  getPackageBucket,
  type CuratedPackage,
  type PackageBucket,
} from '../../lib/packageTypes';
import type { UsageRightsContract } from '../../lib/usageRightsTypes';
import ProjectPackageBuilderModal from './ProjectPackageBuilderModal';
import AddModelsToProjectModal from './AddModelsToProjectModal';
import RemoveModelFromProjectModal from './RemoveModelFromProjectModal';
import DeleteProjectModal from './DeleteProjectModal';
import EditProjectModal from './EditProjectModal';
import AddRecipientsDrawer from '../packages/AddRecipientsDrawer';
import SendPackageModal from '../packages/SendPackageModal';
import PackageListCard, { PackageStatusTabs } from '../packages/PackageListCard';
import { isBillingClientValid, type ClientBrand, type ContactPerson } from '../../lib/contactsTypes';
import { formatClothingSizeFull } from '../../lib/sizeCharts';
import {
  DAY_STATUS_LABELS,
  DAY_STATUS_SHORT,
  EVENT_TYPE_COLORS,
  EVENT_TYPE_LABELS,
  formatShortDay,
  getDateRange,
  getEventFieldLabels,
  PROJECT_STATUS_BADGE_STYLES,
  PROJECT_STATUS_LABELS,
  PROJECT_STATUS_ORDER,
  PROJECT_STATUS_SHORT_LABELS,
  getEffectiveProjectStatus,
  getProjectBillingClient,
  isProjectNeedingMoveToBillable,
  type BookingEvent,
  type BookingProject,
  type ModelDayStatus,
  type ProjectExpense,
  type ProjectStatus,
} from '../../lib/bookingTypes';
import { useI18n, translateProjectStatus } from '../../lib/i18n';
import {
  computeFourPillarsSummary,
  computeModelFiscalSettlement,
  EXPENSE_PAID_BY_BADGES,
  EXPENSE_PAID_BY_LABELS,
  formatMoney,
  EXPENSE_CATEGORIES,
  getExpenseAllocation,
  getTransactionAgencyProfit,
  getTransactionCategoryBadge,
  getTransactionCategoryLabel,
  getTransactionClientAgencyFee,
  getTransactionModelNet,
  isExpenseCategory,
  isExpenseClientBillable,
  round2,
  type AccountingTransaction,
  type Invoice,
} from '../../lib/accountingTypes';
import AddTransactionModal from '../accounting/AddTransactionModal';
import type { TodoTask } from '../../lib/modelDetail';
import PersistentTodoCard from '../PersistentTodoCard';

export type ProjectDetailTab = 'overview' | 'matrix' | 'packages' | 'fees';

interface Props {
  project: BookingProject;
  projectEvents: BookingEvent[];
  models: Model[];
  packages: SmartPkg[];
  initialTab?: ProjectDetailTab;
  onBack: () => void;
  onUpdateProject: (projectId: string, patch: Partial<BookingProject>) => void;
  onChangeProjectStatus?: (projectId: string, nextStatus: ProjectStatus) => void;
  onUpdateEvent: (eventId: string, patch: Partial<BookingEvent>) => void;
  onOpenEventDrawer: (eventId: string) => void;
  onAddEvent: (projectId: string) => void;
  onOpenCallSheet: (event: BookingEvent) => void;
  onOpenDigitalCallSheet?: (event: BookingEvent, modelId: string) => void;
  onOpenConflicts: () => void;
  onCreatePackageFromModels: (title: string, note: string, modelIds: string[]) => Promise<void>;
  onOpenCasting: (pkg: SmartPkg) => void;
  settings?: AgencySettings;
  curatedPackages?: CuratedPackage[];
  usageRights?: UsageRightsContract[];
  onCreateCuratedPackage?: (projectId: string, pkg: CuratedPackage) => void;
  onUpdateCuratedPackage?: (id: string, updater: (pkg: CuratedPackage) => CuratedPackage) => void;
  onDeleteCuratedPackage?: (id: string) => void;
  onOpenClientPortal?: (pkgId: string, recipientId?: string) => void;
  onOpenPackageEditor?: (pkgId: string) => void;
  onToast?: (msg: string) => void;
  allProjects?: BookingProject[];
  accountingTransactions?: AccountingTransaction[];
  onAddAccountingTx?: (tx: AccountingTransaction) => void;
  onUpdateAccountingTx?: (tx: AccountingTransaction) => void;
  onToggleTxBillable?: (txId: string) => void;
  onSetAllProjectBillable?: (projectId: string) => void;
  onDeleteAccountingTx?: (txId: string) => void;
  onOpenAccounting?: () => void;
  projectTodos?: TodoTask[];
  onToggleProjectTodo?: (todoId: string) => void;
  onAddProjectTodo?: (task: Omit<TodoTask, 'id'>) => void;
  onDeleteProjectTodo?: (todoId: string) => void;
  onUpdateProjectTodo?: (todoId: string, patch: Partial<Omit<TodoTask, 'id'>>) => void;
  allEvents?: BookingEvent[];
  onAddModelsToProject?: (
    projectId: string,
    modelIds: string[],
    options: { eventIds: string[]; initialStatus: ModelDayStatus },
  ) => void;
  onRemoveModelFromProject?: (
    projectId: string,
    modelId: string,
    options: { deleteUninvoicedTxIds: string[] },
  ) => void;
  accountingInvoices?: Invoice[];
  clients?: ClientBrand[];
  contacts?: ContactPerson[];
  projectCategories?: string[];
  exclusivitySectors?: string[];
  expenseCategories?: string[];
  clientTypes?: string[];
  paymentTermsOptions?: string[];
  modelCommissionsById?: Record<string, number>;
  onSaveClient?: (client: ClientBrand) => void;
  onDeleteProject?: (projectId: string, options: { deletePackages: boolean }) => void;
}

const MATRIX_CYCLE: ModelDayStatus[] = ['option-1', 'option-2', 'option-3', 'option-4', 'confirmed', 'casting', 'fitting', 'canceled'];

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
      return 'bg-indigo-50 text-indigo-800 border-indigo-200';
    case 'accommodation':
      return 'bg-teal-50 text-teal-800 border-teal-200';
    case 'fitting':
      return 'bg-rose-50 text-rose-800 border-rose-200';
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
  onChangeProjectStatus,
  onUpdateEvent,
  onOpenEventDrawer,
  onAddEvent,
  onOpenCallSheet,
  onOpenDigitalCallSheet,
  onOpenConflicts,
  onCreatePackageFromModels,
  onOpenCasting,
  settings,
  curatedPackages = [],
  usageRights = [],
  onCreateCuratedPackage,
  onUpdateCuratedPackage,
  onDeleteCuratedPackage,
  onOpenClientPortal,
  onOpenPackageEditor,
  onToast,
  allProjects,
  accountingTransactions = [],
  onAddAccountingTx,
  onUpdateAccountingTx,
  onToggleTxBillable,
  onSetAllProjectBillable,
  onDeleteAccountingTx,
  onOpenAccounting,
  projectTodos = [],
  onToggleProjectTodo,
  onAddProjectTodo,
  onDeleteProjectTodo,
  onUpdateProjectTodo,
  allEvents,
  onAddModelsToProject,
  onRemoveModelFromProject,
  accountingInvoices = [],
  clients = [],
  contacts = [],
  projectCategories = [],
  exclusivitySectors = [],
  expenseCategories = [],
  clientTypes = [],
  paymentTermsOptions = [],
  modelCommissionsById = {},
  onSaveClient,
  onDeleteProject,
}: Props) {
  const { lang, tr } = useI18n();
  const effectiveStatus = getEffectiveProjectStatus(project, allEvents ?? projectEvents);
  const dynamicExpenseCategories = useMemo(
    () => (expenseCategories.length > 0 ? expenseCategories : EXPENSE_CATEGORIES),
    [expenseCategories],
  );
  const [tab, setTab] = useState<ProjectDetailTab>(initialTab);
  const [addModelsOpen, setAddModelsOpen] = useState(false);
  const [modelToRemove, setModelToRemove] = useState<Model | null>(null);
  const [deleteProjectOpen, setDeleteProjectOpen] = useState(false);
  const [editProjectOpen, setEditProjectOpen] = useState(false);
  const billingClientName = getProjectBillingClient(project);
  const hasDistinctBilling =
    Boolean(billingClientName) &&
    billingClientName.toLowerCase() !== project.client.trim().toLowerCase();
  const billingCheck = useMemo(
    () =>
      isBillingClientValid({
        clientId: project.billingClientId,
        clientName: billingClientName,
        clients,
      }),
    [project.billingClientId, billingClientName, clients],
  );
  const billingIncomplete = !billingClientName || !billingCheck.valid;
  const needsMoveToBillable = useMemo(
    () =>
      isProjectNeedingMoveToBillable({
        project,
        events: allEvents ?? projectEvents,
        transactions: accountingTransactions,
        invoices: accountingInvoices,
      }),
    [project, allEvents, projectEvents, accountingTransactions, accountingInvoices],
  );
  const [newRecipient, setNewRecipient] = useState('');
  const [expLabel, setExpLabel] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expCat, setExpCat] = useState<ProjectExpense['category']>(() => dynamicExpenseCategories[0] ?? 'Travel');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [pkgBuilderOpen, setPkgBuilderOpen] = useState(false);
  const [recipientsPkgId, setRecipientsPkgId] = useState<string | null>(null);
  const [sendModalPkgId, setSendModalPkgId] = useState<string | null>(null);
  const [pkgBucket, setPkgBucket] = useState<PackageBucket>(() => {
    const mine = curatedPackages.filter((p) => p.projectId === project.id || project.packageIds.includes(p.id));
    if (mine.some((p) => getPackageBucket(p) === 'sent')) return 'sent';
    if (mine.some((p) => getPackageBucket(p) === 'draft')) return 'draft';
    if (mine.some((p) => getPackageBucket(p) === 'archived')) return 'archived';
    return 'draft';
  });
  const [expandedTxId, setExpandedTxId] = useState<string | null>(null);
  const [addTxModal, setAddTxModal] = useState<{ mode: 'manual' | 'ai'; kind: 'work' | 'expense' } | null>(null);
  const [editingTx, setEditingTx] = useState<AccountingTransaction | null>(null);
  const [confirmDeleteTxId, setConfirmDeleteTxId] = useState<string | null>(null);
  const [editingLegacyExpId, setEditingLegacyExpId] = useState<string | null>(null);
  const [editLegacyDraft, setEditLegacyDraft] = useState<{
    label: string;
    amount: string;
    category: ProjectExpense['category'];
  }>({ label: '', amount: '', category: 'Travel' });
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
  const projectFiscalSummary = useMemo(() => {
    const byModel = new Map<string, { gross: number; comm: number; fee: number; reimb: number; deductions: number }>();
    for (const tx of projectTxs) {
      if (tx.category === 'agency_fee') continue;
      const cur = byModel.get(tx.modelId) ?? { gross: 0, comm: 0, fee: 0, reimb: 0, deductions: 0 };
      if (isExpenseCategory(tx.category)) {
        const { paidBy, chargedTo } = getExpenseAllocation(tx);
        if (paidBy === 'model') cur.reimb += tx.amount;
        else if (chargedTo === 'model') cur.deductions += tx.amount;
      } else {
        cur.gross += tx.amount;
        cur.comm += tx.agencyCommissionAmount;
        cur.fee += getTransactionClientAgencyFee(tx);
      }
      byModel.set(tx.modelId, cur);
    }
    let totalVat = 0;
    let totalWithholding = 0;
    let stampDutyCount = 0;
    let totalNetPayable = 0;
    let totalMaShare = 0;
    let totalAgencyNetAfterMa = 0;
    let hasFiscalMeta = false;
    let missingCertCount = 0;
    for (const [mId, bucket] of byModel.entries()) {
      const m = models.find((x) => x.id === mId);
      const s = computeModelFiscalSettlement({
        model: m,
        honorariumNet: round2(bucket.gross - bucket.comm),
        reimbursements: round2(bucket.reimb),
        deductions: round2(bucket.deductions),
        agencyCommission: round2(bucket.comm),
        clientAgencyFee: round2(bucket.fee),
      });
      if (s.regimeCode || s.motherAgencySplitPct > 0) hasFiscalMeta = true;
      totalVat += s.vatAmount;
      totalWithholding += s.withholdingAmount;
      if (s.stampDutyApplies) stampDutyCount += 1;
      if (s.missingTreatyCertWarning) missingCertCount += 1;
      totalNetPayable += s.netPayableToModel;
      totalMaShare += s.motherAgencyShare;
      totalAgencyNetAfterMa += s.agencyNetAfterMa;
    }
    return {
      hasFiscalMeta,
      totalVat: round2(totalVat),
      totalWithholding: round2(totalWithholding),
      stampDutyCount,
      missingCertCount,
      totalNetPayable: round2(totalNetPayable),
      totalMaShare: round2(totalMaShare),
      totalAgencyNetAfterMa: round2(totalAgencyNetAfterMa),
    };
  }, [projectTxs, models]);
  const unbilledNotBillableCount = projectTxs.filter(
    (t) => !t.billable && !t.invoiced && isExpenseClientBillable(t),
  ).length;

  const involvedModelIds = useMemo(() => {
    const ids = new Set<string>(project.modelIds ?? []);
    for (const evt of projectEvents) {
      for (const a of evt.assignments) ids.add(a.modelId);
    }
    return Array.from(ids);
  }, [project.modelIds, projectEvents]);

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

  const projectCuratedPackages = useMemo(
    () =>
      curatedPackages
        .filter((p) => p.projectId === project.id || project.packageIds.includes(p.id))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [curatedPackages, project.id, project.packageIds],
  );

  const pkgBucketCounts = useMemo<Record<PackageBucket, number>>(() => {
    const counts: Record<PackageBucket, number> = { draft: 0, sent: 0, archived: 0 };
    for (const p of projectCuratedPackages) counts[getPackageBucket(p)] += 1;
    return counts;
  }, [projectCuratedPackages]);

  const visibleProjectCuratedPackages = useMemo(
    () => projectCuratedPackages.filter((p) => getPackageBucket(p) === pkgBucket),
    [projectCuratedPackages, pkgBucket],
  );

  const activeRecipientsPkg = recipientsPkgId
    ? curatedPackages.find((p) => p.id === recipientsPkgId) ?? null
    : null;

  const toggleArchiveProjectPkg = (pkg: CuratedPackage) => {
    if (!onUpdateCuratedPackage) return;
    const wasArchived = getPackageBucket(pkg) === 'archived';
    const patch = buildArchiveTogglePatch(pkg);
    onUpdateCuratedPackage(pkg.id, (p) => ({ ...p, ...patch }));
    setPkgBucket(wasArchived ? 'draft' : 'archived');
    onToast?.(
      wasArchived
        ? `Package "${pkg.title}" ripristinato in Bozze`
        : `Package "${pkg.title}" spostato in Archiviati`,
    );
  };

  const totalExpenses = project.expenses.reduce((sum, e) => sum + e.amount, 0);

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

  const startEditLegacyExpense = (ex: ProjectExpense) => {
    setEditingLegacyExpId(ex.id);
    setEditLegacyDraft({ label: ex.label, amount: String(ex.amount), category: ex.category });
  };

  const saveEditLegacyExpense = () => {
    if (!editingLegacyExpId) return;
    const amount = parseFloat(editLegacyDraft.amount);
    if (!editLegacyDraft.label.trim() || Number.isNaN(amount) || amount <= 0) return;
    onUpdateProject(project.id, {
      expenses: project.expenses.map((e) =>
        e.id === editingLegacyExpId
          ? { ...e, label: editLegacyDraft.label.trim(), amount, category: editLegacyDraft.category }
          : e,
      ),
    });
    setEditingLegacyExpId(null);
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
          <div className="flex items-center justify-between gap-2">
            <span className="px-2 py-0.5 rounded-full bg-[#F8F8F7] border border-[#E5E5E5] text-[10px] font-semibold uppercase tracking-wider text-[#6B6B6B]">
              {project.category}
            </span>
            <button
              type="button"
              onClick={() => setEditProjectOpen(true)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[#E5E5E5] text-[10.5px] font-semibold text-[#111111] hover:bg-[#F8F8F7] transition-colors shrink-0"
              title="Modifica Progetto"
            >
              <Pencil className="w-3 h-3" /> Modifica
            </button>
          </div>
          <h1 className="text-[20px] font-semibold text-[#111111] tracking-tight mt-2">{project.client}</h1>
          <p className="text-[13px] text-[#6B6B6B]">{project.title}</p>

          {/* Status Selector + Move to Options */}
          <div className="mt-3 p-3 rounded-xl bg-[#FAFAF9] border border-[#E5E5E5] space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A]">
                {tr('Stato Progetto', 'Project Status')}
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${PROJECT_STATUS_BADGE_STYLES[effectiveStatus]}`}
              >
                {PROJECT_STATUS_SHORT_LABELS[effectiveStatus]}
              </span>
            </div>
            {onChangeProjectStatus && (
              <>
                <select
                  value={effectiveStatus}
                  onChange={(e) => onChangeProjectStatus(project.id, e.target.value as ProjectStatus)}
                  aria-label={tr('Stato Progetto', 'Project Status')}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[12px] font-semibold text-[#111111] outline-none focus:border-[#111111]"
                >
                  {PROJECT_STATUS_ORDER.map((st) => (
                    <option key={st} value={st}>
                      {translateProjectStatus(st, lang) || PROJECT_STATUS_LABELS[st]}
                    </option>
                  ))}
                </select>
                {effectiveStatus !== 'option' && effectiveStatus !== 'request' && (
                  <button
                    type="button"
                    onClick={() => onChangeProjectStatus(project.id, 'option')}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-800 text-[11px] font-semibold hover:bg-amber-100 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                    <span>{tr('Riporta in Opzione', 'Move to Option')}</span>
                  </button>
                )}
                {effectiveStatus === 'option' && (
                  <button
                    type="button"
                    onClick={() => onChangeProjectStatus(project.id, 'request')}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 text-[11px] font-semibold hover:bg-slate-100 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                    <span>{tr('Riporta in Richiesta', 'Move to Request')}</span>
                  </button>
                )}
              </>
            )}
          </div>
          {needsMoveToBillable && (
            <div className="mt-3 p-3 rounded-xl border-2 border-amber-300 bg-amber-50 space-y-2">
              <div className="flex items-start gap-2 text-[11px] text-amber-900 font-semibold leading-snug">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-700" />
                <span>{tr('Da Spostare in Billable', 'Move to Billable')}</span>
              </div>
              {onSetAllProjectBillable && (
                <button
                  type="button"
                  onClick={() => onSetAllProjectBillable(project.id)}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-600 text-white text-[11.5px] font-semibold hover:bg-amber-700 transition-colors"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{tr('Sposta in Billable', 'Move to Billable')}</span>
                </button>
              )}
            </div>
          )}
        </div>

        <div className="space-y-2.5 pt-3 border-t border-[#E5E5E5] text-[12px]">
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A] block">
              Brand / Referente
            </span>
            <span className="font-semibold text-[#111111]">{project.client}</span>
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A]">
                Cliente Fatturazione
              </span>
              {hasDistinctBilling && (
                <span className="px-1.5 py-0.2 rounded bg-amber-50 border border-amber-200 text-[9px] font-semibold text-amber-800">
                  Distinto
                </span>
              )}
            </div>
            <span className={`font-semibold block ${billingClientName ? 'text-[#111111]' : 'text-[#8A8A8A] italic font-medium'}`}>
              {billingClientName || tr('Da definire in seguito', 'To be defined later')}
            </span>
            {billingIncomplete && (
              <span className="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-[9.5px] font-medium text-amber-800 whitespace-normal leading-tight">
                <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
                {tr('Dati fatturazione cliente da completare', 'Client billing details incomplete')}
              </span>
            )}
          </div>
          <div className="flex justify-between pt-1">
            <span className="text-[#8A8A8A]">Eventi</span>
            <span className="font-semibold text-[#111111]">{projectEvents.length}</span>
          </div>
        </div>

        <div className="space-y-2.5 pt-3 border-t border-[#E5E5E5] text-[12px]">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#8A8A8A]">
            Riepilogo Economico Reale
          </p>
          <div className="flex justify-between">
            <span className="text-[#8A8A8A]">Fatturato Cliente</span>
            <span className="font-semibold text-[#111111] tabular-nums">{formatMoney(pillars.clientTotalBilled)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#8A8A8A]">Netto Modella</span>
            <span className="font-semibold text-emerald-700 tabular-nums">{formatMoney(pillars.modelNetPayout)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#8A8A8A]">Spese Accessorie</span>
            <span className="font-semibold text-[#111111] tabular-nums">{formatMoney(pillars.passThroughExpenses)}</span>
          </div>
          <div className="flex justify-between pt-2 border-t border-[#EFEFED]">
            <span className="text-[#8A8A8A]">Guadagno Agenzia</span>
            <span className="font-semibold text-[#111111] tabular-nums">{formatMoney(pillars.agencyNetProfit)}</span>
          </div>
          {projectTxs.length === 0 && (
            <p className="text-[10.5px] text-[#8A8A8A]">
              Nessun movimento inserito in Fees &amp; Expenses.
            </p>
          )}
        </div>

        <div className="pt-3 border-t border-[#E5E5E5]">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A] flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" /> Models ({involvedModels.length})
            </p>
            <button
              type="button"
              onClick={() => setAddModelsOpen(true)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#111111] text-white text-[10.5px] font-semibold hover:bg-[#2A2A2A] transition-colors shrink-0"
            >
              <Plus className="w-3 h-3" /> Add Models
            </button>
          </div>
          {involvedModels.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#D4D4D4] p-3 text-center">
              <p className="text-[11px] text-[#8A8A8A]">Nessuna modella nel progetto.</p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {involvedModels.map((m) => (
                <div
                  key={m.id}
                  className="group flex items-center gap-2.5 p-1.5 -mx-1.5 rounded-lg hover:bg-[#F8F8F7] transition-colors"
                >
                  <img src={m.cover} alt={m.name} className="w-7 h-9 rounded object-cover shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[12px] font-semibold text-[#111111] whitespace-normal break-words leading-snug">{m.name}</p>
                    <p className="text-[10px] text-[#8A8A8A]">{m.division} · {m.heightCm} cm</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setModelToRemove(m)}
                    title={`Rimuovi ${m.name} dal progetto`}
                    aria-label={`Rimuovi ${m.name} dal progetto`}
                    className="p-1 rounded-md text-[#B0B0B0] hover:text-red-600 hover:bg-red-50 transition-colors shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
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
        <div className="px-4 sm:px-6 py-2 min-h-[56px] bg-white border-b border-[#E5E5E5] flex flex-wrap items-center gap-1.5 shrink-0">
          {([
            ['overview', 'Overview / Timeline'],
            ['matrix', 'Models Availability Matrix'],
            ['packages', 'Smart Packages'],
            ['fees', 'Fees & Expenses'],
          ] as Array<[ProjectDetailTab, string]>).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`px-3.5 py-1.5 rounded-lg text-[12px] font-semibold transition-colors whitespace-nowrap shrink-0 min-w-fit ${
                tab === id ? 'bg-[#111111] text-white' : 'text-[#6B6B6B] hover:bg-[#F8F8F7] hover:text-[#111111]'
              }`}
            >
              {label}
            </button>
          ))}
          {onDeleteProject && (
            <button
              type="button"
              onClick={() => setDeleteProjectOpen(true)}
              className="ml-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 bg-white text-[12px] font-medium text-red-600 hover:bg-red-50 transition-colors shrink-0"
              title="Elimina Progetto"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Elimina Progetto</span>
            </button>
          )}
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
                    .map((evt) => {
                      const evtLabels = getEventFieldLabels(evt.type);
                      const confirmedCount = evt.assignments.filter((a) => a.confirmedByModel).length;
                      const issueCount = evt.assignments.filter((a) => Boolean(a.modelIssueNote?.trim())).length;
                      return (
                      <div
                        key={evt.id}
                        className={`rounded-xl border border-[#E5E5E5] bg-white p-4 hover:shadow-sm transition-shadow cursor-pointer space-y-3 ${
                          evt.canceled ? 'opacity-60' : ''
                        }`}
                        onClick={() => onOpenEventDrawer(evt.id)}
                      >
                        <div className="flex flex-wrap items-center gap-4">
                          <div className="min-w-[132px] w-auto shrink-0">
                            <span className={`inline-block px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${EVENT_TYPE_COLORS[evt.type].bg} ${EVENT_TYPE_COLORS[evt.type].border} ${EVENT_TYPE_COLORS[evt.type].text}`}>
                              {EVENT_TYPE_LABELS[evt.type]}
                            </span>
                            <p className="text-[10.5px] text-[#6B6B6B] mt-1 leading-snug">
                              {evtLabels.timeRangeSummary(evt.startTime, evt.endTime)}
                            </p>
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className={`text-[14px] font-semibold text-[#111111] whitespace-normal break-words leading-snug ${evt.canceled ? 'line-through' : ''}`}>
                                {evt.title}
                              </p>
                              {confirmedCount > 0 && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-800 min-w-fit">
                                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                                  {confirmedCount}/{evt.assignments.length} confermat{confirmedCount === 1 ? 'a' : 'e'}
                                </span>
                              )}
                              {issueCount > 0 && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-50 border border-orange-300 text-[10px] font-bold text-orange-900 min-w-fit">
                                  <AlertTriangle className="w-3 h-3 shrink-0" />
                                  {issueCount} segnalazion{issueCount === 1 ? 'e' : 'i'}
                                </span>
                              )}
                            </div>
                            <p className="text-[12px] text-[#8A8A8A] flex items-center gap-3 mt-0.5 flex-wrap">
                              <span className="flex items-center gap-1"><Calendar className="w-3 h-3 shrink-0" /> {evt.startDate}{evt.endDate !== evt.startDate ? ` → ${evt.endDate}` : ''}</span>
                              {evt.location && <span className="flex items-center gap-1 whitespace-normal break-words"><MapPin className="w-3 h-3 shrink-0" /> {evtLabels.locationShort}: {evt.location}</span>}
                            </p>
                          </div>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenCallSheet(evt);
                            }}
                            className="shrink-0 px-2.5 py-1.5 rounded-lg border border-[#E5E5E5] text-[11px] font-semibold text-[#111111] hover:bg-[#F8F8F7] min-w-fit"
                          >
                            Call Sheet AI
                          </button>
                        </div>

                        {evt.assignments.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-[#EFEFED]">
                            {evt.assignments.map((a) => {
                              const m = models.find((x) => x.id === a.modelId);
                              if (!m) return null;
                              return (
                                <button
                                  key={m.id}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (onOpenDigitalCallSheet) onOpenDigitalCallSheet(evt, m.id);
                                    else onOpenEventDrawer(evt.id);
                                  }}
                                  title={
                                    a.confirmedByModel
                                      ? `${m.name}: Confermato dal modello — clicca per aprire Call Sheet`
                                      : a.modelIssueNote
                                        ? `${m.name}: "${a.modelIssueNote}" — clicca per aprire Call Sheet`
                                        : `Invia Call Sheet a ${m.name}`
                                  }
                                  className={`inline-flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full border text-[11px] font-medium transition-colors min-w-fit ${
                                    a.confirmedByModel
                                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900 hover:bg-emerald-100'
                                      : a.modelIssueNote
                                        ? 'bg-orange-50 border-orange-300 text-orange-950 hover:bg-orange-100'
                                        : 'bg-[#FAFAF9] border-[#E5E5E5] text-[#111111] hover:border-[#111111]'
                                  }`}
                                >
                                  <img src={m.cover} alt={m.name} className="w-5 h-5 rounded-full object-cover shrink-0" />
                                  <span>{m.name}</span>
                                  {a.confirmedByModel ? (
                                    <CheckCircle2 className="w-3 h-3 text-emerald-700 shrink-0" />
                                  ) : a.modelIssueNote ? (
                                    <AlertTriangle className="w-3 h-3 text-orange-700 shrink-0" />
                                  ) : (
                                    <Send className="w-2.5 h-2.5 text-[#8A8A8A] shrink-0" />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                      );
                    })}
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

                {onToggleProjectTodo && onAddProjectTodo && onDeleteProjectTodo && (
                  <PersistentTodoCard
                    title="Checklist & To-Do Progetto"
                    subtitle="Attività produzione, call sheet, logistica e follow-up per questo progetto."
                    todos={projectTodos}
                    onToggle={onToggleProjectTodo}
                    onAdd={onAddProjectTodo}
                    onDelete={onDeleteProjectTodo}
                    onUpdate={onUpdateProjectTodo}
                    placeholder="Es. Confermare location, inviare moodboard…"
                    emptyText="Nessuna attività aggiunta a questo progetto."
                  />
                )}
              </div>
            )}

            {tab === 'matrix' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-[16px] font-semibold text-[#111111]">Models Availability Matrix</h2>
                    <p className="text-[12.5px] text-[#8A8A8A]">Clicca una cella per aggiornare istantaneamente lo stato (1ª / 2ª / 3ª / 4ª / Confirmed).</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAddModelsOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A] transition-colors shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Models
                  </button>
                </div>
                {involvedModels.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#D4D4D4] bg-white p-10 text-center space-y-3">
                    <Users className="w-7 h-7 text-[#B0B0B0] mx-auto" />
                    <p className="text-[13.5px] font-semibold text-[#111111]">
                      Nessuna modella assegnata a questo progetto.
                    </p>
                    <button
                      type="button"
                      onClick={() => setAddModelsOpen(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A]"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Models
                    </button>
                  </div>
                ) : (
                <div className="rounded-xl border border-[#E5E5E5] bg-white overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F8F8F7] border-b border-[#E5E5E5]">
                        <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A] min-w-[230px]">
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
                        {projectDates.length === 0 && (
                          <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A]">
                            Date Evento
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {involvedModels.map((m) => (
                        <tr key={m.id} className="border-t border-[#E5E5E5]">
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <img src={m.cover} alt={m.name} className="w-8 h-10 rounded object-cover shrink-0" />
                                <div className="min-w-0">
                                  <p className="text-[12.5px] font-semibold text-[#111111] whitespace-normal break-words leading-snug">{m.name}</p>
                                  <p className="text-[10.5px] text-[#8A8A8A]">
                                    {m.heightCm} cm{m.sizes?.it ? ` · ${formatClothingSizeFull(m.sizes.it, m.division)}` : ''}
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => setModelToRemove(m)}
                                title={`Rimuovi ${m.name} dal progetto`}
                                aria-label={`Rimuovi ${m.name} dal progetto`}
                                className="p-1.5 rounded-lg text-[#B0B0B0] hover:text-red-600 hover:bg-red-50 transition-colors shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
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
                          {projectDates.length === 0 && (
                            <td className="px-4 py-3 text-[11.5px] text-[#8A8A8A]">
                              In roster — crea un evento nella Timeline per assegnare le date.
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                )}
              </div>
            )}

            {tab === 'packages' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-[16px] font-semibold text-[#111111]">Smart Packages &amp; Destinatari</h2>
                    <p className="text-[12.5px] text-[#8A8A8A]">
                      Crea, personalizza e condividi pacchetti direttamente dentro {project.client} — {project.title}.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {onCreateCuratedPackage ? (
                      <button
                        type="button"
                        onClick={() => setPkgBuilderOpen(true)}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A] transition-colors shadow-sm"
                        title="Create Package for this Project"
                      >
                        <Plus className="w-3.5 h-3.5" /> Crea Package
                      </button>
                    ) : (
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
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-[#E5E5E5] bg-white p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8A8A] mb-2">
                    Destinatari cliente (suggeriti automaticamente nei nuovi package)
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

                {projectCuratedPackages.length === 0 && projectPackages.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#D4D4D4] bg-white p-10 text-center space-y-3">
                    <PackageIcon className="w-7 h-7 text-[#B0B0B0] mx-auto" />
                    <div>
                      <p className="text-[13.5px] font-semibold text-[#111111]">
                        Nessun Smart Package collegato a questo progetto.
                      </p>
                      <p className="text-[12px] text-[#8A8A8A] mt-0.5">
                        Crea un pacchetto pre-collegato con le modelle del progetto e il link tracciato cliente.
                      </p>
                    </div>
                    {onCreateCuratedPackage && (
                      <button
                        type="button"
                        onClick={() => setPkgBuilderOpen(true)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A]"
                      >
                        <Plus className="w-3.5 h-3.5" /> Crea Package per {project.client}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {projectCuratedPackages.length > 0 && (
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <PackageStatusTabs
                          activeBucket={pkgBucket}
                          counts={pkgBucketCounts}
                          onChange={setPkgBucket}
                        />
                        <p className="text-[12px] text-[#8A8A8A] tabular-nums">
                          {visibleProjectCuratedPackages.length}{' '}
                          {visibleProjectCuratedPackages.length === 1 ? 'pacchetto' : 'pacchetti'}
                        </p>
                      </div>
                    )}

                    {projectCuratedPackages.length > 0 && visibleProjectCuratedPackages.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-[#D4D4D4] bg-white py-10 px-4 text-center">
                        <p className="text-[13px] font-semibold text-[#111111]">
                          {pkgBucket === 'draft'
                            ? 'Nessuna bozza per questo progetto'
                            : pkgBucket === 'sent'
                              ? 'Nessun package inviato per questo progetto'
                              : 'Nessun package archiviato per questo progetto'}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {visibleProjectCuratedPackages.map((pkg) => (
                          <PackageListCard
                            key={pkg.id}
                            pkg={pkg}
                            models={models}
                            project={project}
                            hideProjectBadge
                            onOpenEditor={
                              onOpenPackageEditor ? () => onOpenPackageEditor(pkg.id) : undefined
                            }
                            onOpenClientPortal={
                              onOpenClientPortal
                                ? () => onOpenClientPortal(pkg.id, pkg.recipients[0]?.id)
                                : undefined
                            }
                            onOpenRecipients={
                              onUpdateCuratedPackage ? () => setRecipientsPkgId(pkg.id) : undefined
                            }
                            onSendPackage={
                              onUpdateCuratedPackage ? () => setSendModalPkgId(pkg.id) : undefined
                            }
                            onToggleArchive={
                              onUpdateCuratedPackage ? () => toggleArchiveProjectPkg(pkg) : undefined
                            }
                            onDelete={
                              onDeleteCuratedPackage ? () => onDeleteCuratedPackage(pkg.id) : undefined
                            }
                            onToast={onToast}
                          />
                        ))}
                      </div>
                    )}

                    {/* Legacy casting links if any */}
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
                          <p className="text-[13px] font-semibold text-[#111111] whitespace-normal break-words leading-snug">{pkg.title}</p>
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
                      Lordo − {formatMoney(pillars.modelCommissions)} tratt.
                      {pillars.modelReimbursements > 0 ? ` + ${formatMoney(pillars.modelReimbursements)} rimb.` : ''}
                      {pillars.modelDeductions > 0 ? ` − ${formatMoney(pillars.modelDeductions)} spese mod.` : ''}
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
                      Cli. {formatMoney(pillars.billableExpenses)} · Ag. {formatMoney(pillars.agencyPaidExpenses)} · Mod. {formatMoney(pillars.modelDeductions)}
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
                    <p className={`text-[22px] font-semibold mt-1 tabular-nums ${pillars.agencyNetProfit < 0 ? 'text-rose-700' : 'text-[#111111]'}`}>
                      {formatMoney(pillars.agencyNetProfit)}
                    </p>
                    <p className="text-[10.5px] text-[#6B6B6B] mt-1 tabular-nums">
                      Fee {formatMoney(pillars.clientAgencyFees)} + Tratt. {formatMoney(pillars.modelCommissions)}
                      {pillars.agencyPaidExpenses > 0 ? ` − ${formatMoney(pillars.agencyPaidExpenses)} costi ag.` : ''}
                    </p>
                  </div>
                </div>

                {projectFiscalSummary.hasFiscalMeta && projectTxs.length > 0 && (
                  <div className="rounded-xl border border-[#E5E5E5] bg-[#FAFAF9] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-[11.5px]">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[#525252]">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#8A8A8A]">
                        Fiscale &amp; Mother Agency
                      </span>
                      {projectFiscalSummary.totalVat > 0 && (
                        <span>
                          IVA Modelle: <strong className="text-sky-700 tabular-nums">+{formatMoney(projectFiscalSummary.totalVat)}</strong>
                        </span>
                      )}
                      {projectFiscalSummary.totalWithholding > 0 && (
                        <span>
                          Ritenute: <strong className="text-rose-700 tabular-nums">−{formatMoney(projectFiscalSummary.totalWithholding)}</strong>
                        </span>
                      )}
                      {projectFiscalSummary.stampDutyCount > 0 && (
                        <span>
                          Bollo Forfett.: <strong className="text-[#111111]">{projectFiscalSummary.stampDutyCount}× €2,00</strong>
                        </span>
                      )}
                      <span>
                        Netto Reale Liquidazione: <strong className="text-emerald-700 tabular-nums">{formatMoney(projectFiscalSummary.totalNetPayable)}</strong>
                      </span>
                      {projectFiscalSummary.missingCertCount > 0 && (
                        <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-300 text-[10px] font-semibold">
                          {projectFiscalSummary.missingCertCount} cert. residenza mancante
                        </span>
                      )}
                    </div>
                    {projectFiscalSummary.totalMaShare > 0 && (
                      <div className="flex flex-wrap items-center gap-3 shrink-0 tabular-nums">
                        <span className="text-indigo-700 font-semibold">
                          Quota MA: {formatMoney(projectFiscalSummary.totalMaShare)}
                        </span>
                        <span className="px-2.5 py-1 rounded-lg bg-[#111111] text-white text-[11px] font-semibold">
                          Netto Ag. Post-MA: {formatMoney(projectFiscalSummary.totalAgencyNetAfterMa)}
                        </span>
                      </div>
                    )}
                  </div>
                )}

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
                                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-semibold border ${getTransactionCategoryBadge(tx.category)}`}>
                                        {getTransactionCategoryLabel(tx.category)}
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
                                      {confirmDeleteTxId === tx.id ? (
                                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-50 border border-red-200 text-[10px]">
                                          <button
                                            type="button"
                                            onClick={() => {
                                              onDeleteAccountingTx?.(tx.id);
                                              setConfirmDeleteTxId(null);
                                            }}
                                            className="px-1.5 py-0.5 rounded bg-red-600 text-white font-semibold"
                                          >
                                            Sì
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setConfirmDeleteTxId(null)}
                                            className="px-1 py-0.5 rounded bg-white border border-red-200 text-red-800"
                                          >
                                            No
                                          </button>
                                        </span>
                                      ) : (
                                        <>
                                          {onUpdateAccountingTx && (
                                            <button
                                              type="button"
                                              onClick={() => setEditingTx(tx)}
                                              className="p-1 text-[#8A8A8A] hover:text-[#111111] rounded hover:bg-[#F2F2F0]"
                                              aria-label="Modifica compenso"
                                              title="Modifica compenso"
                                            >
                                              <Pencil className="w-3.5 h-3.5" />
                                            </button>
                                          )}
                                          {onDeleteAccountingTx && (
                                            <button
                                              type="button"
                                              onClick={() => setConfirmDeleteTxId(tx.id)}
                                              className="p-1 text-[#B0B0B0] hover:text-red-600 rounded hover:bg-red-50"
                                              aria-label="Elimina compenso"
                                              title={tx.invoiced ? 'Elimina e aggiorna fattura collegata' : 'Elimina compenso'}
                                            >
                                              <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                          )}
                                        </>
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
                          Tipo B — Spese Accessorie ({expenseTxs.length})
                        </p>
                        <p className="text-[11px] text-[#8A8A8A]">
                          Treni, taxi, voli, hotel, manicure e catering. Scegli chi sostiene il costo: Riaddebito Cliente, A Carico Agenzia o A Carico Modella.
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
                              <th className="px-3 py-2.5 text-center">Pagata da → A carico di</th>
                              <th className="px-3 py-2.5 text-center">Fatturabile Cliente</th>
                              <th className="px-3 py-2.5 text-right">Importo</th>
                              <th className="px-3 py-2.5 text-right">Impatto Ag. / Mod.</th>
                              <th className="px-4 py-2.5 text-center">Stato</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#EFEFED]">
                            {expenseTxs.map((tx) => {
                              const m = models.find((x) => x.id === tx.modelId);
                              const { paidBy, chargedTo } = getExpenseAllocation(tx);
                              const isClientExpense = chargedTo === 'client';
                              return (
                                <tr key={tx.id} className="hover:bg-[#FAFAF9]">
                                  <td className="px-4 py-3 text-[11px] text-[#6B6B6B] tabular-nums whitespace-nowrap">
                                    {tx.date}
                                  </td>
                                  <td className="px-3 py-3 min-w-[200px]">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-semibold border ${getTransactionCategoryBadge(tx.category)}`}>
                                        {getTransactionCategoryLabel(tx.category)}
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
                                    <div className="inline-flex items-center gap-1 flex-wrap justify-center">
                                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-semibold border ${paidBy === 'model' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-neutral-100 text-neutral-700 border-neutral-200'}`}>
                                        {paidBy === 'model' ? 'Ant. Modella' : 'Agenzia'}
                                      </span>
                                      <span className="text-[9px] text-[#A0A0A0]">→</span>
                                      <span className={`px-2 py-0.5 rounded-full text-[9.5px] font-semibold border ${EXPENSE_PAID_BY_BADGES[chargedTo]}`}>
                                        {EXPENSE_PAID_BY_LABELS[chargedTo]}
                                      </span>
                                    </div>
                                  </td>
                                  <td className="px-3 py-3 text-center whitespace-nowrap">
                                    {!isClientExpense ? (
                                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${EXPENSE_PAID_BY_BADGES[chargedTo]}`}>
                                        {chargedTo === 'agency' ? 'No (Interna)' : 'No (Modella)'}
                                      </span>
                                    ) : onToggleTxBillable && !tx.invoiced ? (
                                      <button
                                        onClick={() => onToggleTxBillable(tx.id)}
                                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold border transition-colors ${
                                          tx.billable
                                            ? 'bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100'
                                            : 'bg-neutral-100 text-neutral-600 border-neutral-200 hover:bg-neutral-200'
                                        }`}
                                      >
                                        {tx.billable ? 'Sì (In Fattura)' : 'No (Hold)'}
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
                                  <td className="px-3 py-3 text-right tabular-nums whitespace-nowrap">
                                    {paidBy === 'model' && chargedTo === 'agency' ? (
                                      <div className="space-y-0.5">
                                        <span className="block text-[10.5px] font-semibold text-emerald-700">+{formatMoney(tx.amount)} Rimb. Mod.</span>
                                        <span className="block text-[10.5px] font-semibold text-rose-700">−{formatMoney(tx.amount)} Marg. Ag.</span>
                                      </div>
                                    ) : paidBy === 'model' ? (
                                      <span className="font-semibold text-emerald-700">
                                        +{formatMoney(tx.amount)}
                                        <span className="block text-[9px] font-normal text-emerald-600">Rimb. Mod.</span>
                                      </span>
                                    ) : chargedTo === 'agency' ? (
                                      <span className="font-semibold text-rose-700">
                                        −{formatMoney(tx.amount)}
                                        <span className="block text-[9px] font-normal text-rose-600">Margine Ag.</span>
                                      </span>
                                    ) : chargedTo === 'model' ? (
                                      <span className="font-semibold text-amber-800">
                                        −{formatMoney(tx.amount)}
                                        <span className="block text-[9px] font-normal text-amber-700">Netto Mod.</span>
                                      </span>
                                    ) : (
                                      <span className="text-[#8A8A8A]">€0,00</span>
                                    )}
                                  </td>
                                  <td className="px-4 py-3 text-center whitespace-nowrap">
                                    <div className="inline-flex items-center gap-1.5">
                                      <span
                                        className={`px-2 py-0.5 rounded-full text-[9.5px] font-semibold border ${
                                          chargedTo === 'agency'
                                            ? 'bg-rose-50 text-rose-800 border-rose-200'
                                            : chargedTo === 'model'
                                              ? 'bg-amber-50 text-amber-800 border-amber-300'
                                              : tx.invoiced
                                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                : tx.billable
                                                  ? 'bg-sky-50 text-sky-800 border-sky-200'
                                                  : 'bg-neutral-100 text-neutral-600 border-neutral-200'
                                        }`}
                                      >
                                        {chargedTo === 'agency'
                                          ? (paidBy === 'model' ? 'Rimb. + Interno' : 'Costo Interno')
                                          : chargedTo === 'model'
                                            ? 'Scala Modella'
                                            : tx.invoiced
                                              ? (tx.clientPaid ? 'Incassato' : 'Fatturato')
                                              : tx.billable
                                                ? 'To Bill'
                                                : 'Hold'}
                                      </span>
                                      {confirmDeleteTxId === tx.id ? (
                                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-50 border border-red-200 text-[10px]">
                                          <button
                                            type="button"
                                            onClick={() => {
                                              onDeleteAccountingTx?.(tx.id);
                                              setConfirmDeleteTxId(null);
                                            }}
                                            className="px-1.5 py-0.5 rounded bg-red-600 text-white font-semibold"
                                          >
                                            Sì
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setConfirmDeleteTxId(null)}
                                            className="px-1 py-0.5 rounded bg-white border border-red-200 text-red-800"
                                          >
                                            No
                                          </button>
                                        </span>
                                      ) : (
                                        <>
                                          {onUpdateAccountingTx && (
                                            <button
                                              type="button"
                                              onClick={() => setEditingTx(tx)}
                                              className="p-1 text-[#8A8A8A] hover:text-[#111111] rounded hover:bg-[#F2F2F0]"
                                              aria-label="Modifica spesa"
                                              title="Modifica spesa"
                                            >
                                              <Pencil className="w-3.5 h-3.5" />
                                            </button>
                                          )}
                                          {onDeleteAccountingTx && (
                                            <button
                                              type="button"
                                              onClick={() => setConfirmDeleteTxId(tx.id)}
                                              className="p-1 text-[#B0B0B0] hover:text-red-600 rounded hover:bg-red-50"
                                              aria-label="Elimina spesa"
                                              title={tx.invoiced ? 'Elimina e aggiorna fattura collegata' : 'Elimina spesa'}
                                            >
                                              <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                          )}
                                        </>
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

                {/* Legacy expense scratchpad — shown only if pre-existing notes exist */}
                {project.expenses.length > 0 && (
                  <div className="rounded-xl border border-[#E5E5E5] bg-white overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setShowLegacyEstimate((v) => !v)}
                      className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-[#FAFAF9]"
                    >
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#8A8A8A]">
                          Appunti Spese Archiviati ({project.expenses.length})
                        </p>
                        <p className="text-[11px] text-[#8A8A8A]">
                          Totale note: {formatMoney(totalExpenses)} (non conteggiato nei totali reali sopra)
                        </p>
                      </div>
                      <ChevronDown className={`w-4 h-4 text-[#8A8A8A] transition-transform ${showLegacyEstimate ? 'rotate-180' : ''}`} />
                    </button>
                    {showLegacyEstimate && (
                      <div className="border-t border-[#E5E5E5] p-4 space-y-4">
                        <div className="rounded-xl border border-[#E5E5E5] overflow-hidden">
                        <div className="divide-y divide-[#E5E5E5]">
                          {project.expenses.length === 0 ? (
                            <p className="px-4 py-4 text-[12px] text-[#8A8A8A] text-center">Nessun appunto spesa.</p>
                          ) : (
                            project.expenses.map((ex) =>
                              editingLegacyExpId === ex.id ? (
                                <div key={ex.id} className="px-4 py-2.5 flex flex-wrap items-center gap-2 text-[12px] bg-[#FAFAF9]">
                                  <select
                                    value={editLegacyDraft.category}
                                    onChange={(e) =>
                                      setEditLegacyDraft((d) => ({
                                        ...d,
                                        category: e.target.value as ProjectExpense['category'],
                                      }))
                                    }
                                    className="px-2 py-1 text-[11.5px] bg-white border border-[#E5E5E5] rounded-md outline-none"
                                  >
                                    {Array.from(new Set([...dynamicExpenseCategories, editLegacyDraft.category].filter(Boolean))).map((c) => (
                                      <option key={c} value={c}>{c}</option>
                                    ))}
                                  </select>
                                  <input
                                    value={editLegacyDraft.label}
                                    onChange={(e) => setEditLegacyDraft((d) => ({ ...d, label: e.target.value }))}
                                    className="flex-1 min-w-[140px] px-2.5 py-1 text-[12px] bg-white border border-[#E5E5E5] rounded-md outline-none"
                                  />
                                  <input
                                    type="number"
                                    value={editLegacyDraft.amount}
                                    onChange={(e) => setEditLegacyDraft((d) => ({ ...d, amount: e.target.value }))}
                                    className="w-24 px-2 py-1 text-[12px] bg-white border border-[#E5E5E5] rounded-md outline-none tabular-nums"
                                  />
                                  <button
                                    type="button"
                                    onClick={saveEditLegacyExpense}
                                    className="p-1.5 rounded-md bg-[#111111] text-white hover:bg-[#2A2A2A]"
                                    aria-label="Salva appunto spesa"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingLegacyExpId(null)}
                                    className="p-1.5 rounded-md border border-[#E5E5E5] bg-white text-[#6B6B6B] hover:text-[#111111]"
                                    aria-label="Annulla modifica"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ) : (
                                <div key={ex.id} className="px-4 py-2.5 flex items-center gap-3 text-[12px]">
                                  <span className="px-2 py-0.5 rounded bg-[#F8F8F7] border border-[#E5E5E5] text-[10px] font-semibold text-[#6B6B6B]">
                                    {ex.category}
                                  </span>
                                  <span className="flex-1 font-medium text-[#111111]">{ex.label}</span>
                                  <span className="font-semibold text-[#111111] tabular-nums">{formatMoney(ex.amount)}</span>
                                  <button
                                    type="button"
                                    onClick={() => startEditLegacyExpense(ex)}
                                    aria-label={`Modifica ${ex.label}`}
                                    className="p-1 text-[#8A8A8A] hover:text-[#111111]"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => removeExpense(ex.id)}
                                    aria-label={`Elimina ${ex.label}`}
                                    className="p-1 text-[#B0B0B0] hover:text-red-600"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ),
                            )
                          )}
                        </div>
                        <div className="p-3 border-t border-[#E5E5E5] bg-[#FAFAF9] flex flex-wrap gap-2">
                          <select
                            value={expCat}
                            onChange={(e) => setExpCat(e.target.value as ProjectExpense['category'])}
                            className="px-2.5 py-1.5 text-[12px] bg-white border border-[#E5E5E5] rounded-lg outline-none"
                          >
                            {dynamicExpenseCategories.map((c) => (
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
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {(addTxModal || editingTx) && (onAddAccountingTx || onUpdateAccountingTx) && (
        <AddTransactionModal
          models={models}
          projects={allProjects ?? [project]}
          defaultProjectId={project.id}
          priorityModelIds={involvedModelIds}
          initialMode={editingTx ? 'manual' : (addTxModal?.mode ?? 'manual')}
          initialKind={addTxModal?.kind ?? 'work'}
          editingTransaction={editingTx ?? undefined}
          expenseCategories={dynamicExpenseCategories}
          modelCommissionsById={modelCommissionsById}
          onAdd={(tx) => onAddAccountingTx?.(tx)}
          onSaveEdit={(tx) => {
            onUpdateAccountingTx?.(tx);
            setEditingTx(null);
          }}
          onClose={() => {
            setAddTxModal(null);
            setEditingTx(null);
          }}
        />
      )}
      {pkgBuilderOpen && onCreateCuratedPackage && (
        <ProjectPackageBuilderModal
          project={project}
          projectModels={involvedModels}
          allModels={models}
          bookingEvents={allEvents ?? projectEvents}
          settings={settings}
          clients={clients}
          contacts={contacts}
          onSave={(pkg) => {
            onCreateCuratedPackage(project.id, pkg);
            setPkgBucket(getPackageBucket(pkg));
          }}
          onOpenClientPortal={(pkgId) => onOpenClientPortal?.(pkgId)}
          onOpenEditor={(pkgId) => onOpenPackageEditor?.(pkgId)}
          onClose={() => setPkgBuilderOpen(false)}
        />
      )}

      {activeRecipientsPkg && onUpdateCuratedPackage && (
        <AddRecipientsDrawer
          pkg={activeRecipientsPkg}
          models={models}
          usageRights={usageRights}
          clients={clients}
          contacts={contacts}
          onRemoveModel={(modelId) => {
            onUpdateCuratedPackage(activeRecipientsPkg.id, (p) => ({
              ...p,
              items: p.items.filter((i) => i.modelId !== modelId),
            }));
          }}
          onSaveAndSend={(patch) => {
            onUpdateCuratedPackage(activeRecipientsPkg.id, (p) => ({
              ...p,
              recipients: patch.recipients,
              emailSubject: patch.emailSubject,
              emailBody: patch.emailBody,
              status: patch.status,
            }));
            if (patch.status === 'sent' || patch.status === 'active') {
              setPkgBucket('sent');
            }
            onToast?.('Destinatari aggiornati e link tracciati pronti');
          }}
          onOpenSendModal={() => setSendModalPkgId(activeRecipientsPkg.id)}
          onClose={() => setRecipientsPkgId(null)}
        />
      )}

      {sendModalPkgId && onUpdateCuratedPackage && (() => {
        const targetPkg = projectCuratedPackages.find((p) => p.id === sendModalPkgId);
        if (!targetPkg) return null;
        return (
          <SendPackageModal
            pkg={targetPkg}
            models={models}
            settings={settings ?? { name: 'Maison Nova', logoText: 'MAISON NOVA', city: 'Milano', accentColor: '#111111' }}
            project={project}
            clients={clients}
            contacts={contacts}
            onCommitSend={(patch) => {
              onUpdateCuratedPackage(targetPkg.id, (p) => ({
                ...p,
                status: patch.status,
                shareToken: patch.shareToken,
                shareMode: patch.shareMode,
                lastSentAt: patch.lastSentAt,
                emailSubject: patch.emailSubject,
                emailBody: patch.emailBody,
                recipients: patch.recipients,
                updatedAt: patch.lastSentAt,
              }));
              setPkgBucket('sent');
            }}
            onClose={() => setSendModalPkgId(null)}
            onToast={onToast}
          />
        );
      })()}

      {addModelsOpen && (
        <AddModelsToProjectModal
          project={project}
          projectEvents={projectEvents}
          allEvents={allEvents ?? projectEvents}
          models={models}
          existingModelIds={involvedModelIds}
          usageRights={usageRights}
          onAddModels={(modelIds, options) => {
            if (onAddModelsToProject) {
              onAddModelsToProject(project.id, modelIds, options);
            } else {
              onUpdateProject(project.id, {
                modelIds: Array.from(new Set([...involvedModelIds, ...modelIds])),
              });
            }
          }}
          onClose={() => setAddModelsOpen(false)}
        />
      )}

      {modelToRemove && (
        <RemoveModelFromProjectModal
          project={project}
          model={modelToRemove}
          projectEvents={projectEvents}
          projectTransactions={projectTxs}
          onConfirm={(options) => {
            if (onRemoveModelFromProject) {
              onRemoveModelFromProject(project.id, modelToRemove.id, options);
            } else {
              onUpdateProject(project.id, {
                modelIds: involvedModelIds.filter((id) => id !== modelToRemove.id),
              });
            }
          }}
          onClose={() => setModelToRemove(null)}
        />
      )}
      {deleteProjectOpen && onDeleteProject && (
        <DeleteProjectModal
          project={project}
          projectEvents={projectEvents}
          projectTransactions={projectTxs}
          linkedInvoices={accountingInvoices.filter(
            (inv) =>
              inv.projectIds.includes(project.id) ||
              inv.transactionIds.some((tid) => projectTxs.some((t) => t.id === tid)),
          )}
          linkedRights={usageRights.filter((r) => r.projectId === project.id)}
          linkedPackages={curatedPackages.filter(
            (pkg) => pkg.projectId === project.id || (project.packageIds ?? []).includes(pkg.id),
          )}
          todosCount={projectTodos.length}
          onConfirm={(options) => onDeleteProject(project.id, options)}
          onClose={() => setDeleteProjectOpen(false)}
        />
      )}
      {editProjectOpen && (
        <EditProjectModal
          project={project}
          clients={clients}
          projectCategories={projectCategories}
          exclusivitySectors={exclusivitySectors}
          clientTypes={clientTypes}
          paymentTermsOptions={paymentTermsOptions}
          onCreateClient={onSaveClient}
          onSave={(patch) => {
            onUpdateProject(project.id, patch);
            onToast?.('Dettagli progetto aggiornati');
          }}
          onClose={() => setEditProjectOpen(false)}
        />
      )}
    </div>
  );
}

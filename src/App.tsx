import { useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutGrid, List as ListIcon, CheckSquare, Square, Plus, Sparkles, Bookmark, X, Download, Printer,
} from 'lucide-react';
import Sidebar from './components/Sidebar';
import Topbar, { type AppMode } from './components/Topbar';
import { MobileBottomNav, MobileMenuDrawer } from './components/MobileNav';
import ModelCard from './components/ModelCard';
import AdaptiveCoverImg from './components/AdaptiveCoverImg';
import ModelList from './components/ModelList';
import ModelDrawer from './components/ModelDrawer';
import SelectionBar from './components/SelectionBar';
import AiCopilotModal from './components/AiCopilotModal';
import LookalikeModal from './components/LookalikeModal';
import FilterSidebar, { type SmartListId } from './components/FilterSidebar';
import { CastingView } from './components/PackageViews';
import { SettingsView } from './components/SettingsBooking';
import BookingModule from './components/booking/BookingModule';
import BookingSubtypesModal from './components/booking/BookingSubtypesModal';
import PackagesModule from './components/packages/PackagesModule';
import ClientPortalView from './components/packages/ClientPortalView';
import NewPackageModal, { type NewPackageCreatePayload } from './components/packages/NewPackageModal';
import AccountingModule from './components/accounting/AccountingModule';
import ManagementModule from './components/management/ManagementModule';
import ClientRequestsInboxDrawer from './components/ClientRequestsInboxDrawer';
import DashboardView from './components/dashboard/DashboardView';
import GlobalCommandBar from './components/GlobalCommandBar';
import QuickOptionModal from './components/QuickOptionModal';
import { AiCallSheetModal, AiConflictResolverModal } from './components/booking/AiBookingModals';
import PublicCallSheetView from './components/booking/PublicCallSheetView';
import { BOOKING_UPDATED_EVENT } from './lib/callSheetStore';
import InvoicePreviewModal from './components/accounting/InvoicePreviewModal';
import AiSmartPackageModal from './components/packages/AiSmartPackageModal';
import UsageRightsModal from './components/UsageRightsModal';
import RenewalEmailModal from './components/RenewalEmailModal';
import { ModelProfileEditor, type FullEditorTab } from './components/ModelFullEditorModal';
import ImportModelFromUrlModal from './components/ImportModelFromUrlModal';
import ContactsModule from './components/contacts/ContactsModule';
import AuthScreen, { type RegisterAgencyPayload } from './components/auth/AuthScreen';
import ProfileSecurityModal from './components/auth/ProfileSecurityModal';
import PlatformOwnerConsole from './components/auth/PlatformOwnerConsole';
import {
  clearAuthSession,
  loadAuthSession,
  saveAgencyMeta,
  saveAuthSession,
} from './lib/authStore';
import {
  loadPlatformAgencies,
  loadPlatformOwner,
  readInviteCodeFromUrl,
  savePlatformAgencies,
  savePlatformOwner,
  type AgencySubscription,
  type PlatformOwnerAccount,
} from './lib/platformStore';
import { formatClothingSizeFull, formatShoeSizeFull } from './lib/sizeCharts';
import {
  createEmptyContactsState,
  createInitialContactsState,
  isBillingClientValid,
  loadContactsState,
  saveContactsState,
  type ClientBrand,
  type ContactPerson,
  type ContactsState,
  type MotherAgency,
} from './lib/contactsTypes';
import {
  buildDatabaseBackupPayload,
  clearDemoStorageKeepSettings,
  downloadDatabaseJson,
  parseDatabaseBackupJson,
  resetAllStorageToDemoSeeds,
} from './lib/databaseBackup';
import {
  formatItalianShortDate,
  getActiveExclusivitiesForModel,
  loadUsageRights,
  saveUsageRights,
  type UsageRightsContract,
} from './lib/usageRightsTypes';
import {
  computeExecutiveDashboardMetrics,
  type ParsedAiCommand,
  type TodayOnSetItem,
} from './lib/dashboardAnalytics';
import type { BriefBuildResult } from './lib/packageAi';
import {
  formatRequestedUsageSummary,
  loadClientRequests,
  mapRequestedChannelsToRightsChannels,
  mapRequestedDurationToRightsDuration,
  mapRequestedTerritoryToRightsTerritory,
  optionTypeToBookingMapping,
  saveClientRequests,
  type ClientRequest,
} from './lib/clientRequestsTypes';
import { useModels, useAgencySettings, fetchPackages, createPackage, fetchVotes, upsertVote } from './lib/data';
import {
  type LookalikeConstraints,
  type LookalikeScoreEntry,
  type VisualAnalysisResult,
} from './lib/lookalike';
import {
  BOOKING_STORAGE_KEY,
  createEmptyBookingState,
  createInitialBookingState,
  loadBookingState,
  saveBookingState,
} from './lib/bookingSeed';
import { analyzeConflicts, type BookingConflict } from './lib/bookingAi';
import { createInitialPackages, loadPackagesState, savePackagesState } from './lib/packageSeed';
import {
  ACCOUNTING_TODAY,
  createEmptyAccountingState,
  createInitialAccountingState,
  loadAccountingState,
  saveAccountingState,
} from './lib/accountingSeed';
import {
  createEmptyManagementState,
  createInitialManagementState,
  loadManagementState,
  saveManagementState,
} from './lib/managementSeed';
import {
  createEmptyTodosState,
  createInitialTodosState,
  getTodosForScope,
  loadTodosState,
  saveTodosState,
  updateTodosForScope,
  type TodoScope,
  type TodosState,
} from './lib/todosStore';
import type { TodoTask } from './lib/modelDetail';
import { computeComplianceAlerts, daysUntilDate } from './lib/managementAi';
import {
  canUserAccessView,
  computeChecklistProgress,
  DEFAULT_ROLES,
  getEffectiveUserPermissions,
  getFirstAllowedRoute,
  syncLegacyPermissionsFromGranular,
  type AgencyConfig,
  type AgencyRoleDefinition,
  type AgencyUser,
  type ConfigSection,
  type Department,
  type ManagedConfigListKey,
  type ManagementState,
  type ManagementTab,
  type ModelGovernanceRecord,
  type PermissionLevel,
  type PermissionPolicyKey,
  type WebsiteDivision,
} from './lib/managementTypes';
import {
  computeDueDate,
  computeTransactionAmounts,
  getTodayRealInvoiceIso,
  isExpenseCategory,
  isExpenseClientBillable,
  isInvoiceOverdue,
  type AccountingState,
  type AccountingTab,
  type AccountingTransaction,
  type Invoice,
  type ModelPayment,
} from './lib/accountingTypes';
import {
  getDateRange,
  reconcileAllProjectsWithDeadlines,
  reconcileProjectStatusFromEvents,
  type BookingEvent,
  type BookingProject,
  type BookingState,
  type ModelDayStatus,
} from './lib/bookingTypes';
import type { ClientFeedbackState, CuratedPackage } from './lib/packageTypes';
import {
  BOARDS, ROSTER_DEPARTMENTS, DEFAULT_FILTERS, CURRENT_USER,
  formatBoardDepartmentBadge, rosterDepartmentIdToName, rosterDepartmentNameToId,
  type Board, type RosterDepartment,
  type FilterState, type Model, type Package, type PackageVote, type Verdict, type SavedSearch, type ModelSet,
} from './lib/types';
import { isSeedDisabled, setSeedDisabled } from './lib/seedControl';
import {
  areBoundsEqual,
  buildDefaultFilters,
  clampFiltersToBounds,
  computeMeasurementBounds,
  getWorkingTodayIds,
  isRangeFilterActive,
  syncFiltersWithBounds,
} from './lib/modelFilter';
import { readStoredLanguage, useI18n } from './lib/i18n';

const SAVED_SEARCHES_KEY = 'maison_nova_saved_searches_v1';
const SETS_STORAGE_KEY = 'maison_nova_sets_v1';

const DEFAULT_SETS: ModelSet[] = [
  { id: 'set1', name: 'My List', modelIds: [] },
  { id: 'set2', name: 'Casting Prada', modelIds: [] },
];

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildCompositHtml(models: Model[], agencyName: string): string {
  const cards = models
    .map(
      (m) => `
    <div class="card">
      <img src="${escapeHtml(m.cover)}" alt="${escapeHtml(m.name)}" />
      <div class="info">
        <h2>${escapeHtml(m.name)}</h2>
        <p>${m.heightCm} cm · ${m.bust}-${m.waist}-${m.hips}${m.sizes?.it ? ` · ${escapeHtml(formatClothingSizeFull(m.sizes.it, m.division))}` : ''}${m.shoe ? ` · Scarpa ${escapeHtml(formatShoeSizeFull(m.shoe))}` : ''}</p>
        <p>${escapeHtml(m.eyes)} · ${escapeHtml(m.hair)} (${escapeHtml(m.hairstyle)}) · ${escapeHtml(formatBoardDepartmentBadge(m))}</p>
        <p class="tag">${escapeHtml(m.tags.join(' · '))}</p>
      </div>
    </div>`,
    )
    .join('');
  return `<!doctype html><html lang="it"><head><meta charset="utf-8"><title>Composit — ${escapeHtml(agencyName)}</title><style>
    body{font-family:Helvetica,Arial,sans-serif;margin:24px;background:#fff;color:#111}
    h1{font-size:18px;margin:0 0 4px}
    .sub{font-size:12px;color:#666;margin:0 0 20px}
    .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}
    .card{border:1px solid #E5E5E5;border-radius:8px;overflow:hidden;break-inside:avoid}
    .card img{width:100%;aspect-ratio:3/4;object-fit:cover;display:block}
    .info{padding:10px}
    .info h2{font-size:13px;margin:0 0 4px}
    .info p{font-size:11px;color:#555;margin:2px 0}
    .tag{color:#999;font-size:10px}
    @media print{body{margin:12px}}
  </style></head><body>
  <h1>${escapeHtml(agencyName)}</h1>
  <p class="sub">Composit — ${models.length} modell${models.length === 1 ? 'a' : 'e'}</p>
  <div class="grid">${cards}</div>
  </body></html>`;
}

function downloadCompositHtml(models: Model[], agencyName: string) {
  const html = buildCompositHtml(models, agencyName);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `composit-${models.length}-modelle.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

interface ActiveLookalike {
  analysis: VisualAnalysisResult;
  scores: Record<string, LookalikeScoreEntry>;
  previewImage: string | null;
  previewMimeType: string;
  constraints: LookalikeConstraints;
  visionModelsAnalyzed: number;
  rankingSource: 'gemini' | 'local';
  hadConstraints: boolean;
  previousFilters?: FilterState;
}

export default function App() {
  const { setLang, tr } = useI18n();
  const { models, loading, error, addModel, updateModel, deleteModel, replaceModels } = useModels();
  const { settings, save: saveSettings } = useAgencySettings();
  const [view, setView] = useState('dashboard');
  const [bookingSection, setBookingSection] = useState<'calendar' | 'projects'>('calendar');
  const measurementBounds = useMemo(() => computeMeasurementBounds(models), [models]);
  const prevBoundsRef = useRef(measurementBounds);
  const [filters, setFilters] = useState<FilterState>(() => buildDefaultFilters(measurementBounds));
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectionMode, setSelectionMode] = useState(false);
  const [browserView, setBrowserView] = useState<'cards' | 'list'>('cards');
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window === 'undefined' ? true : window.innerWidth >= 768,
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openModel, setOpenModel] = useState<Model | null>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [lookalikeOpen, setLookalikeOpen] = useState(false);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [lookalike, setLookalike] = useState<ActiveLookalike | null>(null);
  const [savedSearches, setSavedSearches] = useState<SavedSearch[]>(() => {
    const loaded = loadFromStorage<SavedSearch[]>(SAVED_SEARCHES_KEY, []);
    return Array.isArray(loaded) ? loaded : [];
  });
  const [sets, setSets] = useState<ModelSet[]>(() => {
    const cleanDefault: ModelSet[] = [{ id: 'set-default', name: 'My List', modelIds: [] }];
    const fallback = isSeedDisabled() ? cleanDefault : DEFAULT_SETS;
    const loaded = loadFromStorage<ModelSet[]>(SETS_STORAGE_KEY, fallback);
    return Array.isArray(loaded) && loaded.length > 0 ? loaded : fallback;
  });
  const [activeSetId, setActiveSetId] = useState<string | null>(null);
  const [activeSmartList, setActiveSmartList] = useState<SmartListId | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [compositOpen, setCompositOpen] = useState(false);
  const [settingsSubtypesOpen, setSettingsSubtypesOpen] = useState(false);
  const [bookingState, setBookingState] = useState<BookingState>(() => loadBookingState());
  const [accountingState, setAccountingState] = useState<AccountingState>(() => loadAccountingState());
  const [managementState, setManagementState] = useState<ManagementState>(() => loadManagementState());
  const [todosState, setTodosState] = useState<TodosState>(() => loadTodosState());
  const [appMode, setAppMode] = useState<AppMode>('booking');
  const [accountingTab, setAccountingTab] = useState<AccountingTab>('billing');
  const [managementTab, setManagementTab] = useState<ManagementTab>('roster');
  const [configSection, setConfigSection] = useState<ConfigSection>('tags');
  const [complianceOpen, setComplianceOpen] = useState(false);
  const [sentinelReturn, setSentinelReturn] = useState<{
    modelId: string;
    highlightDocTypes: string[];
  } | null>(null);
  const [drawerTabRequest, setDrawerTabRequest] = useState<{
    seq: number;
    tab: 'overview' | 'media' | 'details' | 'docs' | 'finance' | 'rights';
  } | null>(null);
  const [curatedPackages, setCuratedPackages] = useState<CuratedPackage[]>(() => loadPackagesState());
  const [activePackageId, setActivePackageId] = useState<string | null>(null);
  const [clientPortal, setClientPortal] = useState<{
    pkgId: string;
    recipientId?: string;
    modelId?: string | null;
  } | null>(() => {
    const raw = window.location.hash.replace(/^#\/?/, '').split('?')[0];
    const matchModel = raw.match(/^package\/([^/]+)\/model\/([^/]+)$/);
    if (matchModel) {
      return {
        pkgId: decodeURIComponent(matchModel[1]),
        modelId: decodeURIComponent(matchModel[2]),
      };
    }
    const matchPkg = raw.match(/^package\/([^/]+)$/);
    if (matchPkg) {
      return { pkgId: decodeURIComponent(matchPkg[1]), modelId: null };
    }
    return null;
  });
  const [callSheetPortal, setCallSheetPortal] = useState<{
    eventId: string;
    modelId: string;
  } | null>(() => {
    const raw = window.location.hash.replace(/^#\/?/, '').split('?')[0];
    const match = raw.match(/^callsheet\/([^/]+)\/([^/]+)$/);
    if (match) {
      return {
        eventId: decodeURIComponent(match[1]),
        modelId: decodeURIComponent(match[2]),
      };
    }
    return null;
  });

  const [sessionUserId, setSessionUserId] = useState<string | null>(() => {
    const sess = loadAuthSession();
    return sess?.userId ?? null;
  });
  const [profileOpen, setProfileOpen] = useState(false);
  const [ownerConsoleOpen, setOwnerConsoleOpen] = useState(false);
  const [platformAgencies, setPlatformAgencies] = useState<AgencySubscription[]>(() =>
    loadPlatformAgencies(),
  );
  const [platformOwner, setPlatformOwner] = useState<PlatformOwnerAccount | null>(() =>
    loadPlatformOwner(),
  );
  const [inviteRouteCode, setInviteRouteCode] = useState<string | null>(() =>
    readInviteCodeFromUrl(),
  );

  useEffect(() => {
    const syncFromHash = () => {
      const fromUrl = readInviteCodeFromUrl();
      if (fromUrl) {
        setInviteRouteCode(fromUrl);
        setClientPortal(null);
        setCallSheetPortal(null);
        return;
      }
      const raw = window.location.hash.replace(/^#\/?/, '').split('?')[0];
      const matchCallSheet = raw.match(/^callsheet\/([^/]+)\/([^/]+)$/);
      if (matchCallSheet) {
        setInviteRouteCode(null);
        setClientPortal(null);
        setCallSheetPortal({
          eventId: decodeURIComponent(matchCallSheet[1]),
          modelId: decodeURIComponent(matchCallSheet[2]),
        });
        return;
      }
      setCallSheetPortal(null);
      const matchModel = raw.match(/^package\/([^/]+)\/model\/([^/]+)$/);
      if (matchModel) {
        const pkgId = decodeURIComponent(matchModel[1]);
        const modelId = decodeURIComponent(matchModel[2]);
        setInviteRouteCode(null);
        setClientPortal((prev) => ({
          pkgId,
          recipientId: prev?.pkgId === pkgId ? prev.recipientId : undefined,
          modelId,
        }));
        return;
      }
      const matchPkg = raw.match(/^package\/([^/]+)$/);
      if (matchPkg) {
        const pkgId = decodeURIComponent(matchPkg[1]);
        setInviteRouteCode(null);
        setClientPortal((prev) => ({
          pkgId,
          recipientId: prev?.pkgId === pkgId ? prev.recipientId : undefined,
          modelId: null,
        }));
      }
    };
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, []);

  // Real-time sync when a model confirms or reports a delay from another tab or mobile Call Sheet view
  useEffect(() => {
    const reloadBooking = () => {
      setBookingState(loadBookingState());
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === BOOKING_STORAGE_KEY) {
        reloadBooking();
      }
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener(BOOKING_UPDATED_EVENT, reloadBooking);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(BOOKING_UPDATED_EVENT, reloadBooking);
    };
  }, []);
  const [clientRequests, setClientRequests] = useState<ClientRequest[]>(() => loadClientRequests());
  const [requestsInboxOpen, setRequestsInboxOpen] = useState(false);
  const [commandBarOpen, setCommandBarOpen] = useState(false);
  const [dashConflictsOpen, setDashConflictsOpen] = useState(false);
  const [dashCallSheet, setDashCallSheet] = useState<TodayOnSetItem | null>(null);
  const [dashReminderInvoiceId, setDashReminderInvoiceId] = useState<string | null>(null);
  const [previewInvoiceOpenReminder, setPreviewInvoiceOpenReminder] = useState(false);
  const [editingRightsContract, setEditingRightsContract] = useState<UsageRightsContract | null>(null);
  const [aiModelIdsFilter, setAiModelIdsFilter] = useState<string[] | null>(null);
  const [bookingFocus, setBookingFocus] = useState<{
    seq: number;
    projectId?: string;
    eventId?: string;
    date?: string;
  } | null>(null);
  const [contactsFocus, setContactsFocus] = useState<{
    seq: number;
    tab: 'clients' | 'contacts' | 'mother_agencies';
    clientId?: string;
    query?: string;
  } | null>(null);
  const [aiPackageBrief, setAiPackageBrief] = useState<string | null>(null);
  const [quickOptionPrefill, setQuickOptionPrefill] = useState<{
    modelId?: string;
    modelNote?: string;
    client: string;
    date: string;
  } | null>(null);
  const [packages, setPackages] = useState<Package[]>([]);
  const [votes, setVotes] = useState<Record<string, PackageVote[]>>({});
  const [openPkg, setOpenPkg] = useState<Package | null>(null);
  const [usageRights, setUsageRights] = useState<UsageRightsContract[]>(() => loadUsageRights());
  const [contactsState, setContactsState] = useState<ContactsState>(() => loadContactsState());
  const [fullEditor, setFullEditor] = useState<
    | { mode: 'edit'; model: Model; tab: FullEditorTab }
    | { mode: 'create'; tab: FullEditorTab; initialDraft?: Partial<Model>; draftKey?: string }
    | null
  >(null);
  const [importUrlOpen, setImportUrlOpen] = useState(false);
  const [rightsModalTarget, setRightsModalTarget] = useState<{
    eventId?: string;
    projectId?: string;
    client: string;
    campaignTitle: string;
    shootingDate: string;
    modelIds: string[];
    estimatedFeeEur?: number;
    initialDuration?: UsageRightsContract['duration'];
    initialChannels?: UsageRightsContract['channels'];
    initialTerritory?: UsageRightsContract['territory'];
    initialNotes?: string;
    onAfterConfirm?: () => void;
  } | null>(null);
  const [renewalContract, setRenewalContract] = useState<UsageRightsContract | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    fetchPackages().then(setPackages);
  }, []);

  useEffect(() => {
    setBookingState((prev) => reconcileAllProjectsWithDeadlines(prev));
  }, []);

  useEffect(() => {
    saveBookingState(bookingState);
  }, [bookingState]);

  useEffect(() => {
    saveAccountingState(accountingState);
  }, [accountingState]);

  useEffect(() => {
    saveManagementState(managementState);
  }, [managementState]);

  useEffect(() => {
    saveTodosState(todosState);
  }, [todosState]);

  useEffect(() => {
    savePackagesState(curatedPackages);
  }, [curatedPackages]);

  useEffect(() => {
    saveClientRequests(clientRequests);
  }, [clientRequests]);

  useEffect(() => {
    saveUsageRights(usageRights);
  }, [usageRights]);

  useEffect(() => {
    saveContactsState(contactsState);
  }, [contactsState]);

  const bookerNames = useMemo(
    () => Array.from(new Set([CURRENT_USER, ...managementState.users.map((u) => u.name)])),
    [managementState.users],
  );

  const modelCommissionsById = useMemo(() => {
    const map: Record<string, number> = {};
    for (const [id, gov] of Object.entries(managementState.modelGovernance)) {
      if (gov && typeof gov.commissionPct === 'number' && Number.isFinite(gov.commissionPct)) {
        map[id] = gov.commissionPct;
      }
    }
    return map;
  }, [managementState.modelGovernance]);

  const handleDismissRightsAlert = (contractId: string) => {
    setUsageRights((prev) =>
      prev.map((c) =>
        c.id === contractId ? { ...c, reminderDismissed: true, status: 'dismissed' as const } : c,
      ),
    );
    setToast('Avviso nascosto dal radar (contratto ed esclusiva restano attivi)');
  };

  const handleRestoreRightsAlert = (contractId: string) => {
    setUsageRights((prev) =>
      prev.map((c) =>
        c.id === contractId ? { ...c, reminderDismissed: false, status: 'active' as const } : c,
      ),
    );
    setToast('Avviso riattivato nel Usage & Exclusivity Radar');
  };

  const handleDeleteRightsContract = (contractId: string) => {
    setUsageRights((prev) => prev.filter((c) => c.id !== contractId));
    setToast('Avviso e contratto diritti eliminati');
  };

  const handleDeleteProject = (
    projectId: string,
    options: { deletePackages: boolean },
  ) => {
    const target = bookingState.projects.find((p) => p.id === projectId);
    if (!target) return;

    const removedTxIds = new Set(
      accountingState.transactions
        .filter((t) => t.projectId === projectId)
        .map((t) => t.id),
    );

    const nextBooking: BookingState = {
      ...bookingState,
      projects: bookingState.projects.filter((p) => p.id !== projectId),
      events: bookingState.events.filter((e) => e.projectId !== projectId),
    };

    const nextAccounting: AccountingState = {
      ...accountingState,
      transactions: accountingState.transactions.filter((t) => t.projectId !== projectId),
      invoices: accountingState.invoices.map((inv) => {
        const touchesProject = inv.projectIds.includes(projectId);
        const touchesTx = inv.transactionIds.some((tid) => removedTxIds.has(tid));
        if (!touchesProject && !touchesTx) return inv;
        return {
          ...inv,
          projectIds: inv.projectIds.filter((pid) => pid !== projectId),
          transactionIds: inv.transactionIds.filter((tid) => !removedTxIds.has(tid)),
        };
      }),
    };

    const nextUsageRights = usageRights.filter((r) => r.projectId !== projectId);

    const linkedPkgIds = new Set(target.packageIds ?? []);
    const nextPackages = options.deletePackages
      ? curatedPackages.filter((pkg) => pkg.projectId !== projectId && !linkedPkgIds.has(pkg.id))
      : curatedPackages.map((pkg) =>
          pkg.projectId === projectId || linkedPkgIds.has(pkg.id)
            ? { ...pkg, projectId: undefined }
            : pkg,
        );

    const nextTodosByProject = { ...todosState.byProject };
    delete nextTodosByProject[projectId];
    const nextTodos = { ...todosState, byProject: nextTodosByProject };

    setBookingState(nextBooking);
    saveBookingState(nextBooking);
    setAccountingState(nextAccounting);
    saveAccountingState(nextAccounting);
    setUsageRights(nextUsageRights);
    saveUsageRights(nextUsageRights);
    setCuratedPackages(nextPackages);
    savePackagesState(nextPackages);
    setTodosState(nextTodos);
    saveTodosState(nextTodos);

    if (bookingFocus?.projectId === projectId) {
      setBookingFocus(null);
    }
    setAppMode('booking');
    setView('booking');
    setToast(`Progetto "${target.title}" eliminato definitivamente`);
  };

  const pendingClientRequestsCount = useMemo(
    () => clientRequests.filter((r) => r.status === 'pending').length,
    [clientRequests],
  );

  const dashboardConflicts = useMemo(
    () => analyzeConflicts(bookingState.projects, bookingState.events, models),
    [bookingState.projects, bookingState.events, models],
  );
  const conflictCount = dashboardConflicts.length;

  const dashboardMetrics = useMemo(
    () =>
      computeExecutiveDashboardMetrics({
        models,
        bookingState,
        curatedPackages,
        accountingState,
        managementState,
        usageRights,
        clientRequests,
      }),
    [
      models,
      bookingState,
      curatedPackages,
      accountingState,
      managementState,
      usageRights,
      clientRequests,
    ],
  );

  const expiringRights = dashboardMetrics.urgent.expiringRights;

  // Global Cmd+K / Ctrl+K listener
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandBarOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const overdueCount = useMemo(
    () => accountingState.invoices.filter((inv) => isInvoiceOverdue(inv, ACCOUNTING_TODAY)).length,
    [accountingState.invoices],
  );

  const complianceAlerts = useMemo(
    () => computeComplianceAlerts(models, managementState, bookingState),
    [models, managementState, bookingState],
  );
  const complianceCount = complianceAlerts.length;

  const sessionUser = useMemo(
    () => (sessionUserId ? managementState.users.find((u) => u.id === sessionUserId) ?? null : null),
    [managementState.users, sessionUserId],
  );

  const rolesList = managementState.roles && managementState.roles.length > 0 ? managementState.roles : DEFAULT_ROLES;

  const sessionUserPermissions = useMemo(
    () => (sessionUser ? getEffectiveUserPermissions(sessionUser, rolesList) : null),
    [sessionUser, rolesList],
  );

  const isRealAdmin = Boolean(sessionUserPermissions?.isAdmin);

  const activeUser = useMemo(() => {
    if (sessionUser && !isRealAdmin) return sessionUser;
    return (
      managementState.users.find((u) => u.id === managementState.activeUserId) ??
      sessionUser ??
      managementState.users[0]
    );
  }, [managementState.users, managementState.activeUserId, sessionUser, isRealAdmin]);

  const effectivePermissions = useMemo(
    () => getEffectiveUserPermissions(activeUser, rolesList),
    [activeUser, rolesList],
  );

  const syncedLangUserRef = useRef<string | null>(null);
  useEffect(() => {
    const uid = activeUser?.id ?? null;
    if (!uid || syncedLangUserRef.current === uid) return;
    syncedLangUserRef.current = uid;
    const preferred = readStoredLanguage(uid);
    setLang(preferred, uid);
  }, [activeUser?.id, setLang]);

  const fallbackAdminUser = useMemo(
    () =>
      managementState.users.find((u) => {
        if (u.status === 'suspended') return false;
        const p = getEffectiveUserPermissions(u, rolesList);
        return p.isAdmin;
      }) ?? managementState.users.find((u) => u.status !== 'suspended') ?? managementState.users[0],
    [managementState.users, rolesList],
  );

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_SEARCHES_KEY, JSON.stringify(savedSearches));
    } catch {
      // Ignore quota errors
    }
  }, [savedSearches]);

  useEffect(() => {
    try {
      localStorage.setItem(SETS_STORAGE_KEY, JSON.stringify(sets));
    } catch {
      // Ignore quota errors
    }
  }, [sets]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const workingTodayIds = useMemo(
    () => getWorkingTodayIds(models, bookingState.events),
    [models, bookingState.events],
  );

  const smartListCounts = useMemo<Record<SmartListId, number>>(
    () => ({
      today: workingTodayIds.length,
      intown: models.filter((m) => m.status === 'in-town').length,
      mine: models.filter((m) => m.booker === CURRENT_USER).length,
    }),
    [models, workingTodayIds],
  );

  useEffect(() => {
    const prev = prevBoundsRef.current;
    if (areBoundsEqual(prev, measurementBounds)) return;
    setFilters((f) => syncFiltersWithBounds(f, prev, measurementBounds));
    prevBoundsRef.current = measurementBounds;
  }, [measurementBounds]);

  const filtered = useMemo(() => {
    const q = filters.query.trim().toLowerCase();
    const heightActive = isRangeFilterActive(filters.heightMin, filters.heightMax, measurementBounds.height);
    const bustActive = isRangeFilterActive(filters.bustMin, filters.bustMax, measurementBounds.bust);
    const waistActive = isRangeFilterActive(filters.waistMin, filters.waistMax, measurementBounds.waist);
    const hipsActive = isRangeFilterActive(filters.hipsMin, filters.hipsMax, measurementBounds.hips);
    const weightActive = isRangeFilterActive(filters.weightMin, filters.weightMax, measurementBounds.weight);
    const sizeActive = isRangeFilterActive(filters.sizeMin, filters.sizeMax, measurementBounds.size);
    const shoeActive = isRangeFilterActive(filters.shoeMin, filters.shoeMax, measurementBounds.shoe);
    return models.filter((m) => {
      if (effectivePermissions.moduleAccess.models === 'none') return false;
      if (effectivePermissions.moduleAccess.models === 'assigned' && activeUser) {
        const assignedBookerIds = managementState.modelGovernance[m.id]?.bookerIds ?? [];
        const isAssigned =
          assignedBookerIds.includes(activeUser.id) ||
          m.booker.trim().toLowerCase() === activeUser.name.trim().toLowerCase();
        if (!isAssigned) return false;
      }
      if (activeSetId) {
        const set = sets.find((s) => s.id === activeSetId);
        if (set && !set.modelIds.includes(m.id)) return false;
      }
      if (activeSmartList === 'today' && !workingTodayIds.includes(m.id)) return false;
      if (activeSmartList === 'intown' && m.status !== 'in-town') return false;
      if (activeSmartList === 'mine' && m.booker !== CURRENT_USER) return false;
      if (aiModelIdsFilter && !aiModelIdsFilter.includes(m.id)) return false;
      if (
        q &&
        !(
          m.name.toLowerCase().includes(q) ||
          m.tags.some((t) => t.toLowerCase().includes(q)) ||
          m.description.toLowerCase().includes(q) ||
          m.booker.toLowerCase().includes(q) ||
          m.motherAgency.toLowerCase().includes(q) ||
          m.city.toLowerCase().includes(q) ||
          (m.ethnicity ?? '').toLowerCase().includes(q) ||
          m.division.toLowerCase().includes(q) ||
          (m.departments ?? []).some((d) => d.toLowerCase().includes(q))
        )
      ) {
        return false;
      }
      if (filters.divisions.length && !filters.divisions.includes(m.division)) return false;
      if (filters.departments?.length) {
        const mDepts = m.departments ?? [];
        if (!filters.departments.some((d) => mDepts.includes(d))) return false;
      }
      if (filters.statuses.length && !filters.statuses.includes(m.status)) return false;
      if (filters.mineOnly && m.booker !== CURRENT_USER) return false;
      if (filters.inTownOnly && m.status !== 'in-town') return false;
      if (heightActive && (m.heightCm < filters.heightMin || m.heightCm > filters.heightMax)) return false;
      if (bustActive && (m.bust < filters.bustMin || m.bust > filters.bustMax)) return false;
      if (waistActive && (m.waist < filters.waistMin || m.waist > filters.waistMax)) return false;
      if (hipsActive && (m.hips < filters.hipsMin || m.hips > filters.hipsMax)) return false;
      if (weightActive && (m.weightKg < filters.weightMin || m.weightKg > filters.weightMax)) return false;
      if (sizeActive) {
        const sizeIt = parseInt(m.sizes.it, 10);
        if (!Number.isNaN(sizeIt) && (sizeIt < filters.sizeMin || sizeIt > filters.sizeMax)) return false;
      }
      const cupIdx = ['A', 'B', 'C', 'D'].indexOf(m.cup);
      if (cupIdx !== -1 && (cupIdx < filters.cupMin || cupIdx > filters.cupMax)) return false;
      if (shoeActive) {
        const shoe = parseInt(m.shoe, 10);
        if (!Number.isNaN(shoe) && (shoe < filters.shoeMin || shoe > filters.shoeMax)) return false;
      }
      if (
        filters.eyes.length &&
        !filters.eyes.some((e) => (e === 'Marroni' ? m.eyes.startsWith('Marron') : m.eyes === e))
      ) {
        return false;
      }
      if (filters.hair.length && !filters.hair.includes(m.hair)) return false;
      if (filters.hairstyles?.length && !filters.hairstyles.includes(m.hairstyle)) return false;
      if (filters.ethnicities?.length && !filters.ethnicities.includes(m.ethnicity ?? '')) return false;
      if (filters.tags.length && !filters.tags.some((t) => m.tags.includes(t))) return false;
      for (const [key, val] of Object.entries(filters.traits)) {
        if (val === 'any') continue;
        const bool = val === 'yes';
        if (m.traits[key as keyof Model['traits']] !== bool) return false;
      }
      return true;
    });
  }, [
    models,
    filters,
    measurementBounds,
    sets,
    activeSetId,
    activeSmartList,
    workingTodayIds,
    aiModelIdsFilter,
    effectivePermissions.moduleAccess.models,
    activeUser,
    managementState.modelGovernance,
  ]);

  const lookalikeSorted = useMemo(() => {
    if (!lookalike) return filtered;
    return [...filtered].sort(
      (a, b) => (lookalike.scores[b.id]?.pct ?? 0) - (lookalike.scores[a.id]?.pct ?? 0),
    );
  }, [filtered, lookalike]);

  const lookalikeFor = (id: string) => (lookalike ? lookalike.scores[id] : undefined);

  const selectedModels = models.filter((m) => selectedIds.includes(m.id));

  const toggleSelect = (id: string) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const toggleModelInSet = (modelId: string, setId: string) => {
    const target = sets.find((s) => s.id === setId);
    if (!target) return;
    const exists = target.modelIds.includes(modelId);
    setSets((prev) =>
      prev.map((s) =>
        s.id === setId
          ? { ...s, modelIds: exists ? s.modelIds.filter((x) => x !== modelId) : [...s.modelIds, modelId] }
          : s,
      ),
    );
    setToast(exists ? `Rimossa da "${target.name}"` : `Aggiunta a "${target.name}"`);
  };

  const addSelectedToSet = (setId: string) => {
    const target = sets.find((s) => s.id === setId);
    if (!target || selectedIds.length === 0) return;
    setSets((prev) =>
      prev.map((s) =>
        s.id === setId
          ? { ...s, modelIds: Array.from(new Set([...s.modelIds, ...selectedIds])) }
          : s,
      ),
    );
    setToast(`${selectedIds.length} modell${selectedIds.length === 1 ? 'a aggiunta' : 'e aggiunte'} a "${target.name}"`);
  };

  const createSetAndAddSelected = (name: string) => {
    const id = `set${Date.now()}`;
    setSets((prev) => [...prev, { id, name, modelIds: [...selectedIds] }]);
    setToast(`Set "${name}" creato con ${selectedIds.length} modell${selectedIds.length === 1 ? 'a' : 'e'}`);
  };

  const saveSearch = (name: string) => {
    setSavedSearches((prev) => [...prev, { id: `ss${Date.now()}`, name, filters: { ...filters } }]);
    setToast(`Ricerca "${name}" salvata`);
  };

  const deleteSavedSearch = (id: string) => {
    setSavedSearches((prev) => prev.filter((s) => s.id !== id));
    setToast('Ricerca salvata eliminata');
  };

  const addSet = (name: string) => {
    const id = `set${Date.now()}`;
    setSets((prev) => [...prev, { id, name, modelIds: [] }]);
    setActiveSmartList(null);
    setActiveSetId(id);
    setToast(`Set "${name}" creato: usa il segnalibro sulle card per aggiungere modelle`);
  };

  const deleteSet = (id: string) => {
    const target = sets.find((s) => s.id === id);
    if (!target || sets.length <= 1) return;
    setSets((prev) => prev.filter((s) => s.id !== id));
    if (activeSetId === id) setActiveSetId(null);
    setToast(`Set "${target.name}" eliminato`);
  };

  const exitLookalike = () => {
    if (lookalike?.hadConstraints && lookalike.previousFilters) {
      setFilters(lookalike.previousFilters);
    }
    setLookalike(null);
    setToast('Ricerca visiva Lookalike disattivata');
  };

  const updateCuratedPackage = (id: string, updater: (pkg: CuratedPackage) => CuratedPackage) => {
    setCuratedPackages((prev) => {
      const next = prev.map((p) => (p.id === id ? { ...updater(p), updatedAt: new Date().toISOString() } : p));
      savePackagesState(next);
      return next;
    });
  };

  const createCuratedPackage = (pkg: CuratedPackage, opts?: { openEditor?: boolean }) => {
    setCuratedPackages((prev) => {
      const next = [pkg, ...prev];
      savePackagesState(next);
      return next;
    });
    if (opts?.openEditor !== false) {
      setActivePackageId(pkg.id);
      setView('packages');
    }
  };

  const createProjectCuratedPackage = (projectId: string, pkg: CuratedPackage) => {
    setCuratedPackages((prev) => {
      const next = [pkg, ...prev];
      savePackagesState(next);
      return next;
    });
    setBookingState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === projectId
          ? { ...p, packageIds: Array.from(new Set([pkg.id, ...p.packageIds])) }
          : p,
      ),
    }));
    setToast(`Smart Package "${pkg.title}" creato e collegato al progetto`);
  };

  const deleteCuratedPackage = (id: string) => {
    setCuratedPackages((prev) => {
      const next = prev.filter((p) => p.id !== id);
      savePackagesState(next);
      return next;
    });
    setBookingState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.packageIds.includes(id)
          ? { ...p, packageIds: p.packageIds.filter((pid) => pid !== id) }
          : p,
      ),
    }));
    if (activePackageId === id) setActivePackageId(null);
    if (clientPortal?.pkgId === id) setClientPortal(null);
    setToast('Package eliminato');
  };

  const handleCreateCuratedFromSelection = (payload: NewPackageCreatePayload): CuratedPackage => {
    const now = new Date().toISOString();
    const modelMap = new Map(models.map((m) => [m.id, m]));
    const isEmailSent = payload.shareMode === 'email' && (payload.recipients?.length ?? 0) > 0;
    const pkg: CuratedPackage = {
      id: `pkg-${Date.now()}`,
      title: payload.title,
      client: payload.client,
      projectId: payload.projectId,
      status: isEmailSent ? 'sent' : 'draft',
      expiresAt: payload.expiresAt,
      shootStartDate: payload.shootStartDate,
      shootEndDate: payload.shootEndDate,
      showAvailabilityToClient: payload.showAvailabilityToClient,
      booker: CURRENT_USER,
      emailSubject: payload.emailSubject || `${settings.logoText} × ${payload.client} — ${payload.title}`,
      emailBody:
        payload.note ||
        `Gentile Team ${payload.client},\n\ndi seguito la selezione curata per il vostro progetto.`,
      items: payload.modelIds.map((id) => {
        const m = modelMap.get(id);
        return {
          modelId: id,
          role: payload.role,
          books: { portfolio: true, digitals: true, video: Boolean(m?.videoUrl) },
          selectedPhotos: m ? m.photos.slice(0, 4) : [],
          selectedPolasCategories: payload.selectedPolasCategories?.length
            ? [...payload.selectedPolasCategories]
            : undefined,
          note: '',
        };
      }),
      recipients: payload.recipients ?? [],
      feedbacks: [],
      shareToken: payload.shareToken,
      shareMode: payload.shareMode,
      lastSentAt: isEmailSent ? now : undefined,
      createdAt: now,
      updatedAt: now,
    };
    createCuratedPackage(pkg, { openEditor: false });
    setSelectedIds([]);
    setToast(
      isEmailSent
        ? `Smart Package "${pkg.title}" creato e pronto per l'invio email.`
        : `Smart Package "${pkg.title}" creato — link pronto da copiare.`,
    );
    return pkg;
  };

  const openClientPortal = (pkgId: string, recipientId?: string) => {
    if (recipientId) {
      const now = new Date().toISOString();
      updateCuratedPackage(pkgId, (pkg) => ({
        ...pkg,
        recipients: pkg.recipients.map((r) =>
          r.id === recipientId
            ? {
                ...r,
                status: 'visited',
                lastVisitedAt: now,
                openCount: r.openCount + 1,
              }
            : r,
        ),
      }));
    }
    setClientPortal({ pkgId, recipientId, modelId: null });
    try {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}#/package/${encodeURIComponent(pkgId)}`,
      );
    } catch {
      // Ignore restricted iframe history errors
    }
  };

  const handleTrackPortalView = (
    pkgId: string,
    recipientId: string,
    modelId: string,
    tab: 'portfolio' | 'digitals' | 'video',
  ) => {
    const now = new Date().toISOString();
    updateCuratedPackage(pkgId, (pkg) => ({
      ...pkg,
      recipients: pkg.recipients.map((r) => {
        if (r.id !== recipientId) return r;
        const prevStats = r.modelViews[modelId] ?? {
          portfolioOpens: 0,
          digitalsOpens: 0,
          videoOpens: 0,
        };
        const field =
          tab === 'portfolio' ? 'portfolioOpens' : tab === 'digitals' ? 'digitalsOpens' : 'videoOpens';
        return {
          ...r,
          status: 'visited',
          lastVisitedAt: now,
          modelViews: {
            ...r.modelViews,
            [modelId]: {
              ...prevStats,
              [field]: prevStats[field] + 1,
            },
          },
        };
      }),
    }));
  };

  const handleClientFeedback = (
    pkgId: string,
    recipientId: string,
    modelId: string,
    state: ClientFeedbackState,
    comment: string,
  ) => {
    const now = new Date().toISOString();
    updateCuratedPackage(pkgId, (pkg) => {
      const idx = pkg.feedbacks.findIndex(
        (f) => f.recipientId === recipientId && f.modelId === modelId,
      );
      const nextFeedbacks = [...pkg.feedbacks];
      if (idx >= 0) {
        nextFeedbacks[idx] = { recipientId, modelId, state, comment, updatedAt: now };
      } else {
        nextFeedbacks.push({ recipientId, modelId, state, comment, updatedAt: now });
      }
      return { ...pkg, feedbacks: nextFeedbacks };
    });
    if (state === 'shortlist') {
      setToast('Preferenza cliente salvata: Shortlist');
    } else if (state === 'request_option') {
      setToast('Richiesta opzione cliente registrata nel package');
    }
  };

  const handleAddClientRequest = (req: ClientRequest) => {
    setClientRequests((prev) => [req, ...prev]);
    const label =
      req.optionType === 'Direct Booking'
        ? 'Confirmed Job'
        : req.optionType === 'Casting Request'
          ? 'Casting'
          : req.optionType;
    setToast(`Richiesta ${label} da ${req.client} salvata nella Requests Inbox`);
  };

  const handleApproveClientRequest = (req: ClientRequest) => {
    const now = new Date().toISOString();
    const mapping = optionTypeToBookingMapping(req.optionType);
    const sortedDates = [...req.dates].sort();
    const startDate = sortedDates[0] ?? now.slice(0, 10);
    const endDate = sortedDates[sortedDates.length - 1] ?? startDate;
    const usageSummary = formatRequestedUsageSummary(req);
    const noteParts = [
      `Approvato da Client Requests Inbox (${req.recipientName}).`,
      req.offeredFeeEur ? `Budget offerto cliente: €${req.offeredFeeEur.toLocaleString('it-IT')}.` : '',
      usageSummary ? `Utilizzi richiesti: ${usageSummary}.` : '',
      req.notes,
    ].filter(Boolean);

    const existingProj = bookingState.projects.find(
      (p) =>
        (req.projectId && p.id === req.projectId) ||
        p.client.trim().toLowerCase() === req.client.trim().toLowerCase(),
    );
    const targetProjectId = existingProj?.id ?? `proj-client-${Date.now()}`;

    setBookingState((prev) => {
      let matchedProject = prev.projects.find(
        (p) =>
          (req.projectId && p.id === req.projectId) ||
          p.client.trim().toLowerCase() === req.client.trim().toLowerCase(),
      );
      let nextProjects = prev.projects;
      if (!matchedProject) {
        const newProj: BookingProject = {
          id: targetProjectId,
          client: req.client,
          billingClient: req.client,
          title: req.pkgTitle,
          status: 'request',
          category: managementState.config.projectCategories[0] || 'Campaign',
          booker: CURRENT_USER,
          commissionPct: 20,
          expenses: [],
          recipients: [req.recipientEmail],
          packageIds: [req.pkgId],
          notes: noteParts.join(' '),
          createdAt: now.slice(0, 10),
        };
        matchedProject = newProj;
        nextProjects = [newProj, ...prev.projects];
      }

      const dayStatuses: Record<string, ModelDayStatus> = {};
      for (const d of sortedDates) {
        dayStatuses[d] = mapping.dayStatus;
      }

      const label =
        req.optionType === 'Direct Booking'
          ? 'Confirmed Job'
          : req.optionType === 'Casting Request'
            ? 'Casting'
            : req.optionType;

      const newEvent: BookingEvent = {
        id: `ev-creq-${Date.now()}`,
        projectId: matchedProject.id,
        title: `${req.client} — ${label}`,
        type: mapping.type,
        startDate,
        endDate,
        startTime: '09:30',
        endTime: '18:00',
        location: req.location,
        notes: noteParts.join(' '),
        stylingNotes: '',
        assignments: req.modelIds.map((modelId) => ({
          modelId,
          dayStatuses: { ...dayStatuses },
        })),
      };

      const nextState = {
        ...prev,
        projects: nextProjects,
        events: [newEvent, ...prev.events],
      };
      return reconcileProjectStatusFromEvents(nextState, matchedProject.id, {
        forceFromModels: false,
        applyDeadline: true,
      });
    });

    setToast(
      `${req.optionType === 'Direct Booking' ? 'Confirmed Job' : req.optionType} per ${req.client} approvato e inserito nel calendario Booking`,
    );

    if (mapping.type === 'job') {
      const mappedChannels = mapRequestedChannelsToRightsChannels(req.requestedChannels);
      setRightsModalTarget({
        projectId: targetProjectId,
        client: req.client,
        campaignTitle: req.pkgTitle,
        shootingDate: startDate,
        modelIds: req.modelIds,
        estimatedFeeEur: req.offeredFeeEur ?? 0,
        initialDuration: mapRequestedDurationToRightsDuration(req.requestedDuration),
        initialChannels: mappedChannels.length ? mappedChannels : undefined,
        initialTerritory: mapRequestedTerritoryToRightsTerritory(req.requestedTerritory),
        initialNotes: req.requestedUsageText || req.notes || undefined,
      });
    }

    setClientRequests((prev) =>
      prev.map((r) => (r.id === req.id ? { ...r, status: 'approved', resolvedAt: now } : r)),
    );
  };

  const handleDeclineClientRequest = (requestId: string) => {
    const now = new Date().toISOString();
    setClientRequests((prev) =>
      prev.map((r) => (r.id === requestId ? { ...r, status: 'declined', resolvedAt: now } : r)),
    );
    setToast('Richiesta cliente segnata come gestita / declinata');
  };

  const promoteEventToConfirmedJob = (eventId: string) => {
    setBookingState((prev) => {
      const targetEvent = prev.events.find((e) => e.id === eventId);
      const nextState = {
        ...prev,
        events: prev.events.map((ev) => {
          if (ev.id !== eventId) return ev;
          const dates = getDateRange(ev.startDate, ev.endDate);
          return {
            ...ev,
            type: 'job' as BookingEvent['type'],
            title: ev.title.replace(/opzione/i, 'Job Confermato'),
            assignments: ev.assignments.map((a) => ({
              ...a,
              dayStatuses: Object.fromEntries(dates.map((d) => [d, 'confirmed' as ModelDayStatus])),
            })),
          };
        }),
      };
      if (!targetEvent) return nextState;
      return reconcileProjectStatusFromEvents(nextState, targetEvent.projectId, {
        forceFromModels: true,
        applyDeadline: true,
      });
    });
  };

  const openRightsModalForEvent = (ev: BookingEvent) => {
    const proj = bookingState.projects.find((p) => p.id === ev.projectId);
    setRightsModalTarget({
      eventId: ev.id,
      projectId: ev.projectId,
      client: proj?.client ?? 'Cliente',
      campaignTitle: ev.title,
      shootingDate: ev.startDate,
      modelIds: ev.assignments.map((a) => a.modelId),
      estimatedFeeEur: accountingState.transactions
        .filter((t) => t.projectId === ev.projectId)
        .reduce((sum, t) => sum + t.amount, 0),
      onAfterConfirm: () => {
        promoteEventToConfirmedJob(ev.id);
        setToast('Job confermato e diritti d’uso salvati in archivio');
      },
    });
  };

  const handleConfirmOptionEvent = (eventId: string) => {
    const ev = bookingState.events.find((e) => e.id === eventId);
    if (!ev) {
      promoteEventToConfirmedJob(eventId);
      setToast('Opzione confermata e promossa a Job Confermato in calendario');
      return;
    }
    openRightsModalForEvent(ev);
  };

  const handleApplyDashboardConflict = (conflict: BookingConflict) => {
    setBookingState((prev) => ({
      ...prev,
      events: prev.events.map((e) => {
        if (e.id !== conflict.secondaryEvent.id) return e;
        const dates = getDateRange(e.startDate, e.endDate);
        const filtered = e.assignments.filter((a) => a.modelId !== conflict.modelId);
        if (conflict.substituteModel) {
          const dayStatuses: Record<string, ModelDayStatus> = {};
          for (const d of dates) dayStatuses[d] = conflict.secondaryStatus;
          filtered.push({ modelId: conflict.substituteModel.id, dayStatuses });
        }
        return { ...e, assignments: filtered };
      }),
    }));
    setToast(
      conflict.substituteModel
        ? `Risolto: ${conflict.substituteModel.name} assegnata su "${conflict.secondaryEvent.title}"`
        : `Conflitto risolto per ${conflict.modelName}`,
    );
  };

  const handleCreateAiPackageFromModal = (result: BriefBuildResult) => {
    const now = new Date().toISOString();
    const pkg: CuratedPackage = {
      id: `pkg-ai-${Date.now()}`,
      title: result.title,
      client: result.client,
      projectId: result.projectId,
      status: 'draft',
      expiresAt: '2027-01-20',
      booker: CURRENT_USER,
      emailSubject: result.emailSubject,
      emailBody: result.emailBody,
      items: result.items,
      recipients: [],
      feedbacks: [],
      createdAt: now,
      updatedAt: now,
    };
    setCuratedPackages((prev) => [pkg, ...prev]);
    setAiPackageBrief(null);
    setAppMode('booking');
    setActivePackageId(pkg.id);
    setView('packages');
    setToast(`Smart Package "${pkg.title}" creato dall’AI`);
  };

  const handleExecuteAiCommand = (cmd: ParsedAiCommand) => {
    if (cmd.kind === 'filter_models') {
      setFilters(
        clampFiltersToBounds({ ...buildDefaultFilters(measurementBounds), ...cmd.filters }, measurementBounds),
      );
      setAiSummary(cmd.summary);
      setActiveSetId(null);
      setActiveSmartList(null);
      setAppMode('booking');
      setView('browser');
      setToast(`Filtri applicati: ${cmd.summary}`);
    } else if (cmd.kind === 'create_option') {
      setQuickOptionPrefill({
        modelId: cmd.matchedModel?.id,
        modelNote: cmd.matchedModel ? undefined : cmd.modelQuery,
        client: cmd.client,
        date: cmd.date,
      });
    } else if (cmd.kind === 'open_unpaid_invoices') {
      setAppMode('accounting');
      setAccountingTab('invoices');
      setView('accounting');
      setToast('Fatture e insoluti aperti in Accounting');
    } else if (cmd.kind === 'open_ai_package_builder') {
      setAiPackageBrief(cmd.brief);
    }
  };

  const handleCreateQuickOptionFromAi = (payload: {
    modelId: string;
    client: string;
    title: string;
    date: string;
    endDate: string;
    location: string;
    notes: string;
  }) => {
    const now = new Date().toISOString();
    const dates = getDateRange(payload.date, payload.endDate);
    setBookingState((prev) => {
      let project = prev.projects.find(
        (p) => p.client.trim().toLowerCase() === payload.client.trim().toLowerCase(),
      );
      let nextProjects = prev.projects;
      if (!project) {
        project = {
          id: `proj-ai-${Date.now()}`,
          client: payload.client,
          title: payload.title,
          category: 'Option',
          booker: CURRENT_USER,
          commissionPct: 20,
          expenses: [],
          recipients: [],
          packageIds: [],
          notes: payload.notes,
          createdAt: now.slice(0, 10),
        };
        nextProjects = [project, ...prev.projects];
      }
      const newEvent: BookingEvent = {
        id: `ev-ai-${Date.now()}`,
        projectId: project.id,
        title: payload.title,
        type: 'option',
        startDate: payload.date,
        endDate: payload.endDate,
        startTime: '09:30',
        endTime: '18:00',
        location: payload.location,
        notes: payload.notes,
        stylingNotes: '',
        assignments: [
          {
            modelId: payload.modelId,
            dayStatuses: Object.fromEntries(dates.map((d) => [d, 'option-1' as ModelDayStatus])),
          },
        ],
      };
      return {
        ...prev,
        projects: nextProjects,
        events: [newEvent, ...prev.events],
      };
    });
    setQuickOptionPrefill(null);
    setAppMode('booking');
    setView('booking');
    setToast(`Opzione creata per ${payload.client} (${payload.date})`);
  };

  const openCasting = async (pkg: Package) => {
    setOpenPkg(pkg);
    const v = await fetchVotes(pkg.id);
    setVotes((prev) => ({ ...prev, [pkg.id]: v }));
  };

  const resetDetailOverlays = () => {
    setOpenModel(null);
    setBookingFocus(null);
    setActivePackageId(null);
    setOpenPkg(null);
    setFullEditor(null);
    setDashCallSheet(null);
    setDashConflictsOpen(false);
    setDashReminderInvoiceId(null);
    setPreviewInvoiceOpenReminder(false);
    setEditingRightsContract(null);
    setComplianceOpen(false);
    setRequestsInboxOpen(false);
    setCommandBarOpen(false);
    setAiOpen(false);
    setLookalikeOpen(false);
    setProfileOpen(false);
    setMobileMenuOpen(false);
    setCompositOpen(false);
    setCreateOpen(false);
    setImportUrlOpen(false);
  };

  const handleNavigate = (next: string) => {
    if (!canUserAccessView(effectivePermissions, next)) {
      setToast(`Accesso limitato per il ruolo ${effectivePermissions.roleName}`);
      return;
    }
    resetDetailOverlays();
    if (next === 'accounting') {
      setAppMode('accounting');
      setView('accounting');
    } else if (next === 'management') {
      setAppMode('management');
      setView('management');
    } else if (next === 'projects') {
      setAppMode('booking');
      setBookingSection('projects');
      setView('booking');
    } else if (next === 'booking') {
      setAppMode('booking');
      setBookingSection('calendar');
      setView('booking');
    } else {
      if (next !== 'settings') {
        setAppMode('booking');
      }
      setView(next);
    }
  };

  const handleSwitchMode = (mode: AppMode) => {
    if (mode === 'accounting') {
      if (!effectivePermissions.moduleAccess.accounting) {
        setToast(`Accesso ad Accounting non abilitato per ${effectivePermissions.roleName}`);
        return;
      }
      resetDetailOverlays();
      setAppMode(mode);
      setView('accounting');
    } else if (mode === 'management') {
      if (!effectivePermissions.moduleAccess.management) {
        setToast(`Accesso a Management non abilitato per ${effectivePermissions.roleName}`);
        return;
      }
      resetDetailOverlays();
      setAppMode(mode);
      setView('management');
    } else {
      resetDetailOverlays();
      setAppMode('booking');
      if (effectivePermissions.moduleAccess.booking) {
        setBookingSection('calendar');
        setView('booking');
        return;
      }
      const target = getFirstAllowedRoute({
        ...effectivePermissions,
        moduleAccess: {
          ...effectivePermissions.moduleAccess,
          dashboard: false,
          accounting: false,
          management: false,
          settings: false,
        },
      });
      if (target.view === 'booking') setBookingSection('calendar');
      setView(target.view);
    }
  };

  const handleOpenManagementTab = (tab: ManagementTab) => {
    if (!effectivePermissions.moduleAccess.management && !(tab === 'rbac' && effectivePermissions.isAdmin)) {
      setToast(`Accesso a Management non abilitato per ${effectivePermissions.roleName}`);
      return;
    }
    setAppMode('management');
    setManagementTab(tab);
    setView('management');
  };

  const handleOpenCompliance = () => {
    if (!effectivePermissions.moduleAccess.management) {
      setToast(`Accesso a Management non abilitato per ${effectivePermissions.roleName}`);
      return;
    }
    setAppMode('management');
    setView('management');
    setComplianceOpen(true);
  };

  const activeAgencySubscription = useMemo(() => {
    if (sessionUserId) {
      const byAdmin = platformAgencies.find((a) => a.adminUserId === sessionUserId);
      if (byAdmin) return byAdmin;
    }
    const byName = platformAgencies.find(
      (a) => a.agencyName.trim().toLowerCase() === (settings.name ?? '').trim().toLowerCase(),
    );
    return byName ?? platformAgencies.find((a) => a.isCurrentDefault) ?? platformAgencies[0] ?? null;
  }, [platformAgencies, sessionUserId, settings.name]);

  const activeAgencySuspended = Boolean(activeAgencySubscription?.status === 'suspended');

  const commitPlatformAgencies = (updater: (prev: AgencySubscription[]) => AgencySubscription[]) => {
    setPlatformAgencies((prev) => {
      const next = updater(prev);
      savePlatformAgencies(next);
      return next;
    });
  };

  const handleClaimPlatformOwner = (account: PlatformOwnerAccount) => {
    setPlatformOwner(account);
    savePlatformOwner(account);
  };

  const handleUpsertPlatformAgency = (agency: AgencySubscription, isNew: boolean) => {
    commitPlatformAgencies((prev) =>
      isNew ? [agency, ...prev] : prev.map((a) => (a.id === agency.id ? agency : a)),
    );
  };

  const handleDeletePlatformAgency = (agencyId: string) => {
    commitPlatformAgencies((prev) => prev.filter((a) => a.id !== agencyId));
    setToast('Abbonamento agenzia rimosso');
  };

  const clearHashQuietly = () => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('invite');
      url.hash = '';
      window.history.replaceState(null, '', `${url.pathname}${url.search}`);
    } catch {
      // Ignore restricted iframe history errors
    }
  };

  const handleLoginSuccess = (user: AgencyUser, remember: boolean, isDemo?: boolean) => {
    if (activeAgencySuspended) {
      setToast('Abbonamento agenzia sospeso. Contatta il supporto commerciale.');
      return;
    }
    const nowIso = new Date().toISOString();
    saveAuthSession({
      userId: user.id,
      email: user.email,
      loggedInAt: nowIso,
      remember,
    });
    setSessionUserId(user.id);
    setInviteRouteCode(null);
    clearHashQuietly();
    commitManagementState((prev) => ({
      ...prev,
      activeUserId: user.id,
      users: prev.users.map((u) => (u.id === user.id ? { ...u, lastLoginAt: nowIso } : u)),
    }));
    const nextPerms = getEffectiveUserPermissions(user, rolesList);
    const route = getFirstAllowedRoute(nextPerms);
    setAppMode(route.appMode);
    setView(route.view);
    if (route.view === 'booking') setBookingSection('calendar');
    setToast(
      isDemo
        ? `Accesso demo attivo: ${user.name} (${nextPerms.roleName})`
        : `Bentornato, ${user.name}`,
    );
  };

  const handleActivateAgency = (payload: RegisterAgencyPayload) => {
    const {
      agencySubscriptionId,
      meta,
      adminName,
      adminEmail,
      passwordHash,
      seedMode,
      remember,
    } = payload;
    saveAgencyMeta(meta);
    const nowIso = new Date().toISOString();
    const adminId = `user-admin-${Date.now()}`;
    const baseMgmt =
      seedMode === 'empty' ? createEmptyManagementState() : createInitialManagementState();
    const currentRoles = baseMgmt.roles && baseMgmt.roles.length > 0 ? baseMgmt.roles : DEFAULT_ROLES;
    const adminRole = currentRoles.find((r) => r.isAdmin) ?? currentRoles[0];
    const newAdmin: AgencyUser = {
      id: adminId,
      name: adminName,
      email: adminEmail,
      role: adminRole.name,
      roleId: adminRole.id,
      status: 'active',
      departmentIds: baseMgmt.departments.map((d) => d.id),
      color: '#111111',
      maxCapacityModels: 10,
      permissions: syncLegacyPermissionsFromGranular(
        { moduleAccess: adminRole.moduleAccess, actions: adminRole.actions },
        true,
      ),
      passwordHash,
      lastLoginAt: nowIso,
    };

    const nextMgmt: ManagementState = {
      ...baseMgmt,
      users: seedMode === 'empty' ? [newAdmin] : [newAdmin, ...baseMgmt.users.filter((u) => u.email.toLowerCase() !== adminEmail.toLowerCase())],
      activeUserId: adminId,
    };

    if (seedMode === 'empty') {
      setSeedDisabled(true);
      replaceModels([]);
      setBookingState(createEmptyBookingState());
      setCuratedPackages([]);
      setAccountingState(createEmptyAccountingState());
      setContactsState(createEmptyContactsState());
      setTodosState(createEmptyTodosState());
      setClientRequests([]);
      setUsageRights([]);
      setSavedSearches([]);
      setSets([{ id: 'set-default', name: 'My List', modelIds: [] }]);
    } else {
      setSeedDisabled(false);
      setBookingState(createInitialBookingState());
      setCuratedPackages(createInitialPackages());
      setAccountingState(createInitialAccountingState());
      setContactsState(createInitialContactsState());
      setTodosState(createInitialTodosState());
    }

    setManagementState(nextMgmt);
    saveManagementState(nextMgmt);

    commitPlatformAgencies((prev) =>
      prev.map((a) =>
        a.id === agencySubscriptionId
          ? {
              ...a,
              invitePending: false,
              activatedAt: nowIso,
              ownerName: adminName,
              adminUserId: adminId,
            }
          : a,
      ),
    );

    const nextSettings = {
      ...settings,
      name: meta.agencyName,
      logoText: meta.agencyName.toUpperCase(),
      city: meta.country,
    };
    void saveSettings(nextSettings);

    saveAuthSession({
      userId: adminId,
      email: adminEmail,
      loggedInAt: nowIso,
      remember,
    });
    setSessionUserId(adminId);
    setInviteRouteCode(null);
    clearHashQuietly();
    setAppMode('booking');
    setView('dashboard');
    setToast(`Agenzia "${meta.agencyName}" attivata — sei collegato come Admin`);
  };

  const handleActivateInvite = ({
    userId,
    passwordHash,
    remember,
  }: {
    userId: string;
    passwordHash: string;
    remember: boolean;
  }) => {
    const target = managementState.users.find((u) => u.id === userId);
    if (!target) return;
    const nowIso = new Date().toISOString();
    commitManagementState((prev) => ({
      ...prev,
      activeUserId: userId,
      users: prev.users.map((u) =>
        u.id === userId
          ? {
              ...u,
              passwordHash,
              invitePending: false,
              inviteActivatedAt: nowIso,
              lastLoginAt: nowIso,
              status: 'active',
            }
          : u,
      ),
    }));
    saveAuthSession({
      userId,
      email: target.email,
      loggedInAt: nowIso,
      remember,
    });
    setSessionUserId(userId);
    setInviteRouteCode(null);
    clearHashQuietly();
    const nextPerms = getEffectiveUserPermissions(target, rolesList);
    const route = getFirstAllowedRoute(nextPerms);
    setAppMode(route.appMode);
    setView(route.view);
    if (route.view === 'booking') setBookingSection('calendar');
    setToast(`Account attivato! Benvenuto, ${target.name}`);
  };

  const handleSaveOwnProfile = (patch: Partial<AgencyUser>) => {
    if (!sessionUserId) return;
    commitManagementState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === sessionUserId ? { ...u, ...patch } : u)),
    }));
  };

  const handleLogout = () => {
    clearAuthSession();
    setSessionUserId(null);
    setProfileOpen(false);
    setOpenModel(null);
    setMobileMenuOpen(false);
    setInviteRouteCode(null);
    clearHashQuietly();
    setToast('Disconnessione effettuata');
  };

  const handleSelectSimulatedUser = (userId: string) => {
    if (!isRealAdmin) {
      setToast('Solo l’Admin può simulare la vista di altri utenti.');
      return;
    }
    const u = managementState.users.find((x) => x.id === userId);
    if (!u) return;
    if (u.status === 'suspended') {
      setToast(`${u.name} è attualmente sospeso e non può accedere.`);
      return;
    }
    commitManagementState((prev) => ({ ...prev, activeUserId: userId }));
    const nextPerms = getEffectiveUserPermissions(u, rolesList);
    if (!canUserAccessView(nextPerms, view)) {
      const fallback = getFirstAllowedRoute(nextPerms);
      setAppMode(fallback.appMode);
      setView(fallback.view);
      if (fallback.view === 'booking') setBookingSection('calendar');
    }
    setToast(
      userId === sessionUserId
        ? `Tornato al tuo profilo (${u.name})`
        : `Modalità test attiva: ${u.name} (${nextPerms.roleName})`,
    );
  };

  const commitManagementState = (updater: (prev: ManagementState) => ManagementState) => {
    setManagementState((prev) => {
      const next = updater(prev);
      saveManagementState(next);
      return next;
    });
  };

  const commitTodosState = (updater: (prev: TodosState) => TodosState) => {
    setTodosState((prev) => {
      const next = updater(prev);
      saveTodosState(next);
      return next;
    });
  };

  const handleToggleTodo = (scope: TodoScope, todoId: string) => {
    commitTodosState((prev) =>
      updateTodosForScope(prev, scope, (list) =>
        list.map((x) => (x.id === todoId ? { ...x, done: !x.done } : x)),
      ),
    );
  };

  const handleAddTodo = (scope: TodoScope, task: Omit<TodoTask, 'id'>) => {
    commitTodosState((prev) =>
      updateTodosForScope(prev, scope, (list) => [
        { ...task, id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}` },
        ...list,
      ]),
    );
  };

  const handleDeleteTodo = (scope: TodoScope, todoId: string) => {
    commitTodosState((prev) =>
      updateTodosForScope(prev, scope, (list) => list.filter((x) => x.id !== todoId)),
    );
  };

  const handleUpdateTodo = (scope: TodoScope, todoId: string, patch: Partial<Omit<TodoTask, 'id'>>) => {
    commitTodosState((prev) =>
      updateTodosForScope(prev, scope, (list) =>
        list.map((x) => (x.id === todoId ? { ...x, ...patch } : x)),
      ),
    );
    setToast('Attività aggiornata');
  };

  const handleToggleChecklistItem = (modelId: string, itemId: string) => {
    const existingGov = managementState.modelGovernance[modelId];
    const nextChecked = !Boolean(existingGov?.checklist?.[itemId]);
    const docTypeMap: Record<string, 'contract' | 'passport' | 'medical'> = {
      'chk-contract': 'contract',
      'chk-passport': 'passport',
      'chk-medical': 'medical',
    };
    const mappedDocType = docTypeMap[itemId];

    commitManagementState((prev) => {
      const existing = prev.modelGovernance[modelId] ?? {
        modelId,
        departmentId: prev.departments[0]?.id ?? 'dept-main',
        commissionPct: 20,
        bookerIds: [],
        scouterName: '',
        active: true,
        checklist: {},
        docExpiries: {},
      };
      const curVal = Boolean(existing.checklist[itemId]);
      const nextVal = !curVal;
      const nextDocExpiries = { ...existing.docExpiries };
      if (nextVal && mappedDocType === 'contract' && nextDocExpiries.contract) {
        const d = daysUntilDate(nextDocExpiries.contract);
        if (d !== null && d < 0) nextDocExpiries.contract = null;
      }
      if (nextVal && mappedDocType === 'medical' && nextDocExpiries.medical) {
        const d = daysUntilDate(nextDocExpiries.medical);
        if (d !== null && d < 0) nextDocExpiries.medical = null;
      }
      return {
        ...prev,
        modelGovernance: {
          ...prev.modelGovernance,
          [modelId]: {
            ...existing,
            checklist: { ...existing.checklist, [itemId]: nextVal },
            docExpiries: nextDocExpiries,
          },
        },
      };
    });

    if (mappedDocType) {
      const targetModel = models.find((m) => m.id === modelId);
      if (targetModel && Array.isArray(targetModel.documentsList) && targetModel.documentsList.some((d) => d.type === mappedDocType)) {
        const nextDocs = targetModel.documentsList.map((d) => {
          if (d.type !== mappedDocType) return d;
          if (nextChecked) {
            const expDays = d.expiryDate ? daysUntilDate(d.expiryDate) : null;
            return {
              ...d,
              status: 'Valido' as const,
              expiryDate: expDays !== null && expDays < 0 ? '' : d.expiryDate,
            };
          }
          return { ...d, status: 'Mancante' as const };
        });
        const passportDoc = nextDocs.find((d) => d.type === 'passport');
        const nextModel: Model = {
          ...targetModel,
          documentsList: nextDocs,
          passportExpiry: passportDoc ? (passportDoc.expiryDate || null) : targetModel.passportExpiry,
          lastUpdated: new Date().toISOString().slice(0, 10),
        };
        updateModel(nextModel);
        if (openModel?.id === modelId) setOpenModel(nextModel);
      }
    }
  };

  const handleAddChecklistItem = (label: string, urgent: boolean) => {
    const clean = label.trim();
    if (!clean) return;
    commitManagementState((prev) => ({
      ...prev,
      config: {
        ...prev.config,
        checklistItems: [
          ...prev.config.checklistItems,
          { id: `chk-${Date.now()}`, label: clean, required: true, urgent },
        ],
      },
    }));
    setToast(`Voce "${clean}" aggiunta alla checklist`);
  };

  const handleDeleteChecklistItem = (itemId: string) => {
    commitManagementState((prev) => ({
      ...prev,
      config: {
        ...prev.config,
        checklistItems: prev.config.checklistItems.filter((c) => c.id !== itemId),
      },
    }));
  };

  const handleUpdateModelGovernance = (
    modelId: string,
    patch: Partial<ModelGovernanceRecord>,
    opts?: { skipModelSync?: boolean },
  ) => {
    commitManagementState((prev) => {
      const existing = prev.modelGovernance[modelId] ?? {
        modelId,
        departmentId: prev.departments[0]?.id ?? 'dept-main',
        departmentIds: [prev.departments[0]?.id ?? 'dept-main'],
        commissionPct: 20,
        bookerIds: [],
        scouterName: '',
        active: true,
        checklist: {},
        docExpiries: {},
      };
      const merged: ModelGovernanceRecord = { ...existing, ...patch };
      if (Array.isArray(patch.departmentIds) && patch.departmentIds.length > 0 && !patch.departmentId) {
        merged.departmentId = patch.departmentIds[0];
      } else if (patch.departmentId && !patch.departmentIds) {
        merged.departmentIds = [patch.departmentId];
      }
      return {
        ...prev,
        modelGovernance: {
          ...prev.modelGovernance,
          [modelId]: merged,
        },
      };
    });

    // Live sync governance department(s) and primary booker back to Model
    if (!opts?.skipModelSync && (patch.departmentIds || patch.departmentId || patch.bookerIds)) {
      const targetModel = models.find((m) => m.id === modelId);
      if (targetModel) {
        let modelPatch: Partial<Model> = {};
        let hasPatch = false;

        if (patch.departmentIds || patch.departmentId) {
          const rawIds = patch.departmentIds ?? (patch.departmentId ? [patch.departmentId] : []);
          const mappedDepts = rawIds
            .map((id) => rosterDepartmentIdToName(id))
            .filter((d): d is RosterDepartment => d !== null);
          if (mappedDepts.length > 0) {
            modelPatch = { ...modelPatch, departments: mappedDepts };
            hasPatch = true;
          }
        }

        if (Array.isArray(patch.bookerIds)) {
          const primaryUser =
            patch.bookerIds.length > 0
              ? managementState.users.find((u) => u.id === patch.bookerIds![0])
              : undefined;
          const nextBookerName = primaryUser?.name ?? '';
          modelPatch = {
            ...modelPatch,
            booker: nextBookerName,
            bookerName: nextBookerName,
            bookerId: primaryUser?.id ?? '',
          };
          hasPatch = true;
        }

        if (hasPatch) {
          const nextModel: Model = { ...targetModel, ...modelPatch };
          updateModel(nextModel);
          if (openModel?.id === modelId) setOpenModel(nextModel);
        }
      }
    }

    // Live sync individual model commission % to uninvoiced Accounting Tipo A transactions
    if (typeof patch.commissionPct === 'number') {
      const nextPct = patch.commissionPct;
      setAccountingState((prev) => ({
        ...prev,
        transactions: prev.transactions.map((t) => {
          if (t.modelId !== modelId || t.invoiced) return t;
          if (t.category !== 'work_day' && t.category !== 'work_day_usages' && t.category !== 'buyout') return t;
          const calc = computeTransactionAmounts(
            t.amount,
            t.category,
            nextPct,
            t.clientAgencyFeePct ?? 0,
            t.billable,
            t.paidBy ?? 'agency',
          );
          return { ...t, ...calc };
        }),
      }));
    }
  };

  const handleCreateDepartment = (dept: Omit<Department, 'id'>): string => {
    const id = `dept-${Date.now()}`;
    commitManagementState((prev) => ({
      ...prev,
      departments: [...prev.departments, { ...dept, id }],
    }));
    return id;
  };

  const handleUpdateDivisions = (websiteDivisions: WebsiteDivision[]) => {
    commitManagementState((prev) => ({ ...prev, websiteDivisions }));
  };

  const handleUpdateConfig = (config: AgencyConfig) => {
    commitManagementState((prev) => ({ ...prev, config }));
  };

  const handleRenameConfigItem = (
    field: ManagedConfigListKey,
    oldValue: string,
    newValue: string,
  ) => {
    if (!oldValue || !newValue || oldValue === newValue) return;
    if (field === 'projectCategories') {
      setBookingState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.category === oldValue ? { ...p, category: newValue } : p,
        ),
      }));
    } else if (field === 'expenseCategories') {
      setAccountingState((prev) => ({
        ...prev,
        transactions: prev.transactions.map((t) =>
          t.category === oldValue || t.category.toLowerCase() === oldValue.toLowerCase()
            ? { ...t, category: newValue }
            : t,
        ),
        invoices: prev.invoices.map((inv) => ({
          ...inv,
          lines: inv.lines.map((l) =>
            l.category === oldValue || l.category.toLowerCase() === oldValue.toLowerCase()
              ? { ...l, category: newValue }
              : l,
          ),
        })),
      }));
      setBookingState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => ({
          ...p,
          expenses: p.expenses.map((ex) =>
            ex.category === oldValue || ex.category.toLowerCase() === oldValue.toLowerCase()
              ? { ...ex, category: newValue }
              : ex,
          ),
        })),
      }));
    } else if (field === 'usageTypes') {
      setUsageRights((prev) =>
        prev.map((c) =>
          c.channels.includes(oldValue)
            ? { ...c, channels: c.channels.map((ch) => (ch === oldValue ? newValue : ch)) }
            : c,
        ),
      );
    } else if (field === 'paymentTerms') {
      setContactsState((prev) => ({
        ...prev,
        clients: prev.clients.map((c) =>
          c.defaultPaymentTerms === oldValue ? { ...c, defaultPaymentTerms: newValue } : c,
        ),
      }));
      setAccountingState((prev) => ({
        ...prev,
        invoices: prev.invoices.map((inv) =>
          inv.paymentTerms === oldValue ? { ...inv, paymentTerms: newValue } : inv,
        ),
      }));
    } else if (field === 'exclusivitySectors') {
      setUsageRights((prev) =>
        prev.map((c) =>
          c.exclusivityCategory === oldValue ? { ...c, exclusivityCategory: newValue } : c,
        ),
      );
    }
  };

  const handleUpdatePermission = (userId: string, key: PermissionPolicyKey, level: PermissionLevel) => {
    commitManagementState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === userId ? { ...u, permissions: { ...u.permissions, [key]: level } } : u,
      ),
    }));
  };

  const handleToggleUserDepartment = (userId: string, deptId: string) => {
    commitManagementState((prev) => ({
      ...prev,
      users: prev.users.map((u) => {
        if (u.id !== userId) return u;
        const exists = u.departmentIds.includes(deptId);
        return {
          ...u,
          departmentIds: exists ? u.departmentIds.filter((x) => x !== deptId) : [...u.departmentIds, deptId],
        };
      }),
    }));
  };

  const handleUpsertUser = (user: AgencyUser, isNew: boolean) => {
    commitManagementState((prev) => {
      const currentRoles = prev.roles && prev.roles.length > 0 ? prev.roles : DEFAULT_ROLES;
      const role = currentRoles.find((r) => r.id === user.roleId) ?? currentRoles[0];
      const normalizedUser: AgencyUser = {
        ...user,
        role: role.name,
        roleId: role.id,
        status: user.status ?? 'active',
        permissions: syncLegacyPermissionsFromGranular(
          user.customPermissions ?? { moduleAccess: role.moduleAccess, actions: role.actions },
          Boolean(role.isAdmin),
        ),
      };
      return {
        ...prev,
        users: isNew
          ? [...prev.users, normalizedUser]
          : prev.users.map((u) => (u.id === normalizedUser.id ? normalizedUser : u)),
      };
    });
    setToast(isNew ? `Membro team aggiunto: ${user.name}` : `Profilo aggiornato: ${user.name}`);
  };

  const handleDeleteUser = (userId: string) => {
    let nextActiveId: string | undefined;
    commitManagementState((prev) => {
      const remaining = prev.users.filter((u) => u.id !== userId);
      if (remaining.length === 0) return prev;
      let activeId = prev.activeUserId;
      if (activeId === userId) {
        const nextUser =
          remaining.find((u) => u.status !== 'suspended') ?? remaining[0];
        activeId = nextUser.id;
        nextActiveId = activeId;
      }
      return {
        ...prev,
        users: remaining,
        activeUserId: activeId,
      };
    });
    if (nextActiveId) {
      const switched = managementState.users.find((u) => u.id === nextActiveId);
      if (switched) {
        const nextPerms = getEffectiveUserPermissions(switched, rolesList);
        if (!canUserAccessView(nextPerms, view)) {
          const fallback = getFirstAllowedRoute(nextPerms);
          setAppMode(fallback.appMode);
          setView(fallback.view);
        }
      }
    }
    setToast('Membro del team rimosso');
  };

  const handleToggleUserStatus = (userId: string) => {
    const target = managementState.users.find((u) => u.id === userId);
    if (!target) return;
    const nextStatus: 'active' | 'suspended' = target.status === 'suspended' ? 'active' : 'suspended';
    commitManagementState((prev) => {
      const nextUsers = prev.users.map((u) =>
        u.id === userId ? { ...u, status: nextStatus } : u,
      );
      let activeId = prev.activeUserId;
      if (nextStatus === 'suspended' && activeId === userId) {
        const nextActive =
          nextUsers.find((u) => u.id !== userId && u.status !== 'suspended') ?? nextUsers[0];
        activeId = nextActive.id;
      }
      return { ...prev, users: nextUsers, activeUserId: activeId };
    });
    setToast(
      nextStatus === 'suspended'
        ? `${target.name} sospeso`
        : `${target.name} riattivato`,
    );
  };

  const handleUpsertRole = (role: AgencyRoleDefinition, isNew: boolean) => {
    commitManagementState((prev) => {
      const currentRoles = prev.roles && prev.roles.length > 0 ? prev.roles : DEFAULT_ROLES;
      const nextRoles = isNew
        ? [...currentRoles, role]
        : currentRoles.map((r) => (r.id === role.id ? role : r));
      const nextUsers = prev.users.map((u) => {
        if (u.roleId !== role.id) return u;
        return {
          ...u,
          role: role.name,
          permissions: syncLegacyPermissionsFromGranular(
            u.customPermissions ?? { moduleAccess: role.moduleAccess, actions: role.actions },
            Boolean(role.isAdmin),
          ),
        };
      });
      return {
        ...prev,
        roles: nextRoles,
        users: nextUsers,
      };
    });
    setToast(isNew ? `Ruolo creato: ${role.name}` : `Permessi aggiornati per ${role.name}`);
  };

  const handleDeleteRole = (roleId: string) => {
    commitManagementState((prev) => {
      const currentRoles = prev.roles && prev.roles.length > 0 ? prev.roles : DEFAULT_ROLES;
      const target = currentRoles.find((r) => r.id === roleId);
      if (!target || target.isSystem) return prev;
      const fallbackRole = currentRoles.find((r) => r.id === 'role-booker') ?? currentRoles[0];
      const nextRoles = currentRoles.filter((r) => r.id !== roleId);
      const nextUsers = prev.users.map((u) => {
        if (u.roleId !== roleId) return u;
        return {
          ...u,
          roleId: fallbackRole.id,
          role: fallbackRole.name,
          permissions: syncLegacyPermissionsFromGranular(
            u.customPermissions ?? {
              moduleAccess: fallbackRole.moduleAccess,
              actions: fallbackRole.actions,
            },
            Boolean(fallbackRole.isAdmin),
          ),
        };
      });
      return {
        ...prev,
        roles: nextRoles,
        users: nextUsers,
      };
    });
    setToast('Ruolo personalizzato eliminato');
  };

  const commitAccountingState = (updater: (prev: AccountingState) => AccountingState) => {
    setAccountingState((prev) => {
      const next = updater(prev);
      saveAccountingState(next);
      return next;
    });
  };

  const handleAddTransaction = (tx: AccountingTransaction) => {
    const modelComm = managementState.modelGovernance[tx.modelId]?.commissionPct;
    const enriched =
      typeof modelComm === 'number' &&
      (tx.category === 'work_day' || tx.category === 'work_day_usages' || tx.category === 'buyout')
        ? {
            ...tx,
            ...computeTransactionAmounts(
              tx.amount,
              tx.category,
              modelComm,
              tx.clientAgencyFeePct ?? 0,
              tx.billable,
              tx.paidBy ?? 'agency',
            ),
          }
        : tx;
    commitAccountingState((prev) => ({
      ...prev,
      transactions: [enriched, ...prev.transactions],
    }));
  };

  const handleUpdateTransaction = (updated: AccountingTransaction) => {
    commitAccountingState((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) => (t.id === updated.id ? updated : t)),
    }));
    setToast(`Transazione "${updated.description}" aggiornata`);
  };

  const handleToggleBillable = (txId: string) => {
    commitAccountingState((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) => {
        if (t.id !== txId || t.invoiced) return t;
        if (!isExpenseClientBillable(t)) {
          return { ...t, billable: false };
        }
        return { ...t, billable: !t.billable };
      }),
    }));
  };

  const handleSetAllProjectBillable = (projectId: string) => {
    setBookingState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === projectId ? { ...p, markedBillable: true } : p,
      ),
    }));
    commitAccountingState((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) => {
        if (t.projectId !== projectId || t.invoiced) return t;
        if (!isExpenseClientBillable(t)) {
          return { ...t, billable: false };
        }
        return { ...t, billable: true };
      }),
    }));
    setToast('Progetto spostato in Billable — pronto nella coda To Bill di Accounting');
  };

  const handleDeleteTransaction = (txId: string) => {
    commitAccountingState((prev) => {
      const removedIds = new Set([`il-${txId}`, `il-fee-${txId}`, `il-exp-${txId}`]);
      const nextTransactions = prev.transactions.filter((t) => t.id !== txId);
      const nextInvoices = prev.invoices.map((inv) => {
        if (!inv.transactionIds.includes(txId)) return inv;
        const nextTxIds = inv.transactionIds.filter((id) => id !== txId);
        const nextLines = inv.lines.filter((l) => !removedIds.has(l.id));
        const subtotal = Math.round(nextLines.reduce((s, l) => s + l.amount, 0) * 100) / 100;
        const vatAmount = Math.round(subtotal * (inv.vatPct / 100) * 100) / 100;
        const total = Math.round((subtotal + vatAmount) * 100) / 100;
        return { ...inv, transactionIds: nextTxIds, lines: nextLines, subtotal, vatAmount, total };
      });
      return {
        ...prev,
        transactions: nextTransactions,
        invoices: nextInvoices,
      };
    });
    setToast('Transazione eliminata');
  };

  const handleToggleClientPaid = (txId: string) => {
    commitAccountingState((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) =>
        t.id === txId ? { ...t, clientPaid: !t.clientPaid } : t,
      ),
    }));
  };

  const handleCreateInvoice = (invoice: Invoice, txIds: string[]) => {
    if (!effectivePermissions.actions.confirmJobsAndInvoice) {
      setToast('Permesso negato: il tuo ruolo non può emettere fatture.');
      return;
    }
    const idSet = new Set(txIds);
    commitAccountingState((prev) => ({
      ...prev,
      invoices: [invoice, ...prev.invoices],
      transactions: prev.transactions.map((t) =>
        idSet.has(t.id) ? { ...t, invoiced: true, invoiceId: invoice.id, billable: true } : t,
      ),
    }));
  };

  const handleSaveClient = (client: ClientBrand, syncedContacts?: ContactPerson[]) => {
    setContactsState((prev) => {
      const exists = prev.clients.some((c) => c.id === client.id);
      const nextClients = exists
        ? prev.clients.map((c) => (c.id === client.id ? client : c))
        : [client, ...prev.clients];
      const nextContacts = syncedContacts
        ? [
            ...syncedContacts,
            ...prev.contacts.filter((ct) => ct.clientId !== client.id),
          ]
        : prev.contacts;
      return {
        ...prev,
        clients: nextClients,
        contacts: nextContacts,
      };
    });
  };

  const handleUpdateProjectPatch = (projectId: string, patch: Partial<BookingProject>) => {
    setBookingState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => (p.id === projectId ? { ...p, ...patch } : p)),
    }));
  };

  const handleConfirmInvoice = (invoiceId: string, invoiceNumber: string, issueDate: string) => {
    const target = accountingState.invoices.find((i) => i.id === invoiceId);
    if (target) {
      const check = isBillingClientValid({
        clientName: target.client,
        clients: contactsState.clients,
      });
      if (!check.valid) {
        setToast(check.reason || 'Fatturazione bloccata: anagrafica cliente incompleta nel CRM.');
        return;
      }
    }
    commitAccountingState((prev) => ({
      ...prev,
      invoices: prev.invoices.map((inv) =>
        inv.id === invoiceId
          ? {
              ...inv,
              status: 'issued',
              invoiceNumber: invoiceNumber.trim() || inv.invoiceNumber,
              issueDate,
              dueDate: computeDueDate(issueDate, inv.paymentTerms),
            }
          : inv,
      ),
    }));
    setToast(`Fattura ${invoiceNumber} confermata ed emessa`);
  };

  const handleToggleInvoicePaid = (invoiceId: string, paid: boolean, paidDate?: string) => {
    const todayIso = getTodayRealInvoiceIso();
    const existingTarget = accountingState.invoices.find((i) => i.id === invoiceId);
    commitAccountingState((prev) => {
      const target = prev.invoices.find((i) => i.id === invoiceId);
      const txIdSet = new Set(target?.transactionIds ?? []);
      return {
        ...prev,
        invoices: prev.invoices.map((inv) =>
          inv.id === invoiceId
            ? {
                ...inv,
                status: paid ? 'paid' : 'issued',
                paidDate: paid ? paidDate ?? todayIso : undefined,
              }
            : inv,
        ),
        transactions: prev.transactions.map((t) =>
          txIdSet.has(t.id) ? { ...t, clientPaid: paid } : t,
        ),
      };
    });
    if (paid) {
      setToast('Fattura segnata come Pagata — saldi modelle aggiornati');
    } else {
      const isNowOverdue = existingTarget ? existingTarget.dueDate < todayIso : false;
      setToast(
        isNowOverdue
          ? `Pagamento annullato — fattura spostata in Scadute (alert Dashboard riattivato)`
          : `Pagamento annullato — fattura spostata in Emesse`,
      );
    }
  };

  const handleUpdateInvoice = (updated: Invoice) => {
    const txIdSet = new Set(updated.transactionIds);
    const isPaid = updated.status === 'paid';
    commitAccountingState((prev) => ({
      ...prev,
      invoices: prev.invoices.map((inv) => (inv.id === updated.id ? updated : inv)),
      transactions: prev.transactions.map((t) =>
        txIdSet.has(t.id) || t.invoiceId === updated.id ? { ...t, clientPaid: isPaid } : t,
      ),
    }));
    setToast(`Fattura ${updated.invoiceNumber} aggiornata`);
  };

  const handleDeleteInvoice = (invoiceId: string) => {
    commitAccountingState((prev) => {
      const target = prev.invoices.find((i) => i.id === invoiceId);
      const txIdSet = new Set(target?.transactionIds ?? []);
      return {
        ...prev,
        invoices: prev.invoices.filter((inv) => inv.id !== invoiceId),
        transactions: prev.transactions.map((t) =>
          txIdSet.has(t.id) || t.invoiceId === invoiceId
            ? { ...t, invoiced: false, invoiceId: undefined, clientPaid: false }
            : t,
        ),
      };
    });
    if (dashReminderInvoiceId === invoiceId) setDashReminderInvoiceId(null);
    setToast('Fattura eliminata — voci rimesse in "To Bill"');
  };

  const handleCreateModelPayment = (payment: ModelPayment) => {
    const txIdSet = new Set(payment.transactionIds);
    commitAccountingState((prev) => ({
      ...prev,
      modelPayments: [payment, ...prev.modelPayments],
      transactions: prev.transactions.map((t) =>
        txIdSet.has(t.id) ? { ...t, modelPaid: true, modelPaymentId: payment.id } : t,
      ),
    }));
  };

  const handleUpdateModelPayment = (updated: ModelPayment) => {
    commitAccountingState((prev) => ({
      ...prev,
      modelPayments: prev.modelPayments.map((p) => (p.id === updated.id ? updated : p)),
    }));
    setToast(`Pagamento "${updated.reference}" aggiornato`);
  };

  const handleDeleteModelPayment = (paymentId: string) => {
    commitAccountingState((prev) => {
      const target = prev.modelPayments.find((p) => p.id === paymentId);
      const txIdSet = new Set(target?.transactionIds ?? []);
      return {
        ...prev,
        modelPayments: prev.modelPayments.filter((p) => p.id !== paymentId),
        transactions: prev.transactions.map((t) =>
          txIdSet.has(t.id) || t.modelPaymentId === paymentId
            ? { ...t, modelPaid: false, modelPaymentId: undefined }
            : t,
        ),
      };
    });
    setToast('Pagamento modella eliminato — transazioni rimesse in saldo');
  };

  const handleUpdateRightsContract = (updated: UsageRightsContract) => {
    setUsageRights((prev) => {
      const next = prev.map((c) => (c.id === updated.id ? updated : c));
      saveUsageRights(next);
      return next;
    });
    setEditingRightsContract(null);
    setToast(`Diritti d'uso "${updated.campaignTitle}" aggiornati`);
  };

  const handleVote = async (modelId: string, verdict: Verdict, note: string) => {
    if (!openPkg) return;
    await upsertVote(openPkg.id, modelId, verdict, note);
    const v = await fetchVotes(openPkg.id);
    setVotes((prev) => ({ ...prev, [openPkg.id]: v }));
  };

  const clearBrowserContext = () => {
    setActiveSetId(null);
    setActiveSmartList(null);
    setAiSummary(null);
  };

  const resetAllFilters = () => {
    setFilters(buildDefaultFilters(measurementBounds));
    clearBrowserContext();
  };

  if (callSheetPortal) {
    return (
      <>
        <PublicCallSheetView
          eventId={callSheetPortal.eventId}
          modelId={callSheetPortal.modelId}
          events={bookingState.events}
          projects={bookingState.projects}
          models={models}
          settings={settings}
          showExitButton={Boolean(sessionUserId)}
          onConfirmationUpdated={() => setBookingState(loadBookingState())}
          onExit={() => {
            setCallSheetPortal(null);
            try {
              window.history.replaceState(
                null,
                '',
                `${window.location.pathname}${window.location.search}`,
              );
            } catch {
              // Ignore restricted iframe history errors
            }
          }}
          onToast={setToast}
        />
        {toast && (
          <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[110] px-4 py-2.5 bg-[#111111] text-white text-[13px] font-medium rounded-xl shadow-2xl">
            {toast}
          </div>
        )}
      </>
    );
  }

  if (clientPortal) {
    const portalPkg = curatedPackages.find((p) => p.id === clientPortal.pkgId);
    if (portalPkg) {
      return (
        <>
          <ClientPortalView
            pkg={portalPkg}
            models={models}
            settings={settings}
            bookingEvents={bookingState.events}
            initialRecipientId={clientPortal.recipientId}
            initialModelId={clientPortal.modelId ?? null}
            onSelectModelUrl={(modelId) => {
              setClientPortal((prev) => (prev ? { ...prev, modelId } : null));
              try {
                const nextHash = modelId
                  ? `#/package/${encodeURIComponent(portalPkg.id)}/model/${encodeURIComponent(modelId)}`
                  : `#/package/${encodeURIComponent(portalPkg.id)}`;
                window.history.replaceState(
                  null,
                  '',
                  `${window.location.pathname}${window.location.search}${nextHash}`,
                );
              } catch {
                // Ignore restricted iframe history errors
              }
            }}
            onBack={() => {
              setClientPortal(null);
              try {
                window.history.replaceState(
                  null,
                  '',
                  `${window.location.pathname}${window.location.search}`,
                );
              } catch {
                // Ignore restricted iframe history errors
              }
            }}
            onTrackView={(recId, modelId, tab) =>
              handleTrackPortalView(portalPkg.id, recId, modelId, tab)
            }
            onSubmitFeedback={(recId, modelId, state, comment) =>
              handleClientFeedback(portalPkg.id, recId, modelId, state, comment)
            }
            onSubmitClientRequest={handleAddClientRequest}
            onToast={setToast}
          />
          {toast && (
            <div className="fixed top-20 right-6 z-[110] px-4 py-3 bg-[#111111] text-white text-[13px] font-medium rounded-xl shadow-2xl flex items-center gap-2">
              <Plus className="w-3.5 h-3.5 text-white/60" /> {toast}
            </div>
          )}
        </>
      );
    }
  }

  if (openPkg) {
    return (
      <CastingView
        pkg={openPkg}
        models={models}
        settings={settings}
        votes={votes[openPkg.id] ?? []}
        onVote={handleVote}
        onBack={() => setOpenPkg(null)}
      />
    );
  }

  if (ownerConsoleOpen) {
    return (
      <>
        <PlatformOwnerConsole
          agencies={platformAgencies}
          ownerAccount={platformOwner}
          onClaimOwner={handleClaimPlatformOwner}
          onUpsertAgency={handleUpsertPlatformAgency}
          onDeleteAgency={handleDeletePlatformAgency}
          onOpenInviteLink={(code) => {
            setOwnerConsoleOpen(false);
            setInviteRouteCode(code);
          }}
          onClose={() => setOwnerConsoleOpen(false)}
          onToast={setToast}
        />
        {toast && (
          <div className="fixed top-6 right-6 z-[110] px-4 py-3 bg-[#111111] text-white text-[13px] font-medium rounded-xl shadow-2xl flex items-center gap-2">
            <Plus className="w-3.5 h-3.5 text-white/60" /> {toast}
          </div>
        )}
      </>
    );
  }

  if (!sessionUser || inviteRouteCode || activeAgencySuspended) {
    return (
      <>
        <AuthScreen
          settings={settings}
          users={managementState.users}
          roles={rolesList}
          agencies={platformAgencies}
          activeAgencySuspended={activeAgencySuspended && !inviteRouteCode}
          initialTab={inviteRouteCode ? 'invite' : 'login'}
          initialInviteCode={inviteRouteCode ?? ''}
          onLoginSuccess={handleLoginSuccess}
          onActivateAgency={handleActivateAgency}
          onActivateInvite={handleActivateInvite}
          onOpenOwnerConsole={() => setOwnerConsoleOpen(true)}
          onToast={setToast}
        />
        {toast && (
          <div className="fixed top-6 right-6 z-[110] px-4 py-3 bg-[#111111] text-white text-[13px] font-medium rounded-xl shadow-2xl flex items-center gap-2">
            <Plus className="w-3.5 h-3.5 text-white/60" /> {toast}
          </div>
        )}
      </>
    );
  }

  const commonTopbarProps = {
    settings,
    activeView: view,
    onNavigate: handleNavigate,
    appMode,
    onSwitchMode: handleSwitchMode,
    onOpenManagementTab: handleOpenManagementTab,
    onOpenCompliance: handleOpenCompliance,
    users: managementState.users,
    activeUserId: activeUser?.id ?? managementState.activeUserId,
    sessionUserId: sessionUser.id,
    isRealAdmin,
    onSelectSimulatedUser: handleSelectSimulatedUser,
    onOpenProfile: () => setProfileOpen(true),
    onLogout: handleLogout,
    effectivePermissions,
    conflictCount,
    overdueCount,
    complianceCount,
    clientRequestsCount: pendingClientRequestsCount,
    onOpenClientRequests: () => setRequestsInboxOpen(true),
    onOpenCommandBar: () => setCommandBarOpen(true),
    onOpenMobileMenu: () => setMobileMenuOpen(true),
  };

  return (
    <div className="flex h-screen bg-[#F8F8F7] overflow-hidden overflow-x-hidden">
      <div className="hidden md:flex shrink-0">
        <Sidebar
          view={view === 'booking' && bookingSection === 'projects' ? 'projects' : view}
          onNavigate={handleNavigate}
          onOpenAi={() => setAiOpen(true)}
          settings={settings}
          appMode={appMode}
          accountingTab={accountingTab}
          onAccountingTab={setAccountingTab}
          managementTab={managementTab}
          onManagementTab={setManagementTab}
          effectivePermissions={effectivePermissions}
        />
      </div>

      <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-x-hidden">
        {view === 'dashboard' && (
          <>
            <Topbar
              {...commonTopbarProps}
              query={filters.query}
              onQuery={(q) => {
                setFilters({ ...filters, query: q });
                if (q.trim()) setView('browser');
              }}
              placeholder={tr('Cerca modelle, clienti o usa ⌘K per comandi AI…', 'Search models, clients or press ⌘K for AI commands…')}
            />
            <DashboardView
              metrics={dashboardMetrics}
              userName={activeUser?.name ?? CURRENT_USER}
              agencyName={settings.name}
              expiringRights={expiringRights}
              onProposeRenewal={setRenewalContract}
              onDismissRightsAlert={handleDismissRightsAlert}
              onEditRightsContract={setEditingRightsContract}
              onDeleteRightsContract={handleDeleteRightsContract}
              onOpenCommandBar={() => setCommandBarOpen(true)}
              onOpenClientRequests={() => setRequestsInboxOpen(true)}
              onConfirmOptionEvent={handleConfirmOptionEvent}
              onOpenConflictResolver={() => setDashConflictsOpen(true)}
              onOpenCompliance={handleOpenCompliance}
              onSendInvoiceReminder={(inv) => {
                setPreviewInvoiceOpenReminder(true);
                setDashReminderInvoiceId(inv.id);
              }}
              onOpenCallSheet={(item) => setDashCallSheet(item)}
              onOpenModel={setOpenModel}
              onOpenBooking={() => {
                resetDetailOverlays();
                setAppMode('booking');
                setBookingSection('calendar');
                setView('booking');
              }}
              onOpenProject={(projectId) => {
                resetDetailOverlays();
                setAppMode('booking');
                setBookingSection('projects');
                setView('booking');
                setBookingFocus({ seq: Date.now(), projectId });
              }}
              onMoveProjectToBillable={handleSetAllProjectBillable}
              onOpenPackages={() => {
                resetDetailOverlays();
                setAppMode('booking');
                setView('packages');
              }}
              onOpenAccounting={() => {
                resetDetailOverlays();
                setAppMode('accounting');
                setAccountingTab('invoices');
                setView('accounting');
              }}
              onOpenAiPackageBuilder={() => setAiPackageBrief('')}
              agencyTodos={getTodosForScope(todosState, { kind: 'agency' })}
              onToggleAgencyTodo={(todoId) => handleToggleTodo({ kind: 'agency' }, todoId)}
              onAddAgencyTodo={(task) => handleAddTodo({ kind: 'agency' }, task)}
              onDeleteAgencyTodo={(todoId) => handleDeleteTodo({ kind: 'agency' }, todoId)}
              onUpdateAgencyTodo={(todoId, patch) => handleUpdateTodo({ kind: 'agency' }, todoId, patch)}
            />
          </>
        )}

        {view === 'browser' && (
          <>
            <Topbar
              {...commonTopbarProps}
              query={filters.query}
              onQuery={(q) => {
                setFilters({ ...filters, query: q });
                clearBrowserContext();
              }}
              placeholder={tr('Cerca per nome, tag, booker, città o descrizione…', 'Search by name, tag, booker, city or description…')}
              searchAction={
                <button
                  onClick={() => setLookalikeOpen(true)}
                  title="AI Lookalike — Cerca per Foto/Mood"
                  className="flex items-center gap-1.5 px-2.5 py-1.5 text-[11.5px] font-semibold text-white bg-[#111111] rounded-lg hover:bg-[#2A2A2A] transition-colors whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>AI Lookalike</span>
                </button>
              }
            />
            <div className="flex flex-1 overflow-hidden">
              <FilterSidebar
                open={sidebarOpen}
                onClose={() => setSidebarOpen(false)}
                filters={filters}
                onChange={setFilters}
                onResetAll={resetAllFilters}
                resultCount={lookalikeSorted.length}
                savedSearches={savedSearches}
                onSaveSearch={saveSearch}
                onDeleteSavedSearch={deleteSavedSearch}
                sets={sets}
                activeSetId={activeSetId}
                activeSmartList={activeSmartList}
                onOpenSet={(id) => {
                  setActiveSetId(activeSetId === id ? null : id);
                  setActiveSmartList(null);
                }}
                onAddSet={addSet}
                onDeleteSet={deleteSet}
                onOpenSmartList={(id) => {
                  setActiveSmartList(activeSmartList === id ? null : id);
                  setActiveSetId(null);
                }}
                smartListCounts={smartListCounts}
                bounds={measurementBounds}
              />

              <main className="flex-1 overflow-y-auto px-3 sm:px-6 py-4 sm:py-5 pb-24 md:pb-5">
                <div className="max-w-[1400px] mx-auto">
                  <div className="flex flex-wrap items-center gap-2 sm:gap-3 mb-4 sm:mb-5">
                    <button
                      onClick={() => setSidebarOpen(!sidebarOpen)}
                      className="flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-[12.5px] font-medium text-[#111111] bg-white border border-[#E5E5E5] rounded-lg hover:bg-[#F8F8F7] transition-colors"
                    >
                      <LayoutGrid className="w-4 h-4" />
                      <span className="hidden md:inline">Filtri</span>
                      <span className="md:hidden">
                        Filters &amp; Saved ({savedSearches.length + sets.length})
                      </span>
                    </button>

                    <button
                      onClick={() => setLookalikeOpen(true)}
                      className="md:hidden flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-[12px] font-semibold text-[#111111] bg-white border border-[#E5E5E5] rounded-lg"
                    >
                      <Sparkles className="w-3.5 h-3.5" /> Lookalike
                    </button>

                    {effectivePermissions.actions.editModels && (
                      <>
                        <button
                          onClick={() => setFullEditor({ mode: 'create', tab: 'anagrafica' })}
                          className="flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-[12.5px] font-semibold text-white bg-[#111111] rounded-lg hover:bg-[#2A2A2A] transition-colors"
                        >
                          <Plus className="w-4 h-4" /> <span className="hidden sm:inline">Add New Model</span><span className="sm:hidden">New</span>
                        </button>
                        <button
                          onClick={() => setImportUrlOpen(true)}
                          className="flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-[12.5px] font-semibold text-[#111111] bg-white border border-[#E5E5E5] rounded-lg hover:border-[#111111] hover:bg-[#F8F8F7] transition-colors whitespace-nowrap"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">{tr('Importa da URL Sito', 'Import from URL')}</span>
                          <span className="sm:hidden">URL</span>
                        </button>
                      </>
                    )}
                    {effectivePermissions.moduleAccess.models === 'assigned' && (
                      <span className="inline-flex items-center px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[11.5px] font-medium">
                        Vista limitata alle modelle assegnate a {activeUser?.name}
                      </span>
                    )}

                    {aiSummary && (
                      <button
                        onClick={() => {
                          setAiSummary(null);
                          setAiModelIdsFilter(null);
                          setFilters({ ...buildDefaultFilters(measurementBounds), query: '' });
                        }}
                        className="flex items-center gap-1.5 px-3 py-2 text-[12px] font-medium text-sky-800 bg-sky-50 border border-sky-200 rounded-lg hover:bg-sky-100 transition-colors"
                      >
                        <X className="w-3.5 h-3.5" /> {aiSummary}
                      </button>
                    )}

                    <div className="ml-auto flex items-center gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#8A8A8A]">
                        {lookalikeSorted.length} {lookalikeSorted.length === 1 ? 'model' : 'models'} found
                      </span>
                      <div className="flex rounded-lg border border-[#E5E5E5] bg-white overflow-hidden">
                        {([
                          ['cards', <LayoutGrid key="c" className="w-3.5 h-3.5" />],
                          ['list', <ListIcon key="l" className="w-3.5 h-3.5" />],
                        ] as [typeof browserView, React.ReactNode][]).map(([v, icon]) => (
                          <button
                            key={v}
                            onClick={() => setBrowserView(v)}
                            className={`px-2.5 py-1.5 transition-colors ${
                              browserView === v ? 'bg-[#111111] text-white' : 'text-[#6B6B6B] hover:bg-[#F8F8F7]'
                            }`}
                            aria-label={v === 'cards' ? 'Cards View' : 'List View'}
                          >
                            {icon}
                          </button>
                        ))}
                      </div>
                      <button
                        onClick={() => {
                          setSelectionMode(!selectionMode);
                          if (selectionMode) setSelectedIds([]);
                        }}
                        className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border text-[12px] font-medium transition-colors ${
                          selectionMode ? 'bg-[#111111] text-white border-[#111111]' : 'bg-white text-[#6B6B6B] border-[#E5E5E5] hover:border-[#B0B0B0]'
                        }`}
                      >
                        {selectionMode ? <CheckSquare className="w-3.5 h-3.5" /> : <Square className="w-3.5 h-3.5" />}
                        Multiple Selection
                      </button>
                    </div>
                  </div>

                  {/* Quick Switcher: Board & Department */}
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mb-4 pb-3 border-b border-[#EFEFED]">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#8A8A8A] mr-1">
                        Board
                      </span>
                      <button
                        type="button"
                        onClick={() => setFilters((prev) => ({ ...prev, divisions: [] }))}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                          filters.divisions.length === 0
                            ? 'bg-[#111111] text-white border-[#111111]'
                            : 'bg-white text-[#6B6B6B] border-[#E5E5E5] hover:border-[#111111] hover:text-[#111111]'
                        }`}
                      >
                        All
                      </button>
                      {BOARDS.map((b) => {
                        const active = filters.divisions.length === 1 && filters.divisions[0] === b;
                        return (
                          <button
                            key={b}
                            type="button"
                            onClick={() =>
                              setFilters((prev) => ({
                                ...prev,
                                divisions: active ? [] : [b],
                              }))
                            }
                            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                              active
                                ? 'bg-[#111111] text-white border-[#111111]'
                                : 'bg-white text-[#6B6B6B] border-[#E5E5E5] hover:border-[#111111] hover:text-[#111111]'
                            }`}
                          >
                            {b}
                          </button>
                        );
                      })}
                    </div>

                    <div className="hidden sm:block w-px h-4 bg-[#E5E5E5]" />

                    <div className="flex items-center flex-wrap gap-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#8A8A8A] mr-1">
                        Department
                      </span>
                      <button
                        type="button"
                        onClick={() => setFilters((prev) => ({ ...prev, departments: [] }))}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                          (filters.departments?.length ?? 0) === 0
                            ? 'bg-[#111111] text-white border-[#111111]'
                            : 'bg-white text-[#6B6B6B] border-[#E5E5E5] hover:border-[#111111] hover:text-[#111111]'
                        }`}
                      >
                        All
                      </button>
                      {ROSTER_DEPARTMENTS.map((dept) => {
                        const selectedDepts = filters.departments ?? [];
                        const active = selectedDepts.length === 1 && selectedDepts[0] === dept;
                        return (
                          <button
                            key={dept}
                            type="button"
                            onClick={() =>
                              setFilters((prev) => ({
                                ...prev,
                                departments: active ? [] : [dept],
                              }))
                            }
                            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                              active
                                ? 'bg-[#111111] text-white border-[#111111]'
                                : 'bg-white text-[#6B6B6B] border-[#E5E5E5] hover:border-[#111111] hover:text-[#111111]'
                            }`}
                          >
                            {dept}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {lookalike && (
                    <div className="mb-4 flex flex-wrap items-center gap-3 px-4 py-3 rounded-xl bg-white border border-[#111111]/15 shadow-sm text-[12px]">
                      {lookalike.previewImage ? (
                        <img
                          src={lookalike.previewImage}
                          alt="Riferimento Lookalike"
                          className="w-10 h-13 rounded-lg object-cover shrink-0 border border-[#E5E5E5]"
                        />
                      ) : (
                        <span className="w-10 h-10 rounded-lg bg-[#111111] text-white flex items-center justify-center shrink-0">
                          <Sparkles className="w-4 h-4" />
                        </span>
                      )}
                      <div className="min-w-[200px] flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold text-[#111111] whitespace-normal break-words leading-snug">
                            AI Visual Lookalike · {lookalike.analysis.title}
                          </p>
                          {lookalike.analysis.source === 'gemini' || lookalike.rankingSource === 'gemini' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-semibold bg-[#111111] text-white">
                              <Sparkles className="w-2.5 h-2.5 text-amber-300" />
                              Gemini Vision
                              {lookalike.visionModelsAnalyzed > 0 ? ` (${lookalike.visionModelsAnalyzed} foto)` : ''}
                            </span>
                          ) : lookalike.analysis.source === 'offline' ? (
                            <span className="px-2 py-0.5 rounded-full text-[9.5px] font-semibold bg-amber-50 border border-amber-200 text-amber-800">
                              Fallback Offline
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[9.5px] font-semibold bg-[#F8F8F7] border border-[#E5E5E5] text-[#6B6B6B]">
                              Preset Editoriale
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {lookalike.analysis.editableTraits
                            .filter((t) => t.enabled)
                            .slice(0, 5)
                            .map((t) => (
                              <span
                                key={t.id}
                                className="px-2 py-0.5 rounded-md bg-[#F8F8F7] border border-[#E5E5E5] text-[10px] text-[#4A4A4A]"
                              >
                                <span className="text-[#8A8A8A]">{t.label}:</span> {t.value}
                              </span>
                            ))}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {lookalikeSorted.length > 0 && (
                          <>
                            <button
                              onClick={() => {
                                const topIds = lookalikeSorted.slice(0, 3).map((m) => m.id);
                                setSelectedIds(topIds);
                                setCreateOpen(true);
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#111111] text-white text-[11px] font-semibold hover:bg-[#2A2A2A] transition-colors whitespace-nowrap"
                            >
                              <Plus className="w-3.5 h-3.5" /> Package Top {Math.min(3, lookalikeSorted.length)}
                            </button>
                            <button
                              onClick={() => {
                                const topIds = lookalikeSorted.slice(0, 3).map((m) => m.id);
                                const targetSet = sets.find((s) => s.id === activeSetId) ?? sets[0];
                                if (!targetSet) return;
                                setSets((prev) =>
                                  prev.map((s) =>
                                    s.id === targetSet.id
                                      ? { ...s, modelIds: Array.from(new Set([...s.modelIds, ...topIds])) }
                                      : s,
                                  ),
                                );
                                setToast(`Top ${topIds.length} match aggiunte a "${targetSet.name}"`);
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11px] font-semibold text-[#111111] hover:bg-[#F8F8F7] transition-colors whitespace-nowrap"
                            >
                              <Bookmark className="w-3 h-3" /> Top {Math.min(3, lookalikeSorted.length)} in Lista
                            </button>
                          </>
                        )}
                        <button
                          onClick={() => setLookalikeOpen(true)}
                          className="px-3 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11px] font-semibold text-[#111111] hover:bg-[#F8F8F7] transition-colors whitespace-nowrap"
                        >
                          Modifica tratti
                        </button>
                        <button
                          onClick={exitLookalike}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5E5E5] text-[11px] font-semibold text-[#6B6B6B] hover:text-[#111111] hover:bg-[#F8F8F7] transition-colors whitespace-nowrap"
                        >
                          <X className="w-3.5 h-3.5" /> Esci
                        </button>
                      </div>
                    </div>
                  )}

                  {(activeSetId || activeSmartList) && (
                    <div className="mb-4 flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white border border-[#E5E5E5] text-[12px]">
                      <Bookmark className="w-3.5 h-3.5 text-[#8A8A8A]" />
                      <span className="font-medium text-[#111111]">
                        {activeSetId
                          ? sets.find((s) => s.id === activeSetId)?.name
                          : activeSmartList === 'today'
                            ? 'Models Working Today'
                            : activeSmartList === 'intown'
                              ? 'In Town'
                              : 'My Models'}
                      </span>
                      <button
                        onClick={clearBrowserContext}
                        className="ml-auto text-[11px] text-[#8A8A8A] hover:text-[#111111] underline"
                      >
                        torna al roster completo
                      </button>
                    </div>
                  )}

                  {selectionMode && lookalikeSorted.length > 0 && (
                    <div className="mb-4 flex items-center gap-2">
                      <button
                        onClick={() => setSelectedIds(lookalikeSorted.map((m) => m.id))}
                        className="px-3 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11.5px] font-medium text-[#111111] hover:bg-[#F8F8F7] transition-colors"
                      >
                        Select All
                      </button>
                      <button
                        onClick={() => setSelectedIds([])}
                        className="px-3 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11.5px] font-medium text-[#111111] hover:bg-[#F8F8F7] transition-colors"
                      >
                        Clear Selection
                      </button>
                      <span className="ml-2 text-[11.5px] text-[#8A8A8A]">
                        {selectedIds.length} selezionat{selectedIds.length === 1 ? 'a' : 'e'}
                      </span>
                    </div>
                  )}

                  {loading ? (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                      {Array.from({ length: 8 }).map((_, i) => (
                        <div key={i} className="rounded-xl border border-[#E5E5E5] bg-white overflow-hidden animate-pulse">
                          <div className="aspect-[3/4] bg-[#F0F0EF]" />
                          <div className="p-3 space-y-2">
                            <div className="h-3 bg-[#F0F0EF] rounded w-2/3" />
                            <div className="h-2.5 bg-[#F0F0EF] rounded w-1/2" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : error ? (
                    <div className="py-20 text-center">
                      <p className="text-[14px] font-medium text-[#111111]">{error}</p>
                      <p className="text-[13px] text-[#8A8A8A] mt-1">Ricarica la pagina per riprovare.</p>
                    </div>
                  ) : lookalikeSorted.length === 0 ? (
                    <div className="py-20 text-center">
                      <p className="text-[14px] font-medium text-[#111111]">
                        {models.length === 0
                          ? 'Il roster è vuoto. Aggiungi la tua prima modella.'
                          : 'Nessuna modella corrisponde ai filtri.'}
                      </p>
                      <div className="mt-4 flex items-center justify-center gap-3">
                        {models.length > 0 && (
                          <button
                            onClick={resetAllFilters}
                            className="px-4 py-2 rounded-lg border border-[#E5E5E5] bg-white text-[13px] text-[#6B6B6B] hover:text-[#111111]"
                          >
                            Azzera filtri
                          </button>
                        )}
                        <button
                          onClick={() => setFullEditor({ mode: 'create', tab: 'anagrafica' })}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111111] text-white text-[13px] font-semibold hover:bg-[#2A2A2A]"
                        >
                          <Plus className="w-4 h-4" /> Add New Model
                        </button>
                        {effectivePermissions.actions.editModels && (
                          <button
                            onClick={() => setImportUrlOpen(true)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#E5E5E5] bg-white text-[#111111] text-[13px] font-semibold hover:border-[#111111]"
                          >
                            <Sparkles className="w-4 h-4" /> {tr('Importa da URL Sito', 'Import from URL')}
                          </button>
                        )}
                      </div>
                    </div>
                  ) : browserView === 'cards' ? (
                    <div className="grid gap-3 sm:gap-4 grid-cols-1 min-[390px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 pb-24 md:pb-20">
                      {lookalikeSorted.map((m) => {
                        const activeExcl = getActiveExclusivitiesForModel(m.id, usageRights)[0];
                        return (
                          <ModelCard
                            key={m.id}
                            model={m}
                            selected={selectedIds.includes(m.id)}
                            selectionMode={selectionMode}
                            lookalike={lookalikeFor(m.id)}
                            sets={sets}
                            exclusivityBadge={
                              activeExcl
                                ? {
                                    category: activeExcl.exclusivityCategory ?? 'Esclusiva',
                                    client: activeExcl.client,
                                    expiresLabel: formatItalianShortDate(activeExcl.expirationDate),
                                  }
                                : null
                            }
                            onToggleInSet={(setId) => toggleModelInSet(m.id, setId)}
                            onQuickAddToPackage={
                              lookalike
                                ? (target) => {
                                    setSelectedIds((prev) =>
                                      prev.includes(target.id) ? prev : [...prev, target.id],
                                    );
                                    setCreateOpen(true);
                                  }
                                : undefined
                            }
                            onToggle={() => toggleSelect(m.id)}
                            onOpen={() => setOpenModel(m)}
                          />
                        );
                      })}
                    </div>
                  ) : (
                    <div className="pb-20">
                      <ModelList
                        models={lookalikeSorted}
                        selectedIds={selectedIds}
                        selectionMode={selectionMode}
                        sets={sets}
                        lookalikeFor={lookalikeFor}
                        onToggleInSet={toggleModelInSet}
                        onQuickAddToPackage={
                          lookalike
                            ? (target) => {
                                setSelectedIds((prev) =>
                                  prev.includes(target.id) ? prev : [...prev, target.id],
                                );
                                setCreateOpen(true);
                              }
                            : undefined
                        }
                        onToggle={toggleSelect}
                        onOpen={setOpenModel}
                      />
                    </div>
                  )}
                </div>
              </main>
            </div>
          </>
        )}

        {view === 'packages' && (
          <>
            <Topbar
              {...commonTopbarProps}
              query={filters.query}
              onQuery={(q) => setFilters({ ...filters, query: q })}
              placeholder={tr('Cerca package per titolo, cliente o booker…', 'Search packages by title, client or booker…')}
            />
            <main className="flex-1 overflow-hidden">
              <PackagesModule
                packages={curatedPackages}
                models={models}
                sets={sets}
                savedSearches={savedSearches}
                onSaveSearch={(name, f) => {
                  setSavedSearches((prev) => [...prev, { id: `ss${Date.now()}`, name, filters: { ...f } }]);
                  setToast(`Ricerca "${name}" salvata`);
                }}
                onDeleteSavedSearch={deleteSavedSearch}
                onAddSet={(name) => {
                  const id = `set${Date.now()}`;
                  setSets((prev) => [...prev, { id, name, modelIds: [] }]);
                  setToast(`Set "${name}" creato`);
                }}
                onDeleteSet={deleteSet}
                projects={bookingState.projects}
                bookingEvents={bookingState.events}
                clients={contactsState.clients}
                contacts={contactsState.contacts}
                settings={settings}
                searchQuery={filters.query}
                activePackageId={activePackageId}
                onSelectPackage={setActivePackageId}
                onCreatePackage={createCuratedPackage}
                onUpdatePackage={updateCuratedPackage}
                onDeletePackage={deleteCuratedPackage}
                onOpenClientPortal={openClientPortal}
                usageRights={usageRights}
                onToast={setToast}
              />
            </main>
          </>
        )}

        {view === 'booking' && (
          <>
            <Topbar
              {...commonTopbarProps}
              query={filters.query}
              onQuery={(q) => setFilters({ ...filters, query: q })}
              placeholder={tr('Cerca progetti o modelle…', 'Search projects or models…')}
            />
            <main className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <BookingModule
                models={models}
                settings={settings}
                sets={sets}
                savedSearches={savedSearches}
                packages={packages}
                curatedPackages={curatedPackages}
                onCreateCuratedPackage={createProjectCuratedPackage}
                onUpdateCuratedPackage={updateCuratedPackage}
                onDeleteCuratedPackage={deleteCuratedPackage}
                onOpenClientPortal={openClientPortal}
                onOpenPackageEditor={(pkgId) => {
                  setActivePackageId(pkgId);
                  setView('packages');
                }}
                bookingState={bookingState}
                onUpdateBookingState={(updater) => setBookingState((prev) => updater(prev))}
                onCreatePackageFromModels={async (title, note, modelIds) => {
                  const pkg = await createPackage({ title, clientNote: note, modelIds });
                  if (pkg) {
                    setPackages((p) => [pkg, ...p]);
                  }
                  const now = new Date().toISOString();
                  const modelMap = new Map(models.map((m) => [m.id, m]));
                  const linkedProject = bookingState.projects.find((pr) =>
                    title.toLowerCase().includes(pr.client.toLowerCase()),
                  );
                  const curated: CuratedPackage = {
                    id: `pkg-${Date.now()}`,
                    title,
                    client: linkedProject?.client || title.split('—')[0]?.trim() || 'Cliente',
                    projectId: linkedProject?.id,
                    status: 'draft',
                    expiresAt: '2027-01-20',
                    booker: CURRENT_USER,
                    emailSubject: `${settings.logoText} — ${title}`,
                    emailBody: note || `Gentile Cliente,\n\ndi seguito la selezione curata per il vostro progetto.`,
                    items: modelIds.map((id) => {
                      const m = modelMap.get(id);
                      return {
                        modelId: id,
                        role: 'MODELS',
                        books: { portfolio: true, digitals: true, video: Boolean(m?.videoUrl) },
                        selectedPhotos: m ? m.photos.slice(0, 4) : [],
                        note: '',
                      };
                    }),
                    recipients: [],
                    feedbacks: [],
                    createdAt: now,
                    updatedAt: now,
                  };
                  setCuratedPackages((prev) => [curated, ...prev]);
                  setToast('Smart Package creato dal progetto e aggiunto al modulo Packages');
                }}
                onOpenCasting={openCasting}
                onToast={setToast}
                onOpenModel={setOpenModel}
                searchQuery={filters.query}
                accountingTransactions={accountingState.transactions}
                onAddAccountingTx={(tx) => {
                  handleAddTransaction(tx);
                  setToast(`Transazione "${tx.description}" aggiunta al progetto`);
                }}
                onUpdateAccountingTx={handleUpdateTransaction}
                onToggleTxBillable={handleToggleBillable}
                onSetAllProjectBillable={handleSetAllProjectBillable}
                onDeleteAccountingTx={effectivePermissions.actions.deleteRecords ? handleDeleteTransaction : undefined}
                onOpenAccounting={() => {
                  setAppMode('accounting');
                  setAccountingTab('billing');
                  setView('accounting');
                }}
                clientRequestsCount={pendingClientRequestsCount}
                onOpenClientRequests={() => setRequestsInboxOpen(true)}
                usageRights={usageRights}
                onConfirmJobWithRights={openRightsModalForEvent}
                clients={contactsState.clients}
                contacts={contactsState.contacts}
                bookerNames={bookerNames}
                modelCommissionsById={modelCommissionsById}
                onCreateProjectWithRights={({ project, event, rightsContracts }) => {
                  setBookingState((prev) => {
                    const nextState = {
                      ...prev,
                      projects: [project, ...prev.projects],
                      events: [event, ...prev.events],
                    };
                    return reconcileProjectStatusFromEvents(nextState, project.id, {
                      forceFromModels: false,
                      applyDeadline: true,
                    });
                  });
                  if (rightsContracts.length > 0) {
                    setUsageRights((prev) => [...rightsContracts, ...prev]);
                  }
                  setToast(`Progetto "${project.title}" creato e salvato`);
                }}
                focusTarget={bookingFocus}
                projectTodosById={todosState.byProject}
                onToggleProjectTodo={(projectId, todoId) => handleToggleTodo({ kind: 'project', id: projectId }, todoId)}
                onAddProjectTodo={(projectId, task) => handleAddTodo({ kind: 'project', id: projectId }, task)}
                onDeleteProjectTodo={(projectId, todoId) => handleDeleteTodo({ kind: 'project', id: projectId }, todoId)}
                onUpdateProjectTodo={(projectId, todoId, patch) => handleUpdateTodo({ kind: 'project', id: projectId }, todoId, patch)}
                accountingInvoices={accountingState.invoices}
                projectCategories={managementState.config.projectCategories}
                expenseCategories={managementState.config.expenseCategories}
                usageTypes={managementState.config.usageTypes}
                exclusivitySectors={managementState.config.exclusivitySectors}
                clientTypes={managementState.config.clientTypes}
                paymentTermsOptions={managementState.config.paymentTerms}
                onSaveClient={handleSaveClient}
                onDeleteProject={handleDeleteProject}
                section={bookingSection}
                onSectionChange={setBookingSection}
              />
            </main>
          </>
        )}

        {view === 'accounting' && (
          <>
            <Topbar
              {...commonTopbarProps}
              query={filters.query}
              onQuery={(q) => setFilters({ ...filters, query: q })}
              placeholder={tr('Cerca transazioni, clienti o modelle…', 'Search transactions, clients or models…')}
            />
            <main className="flex-1 overflow-hidden">
              {!effectivePermissions.moduleAccess.accounting ? (
                <div className="h-full flex items-center justify-center p-8">
                  <div className="max-w-md w-full rounded-2xl border border-[#E5E5E5] bg-white p-8 text-center space-y-4">
                    <div className="w-12 h-12 rounded-xl bg-red-50 text-red-600 flex items-center justify-center mx-auto font-bold text-lg">
                      !
                    </div>
                    <h2 className="text-[17px] font-semibold text-[#111111]">Accesso ad Accounting limitato</h2>
                    <p className="text-[13px] text-[#6B6B6B]">
                      Il ruolo attivo <strong>{effectivePermissions.roleName}</strong> ({activeUser?.name}) non dispone dell&apos;accesso al modulo <strong>Accounting</strong>.
                    </p>
                    {fallbackAdminUser && (
                      <button
                        onClick={() => handleSelectSimulatedUser(fallbackAdminUser.id)}
                        className="px-4 py-2 rounded-lg bg-[#111111] text-white text-[12.5px] font-semibold hover:bg-[#2A2A2A]"
                      >
                        Torna a {fallbackAdminUser.name} (Admin)
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <AccountingModule
                  accounting={accountingState}
                  booking={bookingState}
                  models={models}
                  settings={settings}
                  clients={contactsState.clients}
                  activeTab={accountingTab}
                  onTabChange={setAccountingTab}
                  searchQuery={filters.query}
                  expiringRights={expiringRights}
                  onProposeRenewal={setRenewalContract}
                  onDismissRightsAlert={handleDismissRightsAlert}
                  onEditRightsContract={setEditingRightsContract}
                  onDeleteRightsContract={effectivePermissions.actions.deleteRecords ? handleDeleteRightsContract : undefined}
                  onAddTransaction={handleAddTransaction}
                  onUpdateTransaction={handleUpdateTransaction}
                  onDeleteTransaction={effectivePermissions.actions.deleteRecords ? handleDeleteTransaction : undefined}
                  onToggleBillable={handleToggleBillable}
                  onToggleClientPaid={handleToggleClientPaid}
                  onCreateInvoice={handleCreateInvoice}
                  onConfirmInvoice={handleConfirmInvoice}
                  onToggleInvoicePaid={handleToggleInvoicePaid}
                  onUpdateInvoice={handleUpdateInvoice}
                  onDeleteInvoice={effectivePermissions.actions.deleteRecords ? handleDeleteInvoice : undefined}
                  onCreateModelPayment={handleCreateModelPayment}
                  onUpdateModelPayment={handleUpdateModelPayment}
                  onDeleteModelPayment={effectivePermissions.actions.deleteRecords ? handleDeleteModelPayment : undefined}
                  expenseCategories={managementState.config.expenseCategories}
                  paymentTermsOptions={managementState.config.paymentTerms}
                  clientTypes={managementState.config.clientTypes}
                  modelCommissionsById={modelCommissionsById}
                  onSaveClient={handleSaveClient}
                  onUpdateProject={handleUpdateProjectPatch}
                  onToast={setToast}
                />
              )}
            </main>
          </>
        )}

        {view === 'contacts' && (
          <>
            <Topbar
              {...commonTopbarProps}
              query={filters.query}
              onQuery={(q) => setFilters({ ...filters, query: q })}
              placeholder={tr('Cerca brand, contatti referenti o mother agency…', 'Search brands, contacts or mother agencies…')}
            />
            <main className="flex-1 overflow-hidden">
              <ContactsModule
                state={contactsState}
                searchQuery={filters.query}
                paymentTermsOptions={managementState.config.paymentTerms}
                exclusivitySectors={managementState.config.exclusivitySectors}
                clientTypes={managementState.config.clientTypes}
                focusTarget={contactsFocus}
                onSaveClient={handleSaveClient}
                onDeleteClient={(clientId) => {
                  setContactsState((prev) => ({
                    ...prev,
                    clients: prev.clients.filter((c) => c.id !== clientId),
                    contacts: prev.contacts.map((ct) =>
                      ct.clientId === clientId ? { ...ct, clientId: undefined } : ct,
                    ),
                  }));
                }}
                onSaveContact={(contact: ContactPerson) => {
                  setContactsState((prev) => {
                    const exists = prev.contacts.some((c) => c.id === contact.id);
                    return {
                      ...prev,
                      contacts: exists
                        ? prev.contacts.map((c) => (c.id === contact.id ? contact : c))
                        : [contact, ...prev.contacts],
                    };
                  });
                }}
                onDeleteContact={(contactId) => {
                  setContactsState((prev) => ({
                    ...prev,
                    contacts: prev.contacts.filter((c) => c.id !== contactId),
                  }));
                }}
                onSaveMotherAgency={(ma: MotherAgency) => {
                  setContactsState((prev) => {
                    const exists = prev.motherAgencies.some((x) => x.id === ma.id);
                    return {
                      ...prev,
                      motherAgencies: exists
                        ? prev.motherAgencies.map((x) => (x.id === ma.id ? ma : x))
                        : [ma, ...prev.motherAgencies],
                    };
                  });
                }}
                onDeleteMotherAgency={(maId) => {
                  setContactsState((prev) => ({
                    ...prev,
                    motherAgencies: prev.motherAgencies.filter((x) => x.id !== maId),
                  }));
                }}
                onToast={setToast}
              />
            </main>
          </>
        )}

        {view === 'management' && (
          <>
            <Topbar
              {...commonTopbarProps}
              query={filters.query}
              onQuery={(q) => setFilters({ ...filters, query: q })}
              placeholder={tr('Cerca modelle, mother agency o booker…', 'Search models, mother agencies or bookers…')}
            />
            <main className="flex-1 overflow-hidden">
              {!effectivePermissions.moduleAccess.management ? (
                <div className="h-full flex items-center justify-center p-8">
                  <div className="max-w-md w-full rounded-2xl border border-[#E5E5E5] bg-white p-8 text-center space-y-4">
                    <div className="w-12 h-12 rounded-xl bg-red-50 text-red-600 flex items-center justify-center mx-auto font-bold text-lg">
                      !
                    </div>
                    <h2 className="text-[17px] font-semibold text-[#111111]">Accesso a Management limitato</h2>
                    <p className="text-[13px] text-[#6B6B6B]">
                      Il ruolo attivo <strong>{effectivePermissions.roleName}</strong> ({activeUser?.name}) non ha accesso alla sezione <strong>Management &amp; Governance</strong>.
                    </p>
                    {fallbackAdminUser && (
                      <button
                        onClick={() => handleSelectSimulatedUser(fallbackAdminUser.id)}
                        className="px-4 py-2 rounded-lg bg-[#111111] text-white text-[12.5px] font-semibold hover:bg-[#2A2A2A]"
                      >
                        Torna a {fallbackAdminUser.name} (Admin)
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <ManagementModule
                  management={managementState}
                  models={models}
                  accounting={accountingState}
                  booking={bookingState}
                  settings={settings}
                  activeTab={managementTab}
                  configSection={configSection}
                  onTabChange={setManagementTab}
                  onConfigSectionChange={setConfigSection}
                  searchQuery={filters.query}
                  complianceOpen={complianceOpen}
                  onComplianceOpenChange={setComplianceOpen}
                  onUpdateModelGovernance={handleUpdateModelGovernance}
                  onUpdateModelBoard={(modelId, board: Board) => {
                    const target = models.find((m) => m.id === modelId);
                    if (!target) return;
                    const nextModel: Model = { ...target, division: board };
                    updateModel(nextModel);
                    if (openModel?.id === modelId) setOpenModel(nextModel);
                  }}
                  onCreateDepartment={handleCreateDepartment}
                  onUpdateDivisions={handleUpdateDivisions}
                  onUpdateConfig={handleUpdateConfig}
                  onRenameConfigItem={handleRenameConfigItem}
                  onSelectSimulatedUser={handleSelectSimulatedUser}
                  onUpdatePermission={handleUpdatePermission}
                  onToggleUserDepartment={handleToggleUserDepartment}
                  onUpsertUser={handleUpsertUser}
                  onDeleteUser={handleDeleteUser}
                  onToggleUserStatus={handleToggleUserStatus}
                  onUpsertRole={handleUpsertRole}
                  onDeleteRole={handleDeleteRole}
                  onOpenModelDocs={(targetModel, highlightDocTypes) => {
                    setComplianceOpen(false);
                    setAppMode('booking');
                    setView('browser');
                    setOpenModel(targetModel);
                    setDrawerTabRequest({ seq: Date.now(), tab: 'docs' });
                    setSentinelReturn({
                      modelId: targetModel.id,
                      highlightDocTypes: highlightDocTypes ?? [],
                    });
                  }}
                  onOpenSubtypes={() => setSettingsSubtypesOpen(true)}
                  onToast={setToast}
                />
              )}
            </main>
          </>
        )}

        {view === 'settings' && (
          <>
            <Topbar
              {...commonTopbarProps}
              query=""
              onQuery={() => {}}
              placeholder={tr('Cerca nelle impostazioni…', 'Search settings…')}
            />
            <main className="flex-1 overflow-y-auto">
              {!effectivePermissions.moduleAccess.settings ? (
                <div className="h-full flex items-center justify-center p-8">
                  <div className="max-w-md w-full rounded-2xl border border-[#E5E5E5] bg-white p-8 text-center space-y-4">
                    <div className="w-12 h-12 rounded-xl bg-red-50 text-red-600 flex items-center justify-center mx-auto font-bold text-lg">
                      !
                    </div>
                    <h2 className="text-[17px] font-semibold text-[#111111]">Impostazioni riservate ad Admin</h2>
                    <p className="text-[13px] text-[#6B6B6B]">
                      Il ruolo attivo <strong>{effectivePermissions.roleName}</strong> ({activeUser?.name}) non può modificare le configurazioni di agenzia.
                    </p>
                    {fallbackAdminUser && (
                      <button
                        onClick={() => handleSelectSimulatedUser(fallbackAdminUser.id)}
                        className="px-4 py-2 rounded-lg bg-[#111111] text-white text-[12.5px] font-semibold hover:bg-[#2A2A2A]"
                      >
                        Torna a {fallbackAdminUser.name} (Admin)
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  {effectivePermissions.isAdmin && (
                    <div className="max-w-[780px] mx-auto px-4 sm:px-6 pt-5 sm:pt-6">
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E5E5] bg-white px-4 py-3">
                        <div>
                          <div className="text-[13px] font-semibold text-[#111111]">Team, Ruoli &amp; Permessi</div>
                          <div className="text-[11.5px] text-[#6B6B6B]">
                            Gestisci dipendenti, ruoli personalizzati e matrice permessi ({managementState.users.length} membri · {rolesList.length} ruoli).
                          </div>
                        </div>
                        <button
                          onClick={() => handleOpenManagementTab('rbac')}
                          className="px-3.5 py-2 rounded-lg bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A] transition-colors whitespace-nowrap"
                        >
                          Apri Team &amp; Permessi
                        </button>
                      </div>
                    </div>
                  )}
                  <SettingsView
                    settings={settings}
                    onSave={saveSettings}
                    isAdmin={effectivePermissions.isAdmin}
                    onExportDatabase={
                      effectivePermissions.actions.exportData
                        ? () => {
                            const payload = buildDatabaseBackupPayload({
                              agencySettings: settings,
                              models,
                              booking: bookingState,
                              curatedPackages,
                              accounting: accountingState,
                              management: managementState,
                              contacts: contactsState,
                              clientRequests,
                              usageRights,
                              todos: todosState,
                              savedSearches,
                              sets,
                            });
                            downloadDatabaseJson(payload);
                            setToast('Backup JSON del database esportato');
                          }
                        : undefined
                    }
                onImportDatabase={async (file) => {
                  try {
                    const raw = await file.text();
                    const parsed = parseDatabaseBackupJson(raw);
                    setSeedDisabled(true);
                    replaceModels(parsed.models);
                    await saveSettings(parsed.agencySettings);
                    setBookingState(parsed.booking);
                    setCuratedPackages(parsed.curatedPackages);
                    setAccountingState(parsed.accounting);
                    setManagementState(parsed.management);
                    setContactsState(parsed.contacts);
                    setClientRequests(parsed.clientRequests);
                    setUsageRights(parsed.usageRights);
                    if (parsed.todos) setTodosState(parsed.todos);
                    setSavedSearches(parsed.savedSearches);
                    setSets(parsed.sets.length > 0 ? parsed.sets : [{ id: 'set-default', name: 'My List', modelIds: [] }]);
                    try {
                      localStorage.setItem(SAVED_SEARCHES_KEY, JSON.stringify(parsed.savedSearches));
                      localStorage.setItem(SETS_STORAGE_KEY, JSON.stringify(parsed.sets));
                    } catch {
                      // ignore
                    }
                    setToast(`Database importato (${parsed.models.length} modelle ripristinate)`);
                  } catch (err) {
                    setToast(err instanceof Error ? err.message : 'Errore durante l’importazione del JSON');
                  }
                }}
                onClearDemoData={() => {
                  const clean = clearDemoStorageKeepSettings({
                    booking: bookingState,
                    accounting: accountingState,
                    management: managementState,
                  });
                  replaceModels([]);
                  setBookingState(clean.booking);
                  setCuratedPackages([]);
                  setAccountingState(clean.accounting);
                  setManagementState(clean.management);
                  setTodosState(clean.todos);
                  setContactsState(createEmptyContactsState());
                  setClientRequests([]);
                  setUsageRights([]);
                  setSavedSearches([]);
                  setSets([{ id: 'set-default', name: 'My List', modelIds: [] }]);
                  setSelectedIds([]);
                  setOpenModel(null);
                  setActivePackageId(null);
                  setActiveSetId(null);
                  setToast('Dati demo rimossi — database pronto per i tuoi dati reali');
                }}
                onRestoreDemoData={() => {
                  resetAllStorageToDemoSeeds();
                  window.location.reload();
                }}
              />
                </>
              )}
            </main>
          </>
        )}
      </div>

      {settingsSubtypesOpen && (
        <BookingSubtypesModal
          subtypes={bookingState.subtypes}
          onSave={(subtypes) => {
            setBookingState((prev) => ({ ...prev, subtypes }));
            setToast('Sottotipi evento salvati');
          }}
          onClose={() => setSettingsSubtypesOpen(false)}
        />
      )}

      <SelectionBar
        count={selectedIds.length}
        sets={sets}
        onCreatePackage={() => setCreateOpen(true)}
        onAddToSet={addSelectedToSet}
        onCreateSetAndAdd={createSetAndAddSelected}
        onAddOption={() => setToast(`Opzione registrata per ${selectedIds.length} modell${selectedIds.length === 1 ? 'a' : 'e'}.`)}
        onExportPdf={() => setCompositOpen(true)}
        onClear={() => setSelectedIds([])}
      />

      <ModelDrawer
        model={openModel}
        onClose={() => {
          setOpenModel(null);
          setSentinelReturn(null);
        }}
        onToast={setToast}
        checklistProgress={
          openModel
            ? computeChecklistProgress(
                managementState.modelGovernance[openModel.id],
                managementState.config.checklistItems,
              )
            : undefined
        }
        commissionPct={
          openModel ? managementState.modelGovernance[openModel.id]?.commissionPct : undefined
        }
        rightsContracts={usageRights}
        onProposeRenewal={setRenewalContract}
        onDismissRightsAlert={handleDismissRightsAlert}
        onRestoreRightsAlert={handleRestoreRightsAlert}
        onEditRightsContract={setEditingRightsContract}
        onDeleteRightsContract={handleDeleteRightsContract}
        onEditModel={
          effectivePermissions.actions.editModels
            ? (m, tab) => setFullEditor({ mode: 'edit', model: m, tab: tab ?? 'anagrafica' })
            : undefined
        }
        onUpdateModel={(nextModel) => {
          updateModel(nextModel);
          setOpenModel((prev) => (prev && prev.id === nextModel.id ? nextModel : prev));
        }}
        canViewBankDetails={effectivePermissions.actions.viewModelBankDetails}
        onDeleteModel={
          effectivePermissions.actions.deleteRecords
            ? (id) => {
                deleteModel(id);
                setOpenModel(null);
                setSelectedIds((prev) => prev.filter((x) => x !== id));
                setManagementState((prev) => {
                  const nextGov = { ...prev.modelGovernance };
                  delete nextGov[id];
                  return {
                    ...prev,
                    modelGovernance: nextGov,
                    websiteDivisions: prev.websiteDivisions.map((d) => ({
                      ...d,
                      modelIds: d.modelIds.filter((mid) => mid !== id),
                    })),
                  };
                });
                setToast('Modella eliminata dal roster');
              }
            : undefined
        }
        checklistItems={managementState.config.checklistItems}
        checklistState={openModel ? managementState.modelGovernance[openModel.id]?.checklist ?? {} : {}}
        onToggleChecklistItem={handleToggleChecklistItem}
        onAddChecklistItem={handleAddChecklistItem}
        onDeleteChecklistItem={handleDeleteChecklistItem}
        modelTodos={openModel ? getTodosForScope(todosState, { kind: 'model', id: openModel.id }) : []}
        onToggleTodo={(modelId, todoId) => handleToggleTodo({ kind: 'model', id: modelId }, todoId)}
        onAddTodo={(modelId, task) => handleAddTodo({ kind: 'model', id: modelId }, task)}
        onDeleteTodo={(modelId, todoId) => handleDeleteTodo({ kind: 'model', id: modelId }, todoId)}
        onUpdateTodo={(modelId, todoId, patch) => handleUpdateTodo({ kind: 'model', id: modelId }, todoId, patch)}
        complianceAlert={openModel ? complianceAlerts.find((a) => a.model.id === openModel.id) : undefined}
        initialTabRequest={drawerTabRequest}
        highlightDocTypes={
          openModel && sentinelReturn?.modelId === openModel.id
            ? sentinelReturn.highlightDocTypes
            : undefined
        }
        onBackToSentinel={
          openModel && sentinelReturn?.modelId === openModel.id
            ? () => {
                setOpenModel(null);
                setSentinelReturn(null);
                setAppMode('management');
                setView('management');
                setManagementTab('roster');
                setComplianceOpen(true);
              }
            : undefined
        }
        bookingEvents={bookingState.events}
        bookingProjects={bookingState.projects}
        accountingTransactions={accountingState.transactions}
        agencySettings={settings}
      />

      {aiOpen && (
        <AiCopilotModal
          bounds={measurementBounds}
          onClose={() => setAiOpen(false)}
          onApply={(f, summary) => {
            setFilters(
              clampFiltersToBounds({ ...buildDefaultFilters(measurementBounds), ...f }, measurementBounds),
            );
            setAiSummary(summary);
            setView('browser');
            setActiveSetId(null);
            setActiveSmartList(null);
          }}
        />
      )}

      {lookalikeOpen && (
        <LookalikeModal
          models={models}
          initialAnalysis={lookalike?.analysis ?? null}
          initialPreviewImage={lookalike?.previewImage ?? null}
          initialPreviewMimeType={lookalike?.previewMimeType ?? 'image/jpeg'}
          initialConstraints={lookalike?.constraints}
          onClose={() => setLookalikeOpen(false)}
          onApply={(payload) => {
            const {
              analysis,
              scores,
              constraints,
              previewImage,
              previewMimeType,
              visionModelsAnalyzed,
              rankingSource,
            } = payload;
            const hadConstraints = Boolean(
              constraints.minHeight || constraints.inTownOnly || constraints.availableTomorrow,
            );
            const previousFilters = hadConstraints
              ? lookalike?.previousFilters ?? { ...filters }
              : undefined;
            setLookalike({
              analysis,
              scores,
              previewImage,
              previewMimeType,
              constraints,
              visionModelsAnalyzed,
              rankingSource,
              hadConstraints,
              previousFilters,
            });
            setLookalikeOpen(false);
            setView('browser');
            setActiveSetId(null);
            setActiveSmartList(null);
            if (hadConstraints) {
              setFilters((f) => ({
                ...f,
                heightMin: constraints.minHeight ? Math.max(f.heightMin, 175) : f.heightMin,
                inTownOnly: constraints.inTownOnly ? true : f.inTownOnly,
                statuses: constraints.availableTomorrow ? ['in-town', 'available'] : f.statuses,
              }));
            }
            const badge =
              rankingSource === 'gemini'
                ? `Gemini Vision (${visionModelsAnalyzed} foto portfolio)`
                : analysis.source === 'offline'
                  ? 'fallback offline'
                  : 'matching tratti';
            setToast(`Roster ordinato per "${analysis.title}" · ${badge}`);
          }}
        />
      )}

      {createOpen && (
        <NewPackageModal
          models={models}
          selectedModelIds={selectedIds}
          projects={bookingState.projects}
          bookingEvents={bookingState.events}
          clients={contactsState.clients}
          contacts={contactsState.contacts}
          agencyName={settings.logoText || settings.name}
          onClose={() => setCreateOpen(false)}
          onCreate={handleCreateCuratedFromSelection}
          onOpenClientPortal={(pkgId) => openClientPortal(pkgId)}
          onOpenEditor={(pkgId) => {
            setActivePackageId(pkgId);
            setView('packages');
          }}
        />
      )}

      {compositOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setCompositOpen(false)} />
          <div className="relative w-full max-w-4xl max-h-[88vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 h-14 border-b border-[#E5E5E5] shrink-0">
              <div>
                <h3 className="text-[14px] font-semibold text-[#111111]">Composit Preview</h3>
                <p className="text-[11px] text-[#8A8A8A]">{selectedModels.length} modell{selectedModels.length === 1 ? 'a selezionata' : 'e selezionate'}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => downloadCompositHtml(selectedModels, settings.name)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E5E5] text-[12px] font-medium text-[#111111] hover:bg-[#F8F8F7] transition-colors"
                >
                  <Download className="w-3.5 h-3.5" /> Scarica HTML
                </button>
                <button
                  onClick={() => window.print()}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A] transition-colors"
                >
                  <Printer className="w-3.5 h-3.5" /> Stampa / PDF
                </button>
                <button onClick={() => setCompositOpen(false)} className="p-1.5 rounded-md hover:bg-[#F8F8F7]" aria-label="Chiudi">
                  <X className="w-4 h-4 text-[#6B6B6B]" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-6 bg-[#F8F8F7]">
              <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
                {selectedModels.map((m) => (
                  <div key={m.id} className="rounded-xl border border-[#E5E5E5] bg-white overflow-hidden">
                    <AdaptiveCoverImg src={m.cover} alt={m.name} className="w-full aspect-[3/4]" />
                    <div className="p-3">
                      <p className="text-[13px] font-semibold text-[#111111]">{m.name}</p>
                      <p className="text-[11px] text-[#6B6B6B]">
                        {m.heightCm} cm · {m.bust}–{m.waist}–{m.hips}
                        {m.sizes?.it ? ` · ${formatClothingSizeFull(m.sizes.it, m.division)}` : ''}
                        {m.shoe ? ` · Scarpa ${formatShoeSizeFull(m.shoe)}` : ''}
                      </p>
                      <p className="text-[10.5px] text-[#8A8A8A] mt-0.5">{m.eyes} · {m.hair} ({m.hairstyle}) · {formatBoardDepartmentBadge(m)}</p>
                      <p className="text-[10px] text-[#B0B0B0] mt-1">{m.tags.join(' · ')}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <ClientRequestsInboxDrawer
        open={requestsInboxOpen}
        requests={clientRequests}
        models={models}
        onApproveAndPlace={handleApproveClientRequest}
        onDecline={handleDeclineClientRequest}
        onClose={() => setRequestsInboxOpen(false)}
      />

      <GlobalCommandBar
        open={commandBarOpen}
        today={ACCOUNTING_TODAY}
        models={models}
        projects={bookingState.projects}
        events={bookingState.events}
        packages={curatedPackages}
        clients={contactsState.clients}
        contacts={contactsState.contacts}
        motherAgencies={contactsState.motherAgencies}
        invoices={accountingState.invoices}
        transactions={accountingState.transactions}
        usageRights={usageRights}
        onClose={() => setCommandBarOpen(false)}
        onNavigateView={(next) => {
          if (next === 'accounting') {
            setAppMode('accounting');
            setView('accounting');
          } else if (next === 'management') {
            setAppMode('management');
            setView('management');
          } else if (next === 'projects') {
            setAppMode('booking');
            setBookingSection('projects');
            setView('booking');
          } else if (next === 'booking') {
            setAppMode('booking');
            setBookingSection('calendar');
            setView('booking');
          } else {
            if (next !== 'settings') setAppMode('booking');
            setView(next);
          }
        }}
        onOpenModel={setOpenModel}
        onOpenModelsInBrowser={(modelIds, label) => {
          setActiveSetId(null);
          setActiveSmartList(null);
          setFilters(buildDefaultFilters(measurementBounds));
          setAiModelIdsFilter(modelIds);
          setAiSummary(`${label} (${modelIds.length})`);
          setAppMode('booking');
          setView('browser');
          setToast(`${modelIds.length} modelle mostrate nel Browser`);
        }}
        onCreatePackageFromModels={(title, modelIds) => {
          const now = new Date().toISOString();
          const mMap = new Map(models.map((m) => [m.id, m]));
          const pkg: CuratedPackage = {
            id: `pkg-ai-${Date.now()}`,
            title,
            client: 'Selezione AI',
            status: 'draft',
            expiresAt: '2027-01-20',
            booker: CURRENT_USER,
            emailSubject: `${settings.logoText} — ${title}`,
            emailBody: 'Gentile Cliente,\n\ndi seguito la selezione curata per il vostro progetto.',
            items: modelIds
              .filter((id) => mMap.has(id))
              .map((id) => {
                const m = mMap.get(id)!;
                return {
                  modelId: id,
                  role: 'MODELS',
                  books: { portfolio: true, digitals: true, video: Boolean(m.videoUrl) },
                  selectedPhotos: m.photos.slice(0, 4),
                  note: '',
                };
              }),
            recipients: [],
            feedbacks: [],
            createdAt: now,
            updatedAt: now,
          };
          setCuratedPackages((prev) => [pkg, ...prev]);
          setAppMode('booking');
          setActivePackageId(pkg.id);
          setView('packages');
          setToast(`Package "${pkg.title}" creato con ${pkg.items.length} modelle`);
        }}
        onOpenProjectInBooking={(projectId) => {
          setBookingFocus({ seq: Date.now(), projectId });
          setAppMode('booking');
          setView('booking');
        }}
        onOpenEventInBooking={(eventId, date) => {
          setBookingFocus({
            seq: Date.now(),
            eventId: eventId || undefined,
            date: date || undefined,
          });
          setAppMode('booking');
          setView('booking');
        }}
        onOpenClient={(clientId, clientName, tab = 'clients') => {
          setContactsFocus({
            seq: Date.now(),
            tab,
            clientId,
            query: clientId ? undefined : clientName,
          });
          setAppMode('booking');
          setView('contacts');
        }}
        onOpenInvoice={(invoiceId) => {
          setPreviewInvoiceOpenReminder(false);
          setDashReminderInvoiceId(invoiceId);
        }}
        onOpenPackage={(pkgId) => {
          setAppMode('booking');
          setActivePackageId(pkgId);
          setView('packages');
        }}
        onOpenAccountingTab={(tab) => {
          setAppMode('accounting');
          setAccountingTab(tab);
          setView('accounting');
        }}
        onOpenCompliance={handleOpenCompliance}
        onOpenUsageRadar={() => {
          setAppMode('accounting');
          setAccountingTab('billing');
          setView('accounting');
          setToast('Usage & Exclusivity Radar aperto in Accounting');
        }}
        onOpenClientRequests={() => setRequestsInboxOpen(true)}
        onOpenAiPackageBuilder={(brief) => setAiPackageBrief(brief)}
        onCreateOption={({ modelId, clientName, date }) => {
          setQuickOptionPrefill({
            modelId,
            client: clientName ?? '',
            date,
          });
        }}
        onConfirmOption={handleConfirmOptionEvent}
      />

      {dashConflictsOpen && (
        <AiConflictResolverModal
          conflicts={dashboardConflicts}
          onApplyResolution={handleApplyDashboardConflict}
          onClose={() => setDashConflictsOpen(false)}
        />
      )}

      {dashCallSheet && (
        <AiCallSheetModal
          project={dashCallSheet.project}
          event={dashCallSheet.event}
          models={models}
          settings={settings}
          onClose={() => setDashCallSheet(null)}
          onToast={setToast}
        />
      )}

      {dashReminderInvoiceId && (() => {
        const inv = accountingState.invoices.find((i) => i.id === dashReminderInvoiceId);
        if (!inv) return null;
        const bank = accountingState.bankAccounts.find((b) => b.id === inv.bankAccountId);
        return (
          <InvoicePreviewModal
            invoice={inv}
            bankAccount={bank}
            settings={settings}
            projects={bookingState.projects}
            contactsClients={contactsState.clients}
            initialShowReminder={previewInvoiceOpenReminder}
            onConfirmInvoice={handleConfirmInvoice}
            onTogglePaid={handleToggleInvoicePaid}
            onUpdateInvoice={handleUpdateInvoice}
            onDeleteInvoice={effectivePermissions.actions.deleteRecords ? handleDeleteInvoice : undefined}
            onClose={() => {
              setDashReminderInvoiceId(null);
              setPreviewInvoiceOpenReminder(false);
            }}
            onToast={setToast}
          />
        );
      })()}

      {aiPackageBrief !== null && (
        <AiSmartPackageModal
          models={models}
          projects={bookingState.projects}
          settings={settings}
          initialBrief={aiPackageBrief || undefined}
          onCreateFromAI={handleCreateAiPackageFromModal}
          onClose={() => setAiPackageBrief(null)}
        />
      )}

      {quickOptionPrefill && (
        <QuickOptionModal
          models={models}
          initialModelId={quickOptionPrefill.modelId}
          initialModelNote={quickOptionPrefill.modelNote}
          initialClient={quickOptionPrefill.client}
          initialDate={quickOptionPrefill.date}
          onConfirm={handleCreateQuickOptionFromAi}
          onClose={() => setQuickOptionPrefill(null)}
        />
      )}

      {rightsModalTarget && (
        <UsageRightsModal
          client={rightsModalTarget.client}
          campaignTitle={rightsModalTarget.campaignTitle}
          projectId={rightsModalTarget.projectId}
          shootingDate={rightsModalTarget.shootingDate}
          models={models.filter((m) => rightsModalTarget.modelIds.includes(m.id))}
          estimatedFeeEur={rightsModalTarget.estimatedFeeEur}
          initialDuration={rightsModalTarget.initialDuration}
          initialChannels={rightsModalTarget.initialChannels}
          initialTerritory={rightsModalTarget.initialTerritory}
          initialNotes={rightsModalTarget.initialNotes}
          usageTypes={managementState.config.usageTypes}
          exclusivitySectors={managementState.config.exclusivitySectors}
          onConfirm={(contracts) => {
            setUsageRights((prev) => [...contracts, ...prev]);
            const after = rightsModalTarget.onAfterConfirm;
            setRightsModalTarget(null);
            if (after) {
              after();
            } else {
              setToast(`${contracts.length} contratt${contracts.length === 1 ? 'o diritti salvato' : 'i diritti salvati'}`);
            }
          }}
          onSkip={() => {
            const after = rightsModalTarget.onAfterConfirm;
            setRightsModalTarget(null);
            if (after) {
              after();
              setToast('Job confermato (diritti configurabili in seguito)');
            }
          }}
          onClose={() => setRightsModalTarget(null)}
        />
      )}

      {editingRightsContract && (
        <UsageRightsModal
          client={editingRightsContract.client}
          campaignTitle={editingRightsContract.campaignTitle}
          projectId={editingRightsContract.projectId}
          shootingDate={editingRightsContract.shootingDate}
          models={models.filter((m) => m.id === editingRightsContract.modelId)}
          editingContract={editingRightsContract}
          usageTypes={managementState.config.usageTypes}
          exclusivitySectors={managementState.config.exclusivitySectors}
          onUpdate={handleUpdateRightsContract}
          onClose={() => setEditingRightsContract(null)}
        />
      )}

      {renewalContract && (
        <RenewalEmailModal
          contract={renewalContract}
          model={models.find((m) => m.id === renewalContract.modelId)}
          agencyName={settings.name}
          bookerName={activeUser?.name ?? CURRENT_USER}
          emailSignature={settings.emailSignature}
          onSend={(via, extensionMonths, proposedFeeEur) => {
            const targetId = renewalContract.id;
            const targetClient = renewalContract.client;
            const sentAt = new Date().toISOString();
            setUsageRights((prev) =>
              prev.map((c) =>
                c.id === targetId
                  ? {
                      ...c,
                      status: 'renewal_sent' as const,
                      renewalProposal: {
                        sentAt,
                        via,
                        extensionMonths,
                        proposedFeeEur,
                      },
                    }
                  : c,
              ),
            );
            const feeLabel = new Intl.NumberFormat('it-IT', {
              style: 'currency',
              currency: 'EUR',
              maximumFractionDigits: 0,
            }).format(proposedFeeEur);
            setRenewalContract(null);
            setToast(`Proposta di rinnovo (+${extensionMonths} mesi · ${feeLabel}) inviata via ${via} a ${targetClient}`);
          }}
          onClose={() => setRenewalContract(null)}
        />
      )}

      {fullEditor && (
        <ModelProfileEditor
          key={
            fullEditor.mode === 'create'
              ? `create-new-model-${fullEditor.draftKey ?? 'blank'}`
              : `edit-${fullEditor.model.id}`
          }
          mode={fullEditor.mode}
          model={fullEditor.mode === 'edit' ? fullEditor.model : null}
          initialTab={fullEditor.tab}
          initialDraft={fullEditor.mode === 'create' ? fullEditor.initialDraft : undefined}
          onOpenImportFromUrl={fullEditor.mode === 'create' ? () => setImportUrlOpen(true) : undefined}
          departments={managementState.departments}
          motherAgencies={contactsState.motherAgencies}
          bookerNames={bookerNames}
          bookers={managementState.users.map((u) => ({ id: u.id, name: u.name }))}
          initialCommissionPct={
            fullEditor.mode === 'edit'
              ? managementState.modelGovernance[fullEditor.model.id]?.commissionPct ?? 20
              : null
          }
          initialDepartmentId={
            fullEditor.mode === 'edit'
              ? managementState.modelGovernance[fullEditor.model.id]?.departmentId
              : managementState.departments[0]?.id
          }
          initialDocExpiries={
            fullEditor.mode === 'edit'
              ? managementState.modelGovernance[fullEditor.model.id]?.docExpiries
              : undefined
          }
          initialChecklist={
            fullEditor.mode === 'edit'
              ? managementState.modelGovernance[fullEditor.model.id]?.checklist
              : undefined
          }
          onSave={({ model, departmentId, commissionPct, isCreate }) => {
            const docs = Array.isArray(model.documentsList) ? model.documentsList : [];
            const isDocValid = (d: { status: string; expiryDate?: string }) => {
              const norm = d.status.trim().toLowerCase();
              if (norm === 'mancante' || norm === 'missing') return false;
              const days = d.expiryDate ? daysUntilDate(d.expiryDate) : null;
              if (days !== null) return days >= 0;
              return norm === 'valido' || norm === 'valid';
            };
            const contractDoc = docs.find((d) => d.type === 'contract');
            const medicalDoc = docs.find((d) => d.type === 'medical');
            const passportDoc = docs.find((d) => d.type === 'passport');
            const idCardDoc = docs.find((d) => d.type === 'id_card');

            const cleanBookerName = (model.booker ?? model.bookerName ?? '').trim();
            const matchedBookerUser = managementState.users.find(
              (u) =>
                (model.bookerId && u.id === model.bookerId) ||
                (cleanBookerName && u.name.trim().toLowerCase() === cleanBookerName.toLowerCase()),
            );
            const syncedModel: Model = {
              ...model,
              booker: cleanBookerName,
              bookerName: cleanBookerName,
              bookerId: cleanBookerName ? (matchedBookerUser?.id ?? model.bookerId ?? '') : '',
            };

            if (isCreate) {
              addModel(syncedModel);
            } else {
              updateModel(syncedModel);
              if (openModel?.id === syncedModel.id) setOpenModel(syncedModel);
              setFullEditor((prev) =>
                prev && prev.mode === 'edit' ? { ...prev, model: syncedModel } : prev,
              );
            }

            const existingGov = managementState.modelGovernance[syncedModel.id];
            const nextDocExpiries = {
              ...(existingGov?.docExpiries ?? {}),
              contract: contractDoc ? (contractDoc.expiryDate || null) : null,
              medical: medicalDoc ? (medicalDoc.expiryDate || null) : null,
            };
            const passportSatisfied = passportDoc
              ? isDocValid(passportDoc)
              : idCardDoc
                ? isDocValid(idCardDoc)
                : false;
            const nextChecklist = {
              ...(existingGov?.checklist ?? {}),
              'chk-contract': contractDoc ? isDocValid(contractDoc) : false,
              'chk-medical': medicalDoc ? isDocValid(medicalDoc) : false,
              'chk-passport': passportSatisfied,
            };

            const nextDeptIds = (syncedModel.departments ?? []).map((d) => rosterDepartmentNameToId(d));
            const fallbackDeptIds = nextDeptIds.length > 0 ? nextDeptIds : (departmentId ? [departmentId] : []);
            const nextBookerIds = matchedBookerUser ? [matchedBookerUser.id] : [];

            handleUpdateModelGovernance(
              syncedModel.id,
              {
                ...(fallbackDeptIds.length > 0
                  ? { departmentId: fallbackDeptIds[0], departmentIds: fallbackDeptIds }
                  : {}),
                bookerIds: nextBookerIds,
                commissionPct,
                docExpiries: nextDocExpiries,
                checklist: nextChecklist,
              },
              { skipModelSync: true },
            );

            if (isCreate) {
              setFullEditor(null);
              setOpenModel(syncedModel);
              setToast(`Modella "${syncedModel.name}" creata e salvata`);
            }
          }}
          onClose={() => setFullEditor(null)}
          onToast={setToast}
        />
      )}

      {importUrlOpen && (
        <ImportModelFromUrlModal
          open={importUrlOpen}
          onClose={() => setImportUrlOpen(false)}
          onConfirmDraft={(draft) => {
            setFullEditor({
              mode: 'create',
              tab: 'anagrafica',
              initialDraft: draft,
              draftKey: `url-${Date.now()}`,
            });
            setToast(
              tr(
                `Dati importati per "${draft.name || 'nuova modella'}": verifica e salva la scheda.`,
                `Data imported for "${draft.name || 'new model'}": review and save the profile.`,
              ),
            );
          }}
        />
      )}

      <MobileBottomNav
        activeView={view === 'booking' && bookingSection === 'projects' ? 'projects' : view}
        appMode={appMode}
        onNavigate={handleNavigate}
        onSwitchMode={handleSwitchMode}
        onOpenMore={() => setMobileMenuOpen(true)}
        conflictCount={conflictCount}
      />

      <MobileMenuDrawer
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        settings={settings}
        activeView={view === 'booking' && bookingSection === 'projects' ? 'projects' : view}
        appMode={appMode}
        onNavigate={handleNavigate}
        onSwitchMode={handleSwitchMode}
        accountingTab={accountingTab}
        onAccountingTab={setAccountingTab}
        managementTab={managementTab}
        onManagementTab={setManagementTab}
        onOpenAi={() => setAiOpen(true)}
        onOpenCommandBar={() => setCommandBarOpen(true)}
        onOpenClientRequests={() => setRequestsInboxOpen(true)}
        onOpenCompliance={handleOpenCompliance}
        users={managementState.users}
        activeUserId={activeUser?.id ?? managementState.activeUserId}
        isRealAdmin={isRealAdmin}
        onSelectSimulatedUser={handleSelectSimulatedUser}
        onOpenProfile={() => setProfileOpen(true)}
        onLogout={handleLogout}
        effectivePermissions={effectivePermissions}
        conflictCount={conflictCount}
        overdueCount={overdueCount}
        complianceCount={complianceCount}
        clientRequestsCount={pendingClientRequestsCount}
      />

      {profileOpen && sessionUser && (
        <ProfileSecurityModal
          open={profileOpen}
          user={sessionUser}
          roleName={sessionUserPermissions?.roleName ?? sessionUser.role}
          onClose={() => setProfileOpen(false)}
          onSaveProfile={handleSaveOwnProfile}
          onToast={setToast}
        />
      )}

      {toast && (
        <div className="fixed top-16 md:top-6 right-4 md:right-6 left-4 md:left-auto z-[70] px-4 py-3 bg-[#111111] text-white text-[13px] font-medium rounded-xl shadow-2xl flex items-center gap-2">
          <Plus className="w-3.5 h-3.5 text-white/60 shrink-0" /> <span className="whitespace-normal break-words">{toast}</span>
        </div>
      )}
    </div>
  );
}

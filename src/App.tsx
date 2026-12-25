import { useEffect, useMemo, useState } from 'react';
import {
  LayoutGrid, List as ListIcon, CheckSquare, Square, Plus, Sparkles, Bookmark, X, Download, Printer,
} from 'lucide-react';
import Sidebar from './components/Sidebar';
import Topbar, { type AppMode } from './components/Topbar';
import { MobileBottomNav, MobileMenuDrawer } from './components/MobileNav';
import ModelCard from './components/ModelCard';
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
import NewPackageModal from './components/packages/NewPackageModal';
import AccountingModule from './components/accounting/AccountingModule';
import ManagementModule from './components/management/ManagementModule';
import ClientRequestsInboxDrawer from './components/ClientRequestsInboxDrawer';
import DashboardView from './components/dashboard/DashboardView';
import GlobalCommandBar from './components/GlobalCommandBar';
import QuickOptionModal from './components/QuickOptionModal';
import { AiCallSheetModal, AiConflictResolverModal } from './components/booking/AiBookingModals';
import InvoicePreviewModal from './components/accounting/InvoicePreviewModal';
import AiSmartPackageModal from './components/packages/AiSmartPackageModal';
import UsageRightsModal from './components/UsageRightsModal';
import RenewalEmailModal from './components/RenewalEmailModal';
import AddEditModelModal from './components/AddEditModelModal';
import ModelFullEditorModal, { type FullEditorTab } from './components/ModelFullEditorModal';
import ContactsModule from './components/contacts/ContactsModule';
import {
  createEmptyContactsState,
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
  getExpiringRightsAlerts,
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
import { loadBookingState, saveBookingState } from './lib/bookingSeed';
import { analyzeConflicts, type BookingConflict } from './lib/bookingAi';
import { loadPackagesState, savePackagesState } from './lib/packageSeed';
import { ACCOUNTING_TODAY, loadAccountingState, saveAccountingState } from './lib/accountingSeed';
import { loadManagementState, saveManagementState } from './lib/managementSeed';
import { computeComplianceAlerts } from './lib/managementAi';
import {
  computeChecklistProgress,
  type AgencyConfig,
  type ConfigSection,
  type Department,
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
  isInvoiceOverdue,
  type AccountingState,
  type AccountingTab,
  type AccountingTransaction,
  type Invoice,
  type ModelPayment,
} from './lib/accountingTypes';
import {
  getDateRange,
  type BookingEvent,
  type BookingProject,
  type BookingState,
  type ModelDayStatus,
} from './lib/bookingTypes';
import type { ClientFeedbackState, CuratedPackage } from './lib/packageTypes';
import {
  DEFAULT_FILTERS, CURRENT_USER,
  type FilterState, type Model, type Package, type PackageVote, type Verdict, type SavedSearch, type ModelSet,
} from './lib/types';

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
        <p>${m.heightCm} cm · ${m.bust}-${m.waist}-${m.hips} · Scarpa ${escapeHtml(m.shoe)}</p>
        <p>${escapeHtml(m.eyes)} · ${escapeHtml(m.hair)} · ${escapeHtml(m.division)}</p>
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
  const { models, loading, error, addModel, updateModel, deleteModel, replaceModels } = useModels();
  const { settings, save: saveSettings } = useAgencySettings();
  const [view, setView] = useState('dashboard');
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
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
    const loaded = loadFromStorage<ModelSet[]>(SETS_STORAGE_KEY, DEFAULT_SETS);
    return Array.isArray(loaded) && loaded.length > 0 ? loaded : DEFAULT_SETS;
  });
  const [activeSetId, setActiveSetId] = useState<string | null>(null);
  const [activeSmartList, setActiveSmartList] = useState<SmartListId | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [compositOpen, setCompositOpen] = useState(false);
  const [settingsSubtypesOpen, setSettingsSubtypesOpen] = useState(false);
  const [bookingState, setBookingState] = useState<BookingState>(() => loadBookingState());
  const [accountingState, setAccountingState] = useState<AccountingState>(() => loadAccountingState());
  const [managementState, setManagementState] = useState<ManagementState>(() => loadManagementState());
  const [appMode, setAppMode] = useState<AppMode>('booking');
  const [accountingTab, setAccountingTab] = useState<AccountingTab>('billing');
  const [managementTab, setManagementTab] = useState<ManagementTab>('roster');
  const [configSection, setConfigSection] = useState<ConfigSection>('tags');
  const [complianceOpen, setComplianceOpen] = useState(false);
  const [curatedPackages, setCuratedPackages] = useState<CuratedPackage[]>(() => loadPackagesState());
  const [activePackageId, setActivePackageId] = useState<string | null>(null);
  const [clientPortal, setClientPortal] = useState<{ pkgId: string; recipientId?: string } | null>(null);
  const [clientRequests, setClientRequests] = useState<ClientRequest[]>(() => loadClientRequests());
  const [requestsInboxOpen, setRequestsInboxOpen] = useState(false);
  const [commandBarOpen, setCommandBarOpen] = useState(false);
  const [dashConflictsOpen, setDashConflictsOpen] = useState(false);
  const [dashCallSheet, setDashCallSheet] = useState<TodayOnSetItem | null>(null);
  const [dashReminderInvoiceId, setDashReminderInvoiceId] = useState<string | null>(null);
  const [previewInvoiceOpenReminder, setPreviewInvoiceOpenReminder] = useState(false);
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
  const [modelModal, setModelModal] = useState<{ mode: 'new' } | { mode: 'edit'; model: Model } | null>(null);
  const [fullEditor, setFullEditor] = useState<{ model: Model; tab: FullEditorTab } | null>(null);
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
    saveBookingState(bookingState);
  }, [bookingState]);

  useEffect(() => {
    saveAccountingState(accountingState);
  }, [accountingState]);

  useEffect(() => {
    saveManagementState(managementState);
  }, [managementState]);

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

  const expiringRights = useMemo(
    () =>
      getExpiringRightsAlerts(usageRights, 30).map(({ contract, daysRemaining }) => ({
        contract,
        daysRemaining,
        modelName: models.find((m) => m.id === contract.modelId)?.name ?? 'Modella',
      })),
    [usageRights, models],
  );

  const handleDismissRightsAlert = (contractId: string) => {
    setUsageRights((prev) =>
      prev.map((c) => (c.id === contractId ? { ...c, reminderDismissed: true } : c)),
    );
    setToast('Avviso nascosto dal radar (contratto ed esclusiva restano attivi)');
  };

  const handleRestoreRightsAlert = (contractId: string) => {
    setUsageRights((prev) =>
      prev.map((c) => (c.id === contractId ? { ...c, reminderDismissed: false } : c)),
    );
    setToast('Avviso riattivato nel Usage & Exclusivity Radar');
  };

  const handleDeleteRightsContract = (contractId: string) => {
    setUsageRights((prev) => prev.filter((c) => c.id !== contractId));
    setToast('Avviso e contratto diritti eliminati');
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
        clientRequests,
      }),
    [models, bookingState, curatedPackages, accountingState, managementState, clientRequests],
  );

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

  const complianceCount = useMemo(
    () => computeComplianceAlerts(models, managementState, bookingState).length,
    [models, managementState, bookingState],
  );

  const activeUser = useMemo(
    () => managementState.users.find((u) => u.id === managementState.activeUserId) ?? managementState.users[0],
    [managementState.users, managementState.activeUserId],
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
    () =>
      models
        .filter((m) => m.status === 'in-town' || m.castings.some((c) => c.outcome === 'confirmed' && c.date === '2026-12-26'))
        .map((m) => m.id),
    [models],
  );

  const smartListCounts = useMemo<Record<SmartListId, number>>(
    () => ({
      today: workingTodayIds.length,
      intown: models.filter((m) => m.status === 'in-town').length,
      mine: models.filter((m) => m.booker === CURRENT_USER).length,
    }),
    [models, workingTodayIds],
  );

  const filtered = useMemo(() => {
    const q = filters.query.trim().toLowerCase();
    return models.filter((m) => {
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
          (m.ethnicity ?? '').toLowerCase().includes(q)
        )
      ) {
        return false;
      }
      if (filters.divisions.length && !filters.divisions.includes(m.division)) return false;
      if (filters.statuses.length && !filters.statuses.includes(m.status)) return false;
      if (filters.mineOnly && m.booker !== CURRENT_USER) return false;
      if (filters.inTownOnly && m.status !== 'in-town') return false;
      if (m.heightCm < filters.heightMin || m.heightCm > filters.heightMax) return false;
      if (m.bust < filters.bustMin || m.bust > filters.bustMax) return false;
      if (m.waist < filters.waistMin || m.waist > filters.waistMax) return false;
      if (m.hips < filters.hipsMin || m.hips > filters.hipsMax) return false;
      if (m.weightKg < filters.weightMin || m.weightKg > filters.weightMax) return false;
      const sizeIt = parseInt(m.sizes.it, 10);
      if (!Number.isNaN(sizeIt) && (sizeIt < filters.sizeMin || sizeIt > filters.sizeMax)) return false;
      const cupIdx = ['A', 'B', 'C', 'D'].indexOf(m.cup);
      if (cupIdx !== -1 && (cupIdx < filters.cupMin || cupIdx > filters.cupMax)) return false;
      const shoe = parseInt(m.shoe, 10);
      if (!Number.isNaN(shoe) && (shoe < filters.shoeMin || shoe > filters.shoeMax)) return false;
      if (
        filters.eyes.length &&
        !filters.eyes.some((e) => (e === 'Marroni' ? m.eyes.startsWith('Marron') : m.eyes === e))
      ) {
        return false;
      }
      if (filters.hair.length && !filters.hair.includes(m.hair)) return false;
      if (filters.hairLengths.length && !filters.hairLengths.includes(m.hairLength)) return false;
      if (filters.ethnicities?.length && !filters.ethnicities.includes(m.ethnicity ?? '')) return false;
      if (filters.tags.length && !filters.tags.some((t) => m.tags.includes(t))) return false;
      for (const [key, val] of Object.entries(filters.traits)) {
        if (val === 'any') continue;
        const bool = val === 'yes';
        if (m.traits[key as keyof Model['traits']] !== bool) return false;
      }
      return true;
    });
  }, [models, filters, sets, activeSetId, activeSmartList, workingTodayIds, aiModelIdsFilter]);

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
    setCuratedPackages((prev) =>
      prev.map((p) => (p.id === id ? { ...updater(p), updatedAt: new Date().toISOString() } : p)),
    );
  };

  const createCuratedPackage = (pkg: CuratedPackage) => {
    setCuratedPackages((prev) => [pkg, ...prev]);
    setActivePackageId(pkg.id);
    setView('packages');
  };

  const deleteCuratedPackage = (id: string) => {
    setCuratedPackages((prev) => prev.filter((p) => p.id !== id));
    if (activePackageId === id) setActivePackageId(null);
    if (clientPortal?.pkgId === id) setClientPortal(null);
    setToast('Package eliminato');
  };

  const handleCreateCuratedFromSelection = (payload: {
    title: string;
    client: string;
    projectId?: string;
    expiresAt: string;
    role: string;
    note: string;
    modelIds: string[];
  }) => {
    const now = new Date().toISOString();
    const modelMap = new Map(models.map((m) => [m.id, m]));
    const pkg: CuratedPackage = {
      id: `pkg-${Date.now()}`,
      title: payload.title,
      client: payload.client,
      projectId: payload.projectId,
      status: 'draft',
      expiresAt: payload.expiresAt,
      booker: CURRENT_USER,
      emailSubject: `${settings.logoText} × ${payload.client} — ${payload.title}`,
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
          note: '',
        };
      }),
      recipients: [],
      feedbacks: [],
      createdAt: now,
      updatedAt: now,
    };
    createCuratedPackage(pkg);
    setCreateOpen(false);
    setSelectedIds([]);
    setToast('Smart Package creato: pronto per la curatela e l’invio.');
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
    setClientPortal({ pkgId, recipientId });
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
          title: req.pkgTitle,
          category: 'Client Request',
          booker: CURRENT_USER,
          estimatedFee: req.offeredFeeEur ?? 0,
          commissionPct: 20,
          expenses: [],
          recipients: [req.recipientEmail],
          packageIds: [req.pkgId],
          notes: noteParts.join(' '),
          createdAt: now.slice(0, 10),
        };
        matchedProject = newProj;
        nextProjects = [newProj, ...prev.projects];
      } else if (req.offeredFeeEur && matchedProject.estimatedFee === 0) {
        nextProjects = prev.projects.map((p) =>
          p.id === matchedProject!.id ? { ...p, estimatedFee: req.offeredFeeEur! } : p,
        );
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

      return {
        ...prev,
        projects: nextProjects,
        events: [newEvent, ...prev.events],
      };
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
        estimatedFeeEur: req.offeredFeeEur ?? existingProj?.estimatedFee ?? 0,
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
    setBookingState((prev) => ({
      ...prev,
      events: prev.events.map((ev) => {
        if (ev.id !== eventId) return ev;
        const dates = getDateRange(ev.startDate, ev.endDate);
        return {
          ...ev,
          type: 'job',
          title: ev.title.replace(/opzione/i, 'Job Confermato'),
          assignments: ev.assignments.map((a) => ({
            ...a,
            dayStatuses: Object.fromEntries(dates.map((d) => [d, 'confirmed' as ModelDayStatus])),
          })),
        };
      }),
    }));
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
      estimatedFeeEur: proj?.estimatedFee || 6500,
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
      setFilters({ ...DEFAULT_FILTERS, ...cmd.filters });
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
          estimatedFee: 4500,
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

  const handleNavigate = (next: string) => {
    if (next === 'accounting') {
      setAppMode('accounting');
    } else if (next === 'management') {
      setAppMode('management');
    } else if (next !== 'settings') {
      setAppMode('booking');
    }
    setView(next);
  };

  const handleSwitchMode = (mode: AppMode) => {
    setAppMode(mode);
    if (mode === 'accounting') {
      setView('accounting');
    } else if (mode === 'management') {
      setView('management');
    } else {
      setView('booking');
    }
  };

  const handleOpenManagementTab = (tab: ManagementTab) => {
    setAppMode('management');
    setManagementTab(tab);
    setView('management');
  };

  const handleOpenCompliance = () => {
    setAppMode('management');
    setView('management');
    setComplianceOpen(true);
  };

  const handleSelectSimulatedUser = (userId: string) => {
    setManagementState((prev) => ({ ...prev, activeUserId: userId }));
    const u = managementState.users.find((x) => x.id === userId);
    if (u) setToast(`Simulazione ruolo attiva: ${u.role} (${u.name})`);
  };

  const handleUpdateModelGovernance = (modelId: string, patch: Partial<ModelGovernanceRecord>) => {
    setManagementState((prev) => {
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
      return {
        ...prev,
        modelGovernance: {
          ...prev.modelGovernance,
          [modelId]: { ...existing, ...patch },
        },
      };
    });

    // Live sync individual model commission % to uninvoiced Accounting work_day/buyout transactions
    if (typeof patch.commissionPct === 'number') {
      const nextPct = patch.commissionPct;
      setAccountingState((prev) => ({
        ...prev,
        transactions: prev.transactions.map((t) => {
          if (t.modelId !== modelId || t.invoiced) return t;
          if (t.category !== 'work_day' && t.category !== 'buyout') return t;
          const calc = computeTransactionAmounts(t.amount, t.category, nextPct);
          return { ...t, ...calc };
        }),
      }));
    }
  };

  const handleCreateDepartment = (dept: Omit<Department, 'id'>): string => {
    const id = `dept-${Date.now()}`;
    setManagementState((prev) => ({
      ...prev,
      departments: [...prev.departments, { ...dept, id }],
    }));
    return id;
  };

  const handleUpdateDivisions = (websiteDivisions: WebsiteDivision[]) => {
    setManagementState((prev) => ({ ...prev, websiteDivisions }));
  };

  const handleUpdateConfig = (config: AgencyConfig) => {
    setManagementState((prev) => ({ ...prev, config }));
  };

  const handleUpdatePermission = (userId: string, key: PermissionPolicyKey, level: PermissionLevel) => {
    setManagementState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === userId ? { ...u, permissions: { ...u.permissions, [key]: level } } : u,
      ),
    }));
  };

  const handleToggleUserDepartment = (userId: string, deptId: string) => {
    setManagementState((prev) => ({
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

  const handleAddTransaction = (tx: AccountingTransaction) => {
    const modelComm = managementState.modelGovernance[tx.modelId]?.commissionPct;
    const enriched =
      typeof modelComm === 'number' && (tx.category === 'work_day' || tx.category === 'buyout')
        ? { ...tx, ...computeTransactionAmounts(tx.amount, tx.category, modelComm) }
        : tx;
    setAccountingState((prev) => ({
      ...prev,
      transactions: [enriched, ...prev.transactions],
    }));
  };

  const handleToggleBillable = (txId: string) => {
    setAccountingState((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) =>
        t.id === txId && !t.invoiced ? { ...t, billable: !t.billable } : t,
      ),
    }));
  };

  const handleSetAllProjectBillable = (projectId: string) => {
    setAccountingState((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) =>
        t.projectId === projectId && !t.invoiced ? { ...t, billable: true } : t,
      ),
    }));
    setToast('Tutte le transazioni del progetto sono state marcate come Billable');
  };

  const handleDeleteTransaction = (txId: string) => {
    setAccountingState((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => t.id !== txId || t.invoiced),
    }));
    setToast('Transazione eliminata');
  };

  const handleToggleClientPaid = (txId: string) => {
    setAccountingState((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) =>
        t.id === txId ? { ...t, clientPaid: !t.clientPaid } : t,
      ),
    }));
  };

  const handleCreateInvoice = (invoice: Invoice, txIds: string[]) => {
    const idSet = new Set(txIds);
    setAccountingState((prev) => ({
      ...prev,
      invoices: [invoice, ...prev.invoices],
      transactions: prev.transactions.map((t) =>
        idSet.has(t.id) ? { ...t, invoiced: true, invoiceId: invoice.id, billable: true } : t,
      ),
    }));
  };

  const handleConfirmInvoice = (invoiceId: string, invoiceNumber: string, issueDate: string) => {
    setAccountingState((prev) => ({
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
    setAccountingState((prev) => {
      const target = prev.invoices.find((i) => i.id === invoiceId);
      const txIdSet = new Set(target?.transactionIds ?? []);
      return {
        ...prev,
        invoices: prev.invoices.map((inv) =>
          inv.id === invoiceId
            ? {
                ...inv,
                status: paid ? 'paid' : 'issued',
                paidDate: paid ? paidDate ?? ACCOUNTING_TODAY : undefined,
              }
            : inv,
        ),
        transactions: prev.transactions.map((t) =>
          txIdSet.has(t.id) ? { ...t, clientPaid: paid } : t,
        ),
      };
    });
    setToast(paid ? 'Fattura segnata come Paid — saldi modelle aggiornati' : 'Fattura riportata su Not Paid');
  };

  const handleCreateModelPayment = (payment: ModelPayment) => {
    const txIdSet = new Set(payment.transactionIds);
    setAccountingState((prev) => ({
      ...prev,
      modelPayments: [payment, ...prev.modelPayments],
      transactions: prev.transactions.map((t) =>
        txIdSet.has(t.id) ? { ...t, modelPaid: true, modelPaymentId: payment.id } : t,
      ),
    }));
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
    setFilters({ ...DEFAULT_FILTERS });
    clearBrowserContext();
  };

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
            onBack={() => setClientPortal(null)}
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

  const commonTopbarProps = {
    settings,
    activeView: view,
    onNavigate: handleNavigate,
    appMode,
    onSwitchMode: handleSwitchMode,
    onOpenManagementTab: handleOpenManagementTab,
    onOpenCompliance: handleOpenCompliance,
    users: managementState.users,
    activeUserId: managementState.activeUserId,
    onSelectSimulatedUser: handleSelectSimulatedUser,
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
          view={view}
          onNavigate={handleNavigate}
          onOpenAi={() => setAiOpen(true)}
          settings={settings}
          appMode={appMode}
          accountingTab={accountingTab}
          onAccountingTab={setAccountingTab}
          managementTab={managementTab}
          onManagementTab={setManagementTab}
        />
      </div>

      <div className="flex-1 flex flex-col min-w-0 overflow-x-hidden">
        {view === 'dashboard' && (
          <>
            <Topbar
              {...commonTopbarProps}
              query={filters.query}
              onQuery={(q) => {
                setFilters({ ...filters, query: q });
                if (q.trim()) setView('browser');
              }}
              placeholder="Cerca modelle, clienti o usa ⌘K per comandi AI…"
            />
            <DashboardView
              metrics={dashboardMetrics}
              userName={activeUser?.name ?? CURRENT_USER}
              agencyName={settings.name}
              expiringRights={expiringRights}
              onProposeRenewal={setRenewalContract}
              onDismissRightsAlert={handleDismissRightsAlert}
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
                setAppMode('booking');
                setView('booking');
              }}
              onOpenPackages={() => {
                setAppMode('booking');
                setView('packages');
              }}
              onOpenAccounting={() => {
                setAppMode('accounting');
                setAccountingTab('invoices');
                setView('accounting');
              }}
              onOpenAiPackageBuilder={() => setAiPackageBrief('')}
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
              placeholder="Cerca per nome, tag, booker, città o descrizione…"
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

                    <button
                      onClick={() => setModelModal({ mode: 'new' })}
                      className="flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-[12.5px] font-semibold text-white bg-[#111111] rounded-lg hover:bg-[#2A2A2A] transition-colors"
                    >
                      <Plus className="w-4 h-4" /> <span className="hidden sm:inline">Add New Model</span><span className="sm:hidden">New</span>
                    </button>

                    {aiSummary && (
                      <button
                        onClick={() => {
                          setAiSummary(null);
                          setAiModelIdsFilter(null);
                          setFilters({ ...DEFAULT_FILTERS, query: '' });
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
                          <p className="font-semibold text-[#111111] truncate">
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
                          onClick={() => setModelModal({ mode: 'new' })}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111111] text-white text-[13px] font-semibold hover:bg-[#2A2A2A]"
                        >
                          <Plus className="w-4 h-4" /> Add New Model
                        </button>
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
              placeholder="Cerca package per titolo, cliente o booker…"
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
              placeholder="Cerca progetti o modelle…"
            />
            <main className="flex-1 overflow-hidden">
              <BookingModule
                models={models}
                settings={settings}
                sets={sets}
                savedSearches={savedSearches}
                packages={packages}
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
                onToggleTxBillable={handleToggleBillable}
                onSetAllProjectBillable={handleSetAllProjectBillable}
                onDeleteAccountingTx={handleDeleteTransaction}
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
                bookerNames={bookerNames}
                onCreateProjectWithRights={({ project, event, rightsContracts }) => {
                  setBookingState((prev) => ({
                    ...prev,
                    projects: [project, ...prev.projects],
                    events: [event, ...prev.events],
                  }));
                  if (rightsContracts.length > 0) {
                    setUsageRights((prev) => [...rightsContracts, ...prev]);
                  }
                  setToast(`Progetto "${project.title}" creato e salvato`);
                }}
                focusTarget={bookingFocus}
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
              placeholder="Cerca transazioni, clienti o modelle…"
            />
            <main className="flex-1 overflow-hidden">
              {activeUser?.permissions.AccessAccounting === 'NO_ACCESS' ? (
                <div className="h-full flex items-center justify-center p-8">
                  <div className="max-w-md w-full rounded-2xl border border-[#E5E5E5] bg-white p-8 text-center space-y-4">
                    <div className="w-12 h-12 rounded-xl bg-red-50 text-red-600 flex items-center justify-center mx-auto font-bold text-lg">
                      !
                    </div>
                    <h2 className="text-[17px] font-semibold text-[#111111]">Accesso ad Accounting limitato</h2>
                    <p className="text-[13px] text-[#6B6B6B]">
                      Il ruolo simulato <strong>{activeUser.role}</strong> ({activeUser.name}) ha permesso <strong>NO ACCESS</strong> sulla policy <code>AccessAccounting</code>.
                    </p>
                    <button
                      onClick={() => handleSelectSimulatedUser(managementState.users[0].id)}
                      className="px-4 py-2 rounded-lg bg-[#111111] text-white text-[12.5px] font-semibold hover:bg-[#2A2A2A]"
                    >
                      Torna ad Agency Manager
                    </button>
                  </div>
                </div>
              ) : (
                <AccountingModule
                  accounting={accountingState}
                  booking={bookingState}
                  models={models}
                  settings={settings}
                  activeTab={accountingTab}
                  onTabChange={setAccountingTab}
                  searchQuery={filters.query}
                  expiringRights={expiringRights}
                  onProposeRenewal={setRenewalContract}
                  onDismissRightsAlert={handleDismissRightsAlert}
                  onDeleteRightsContract={handleDeleteRightsContract}
                  onAddTransaction={handleAddTransaction}
                  onToggleBillable={handleToggleBillable}
                  onToggleClientPaid={handleToggleClientPaid}
                  onCreateInvoice={handleCreateInvoice}
                  onConfirmInvoice={handleConfirmInvoice}
                  onToggleInvoicePaid={handleToggleInvoicePaid}
                  onCreateModelPayment={handleCreateModelPayment}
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
              placeholder="Cerca brand, contatti referenti o mother agency…"
            />
            <main className="flex-1 overflow-hidden">
              <ContactsModule
                state={contactsState}
                searchQuery={filters.query}
                focusTarget={contactsFocus}
                onSaveClient={(client: ClientBrand, syncedContacts?: ContactPerson[]) => {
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
                }}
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
              placeholder="Cerca modelle, mother agency o booker…"
            />
            <main className="flex-1 overflow-hidden">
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
                onCreateDepartment={handleCreateDepartment}
                onUpdateDivisions={handleUpdateDivisions}
                onUpdateConfig={handleUpdateConfig}
                onSelectSimulatedUser={handleSelectSimulatedUser}
                onUpdatePermission={handleUpdatePermission}
                onToggleUserDepartment={handleToggleUserDepartment}
                onToast={setToast}
              />
            </main>
          </>
        )}

        {view === 'settings' && (
          <>
            <Topbar
              {...commonTopbarProps}
              query=""
              onQuery={() => {}}
              placeholder="Cerca nelle impostazioni…"
            />
            <main className="flex-1 overflow-y-auto">
              <SettingsView
                settings={settings}
                onSave={saveSettings}
                subtypes={bookingState.subtypes}
                onOpenSubtypes={() => setSettingsSubtypesOpen(true)}
                onExportDatabase={() => {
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
                    savedSearches,
                    sets,
                  });
                  downloadDatabaseJson(payload);
                  setToast('Backup JSON del database esportato');
                }}
                onImportDatabase={async (file) => {
                  try {
                    const raw = await file.text();
                    const parsed = parseDatabaseBackupJson(raw);
                    replaceModels(parsed.models);
                    await saveSettings(parsed.agencySettings);
                    setBookingState(parsed.booking);
                    setCuratedPackages(parsed.curatedPackages);
                    setAccountingState(parsed.accounting);
                    setManagementState(parsed.management);
                    setContactsState(parsed.contacts);
                    setClientRequests(parsed.clientRequests);
                    setUsageRights(parsed.usageRights);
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
        onClose={() => setOpenModel(null)}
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
        onDeleteRightsContract={handleDeleteRightsContract}
        onEditModel={(m, tab) => setFullEditor({ model: m, tab: tab ?? 'anagrafica' })}
        onDeleteModel={(id) => {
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
        }}
      />

      {aiOpen && (
        <AiCopilotModal
          onClose={() => setAiOpen(false)}
          onApply={(f, summary) => {
            setFilters({ ...DEFAULT_FILTERS, ...f });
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
          onClose={() => setCreateOpen(false)}
          onCreate={handleCreateCuratedFromSelection}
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
                    <img src={m.cover} alt={m.name} className="w-full aspect-[3/4] object-cover" />
                    <div className="p-3">
                      <p className="text-[13px] font-semibold text-[#111111]">{m.name}</p>
                      <p className="text-[11px] text-[#6B6B6B]">{m.heightCm} cm · {m.bust}–{m.waist}–{m.hips} · Scarpa {m.shoe}</p>
                      <p className="text-[10.5px] text-[#8A8A8A] mt-0.5">{m.eyes} · {m.hair} · {m.division}</p>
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
          if (next === 'accounting') setAppMode('accounting');
          else if (next === 'management') setAppMode('management');
          else if (next !== 'settings') setAppMode('booking');
          setView(next);
        }}
        onOpenModel={setOpenModel}
        onOpenModelsInBrowser={(modelIds, label) => {
          setActiveSetId(null);
          setActiveSmartList(null);
          setFilters({ ...DEFAULT_FILTERS });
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
            initialShowReminder={previewInvoiceOpenReminder}
            onConfirmInvoice={handleConfirmInvoice}
            onTogglePaid={handleToggleInvoicePaid}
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

      {renewalContract && (
        <RenewalEmailModal
          contract={renewalContract}
          model={models.find((m) => m.id === renewalContract.modelId)}
          agencyName={settings.name}
          bookerName={activeUser?.name ?? CURRENT_USER}
          onSend={(via, extensionMonths, proposedFeeEur) => {
            const targetId = renewalContract.id;
            const targetClient = renewalContract.client;
            const sentAt = new Date().toISOString();
            setUsageRights((prev) =>
              prev.map((c) =>
                c.id === targetId
                  ? {
                      ...c,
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

      {modelModal && (
        <AddEditModelModal
          initialModel={modelModal.mode === 'edit' ? modelModal.model : null}
          departments={managementState.departments}
          motherAgencies={contactsState.motherAgencies}
          bookerNames={bookerNames}
          initialCommissionPct={
            modelModal.mode === 'edit'
              ? managementState.modelGovernance[modelModal.model.id]?.commissionPct ?? 20
              : 20
          }
          initialDepartmentId={
            modelModal.mode === 'edit'
              ? managementState.modelGovernance[modelModal.model.id]?.departmentId
              : managementState.departments[0]?.id
          }
          onSave={({ model, departmentId, commissionPct, isEdit }) => {
            if (isEdit) {
              updateModel(model);
              if (openModel?.id === model.id) setOpenModel(model);
            } else {
              addModel(model);
            }
            handleUpdateModelGovernance(model.id, { departmentId, commissionPct });
            setModelModal(null);
            setToast(isEdit ? 'Scheda modella aggiornata' : `Modella "${model.name}" aggiunta al roster`);
          }}
          onClose={() => setModelModal(null)}
        />
      )}

      {fullEditor && (
        <ModelFullEditorModal
          model={fullEditor.model}
          initialTab={fullEditor.tab}
          departments={managementState.departments}
          motherAgencies={contactsState.motherAgencies}
          bookerNames={bookerNames}
          initialCommissionPct={
            managementState.modelGovernance[fullEditor.model.id]?.commissionPct ?? 20
          }
          initialDepartmentId={
            managementState.modelGovernance[fullEditor.model.id]?.departmentId
          }
          onSave={({ model, departmentId, commissionPct }) => {
            updateModel(model);
            if (openModel?.id === model.id) setOpenModel(model);
            setFullEditor((prev) => (prev ? { ...prev, model } : null));
            handleUpdateModelGovernance(model.id, {
              ...(departmentId ? { departmentId } : {}),
              commissionPct,
            });
          }}
          onClose={() => setFullEditor(null)}
          onToast={setToast}
        />
      )}

      <MobileBottomNav
        activeView={view}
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
        activeView={view}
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
        activeUserId={managementState.activeUserId}
        onSelectSimulatedUser={handleSelectSimulatedUser}
        conflictCount={conflictCount}
        overdueCount={overdueCount}
        complianceCount={complianceCount}
        clientRequestsCount={pendingClientRequestsCount}
      />

      {toast && (
        <div className="fixed top-16 md:top-6 right-4 md:right-6 left-4 md:left-auto z-[70] px-4 py-3 bg-[#111111] text-white text-[13px] font-medium rounded-xl shadow-2xl flex items-center gap-2">
          <Plus className="w-3.5 h-3.5 text-white/60 shrink-0" /> <span className="truncate">{toast}</span>
        </div>
      )}
    </div>
  );
}

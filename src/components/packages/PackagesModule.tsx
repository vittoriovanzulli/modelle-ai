import { useMemo, useState } from 'react';
import {
  Archive, ArchiveRestore, ArrowDown, ArrowUp, BookOpen, Check, ChevronLeft, Copy, ExternalLink, Flame,
  GripVertical, Heart, Link2, MessageSquare, Plus, Send, Sparkles, Star, Trash2,
} from 'lucide-react';
import { CURRENT_USER, type AgencySettings, type FilterState, type Model, type ModelSet, type SavedSearch } from '../../lib/types';
import type { BookingProject } from '../../lib/bookingTypes';
import {
  DEFAULT_PACKAGE_ROLES,
  PACKAGE_STATUS_LABELS,
  PACKAGE_STATUS_STYLES,
  buildArchiveTogglePatch,
  getPackageBucket,
  type CuratedPackage,
  type PackageBucket,
  type PackageModelBooks,
  type PackageModelItem,
  type PackageStatus,
} from '../../lib/packageTypes';
import { computeEngagementRadar, generateCoverPitch, type BriefBuildResult } from '../../lib/packageAi';
import BookEditorModal from './BookEditorModal';
import AddModelsToPackageModal from './AddModelsToPackageModal';
import AddRecipientsDrawer from './AddRecipientsDrawer';
import AiSmartPackageModal from './AiSmartPackageModal';
import NewPackageModal from './NewPackageModal';
import PackageListCard, { PackageStatusTabs } from './PackageListCard';
import type { UsageRightsContract } from '../../lib/usageRightsTypes';
import AdaptiveCoverImg from '../AdaptiveCoverImg';
import { getPolaroidCategory, usePolasCategories } from '../../lib/polasCategories';

interface Props {
  packages: CuratedPackage[];
  models: Model[];
  sets: ModelSet[];
  savedSearches?: SavedSearch[];
  onSaveSearch?: (name: string, filters: FilterState) => void;
  onDeleteSavedSearch?: (id: string) => void;
  onAddSet?: (name: string) => void;
  onDeleteSet?: (id: string) => void;
  projects: BookingProject[];
  settings: AgencySettings;
  searchQuery?: string;
  activePackageId: string | null;
  onSelectPackage: (id: string | null) => void;
  onCreatePackage: (pkg: CuratedPackage) => void;
  onUpdatePackage: (id: string, updater: (pkg: CuratedPackage) => CuratedPackage) => void;
  onDeletePackage: (id: string) => void;
  onOpenClientPortal: (pkgId: string, recipientId?: string) => void;
  onToast: (msg: string) => void;
  usageRights?: UsageRightsContract[];
}

type WorkspaceTab = 'curate' | 'tracking' | 'feedback';

export default function PackagesModule({
  packages,
  models,
  sets,
  savedSearches = [],
  onSaveSearch,
  onDeleteSavedSearch,
  onAddSet,
  onDeleteSet,
  projects,
  settings,
  searchQuery = '',
  activePackageId,
  onSelectPackage,
  onCreatePackage,
  onUpdatePackage,
  onDeletePackage,
  onOpenClientPortal,
  onToast,
  usageRights = [],
}: Props) {
  const [tab, setTab] = useState<WorkspaceTab>('curate');
  const [aiBuilderOpen, setAiBuilderOpen] = useState(false);
  const [newPkgOpen, setNewPkgOpen] = useState(false);
  const [addModelsOpen, setAddModelsOpen] = useState(false);
  const [recipientsOpen, setRecipientsOpen] = useState(false);
  const [editingBookModelId, setEditingBookModelId] = useState<string | null>(null);
  const [editingNoteModelId, setEditingNoteModelId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [customRoleDraft, setCustomRoleDraft] = useState('');
  const [extraRoles, setExtraRoles] = useState<string[]>([]);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [dragModelId, setDragModelId] = useState<string | null>(null);
  const [activeBucket, setActiveBucket] = useState<PackageBucket>(() =>
    packages.some((p) => getPackageBucket(p) === 'sent') ? 'sent' : 'draft',
  );
  const [quickRecipientsPkgId, setQuickRecipientsPkgId] = useState<string | null>(null);

  const { categories: polasCategories } = usePolasCategories();
  const modelMap = useMemo(() => new Map(models.map((m) => [m.id, m])), [models]);
  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);

  const filteredPackages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return packages;
    return packages.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.client.toLowerCase().includes(q) ||
        p.booker.toLowerCase().includes(q),
    );
  }, [packages, searchQuery]);

  const bucketCounts = useMemo<Record<PackageBucket, number>>(() => {
    const counts: Record<PackageBucket, number> = { draft: 0, sent: 0, archived: 0 };
    for (const pkg of filteredPackages) {
      counts[getPackageBucket(pkg)] += 1;
    }
    return counts;
  }, [filteredPackages]);

  const visibleBucketPackages = useMemo(
    () =>
      filteredPackages
        .filter((pkg) => getPackageBucket(pkg) === activeBucket)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [filteredPackages, activeBucket],
  );

  const quickRecipientsPkg = quickRecipientsPkgId
    ? packages.find((p) => p.id === quickRecipientsPkgId) ?? null
    : null;

  const activePkg = activePackageId ? packages.find((p) => p.id === activePackageId) : undefined;

  const allRoles = useMemo(() => {
    const set = new Set<string>([...DEFAULT_PACKAGE_ROLES, ...extraRoles]);
    if (activePkg) {
      for (const it of activePkg.items) set.add(it.role);
    }
    return Array.from(set);
  }, [extraRoles, activePkg]);

  const radarInsights = useMemo(
    () => (activePkg ? computeEngagementRadar(activePkg, models) : []),
    [activePkg, models],
  );

  const handleCreateManual = (payload: {
    title: string;
    client: string;
    projectId?: string;
    expiresAt: string;
    role: string;
    note: string;
    modelIds: string[];
    selectedPolasCategories?: string[];
  }) => {
    const now = new Date().toISOString();
    const pkg: CuratedPackage = {
      id: `pkg-${Date.now()}`,
      title: payload.title,
      client: payload.client,
      projectId: payload.projectId,
      status: 'draft',
      expiresAt: payload.expiresAt,
      booker: CURRENT_USER,
      emailSubject: `${settings.logoText} × ${payload.client} — ${payload.title}`,
      emailBody: payload.note || `Gentile Team ${payload.client},\n\ndi seguito la selezione curata per il vostro progetto.`,
      items: payload.modelIds.map((id) => {
        const m = modelMap.get(id);
        return {
          modelId: id,
          role: payload.role,
          books: { portfolio: true, digitals: true, video: true },
          selectedPhotos: m ? m.photos.slice(0, 3) : [],
          selectedPolasCategories: payload.selectedPolasCategories?.length
            ? [...payload.selectedPolasCategories]
            : undefined,
          note: '',
        };
      }),
      recipients: [],
      feedbacks: [],
      createdAt: now,
      updatedAt: now,
    };
    onCreatePackage(pkg);
    setNewPkgOpen(false);
    onSelectPackage(pkg.id);
    setTab('curate');
    onToast(`Package "${pkg.title}" creato`);
  };

  const handleCreateFromAI = (built: BriefBuildResult) => {
    const now = new Date().toISOString();
    const pkg: CuratedPackage = {
      id: `pkg-ai-${Date.now()}`,
      title: built.title,
      client: built.client,
      projectId: built.projectId,
      status: 'draft',
      expiresAt: '2027-01-18',
      booker: CURRENT_USER,
      emailSubject: built.emailSubject,
      emailBody: built.emailBody,
      items: built.items,
      recipients: [],
      feedbacks: [],
      createdAt: now,
      updatedAt: now,
    };
    onCreatePackage(pkg);
    setAiBuilderOpen(false);
    onSelectPackage(pkg.id);
    setTab('curate');
    onToast(`Package AI creato con ${pkg.items.length} talenti`);
  };

  const moveItem = (modelId: string, dir: -1 | 1) => {
    if (!activePkg) return;
    onUpdatePackage(activePkg.id, (p) => {
      const idx = p.items.findIndex((i) => i.modelId === modelId);
      const next = idx + dir;
      if (idx < 0 || next < 0 || next >= p.items.length) return p;
      const copy = [...p.items];
      [copy[idx], copy[next]] = [copy[next], copy[idx]];
      return { ...p, items: copy, updatedAt: new Date().toISOString() };
    });
  };

  const reorderByDrop = (targetModelId: string) => {
    if (!activePkg || !dragModelId || dragModelId === targetModelId) return;
    onUpdatePackage(activePkg.id, (p) => {
      const from = p.items.findIndex((i) => i.modelId === dragModelId);
      const to = p.items.findIndex((i) => i.modelId === targetModelId);
      if (from < 0 || to < 0) return p;
      const copy = [...p.items];
      const [moved] = copy.splice(from, 1);
      copy.splice(to, 0, moved);
      return { ...p, items: copy, updatedAt: new Date().toISOString() };
    });
    setDragModelId(null);
  };

  const updateItem = (modelId: string, patch: Partial<PackageModelItem>) => {
    if (!activePkg) return;
    onUpdatePackage(activePkg.id, (p) => ({
      ...p,
      items: p.items.map((i) => (i.modelId === modelId ? { ...i, ...patch } : i)),
      updatedAt: new Date().toISOString(),
    }));
  };

  const toggleItemBook = (modelId: string, book: keyof PackageModelBooks) => {
    if (!activePkg) return;
    onUpdatePackage(activePkg.id, (p) => ({
      ...p,
      items: p.items.map((i) =>
        i.modelId === modelId ? { ...i, books: { ...i.books, [book]: !i.books[book] } } : i,
      ),
      updatedAt: new Date().toISOString(),
    }));
  };

  const toggleItemPolasCategory = (modelId: string, category: string | 'ALL') => {
    if (!activePkg) return;
    onUpdatePackage(activePkg.id, (p) => ({
      ...p,
      items: p.items.map((i) => {
        if (i.modelId !== modelId) return i;
        if (category === 'ALL') {
          return { ...i, selectedPolasCategories: undefined };
        }
        const curr = i.selectedPolasCategories ?? [];
        const next = curr.includes(category)
          ? curr.filter((c) => c !== category)
          : [...curr, category];
        return { ...i, selectedPolasCategories: next.length > 0 ? next : undefined };
      }),
      updatedAt: new Date().toISOString(),
    }));
  };

  const removeItem = (modelId: string) => {
    if (!activePkg) return;
    onUpdatePackage(activePkg.id, (p) => ({
      ...p,
      items: p.items.filter((i) => i.modelId !== modelId),
      updatedAt: new Date().toISOString(),
    }));
  };

  const applyAiCoverPitchAndNotes = () => {
    if (!activePkg) return;
    const res = generateCoverPitch(activePkg, models, settings);
    onUpdatePackage(activePkg.id, (p) => ({
      ...p,
      emailSubject: res.emailSubject,
      emailBody: res.emailBody,
      items: p.items.map((i) => ({
        ...i,
        aiMicroNote: res.microNotes[i.modelId] ?? i.aiMicroNote,
      })),
      updatedAt: new Date().toISOString(),
    }));
    onToast('AI Cover Pitch e micro-note strategiche generate');
  };

  const copyTrackedLink = (pkg: CuratedPackage, token: string) => {
    const url = `${window.location.origin}${window.location.pathname}#/package/${pkg.id}?t=${token}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedToken(token);
    onToast('Link univoco tracciato copiato');
    setTimeout(() => setCopiedToken(null), 2000);
  };

  const duplicatePackage = (pkg: CuratedPackage) => {
    const now = new Date().toISOString();
    const copy: CuratedPackage = {
      ...pkg,
      id: `pkg-${Date.now()}`,
      title: `${pkg.title} (Copia)`,
      status: 'draft',
      recipients: [],
      feedbacks: [],
      items: pkg.items.map((i) => ({
        ...i,
        books: { ...i.books },
        selectedPhotos: [...i.selectedPhotos],
        selectedPolasCategories: i.selectedPolasCategories
          ? [...i.selectedPolasCategories]
          : undefined,
      })),
      createdAt: now,
      updatedAt: now,
    };
    onCreatePackage(copy);
    setActiveBucket('draft');
    onSelectPackage(copy.id);
    onToast(`Package "${pkg.title}" duplicato`);
  };

  const toggleArchivePackage = (pkg: CuratedPackage) => {
    const wasArchived = getPackageBucket(pkg) === 'archived';
    const patch = buildArchiveTogglePatch(pkg);
    onUpdatePackage(pkg.id, (p) => ({ ...p, ...patch }));
    onToast(
      wasArchived
        ? `Package "${pkg.title}" ripristinato in Bozze`
        : `Package "${pkg.title}" spostato in Archiviati`,
    );
  };

  // --- PACKAGES LIST VIEW ---
  if (!activePkg) {
    return (
      <div className="h-full overflow-y-auto px-3.5 sm:px-8 py-4 sm:py-6 pb-24 md:pb-6">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
            <div>
              <h1 className="text-xl font-semibold text-[#111111] tracking-tight">Smart Packages</h1>
              <p className="text-[13px] text-[#8A8A8A] mt-0.5">
                Curatela presentazioni cliente, link tracciati, client portal interattivo e brief AI.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setAiBuilderOpen(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#111111] text-white text-[12.5px] font-semibold hover:bg-[#2A2A2A] transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" /> Genera Package da Brief Client
              </button>
              <button
                onClick={() => setNewPkgOpen(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E5E5E5] bg-white text-[12.5px] font-semibold text-[#111111] hover:border-[#111111] transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> New Package
              </button>
            </div>
          </div>

          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <PackageStatusTabs
              activeBucket={activeBucket}
              counts={bucketCounts}
              onChange={setActiveBucket}
            />
            <p className="text-[12px] text-[#8A8A8A] tabular-nums">
              {visibleBucketPackages.length}{' '}
              {visibleBucketPackages.length === 1 ? 'pacchetto' : 'pacchetti'}
            </p>
          </div>

          {visibleBucketPackages.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D4D4D4] bg-white py-16 px-4 text-center space-y-3">
              <p className="text-[14px] font-semibold text-[#111111]">
                {activeBucket === 'draft'
                  ? 'Nessuna bozza presente'
                  : activeBucket === 'sent'
                    ? 'Nessun package inviato al momento'
                    : 'Nessun package archiviato'}
              </p>
              <p className="text-[12.5px] text-[#8A8A8A] max-w-md mx-auto">
                {activeBucket === 'draft'
                  ? 'Crea un nuovo pacchetto o genera una selezione automatica dal brief di un cliente.'
                  : activeBucket === 'sent'
                    ? 'Aggiungi almeno un destinatario da una bozza per avviare il tracking aperture e shortlist.'
                    : 'I pacchetti scaduti o archiviati manualmente vengono raccolti qui e possono essere ripristinati in Bozza.'}
              </p>
              {activeBucket !== 'archived' && (
                <button
                  type="button"
                  onClick={() => setNewPkgOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> New Package
                </button>
              )}
            </div>
          ) : (
            <div className="grid gap-3">
              {visibleBucketPackages.map((pkg) => {
                const proj = pkg.projectId ? projectMap.get(pkg.projectId) : undefined;
                return (
                  <PackageListCard
                    key={pkg.id}
                    pkg={pkg}
                    models={models}
                    project={proj}
                    onOpenEditor={() => {
                      onSelectPackage(pkg.id);
                      setTab('curate');
                    }}
                    onOpenClientPortal={() => onOpenClientPortal(pkg.id)}
                    onOpenRecipients={() => setQuickRecipientsPkgId(pkg.id)}
                    onToggleArchive={() => toggleArchivePackage(pkg)}
                    onDuplicate={() => duplicatePackage(pkg)}
                    onDelete={() => onDeletePackage(pkg.id)}
                    onToast={onToast}
                  />
                );
              })}
            </div>
          )}
        </div>

        {quickRecipientsPkg && (
          <AddRecipientsDrawer
            pkg={quickRecipientsPkg}
            models={models}
            usageRights={usageRights}
            onRemoveModel={(modelId) => {
              onUpdatePackage(quickRecipientsPkg.id, (p) => ({
                ...p,
                items: p.items.filter((i) => i.modelId !== modelId),
                updatedAt: new Date().toISOString(),
              }));
              onToast('Modella rimossa dal package per conflitto di esclusiva');
            }}
            onGeneratePitch={() => {
              const res = generateCoverPitch(quickRecipientsPkg, models, settings);
              return { emailSubject: res.emailSubject, emailBody: res.emailBody };
            }}
            onSaveAndSend={(patch) => {
              onUpdatePackage(quickRecipientsPkg.id, (p) => ({
                ...p,
                ...patch,
                updatedAt: new Date().toISOString(),
              }));
              if (patch.status === 'sent' || patch.status === 'active') {
                setActiveBucket('sent');
              }
              onToast('Destinatari aggiornati e link univoci tracciati generati');
            }}
            onClose={() => setQuickRecipientsPkgId(null)}
          />
        )}

        {aiBuilderOpen && (
          <AiSmartPackageModal
            models={models}
            projects={projects}
            settings={settings}
            onCreateFromAI={handleCreateFromAI}
            onClose={() => setAiBuilderOpen(false)}
          />
        )}

        {newPkgOpen && (
          <NewPackageModal
            models={models}
            selectedModelIds={[]}
            projects={projects}
            onClose={() => setNewPkgOpen(false)}
            onCreate={handleCreateManual}
          />
        )}
      </div>
    );
  }

  // --- PACKAGE CURATELA WORKSPACE ---
  const editingBookModel = editingBookModelId ? modelMap.get(editingBookModelId) : undefined;
  const editingBookItem = editingBookModelId ? activePkg.items.find((i) => i.modelId === editingBookModelId) : undefined;

  return (
    <div className="h-full flex flex-col overflow-hidden bg-[#F8F8F7]">
      {/* Workspace Header */}
      <div className="bg-white border-b border-[#E5E5E5] px-6 py-4 shrink-0">
        <div className="max-w-6xl mx-auto space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => onSelectPackage(null)}
                className="p-1.5 rounded-lg border border-[#E5E5E5] hover:bg-[#F8F8F7] text-[#6B6B6B]"
                aria-label="Torna ai Packages"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <input
                    value={activePkg.title}
                    onChange={(e) =>
                      onUpdatePackage(activePkg.id, (p) => ({
                        ...p,
                        title: e.target.value,
                        updatedAt: new Date().toISOString(),
                      }))
                    }
                    className="text-[17px] font-semibold text-[#111111] tracking-tight bg-transparent outline-none focus:bg-[#F8F8F7] px-1 -ml-1 rounded"
                  />
                  <select
                    value={activePkg.status}
                    onChange={(e) =>
                      onUpdatePackage(activePkg.id, (p) => ({
                        ...p,
                        status: e.target.value as PackageStatus,
                        updatedAt: new Date().toISOString(),
                      }))
                    }
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border outline-none cursor-pointer ${PACKAGE_STATUS_STYLES[activePkg.status]}`}
                  >
                    {(Object.keys(PACKAGE_STATUS_LABELS) as PackageStatus[]).map((st) => (
                      <option key={st} value={st}>{PACKAGE_STATUS_LABELS[st]}</option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-[11.5px] text-[#8A8A8A] mt-0.5">
                  <span>Cliente: <strong className="text-[#111111]">{activePkg.client}</strong></span>
                  <span>Scadenza:</span>
                  <input
                    type="date"
                    value={activePkg.expiresAt}
                    onChange={(e) =>
                      onUpdatePackage(activePkg.id, (p) => ({ ...p, expiresAt: e.target.value }))
                    }
                    className="text-[11.5px] text-[#111111] bg-[#F8F8F7] rounded px-1.5 py-0.5 outline-none"
                  />
                  <select
                    value={activePkg.projectId ?? ''}
                    onChange={(e) =>
                      onUpdatePackage(activePkg.id, (p) => ({
                        ...p,
                        projectId: e.target.value || undefined,
                      }))
                    }
                    className="text-[11.5px] text-[#6B6B6B] bg-[#F8F8F7] rounded px-1.5 py-0.5 outline-none"
                  >
                    <option value="">Nessun progetto collegato</option>
                    {projects.map((pr) => (
                      <option key={pr.id} value={pr.id}>Progetto: {pr.client} — {pr.title}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                onClick={applyAiCoverPitchAndNotes}
                title="AI Cover Pitch & Notes"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[12px] font-semibold text-[#111111] hover:border-[#111111] whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" /> AI Cover Pitch
              </button>
              <button
                onClick={() => setRecipientsOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[12px] font-semibold text-[#111111] hover:border-[#111111] whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5" /> Recipients ({activePkg.recipients.length})
              </button>
              <button
                onClick={() => duplicatePackage(activePkg)}
                title="Duplica questo package"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[12px] font-semibold text-[#111111] hover:border-[#111111] whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5" /> Duplicate
              </button>
              <button
                onClick={() => toggleArchivePackage(activePkg)}
                title={getPackageBucket(activePkg) === 'archived' ? 'Ripristina in Bozza' : 'Archivia package'}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[12px] font-semibold text-[#111111] hover:border-[#111111] whitespace-nowrap cursor-pointer"
              >
                {getPackageBucket(activePkg) === 'archived' ? (
                  <>
                    <ArchiveRestore className="w-3.5 h-3.5" /> Ripristina in Bozza
                  </>
                ) : (
                  <>
                    <Archive className="w-3.5 h-3.5" /> Archivia
                  </>
                )}
              </button>
              <button
                onClick={() => onOpenClientPortal(activePkg.id)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A] whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Client View
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {([
                ['curate', `Curatela (${activePkg.items.length})`],
                ['tracking', `Tracking & Radar (${activePkg.recipients.length})`],
                ['feedback', `Feedback (${activePkg.feedbacks.filter((f) => f.state !== 'none').length})`],
              ] as Array<[WorkspaceTab, string]>).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setTab(id)}
                  className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-colors whitespace-nowrap ${
                    tab === id ? 'bg-[#111111] text-white' : 'text-[#6B6B6B] hover:bg-[#F8F8F7] hover:text-[#111111]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {tab === 'curate' && (
              <button
                onClick={() => setAddModelsOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A] whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" /> Add Models
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Workspace Body */}
      <div className="flex-1 overflow-y-auto px-3.5 sm:px-6 py-4 sm:py-5 pb-24 md:pb-5">
        <div className="max-w-6xl mx-auto">
          {tab === 'curate' && (
            <div className="space-y-4">
              {/* Custom role creator */}
              <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
                <span className="text-[#8A8A8A] font-medium">Sezioni / Ruoli disponibili:</span>
                {allRoles.map((r) => (
                  <span key={r} className="px-2 py-0.5 rounded-full bg-white border border-[#E5E5E5] font-semibold text-[#111111]">
                    {r}
                  </span>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    const nextVal =
                      activePkg.showSocialLinks === undefined
                        ? true
                        : activePkg.showSocialLinks === true
                          ? false
                          : undefined;
                    onUpdatePackage(activePkg.id, (p) => ({
                      ...p,
                      showSocialLinks: nextVal,
                      updatedAt: new Date().toISOString(),
                    }));
                    onToast(
                      nextVal === true
                        ? 'Social visibili per tutti i talenti nel portale cliente'
                        : nextVal === false
                          ? 'Social nascosti nel portale cliente'
                          : 'Social visibili automaticamente quando presenti',
                    );
                  }}
                  className={`px-2.5 py-1 rounded-full border text-[11px] font-semibold transition-colors ${
                    activePkg.showSocialLinks === true
                      ? 'bg-[#111111] text-white border-[#111111]'
                      : activePkg.showSocialLinks === false
                        ? 'bg-[#F8F8F7] text-[#8A8A8A] border-[#E5E5E5]'
                        : 'bg-white text-[#111111] border-[#D4D4D4]'
                  }`}
                  title="Controlla la visibilità dei canali social nel Client Presentation Portal"
                >
                  Social:{' '}
                  {activePkg.showSocialLinks === true
                    ? 'Sempre'
                    : activePkg.showSocialLinks === false
                      ? 'Nascosti'
                      : 'Auto (se presenti)'}
                </button>
                <div className="flex items-center gap-1 ml-auto">
                  <input
                    value={customRoleDraft}
                    onChange={(e) => setCustomRoleDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && customRoleDraft.trim()) {
                        setExtraRoles((prev) => [...prev, customRoleDraft.trim().toUpperCase()]);
                        setCustomRoleDraft('');
                      }
                    }}
                    placeholder="+ Nuovo ruolo (es. KIDS)"
                    className="px-2.5 py-1 text-[11.5px] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
                  />
                  <button
                    onClick={() => {
                      if (!customRoleDraft.trim()) return;
                      setExtraRoles((prev) => [...prev, customRoleDraft.trim().toUpperCase()]);
                      setCustomRoleDraft('');
                    }}
                    className="px-2.5 py-1 rounded-lg border border-[#E5E5E5] bg-white font-semibold hover:border-[#111111]"
                  >
                    Aggiungi
                  </button>
                </div>
              </div>

              {activePkg.items.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#D4D4D4] bg-white py-16 text-center">
                  <p className="text-[13.5px] font-semibold text-[#111111]">Nessun talento nel package</p>
                  <button
                    onClick={() => setAddModelsOpen(true)}
                    className="mt-3 px-4 py-2 rounded-lg bg-[#111111] text-white text-[12px] font-semibold"
                  >
                    + Add Models
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {activePkg.items.map((item, idx) => {
                    const m = modelMap.get(item.modelId);
                    if (!m) return null;
                    const fbList = activePkg.feedbacks.filter((f) => f.modelId === m.id && f.state !== 'none');
                    const isEditingNote = editingNoteModelId === m.id;
                    const cover = item.selectedPhotos[0] || m.cover;

                    return (
                      <div
                        key={item.modelId}
                        draggable
                        onDragStart={() => setDragModelId(item.modelId)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => reorderByDrop(item.modelId)}
                        className={`rounded-xl border bg-white p-3.5 flex flex-wrap items-start gap-3.5 transition-all ${
                          dragModelId === item.modelId ? 'border-[#111111] opacity-60' : 'border-[#E5E5E5]'
                        }`}
                      >
                        {/* Drag + Order controls */}
                        <div className="flex flex-col items-center gap-1 pt-1 text-[#B0B0B0] shrink-0">
                          <GripVertical className="w-4 h-4 cursor-grab" />
                          <button
                            onClick={() => moveItem(item.modelId, -1)}
                            disabled={idx === 0}
                            className="p-0.5 hover:text-[#111111] disabled:opacity-25"
                            aria-label="Sposta su"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => moveItem(item.modelId, 1)}
                            disabled={idx === activePkg.items.length - 1}
                            className="p-0.5 hover:text-[#111111] disabled:opacity-25"
                            aria-label="Sposta giù"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <AdaptiveCoverImg src={cover} alt={m.name} className="w-16 h-22 rounded-lg shrink-0 border border-[#E5E5E5]" />

                        <div className="min-w-0 flex-1 space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-[14px] font-semibold text-[#111111]">{m.name}</p>
                            <select
                              value={item.role}
                              onChange={(e) => updateItem(item.modelId, { role: e.target.value })}
                              className="px-2 py-0.5 rounded-md bg-[#F8F8F7] border border-[#E5E5E5] text-[10px] font-bold uppercase tracking-wider text-[#111111] outline-none"
                            >
                              {allRoles.map((r) => (
                                <option key={r} value={r}>{r}</option>
                              ))}
                            </select>
                            {fbList.map((fb) => (
                              <span
                                key={`${fb.recipientId}-${fb.modelId}`}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  fb.state === 'request_option'
                                    ? 'bg-amber-100 text-amber-900'
                                    : 'bg-[#111111] text-white'
                                }`}
                              >
                                {fb.state === 'request_option' ? <Star className="w-2.5 h-2.5 fill-current" /> : <Heart className="w-2.5 h-2.5 fill-current" />}
                                {fb.state === 'request_option' ? 'Request Option' : 'Shortlist'}
                              </span>
                            ))}
                          </div>

                          <p className="text-[11.5px] text-[#8A8A8A]">
                            {m.heightCm} cm · {m.bust}–{m.waist}–{m.hips} · Scarpa {m.shoe} · {m.city}
                          </p>

                          {item.aiMicroNote && (
                            <p className="text-[11.5px] text-[#6B6B6B] flex items-center gap-1.5">
                              <Sparkles className="w-3 h-3 text-[#8A8A8A] shrink-0" />
                              {item.aiMicroNote}
                            </p>
                          )}

                          {/* Visible Booker Note */}
                          {isEditingNote ? (
                            <div className="flex gap-1.5">
                              <input
                                value={noteDraft}
                                onChange={(e) => setNoteDraft(e.target.value)}
                                autoFocus
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    updateItem(item.modelId, { note: noteDraft.trim() });
                                    setEditingNoteModelId(null);
                                  }
                                }}
                                placeholder='Es. "Available only on Sunday"'
                                className="flex-1 px-2.5 py-1 text-[12px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
                              />
                              <button
                                onClick={() => {
                                  updateItem(item.modelId, { note: noteDraft.trim() });
                                  setEditingNoteModelId(null);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-[#111111] text-white text-[11px] font-semibold"
                              >
                                Salva
                              </button>
                            </div>
                          ) : item.note ? (
                            <button
                              onClick={() => {
                                setEditingNoteModelId(item.modelId);
                                setNoteDraft(item.note);
                              }}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F8F8F7] border border-[#E5E5E5] text-[11px] text-[#111111] hover:border-[#111111]"
                            >
                              <MessageSquare className="w-3 h-3 text-[#8A8A8A]" /> {item.note}
                            </button>
                          ) : null}
                        </div>

                        {/* Right Controls: Books + Edit Book + Add Note */}
                        <div className="flex flex-col items-end gap-2 shrink-0">
                          <div className="flex gap-1">
                            {(['portfolio', 'digitals', 'video'] as Array<keyof PackageModelBooks>).map((bk) => (
                              <button
                                key={bk}
                                onClick={() => toggleItemBook(item.modelId, bk)}
                                className={`px-2 py-1 rounded-md text-[10px] font-semibold border capitalize transition-colors ${
                                  item.books[bk]
                                    ? 'bg-[#111111] text-white border-[#111111]'
                                    : 'bg-white text-[#8A8A8A] border-[#E5E5E5]'
                                }`}
                              >
                                {bk}
                              </button>
                            ))}
                          </div>
                          {item.books.digitals && (
                            <div className="flex flex-wrap justify-end items-center gap-1 max-w-[320px]">
                              <span className="text-[9.5px] font-semibold uppercase tracking-wider text-[#8A8A8A] mr-0.5">
                                Polas:
                              </span>
                              <button
                                type="button"
                                onClick={() => toggleItemPolasCategory(item.modelId, 'ALL')}
                                className={`px-1.5 py-0.5 rounded text-[9.5px] font-medium border transition-colors ${
                                  !item.selectedPolasCategories || item.selectedPolasCategories.length === 0
                                    ? 'bg-[#111111] text-white border-[#111111]'
                                    : 'bg-white text-[#6B6B6B] border-[#E5E5E5] hover:border-[#111111]'
                                }`}
                              >
                                Tutte
                              </button>
                              {polasCategories.map((cat) => {
                                const selected = Boolean(item.selectedPolasCategories?.includes(cat));
                                const count = (m.polaroids ?? []).filter(
                                  (u) => u && getPolaroidCategory(m, u).toLowerCase() === cat.toLowerCase(),
                                ).length;
                                return (
                                  <button
                                    key={cat}
                                    type="button"
                                    onClick={() => toggleItemPolasCategory(item.modelId, cat)}
                                    title={count === 0 ? `Nessuna foto in ${cat}` : `${count} foto in ${cat}`}
                                    className={`px-1.5 py-0.5 rounded text-[9.5px] font-medium border transition-colors ${
                                      selected
                                        ? 'bg-[#111111] text-white border-[#111111]'
                                        : count > 0
                                          ? 'bg-[#F8F8F7] text-[#111111] border-[#D4D4D4] hover:border-[#111111]'
                                          : 'bg-white text-[#B0B0B0] border-[#ECECE8] hover:border-[#111111]'
                                    }`}
                                  >
                                    {cat.replace(/^Polas\s+/i, '')}
                                    {count > 0 ? ` (${count})` : ''}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => setEditingBookModelId(item.modelId)}
                              className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E5E5E5] text-[11px] font-medium text-[#111111] hover:bg-[#F8F8F7]"
                            >
                              <BookOpen className="w-3 h-3" /> Edit Book ({item.selectedPhotos.length || m.photos.length})
                            </button>
                            <button
                              onClick={() => {
                                setEditingNoteModelId(item.modelId);
                                setNoteDraft(item.note);
                              }}
                              className="px-2.5 py-1 rounded-lg border border-[#E5E5E5] text-[11px] font-medium text-[#111111] hover:bg-[#F8F8F7]"
                            >
                              Add Note
                            </button>
                            <button
                              onClick={() => removeItem(item.modelId)}
                              aria-label={`Rimuovi ${m.name}`}
                              className="p-1.5 rounded-lg text-[#B0B0B0] hover:text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === 'tracking' && (
            <div className="space-y-6">
              {/* AI Engagement Radar */}
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <Sparkles className="w-4 h-4 text-[#111111]" />
                  <h2 className="text-[14px] font-semibold text-[#111111]">AI Engagement Radar (Tracking Predittivo)</h2>
                </div>
                {radarInsights.length === 0 ? (
                  <p className="text-[12.5px] text-[#8A8A8A]">Aggiungi destinatari per attivare il tracking predittivo.</p>
                ) : (
                  <div className="grid gap-3 md:grid-cols-2">
                    {radarInsights.map((ins) => (
                      <div
                        key={ins.id}
                        className={`rounded-xl border p-4 bg-white ${
                          ins.level === 'hot' ? 'border-amber-300' : 'border-[#E5E5E5]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[13px] font-semibold text-[#111111]">
                            {ins.recipientName} <span className="font-normal text-[#8A8A8A]">· {ins.company}</span>
                          </p>
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              ins.level === 'hot'
                                ? 'bg-amber-100 text-amber-900'
                                : ins.level === 'warm'
                                  ? 'bg-sky-50 text-sky-800'
                                  : 'bg-neutral-100 text-neutral-600'
                            }`}
                          >
                            {ins.level === 'hot' && <Flame className="w-3 h-3" />}
                            {ins.headline}
                          </span>
                        </div>
                        <p className="text-[12px] text-[#6B6B6B] mt-1.5 leading-relaxed">{ins.detail}</p>
                        <p className="text-[11px] font-medium text-[#111111] mt-2 pt-2 border-t border-[#F0F0EF]">
                          Suggerimento: {ins.suggestedAction}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Link Tracking Table */}
              <div className="rounded-xl border border-[#E5E5E5] bg-white overflow-hidden">
                <div className="px-4 py-3 border-b border-[#E5E5E5] bg-[#FAFAF9] flex items-center justify-between">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8A8A] flex items-center gap-1.5">
                    <Link2 className="w-3.5 h-3.5" /> Tabella Link Tracking Univoci
                  </p>
                  <button
                    onClick={() => setRecipientsOpen(true)}
                    className="text-[11.5px] font-semibold text-[#111111] hover:underline"
                  >
                    + Add Recipients
                  </button>
                </div>

                {activePkg.recipients.length === 0 ? (
                  <p className="py-10 text-center text-[12.5px] text-[#8A8A8A]">
                    Nessun destinatario aggiunto. Clicca “Add Recipients” per generare link tracciati.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="text-[10px] uppercase tracking-wider text-[#8A8A8A] border-b border-[#E5E5E5]">
                          <th className="px-4 py-2.5 font-semibold">Destinatario</th>
                          <th className="px-4 py-2.5 font-semibold">Stato</th>
                          <th className="px-4 py-2.5 font-semibold">Ultima apertura</th>
                          <th className="px-4 py-2.5 font-semibold">Aperture</th>
                          <th className="px-4 py-2.5 font-semibold text-right">Azioni</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E5E5] text-[12px]">
                        {activePkg.recipients.map((rec) => (
                          <tr key={rec.id} className="hover:bg-[#FAFAF9]">
                            <td className="px-4 py-3">
                              <p className="font-semibold text-[#111111]">{rec.name}</p>
                              <p className="text-[11px] text-[#8A8A8A]">{rec.email}</p>
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                  rec.status === 'visited'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-neutral-100 text-neutral-600 border-neutral-200'
                                }`}
                              >
                                {rec.status === 'visited' ? 'Visited' : 'Not Visited'}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-[#6B6B6B] whitespace-nowrap">
                              {rec.lastVisitedAt
                                ? new Date(rec.lastVisitedAt).toLocaleString('it-IT', {
                                    day: '2-digit',
                                    month: 'short',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })
                                : '—'}
                            </td>
                            <td className="px-4 py-3 font-semibold text-[#111111]">{rec.openCount}</td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  onClick={() => copyTrackedLink(activePkg, rec.token)}
                                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E5E5E5] text-[11px] font-medium text-[#111111] hover:bg-[#F8F8F7]"
                                >
                                  {copiedToken === rec.token ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                                  {copiedToken === rec.token ? 'Copiato' : 'Copy Link'}
                                </button>
                                <button
                                  onClick={() => onOpenClientPortal(activePkg.id, rec.id)}
                                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#111111] text-white text-[11px] font-semibold hover:bg-[#2A2A2A]"
                                >
                                  <ExternalLink className="w-3 h-3" /> Preview
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'feedback' && (
            <div className="space-y-3">
              {activePkg.feedbacks.filter((f) => f.state !== 'none' || f.comment).length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#D4D4D4] bg-white py-16 text-center">
                  <p className="text-[13.5px] font-semibold text-[#111111]">Nessun feedback cliente ancora</p>
                  <p className="text-[12px] text-[#8A8A8A] mt-1">
                    Apri “Preview Client View” per testare Shortlist, Request Option e commenti sincronizzati in tempo reale.
                  </p>
                </div>
              ) : (
                activePkg.feedbacks
                  .filter((f) => f.state !== 'none' || f.comment)
                  .map((fb) => {
                    const m = modelMap.get(fb.modelId);
                    const rec = activePkg.recipients.find((r) => r.id === fb.recipientId);
                    if (!m) return null;
                    return (
                      <div key={`${fb.recipientId}-${fb.modelId}`} className="rounded-xl border border-[#E5E5E5] bg-white p-4 flex items-start gap-3.5">
                        <img src={m.cover} alt={m.name} className="w-12 h-16 rounded-lg object-cover shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-[14px] font-semibold text-[#111111]">{m.name}</p>
                            {fb.state === 'shortlist' && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#111111] text-white text-[10px] font-bold">
                                <Heart className="w-3 h-3 fill-current" /> Shortlist
                              </span>
                            )}
                            {fb.state === 'request_option' && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-bold">
                                <Star className="w-3 h-3 fill-current" /> Request Option
                              </span>
                            )}
                            <span className="text-[11px] text-[#8A8A8A] ml-auto">
                              da {rec?.name ?? 'Cliente'} · {new Date(fb.updatedAt).toLocaleString('it-IT', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          {fb.comment && (
                            <p className="text-[12.5px] text-[#6B6B6B] mt-1.5 leading-relaxed">“{fb.comment}”</p>
                          )}
                        </div>
                      </div>
                    );
                  })
              )}
            </div>
          )}
        </div>
      </div>

      {/* Modals & Drawers */}
      {editingBookModel && editingBookItem && (
        <BookEditorModal
          model={editingBookModel}
          selectedPhotos={editingBookItem.selectedPhotos}
          onSave={(photos) => {
            updateItem(editingBookModel.id, { selectedPhotos: photos });
            onToast(`Book di ${editingBookModel.name} aggiornato per questo package`);
          }}
          onClose={() => setEditingBookModelId(null)}
        />
      )}

      {addModelsOpen && (
        <AddModelsToPackageModal
          models={models}
          sets={sets}
          savedSearches={savedSearches}
          onSaveSearch={onSaveSearch}
          onDeleteSavedSearch={onDeleteSavedSearch}
          onAddSet={onAddSet}
          onDeleteSet={onDeleteSet}
          availableRoles={allRoles}
          existingItems={activePkg.items}
          onSave={(items) => {
            onUpdatePackage(activePkg.id, (p) => ({
              ...p,
              items,
              updatedAt: new Date().toISOString(),
            }));
            onToast('Roster del package aggiornato');
          }}
          onClose={() => setAddModelsOpen(false)}
        />
      )}

      {recipientsOpen && (
        <AddRecipientsDrawer
          pkg={activePkg}
          models={models}
          usageRights={usageRights}
          onRemoveModel={(modelId) => {
            onUpdatePackage(activePkg.id, (p) => ({
              ...p,
              items: p.items.filter((i) => i.modelId !== modelId),
              updatedAt: new Date().toISOString(),
            }));
            onToast('Modella rimossa dal package per conflitto di esclusiva');
          }}
          onGeneratePitch={() => {
            const res = generateCoverPitch(activePkg, models, settings);
            return { emailSubject: res.emailSubject, emailBody: res.emailBody };
          }}
          onSaveAndSend={(patch) => {
            onUpdatePackage(activePkg.id, (p) => ({
              ...p,
              ...patch,
              updatedAt: new Date().toISOString(),
            }));
            onToast('Destinatari aggiornati e link univoci tracciati generati');
          }}
          onClose={() => setRecipientsOpen(false)}
        />
      )}
    </div>
  );
}

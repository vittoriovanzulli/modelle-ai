import { useMemo, useRef, useState } from 'react';
import {
  X,
  User,
  Ruler,
  Images,
  Globe2,
  ShieldCheck,
  Check,
  Star,
  Trash2,
  ArrowLeftRight,
  ArrowUp,
  ArrowDown,
  Plus,
  Upload,
  Link2,
  Video,
  FileText,
  AlertCircle,
  GripVertical,
  Building2,
  Landmark,
  ExternalLink,
  Sparkles,
} from 'lucide-react';
import SocialLinksBar from './SocialLinksBar';
import {
  CLOTHING_EU_OPTIONS,
  SHOE_EU_OPTIONS,
  convertClothingSize,
  formatClothingSizeFull,
  formatShoeSizeFull,
} from '../lib/sizeCharts';
import {
  ALL_TAGS,
  BOARDS,
  CUPS,
  ETHNICITIES,
  EYE_COLORS,
  formatBoardDepartmentBadge,
  formatModelTaxRegimeLabel,
  HAIR_COLORS,
  HAIRSTYLES,
  MODEL_TAX_REGIME_META,
  ROSTER_DEPARTMENTS,
  rosterDepartmentNameToId,
  STATUSES,
  STATUS_LABELS,
  TAX_RESIDENCE_AREA_LABELS,
  type Board,
  type ForeignWithholdingMode,
  type Hairstyle,
  type Model,
  type ModelDocumentRecord,
  type ModelDocumentStatus,
  type ModelDocumentType,
  type ModelTaxRegimeCode,
  type RosterDepartment,
  type ModelRepresentation,
  type PreferredCurrency,
  type RepresentationStatus,
  type Status,
  type TaxResidenceArea,
} from '../lib/types';
import { inferFiscalAreaFromCountry, type MotherAgency } from '../lib/contactsTypes';
import type { Department } from '../lib/managementTypes';
import { compressImageFileToDataUrl, slugifyName } from '../lib/imageUtils';
import { daysUntilDate } from '../lib/managementAi';
import { getLandscapeAspectClass, useImageOrientation } from '../lib/imageOrientation';
import AdaptiveCoverImg from './AdaptiveCoverImg';
import {
  DEFAULT_POLAS_CATEGORY,
  getPolaroidCategory,
  isDefaultPolasCategory,
  usePolasCategories,
} from '../lib/polasCategories';

function MediaManagerTile({
  url,
  section,
  title,
  otherLabel,
  idx,
  total,
  isCover,
  isDragTarget,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  onSetCover,
  onMoveSection,
  onMoveUp,
  onMoveDown,
  onRemove,
  polasCategory,
  polasCategories,
  onChangePolasCategory,
}: {
  url: string;
  section: 'photos' | 'polaroids';
  title: string;
  otherLabel: string;
  idx: number;
  total: number;
  isCover: boolean;
  isDragTarget: boolean;
  onDragStart: () => void;
  onDragOver: (e: React.DragEvent) => void;
  onDrop: () => void;
  onDragEnd: () => void;
  onSetCover: () => void;
  onMoveSection: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
  polasCategory?: string;
  polasCategories?: string[];
  onChangePolasCategory?: (nextCategory: string) => void;
}) {
  const { dims, isLandscape, onLoad } = useImageOrientation(url);
  const aspectClass = getLandscapeAspectClass(dims);

  return (
    <div
      key={`${section}-${idx}-${url.slice(0, 24)}`}
      draggable
      onDragStart={onDragStart}
      onDragOver={isDragTarget ? onDragOver : undefined}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      className={`group relative rounded-xl overflow-hidden border bg-[#F8F8F7] transition-all ${
        isLandscape ? 'col-span-2' : 'col-span-1'
      } ${isCover ? 'border-[#111111] ring-2 ring-[#111111]/15' : 'border-[#E5E5E5]'}`}
    >
      <div className={`${aspectClass} relative overflow-hidden bg-neutral-100`}>
        <img
          src={url}
          alt={`${title} ${idx + 1}`}
          referrerPolicy="no-referrer"
          onLoad={onLoad}
          className={`w-full h-full ${isLandscape ? 'object-contain bg-neutral-100' : 'object-cover'}`}
        />
        <div className="absolute top-1.5 left-1.5 flex items-center gap-1">
          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-black/65 text-white text-[9.5px] font-semibold cursor-grab">
            <GripVertical className="w-2.5 h-2.5" /> #{idx + 1}
          </span>
          {isCover && (
            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#111111] text-white text-[9.5px] font-bold">
              <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" /> Cover
            </span>
          )}
        </div>
      </div>
      {section === 'polaroids' && polasCategories && onChangePolasCategory && (
        <div className="px-1.5 pt-1.5 pb-1 bg-[#FAFAF9] border-t border-[#F0F0EF]">
          <select
            value={polasCategory || DEFAULT_POLAS_CATEGORY}
            onChange={(e) => onChangePolasCategory(e.target.value)}
            aria-label="Sottocategoria Polas"
            className="w-full px-2 py-1 rounded-md border border-[#E5E5E5] bg-white text-[10.5px] font-medium text-[#111111] outline-none focus:border-[#111111]"
          >
            {polasCategories.map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
        </div>
      )}
      <div className="p-1.5 bg-white border-t border-[#F0F0EF] flex flex-wrap items-center justify-between gap-1">
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={onSetCover}
            title="Imposta come Immagine di Copertina"
            className={`p-1.5 rounded-md transition-colors ${
              isCover
                ? 'bg-amber-50 text-amber-600'
                : 'text-[#8A8A8A] hover:bg-[#F8F8F7] hover:text-[#111111]'
            }`}
          >
            <Star className={`w-3.5 h-3.5 ${isCover ? 'fill-amber-400' : ''}`} />
          </button>
          <button
            type="button"
            onClick={onMoveSection}
            title={`Sposta in ${otherLabel}`}
            className="flex items-center gap-0.5 px-1.5 py-1 rounded-md text-[9.5px] font-semibold text-[#525252] hover:bg-[#F8F8F7] hover:text-[#111111]"
          >
            <ArrowLeftRight className="w-3 h-3" /> {otherLabel}
          </button>
        </div>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            disabled={idx === 0}
            onClick={onMoveUp}
            title="Sposta prima"
            className="p-1 rounded text-[#8A8A8A] hover:bg-[#F8F8F7] hover:text-[#111111] disabled:opacity-25"
          >
            <ArrowUp className="w-3 h-3" />
          </button>
          <button
            type="button"
            disabled={idx === total - 1}
            onClick={onMoveDown}
            title="Sposta dopo"
            className="p-1 rounded text-[#8A8A8A] hover:bg-[#F8F8F7] hover:text-[#111111] disabled:opacity-25"
          >
            <ArrowDown className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={onRemove}
            title="Elimina foto"
            className="p-1 rounded text-[#8A8A8A] hover:bg-red-50 hover:text-red-600"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
}

export type FullEditorTab = 'anagrafica' | 'misure' | 'media' | 'rappresentanze' | 'documenti';

interface Props {
  mode?: 'edit' | 'create';
  model?: Model | null;
  initialTab?: FullEditorTab;
  departments: Department[];
  motherAgencies: MotherAgency[];
  bookerNames: string[];
  bookers?: Array<{ id: string; name: string }>;
  initialCommissionPct?: number | null;
  initialDepartmentId?: string;
  initialDocExpiries?: { contract?: string | null; medical?: string | null };
  initialChecklist?: Record<string, boolean>;
  initialDraft?: Partial<Model>;
  onOpenImportFromUrl?: () => void;
  onSave: (payload: {
    model: Model;
    departmentId?: string;
    commissionPct: number;
    isCreate: boolean;
  }) => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}

const NEUTRAL_PLACEHOLDER_COVER = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800"><rect width="600" height="800" fill="#EFEFED"/><circle cx="300" cy="290" r="88" fill="#D6D6D2"/><path d="M135 660c0-108 74-184 165-184s165 76 165 184" fill="#D6D6D2"/></svg>`,
)}`;

export function createEmptyModel(): Model {
  return {
    id: '__new_model__',
    slug: '',
    name: '',
    firstName: '',
    lastName: '',
    stageName: '',
    birthPlace: '',
    division: 'Women',
    departments: [],
    status: 'available',
    statusNote: '',
    city: '',
    address: '',
    inTownAddress: '',
    motherAgency: '',
    motherAgencyDetails: {
      name: '',
      fiscalArea: 'IT',
      contactName: '',
      email: '',
      commissionPct: undefined,
    },
    representations: [],
    heightCm: 0,
    bust: 0,
    waist: 0,
    hips: 0,
    shoe: '',
    eyes: '',
    hair: '',
    ethnicity: '',
    skinTone: '',
    tattoosDesc: '',
    teethDesc: '',
    sportDesc: '',
    languages: [],
    skills: [],
    tags: [],
    description: '',
    cover: '',
    photos: [],
    polaroids: [],
    videoUrl: '',
    videos: [],
    instagram: '',
    instagramFollowers: '',
    tiktok: '',
    tiktokFollowers: '',
    youtubeUrl: '',
    websiteUrl: '',
    modelsComUrl: '',
    socialNotes: '',
    whatsapp: '',
    passportExpiry: null,
    visaExpiry: null,
    documentsList: [],
    taxBank: {
      fiscalArea: 'IT',
      regimeCode: undefined,
      foreignWithholdingMode: '30%',
      taxResidencyCertUploaded: false,
      taxId: '',
      vatNumber: '',
      taxRegime: '',
      withholdingPct: undefined,
      accountHolder: '',
      bankName: '',
      iban: '',
      bicSwift: '',
      preferredCurrency: 'EUR',
    },
    sizes: { it: '', us: '', uk: '' },
    castings: [],
    options: [],
    booker: '',
    bookerId: '',
    bookerName: '',
    lastUpdated: new Date().toISOString().slice(0, 10),
    weightKg: 0,
    cup: '',
    hairstyle: '' as Hairstyle,
    traits: {
      tattoos: false,
      piercings: false,
      scars: false,
      freckles: false,
      teeth: false,
      sport: false,
    },
    email: '',
    phone: '',
    nationality: '',
    birthDate: '',
    notes: '',
  };
}

const DOC_TYPE_META: Record<ModelDocumentType, { label: string; short: string }> = {
  passport: { label: 'Passaporto', short: 'Passaporto' },
  id_card: { label: 'Carta d’Identità', short: 'Carta ID' },
  visa: { label: 'Permesso di Soggiorno / Visto', short: 'Visto' },
  medical: { label: 'Certificato Medico', short: 'Medico' },
  contract: { label: 'Contratto Agenzia', short: 'Contratto' },
};

const DOC_TYPES_ORDER: ModelDocumentType[] = ['passport', 'id_card', 'visa', 'medical', 'contract'];
const DOC_STATUSES: ModelDocumentStatus[] = ['Valido', 'Scaduto', 'Mancante'];
const REP_STATUSES: RepresentationStatus[] = ['Placed', 'Presented', 'Pending', 'Exclusive'];
const CURRENCIES: PreferredCurrency[] = ['EUR', 'USD', 'GBP', 'CHF'];
const SKIN_TONES = [
  'Fair / Porcelain',
  'Light / Warm',
  'Olive / Mediterranean',
  'Medium / Tan',
  'Brown / Caramel',
  'Deep / Dark',
];

function splitFullName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: '', lastName: '' };
  if (parts.length === 1) return { firstName: parts[0], lastName: '' };
  return { firstName: parts[0], lastName: parts.slice(1).join(' ') };
}

function buildInitialDocuments(
  model: Model,
  initialDocExpiries?: { contract?: string | null; medical?: string | null },
  initialChecklist?: Record<string, boolean>,
): ModelDocumentRecord[] {
  const existing = Array.isArray(model.documentsList) ? model.documentsList : [];
  const byType = new Map<ModelDocumentType, ModelDocumentRecord>();
  for (const doc of existing) {
    byType.set(doc.type, doc);
  }
  return DOC_TYPES_ORDER.map((type) => {
    const found = byType.get(type);
    if (found) return { ...found };
    const legacyExpiry =
      type === 'passport'
        ? model.passportExpiry ?? ''
        : type === 'visa'
          ? model.visaExpiry ?? ''
          : type === 'contract'
            ? initialDocExpiries?.contract ?? ''
            : type === 'medical'
              ? initialDocExpiries?.medical ?? ''
              : '';
    const days = legacyExpiry ? daysUntilDate(legacyExpiry) : null;
    const chkId =
      type === 'contract'
        ? 'chk-contract'
        : type === 'passport'
          ? 'chk-passport'
          : type === 'medical'
            ? 'chk-medical'
            : null;
    const isCheckedInGov = chkId ? Boolean(initialChecklist?.[chkId]) : false;
    const status: ModelDocumentStatus = legacyExpiry
      ? days !== null && days < 0
        ? 'Scaduto'
        : 'Valido'
      : isCheckedInGov
        ? 'Valido'
        : 'Mancante';
    return {
      id: `doc-${model.id}-${type}`,
      type,
      number: '',
      issuingCountry: '',
      issueDate: '',
      expiryDate: legacyExpiry,
      status,
      attachmentUrl: '',
      attachmentName: '',
      notes: '',
    };
  });
}

function createDraftFromModel(
  model: Model,
  mode: 'edit' | 'create',
  initialDocExpiries?: { contract?: string | null; medical?: string | null },
  initialChecklist?: Record<string, boolean>,
  initialDraft?: Partial<Model>,
): Model {
  if (mode === 'create') {
    const empty = createEmptyModel();
    const merged: Model = {
      ...empty,
      ...(initialDraft ?? {}),
      sizes: {
        ...empty.sizes,
        ...(initialDraft?.sizes ?? {}),
      },
      traits: {
        ...empty.traits,
        ...(initialDraft?.traits ?? {}),
      },
      taxBank: {
        ...empty.taxBank,
        ...(initialDraft?.taxBank ?? {}),
      },
      motherAgencyDetails: {
        ...empty.motherAgencyDetails,
        ...(initialDraft?.motherAgencyDetails ?? {}),
      },
      departments: Array.isArray(initialDraft?.departments) ? [...initialDraft.departments] : empty.departments,
      photos: Array.isArray(initialDraft?.photos) ? [...initialDraft.photos] : empty.photos,
      polaroids: Array.isArray(initialDraft?.polaroids) ? [...initialDraft.polaroids] : empty.polaroids,
      documentsList: buildInitialDocuments(empty),
    };
    if (!merged.cover && (merged.photos[0] || merged.polaroids[0])) {
      merged.cover = merged.photos[0] || merged.polaroids[0] || '';
    }
    return merged;
  }
  const parsed = splitFullName(model.name);
  const videos =
    Array.isArray(model.videos) && model.videos.length > 0
      ? [...model.videos]
      : model.videoUrl
        ? [model.videoUrl]
        : [];
  return {
    ...model,
    booker: model.booker ?? model.bookerName ?? '',
    bookerId: model.bookerId ?? '',
    bookerName: model.bookerName ?? model.booker ?? '',
    firstName: model.firstName ?? parsed.firstName,
    lastName: model.lastName ?? parsed.lastName,
    stageName: model.stageName ?? '',
    birthPlace: model.birthPlace ?? '',
    birthDate: model.birthDate ?? '',
    nationality: model.nationality ?? '',
    email: model.email ?? '',
    phone: model.phone ?? '',
    whatsapp: model.whatsapp ?? '',
    instagram: model.instagram ?? '',
    instagramFollowers: model.instagramFollowers ?? '',
    tiktok: model.tiktok ?? '',
    tiktokFollowers: model.tiktokFollowers ?? '',
    youtubeUrl: model.youtubeUrl ?? '',
    websiteUrl: model.websiteUrl ?? '',
    modelsComUrl: model.modelsComUrl ?? '',
    socialNotes: model.socialNotes ?? '',
    address: model.address ?? '',
    inTownAddress: model.inTownAddress ?? '',
    city: model.city ?? '',
    notes: model.notes ?? '',
    description: model.description ?? '',
    ethnicity: model.ethnicity ?? '',
    skinTone: model.skinTone ?? '',
    tattoosDesc: model.tattoosDesc ?? '',
    teethDesc: model.teethDesc ?? '',
    sportDesc: model.sportDesc ?? '',
    languages: Array.isArray(model.languages) ? [...model.languages] : [],
    skills: Array.isArray(model.skills) ? [...model.skills] : [],
    tags: Array.isArray(model.tags) ? [...model.tags] : [],
    photos: Array.isArray(model.photos) ? [...model.photos] : [],
    polaroids: Array.isArray(model.polaroids) ? [...model.polaroids] : [],
    polaroidCategories: model.polaroidCategories ? { ...model.polaroidCategories } : {},
    videos,
    sizes: (() => {
      const euVal = model.sizes?.it ?? '40';
      const conv = convertClothingSize(euVal, model.division);
      return {
        it: conv?.eu ?? euVal,
        us: conv?.us ?? model.sizes?.us ?? '',
        uk: conv?.uk ?? model.sizes?.uk ?? '',
      };
    })(),
    traits: {
      tattoos: Boolean(model.traits?.tattoos),
      piercings: Boolean(model.traits?.piercings),
      scars: Boolean(model.traits?.scars),
      freckles: Boolean(model.traits?.freckles),
      teeth: Boolean(model.traits?.teeth),
      sport: Boolean(model.traits?.sport),
    },
    taxBank: {
      fiscalArea: model.taxBank?.fiscalArea ?? 'IT',
      regimeCode: model.taxBank?.regimeCode,
      foreignWithholdingMode: model.taxBank?.foreignWithholdingMode ?? '30%',
      taxResidencyCertUploaded: Boolean(model.taxBank?.taxResidencyCertUploaded),
      taxId: model.taxBank?.taxId ?? '',
      vatNumber: model.taxBank?.vatNumber ?? '',
      taxRegime: model.taxBank?.taxRegime ?? '',
      withholdingPct: model.taxBank?.withholdingPct,
      accountHolder: model.taxBank?.accountHolder ?? model.name,
      bankName: model.taxBank?.bankName ?? '',
      iban: model.taxBank?.iban ?? '',
      bicSwift: model.taxBank?.bicSwift ?? '',
      preferredCurrency: model.taxBank?.preferredCurrency ?? 'EUR',
    },
    motherAgencyDetails: {
      name: model.motherAgencyDetails?.name ?? model.motherAgency ?? '',
      fiscalArea: model.motherAgencyDetails?.fiscalArea,
      contactName: model.motherAgencyDetails?.contactName ?? '',
      email: model.motherAgencyDetails?.email ?? '',
      commissionPct: model.motherAgencyDetails?.commissionPct,
    },
    representations: Array.isArray(model.representations)
      ? model.representations.map((r) => ({ ...r }))
      : [],
    documentsList: buildInitialDocuments(model, initialDocExpiries, initialChecklist),
  };
}

function serializeSnapshot(draft: Model, commissionPct: number | null, departmentId?: string): string {
  return JSON.stringify({ draft, commissionPct: commissionPct ?? '', departmentId: departmentId ?? '' });
}

const inputCls =
  'w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none focus:bg-white focus:border-[#111111] transition-colors text-[#111111] placeholder:text-[#B0B0B0]';
const labelCls = 'block text-[10.5px] font-semibold uppercase tracking-wider text-[#6B6B6B] mb-1';

export function ModelProfileEditor({
  mode = 'edit',
  model,
  initialTab = 'anagrafica',
  departments,
  motherAgencies,
  bookerNames,
  bookers,
  initialCommissionPct,
  initialDepartmentId,
  initialDocExpiries,
  initialChecklist,
  initialDraft,
  onOpenImportFromUrl,
  onSave,
  onClose,
  onToast,
}: Props) {
  const isCreate = mode === 'create' || !model;
  const baseModelRef = useRef<Model>(model ?? createEmptyModel());
  const effectiveModel = isCreate ? baseModelRef.current : model;
  const resolvedInitialComm = isCreate
    ? null
    : (initialCommissionPct ?? 20);
  const resolvedInitialDept = isCreate ? '' : (initialDepartmentId ?? departments[0]?.id ?? '');

  const [tab, setTab] = useState<FullEditorTab>(initialTab);
  const [draft, setDraft] = useState<Model>(() =>
    createDraftFromModel(effectiveModel, isCreate ? 'create' : 'edit', initialDocExpiries, initialChecklist, initialDraft),
  );
  const [commissionPct, setCommissionPct] = useState<number | null>(resolvedInitialComm);
  const [departmentId, setDepartmentId] = useState<string>(resolvedInitialDept);
  const [nameError, setNameError] = useState<string | null>(null);

  // Track baseline snapshot so isDirty resets cleanly if saved
  const baselineRef = useRef<string>(
    serializeSnapshot(
      createDraftFromModel(effectiveModel, isCreate ? 'create' : 'edit', initialDocExpiries, initialChecklist, initialDraft),
      resolvedInitialComm,
      resolvedInitialDept,
    ),
  );
  const existingDocTypesRef = useRef<Set<ModelDocumentType>>(
    new Set(
      !isCreate && Array.isArray(effectiveModel.documentsList)
        ? effectiveModel.documentsList.map((d) => d.type)
        : [],
    ),
  );
  const touchedDocTypesRef = useRef<Set<ModelDocumentType>>(new Set());
  const currentSnapshot = useMemo(
    () => serializeSnapshot(draft, commissionPct, departmentId),
    [draft, commissionPct, departmentId],
  );
  const isDirty = currentSnapshot !== baselineRef.current;

  // Helpers for inline UI controls
  const [newTag, setNewTag] = useState('');
  const [newLang, setNewLang] = useState('');
  const [newSkill, setNewSkill] = useState('');
  const [photoUrlInput, setPhotoUrlInput] = useState('');
  const [digitalUrlInput, setDigitalUrlInput] = useState('');
  const [videoUrlInput, setVideoUrlInput] = useState('');
  const [uploadingSection, setUploadingSection] = useState<string | null>(null);
  const [dragState, setDragState] = useState<{ section: 'photos' | 'polaroids'; index: number } | null>(null);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);

  const {
    categories: polasCategories,
    addCategory: addPolasCategory,
    removeCategory: removePolasCategory,
  } = usePolasCategories();
  const [polasFilter, setPolasFilter] = useState<string>('ALL');
  const [uploadPolasCategory, setUploadPolasCategory] = useState<string>(DEFAULT_POLAS_CATEGORY);
  const [addingPolasCat, setAddingPolasCat] = useState(false);
  const [newPolasCatName, setNewPolasCatName] = useState('');

  const patchDraft = (patch: Partial<Model>) => {
    if (patch.firstName !== undefined || patch.lastName !== undefined) {
      setNameError(null);
    }
    setDraft((prev) => ({ ...prev, ...patch }));
  };
  const patchTaxBank = (patch: Partial<NonNullable<Model['taxBank']>>) =>
    setDraft((prev) => ({ ...prev, taxBank: { ...prev.taxBank, ...patch } }));
  const patchMotherAgency = (patch: Partial<NonNullable<Model['motherAgencyDetails']>>) =>
    setDraft((prev) => {
      const next = { ...prev.motherAgencyDetails, ...patch };
      return {
        ...prev,
        motherAgency: patch.name !== undefined ? patch.name : prev.motherAgency,
        motherAgencyDetails: next,
      };
    });

  const handleRevert = () => {
    touchedDocTypesRef.current.clear();
    setNameError(null);
    setDraft(
      createDraftFromModel(effectiveModel, isCreate ? 'create' : 'edit', initialDocExpiries, initialChecklist),
    );
    setCommissionPct(resolvedInitialComm);
    setDepartmentId(resolvedInitialDept);
    setConfirmDiscardOpen(false);
    onToast(isCreate ? 'Campi azzerati' : 'Modifiche annullate');
  };

  const handleAttemptClose = () => {
    if (isDirty) {
      setConfirmDiscardOpen(true);
    } else {
      onClose();
    }
  };

  const handleSave = () => {
    const cleanFirst = (draft.firstName ?? '').trim();
    const cleanLast = (draft.lastName ?? '').trim();
    const composedName = `${cleanFirst} ${cleanLast}`.trim() || (isCreate ? '' : draft.name.trim());

    if (!composedName) {
      setTab('anagrafica');
      setNameError('Inserisci almeno il Nome o il Cognome della modella.');
      onToast('Inserisci almeno Nome o Cognome per salvare.');
      return false;
    }

    const finalId = isCreate
      ? `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
      : effectiveModel.id;

    const rawDocs = draft.documentsList ?? [];
    const docsToPersist = rawDocs
      .filter(
        (d) =>
          existingDocTypesRef.current.has(d.type) ||
          touchedDocTypesRef.current.has(d.type) ||
          Boolean(
            d.expiryDate ||
              d.number ||
              d.issueDate ||
              d.issuingCountry ||
              d.attachmentUrl ||
              d.notes,
          ),
      )
      .map((d) => (isCreate ? { ...d, id: `doc-${finalId}-${d.type}` } : d));

    const rawPassportDoc = rawDocs.find((d) => d.type === 'passport');
    const rawVisaDoc = rawDocs.find((d) => d.type === 'visa');
    const videos = (draft.videos ?? []).map((v) => v.trim()).filter(Boolean);
    const cover =
      draft.cover ||
      draft.photos[0] ||
      draft.polaroids[0] ||
      (isCreate ? NEUTRAL_PLACEHOLDER_COVER : effectiveModel.cover);

    const cleanBookerName = (draft.booker ?? draft.bookerName ?? '').trim();
    const matchedBooker = bookers?.find(
      (u) =>
        (draft.bookerId && u.id === draft.bookerId) ||
        (cleanBookerName && u.name.trim().toLowerCase() === cleanBookerName.toLowerCase()),
    );

    const nextModel: Model = {
      ...draft,
      id: finalId,
      name: composedName,
      slug: slugifyName(composedName),
      motherAgency: draft.motherAgencyDetails?.name?.trim() || draft.motherAgency.trim(),
      booker: cleanBookerName,
      bookerName: cleanBookerName,
      bookerId: cleanBookerName ? (matchedBooker?.id ?? draft.bookerId ?? '') : '',
      cover,
      videos,
      videoUrl: videos[0] ?? '',
      documentsList: docsToPersist,
      passportExpiry: rawPassportDoc ? (rawPassportDoc.expiryDate || null) : null,
      visaExpiry: rawVisaDoc ? (rawVisaDoc.expiryDate || null) : null,
      lastUpdated: new Date().toISOString().slice(0, 10),
    };

    for (const d of docsToPersist) {
      existingDocTypesRef.current.add(d.type);
    }
    touchedDocTypesRef.current.clear();

    const safeCommissionPct =
      commissionPct !== null && Number.isFinite(commissionPct)
        ? Math.max(0, Math.min(100, commissionPct))
        : 0;

    onSave({
      model: nextModel,
      departmentId: departmentId || undefined,
      commissionPct: safeCommissionPct,
      isCreate,
    });
    if (!isCreate) {
      baselineRef.current = serializeSnapshot(draft, commissionPct, departmentId);
      onToast('Profilo aggiornato con successo');
    }
    return true;
  };

  // Media helpers
  const handleUploadImages = async (section: 'photos' | 'polaroids', files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingSection(section);
    try {
      const urls: string[] = [];
      for (const file of Array.from(files)) {
        const dataUrl = await compressImageFileToDataUrl(file, 760, 0.74);
        urls.push(dataUrl);
      }
      setDraft((prev) => {
        const nextList = [...prev[section], ...urls];
        const nextCover = prev.cover || urls[0] || '';
        const nextPolaroidCats =
          section === 'polaroids'
            ? {
                ...(prev.polaroidCategories ?? {}),
                ...Object.fromEntries(urls.map((u) => [u, uploadPolasCategory || DEFAULT_POLAS_CATEGORY])),
              }
            : prev.polaroidCategories;
        return {
          ...prev,
          [section]: nextList,
          cover: nextCover,
          polaroidCategories: nextPolaroidCats,
        };
      });
      onToast(
        section === 'polaroids'
          ? `${urls.length} polaroid caricat${urls.length === 1 ? 'a' : 'e'} in "${uploadPolasCategory}"`
          : `${urls.length} immagin${urls.length === 1 ? 'e caricata' : 'i caricate'}`,
      );
    } catch {
      onToast('Errore durante la compressione dell’immagine');
    } finally {
      setUploadingSection(null);
    }
  };

  const addMediaUrl = (section: 'photos' | 'polaroids', raw: string) => {
    const clean = raw.trim();
    if (!clean) return;
    setDraft((prev) => ({
      ...prev,
      [section]: [...prev[section], clean],
      cover: prev.cover || clean,
      polaroidCategories:
        section === 'polaroids'
          ? { ...(prev.polaroidCategories ?? {}), [clean]: uploadPolasCategory || DEFAULT_POLAS_CATEGORY }
          : prev.polaroidCategories,
    }));
    if (section === 'photos') setPhotoUrlInput('');
    else setDigitalUrlInput('');
  };

  const removeMedia = (section: 'photos' | 'polaroids', idx: number) => {
    setDraft((prev) => {
      const removed = prev[section][idx];
      const nextList = prev[section].filter((_, i) => i !== idx);
      let nextCover = prev.cover;
      if (removed === prev.cover) {
        const other = section === 'photos' ? prev.polaroids : prev.photos;
        nextCover = nextList[0] ?? other[0] ?? '';
      }
      let nextPolaroidCats = prev.polaroidCategories;
      if (section === 'polaroids' && removed && prev.polaroidCategories) {
        const copy = { ...prev.polaroidCategories };
        delete copy[removed];
        nextPolaroidCats = copy;
      }
      return { ...prev, [section]: nextList, cover: nextCover, polaroidCategories: nextPolaroidCats };
    });
  };

  const moveMediaBetweenSections = (from: 'photos' | 'polaroids', idx: number) => {
    const to = from === 'photos' ? 'polaroids' : 'photos';
    setDraft((prev) => {
      const item = prev[from][idx];
      if (!item) return prev;
      const nextPolaroidCats = { ...(prev.polaroidCategories ?? {}) };
      if (to === 'polaroids') {
        nextPolaroidCats[item] = uploadPolasCategory || DEFAULT_POLAS_CATEGORY;
      } else {
        delete nextPolaroidCats[item];
      }
      return {
        ...prev,
        [from]: prev[from].filter((_, i) => i !== idx),
        [to]: [...prev[to], item],
        polaroidCategories: nextPolaroidCats,
      };
    });
  };

  const updatePolaroidCategory = (url: string, category: string) => {
    setDraft((prev) => ({
      ...prev,
      polaroidCategories: {
        ...(prev.polaroidCategories ?? {}),
        [url]: category || DEFAULT_POLAS_CATEGORY,
      },
    }));
  };

  const handleCreatePolasCategory = () => {
    const res = addPolasCategory(newPolasCatName);
    if (!res.name) return;
    setPolasFilter(res.name);
    setUploadPolasCategory(res.name);
    setNewPolasCatName('');
    setAddingPolasCat(false);
    onToast(
      res.added
        ? `Sottocategoria "${res.name}" creata`
        : `Sottocategoria "${res.name}" già presente`,
    );
  };

  const handleDeleteCustomPolasCategory = (cat: string) => {
    removePolasCategory(cat);
    setDraft((prev) => {
      const nextCats = { ...(prev.polaroidCategories ?? {}) };
      let changed = false;
      for (const [k, v] of Object.entries(nextCats)) {
        if (v.toLowerCase() === cat.toLowerCase()) {
          nextCats[k] = DEFAULT_POLAS_CATEGORY;
          changed = true;
        }
      }
      return changed ? { ...prev, polaroidCategories: nextCats } : prev;
    });
    if (polasFilter.toLowerCase() === cat.toLowerCase()) setPolasFilter('ALL');
    if (uploadPolasCategory.toLowerCase() === cat.toLowerCase()) {
      setUploadPolasCategory(DEFAULT_POLAS_CATEGORY);
    }
    onToast(`Sottocategoria "${cat}" rimossa`);
  };

  const reorderMedia = (section: 'photos' | 'polaroids', fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || toIdx < 0) return;
    setDraft((prev) => {
      const list = [...prev[section]];
      if (toIdx >= list.length) return prev;
      const [moved] = list.splice(fromIdx, 1);
      list.splice(toIdx, 0, moved);
      return { ...prev, [section]: list };
    });
  };

  // Document helpers
  const updateDocument = (type: ModelDocumentType, patch: Partial<ModelDocumentRecord>) => {
    touchedDocTypesRef.current.add(type);
    setDraft((prev) => ({
      ...prev,
      documentsList: (prev.documentsList ?? []).map((doc) =>
        doc.type === type ? { ...doc, ...patch } : doc,
      ),
    }));
  };

  const handleUploadDocAttachment = async (type: ModelDocumentType, file: File | null) => {
    if (!file) return;
    setUploadingSection(`doc-${type}`);
    try {
      let dataUrl = '';
      if (file.type.startsWith('image/')) {
        dataUrl = await compressImageFileToDataUrl(file, 800, 0.72);
      } else {
        dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result ?? ''));
          reader.onerror = () => reject(new Error('read error'));
          reader.readAsDataURL(file);
        });
      }
      updateDocument(type, { attachmentUrl: dataUrl, attachmentName: file.name });
      onToast(`Allegato "${file.name}" aggiunto`);
    } catch {
      onToast('Impossibile leggere il file selezionato');
    } finally {
      setUploadingSection(null);
    }
  };

  // Representation helpers
  const addRepresentation = () => {
    const newRep: ModelRepresentation = {
      id: `rep-${Date.now()}`,
      cityMarket: '',
      agencyName: '',
      status: 'Pending',
      startDate: new Date().toISOString().slice(0, 10),
      endDate: '',
      commissionSplitPct: 10,
    };
    setDraft((prev) => ({ ...prev, representations: [...(prev.representations ?? []), newRep] }));
  };

  const updateRepresentation = (id: string, patch: Partial<ModelRepresentation>) => {
    setDraft((prev) => ({
      ...prev,
      representations: (prev.representations ?? []).map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
  };

  const deleteRepresentation = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      representations: (prev.representations ?? []).filter((r) => r.id !== id),
    }));
  };

  const tabs: { id: FullEditorTab; label: string; icon: React.ReactNode; badge?: string | number }[] = [
    { id: 'anagrafica', label: 'Anagrafica & Fisco', icon: <User className="w-3.5 h-3.5" /> },
    { id: 'misure', label: 'Misure & Skill', icon: <Ruler className="w-3.5 h-3.5" /> },
    {
      id: 'media',
      label: 'Media Manager',
      icon: <Images className="w-3.5 h-3.5" />,
      badge: draft.photos.length + draft.polaroids.length,
    },
    {
      id: 'rappresentanze',
      label: 'Rappresentanze',
      icon: <Globe2 className="w-3.5 h-3.5" />,
      badge: (draft.representations?.length ?? 0) || undefined,
    },
    { id: 'documenti', label: 'Documenti & Visti', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
  ];

  const renderMediaGrid = (section: 'photos' | 'polaroids', title: string, subtitle: string) => {
    const allItems = draft[section];
    const isPolas = section === 'polaroids';
    const polasCounts = isPolas
      ? allItems.reduce<Record<string, number>>((acc, url) => {
          const cat = getPolaroidCategory(draft, url);
          acc[cat] = (acc[cat] ?? 0) + 1;
          return acc;
        }, {})
      : {};
    const indexedItems = allItems
      .map((url, originalIndex) => ({ url, originalIndex }))
      .filter(({ url }) =>
        !isPolas || polasFilter === 'ALL'
          ? true
          : getPolaroidCategory(draft, url).toLowerCase() === polasFilter.toLowerCase(),
      );
    const urlVal = section === 'photos' ? photoUrlInput : digitalUrlInput;
    const setUrlVal = section === 'photos' ? setPhotoUrlInput : setDigitalUrlInput;
    const otherLabel = section === 'photos' ? 'Digitals' : 'Portfolio';

    return (
      <div className="rounded-xl border border-[#E5E5E5] bg-white p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-[13px] font-semibold text-[#111111]">
              {title} <span className="text-[#8A8A8A] font-normal">({allItems.length})</span>
            </h4>
            <p className="text-[11px] text-[#8A8A8A]">{subtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isPolas && (
              <div className="flex items-center gap-1.5">
                <span className="text-[10.5px] font-medium text-[#6B6B6B]">Assegna a:</span>
                <select
                  value={uploadPolasCategory}
                  onChange={(e) => setUploadPolasCategory(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-[#E5E5E5] bg-[#F8F8F7] text-[11.5px] font-medium text-[#111111] outline-none focus:border-[#111111]"
                >
                  {polasCategories.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
            )}
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111111] text-white text-[11.5px] font-semibold cursor-pointer hover:bg-[#2A2A2A] transition-colors">
              <Upload className="w-3.5 h-3.5" />
              {uploadingSection === section ? 'Compressione…' : isPolas ? '+ Upload Polaroid' : '+ Upload Foto'}
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  handleUploadImages(section, e.target.files);
                  e.currentTarget.value = '';
                }}
              />
            </label>
          </div>
        </div>

        {isPolas && (
          <div className="space-y-2 pt-0.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPolasFilter('ALL')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                  polasFilter === 'ALL'
                    ? 'bg-[#111111] text-white border-[#111111]'
                    : 'bg-[#F8F8F7] text-[#525252] border-[#E5E5E5] hover:border-[#111111]'
                }`}
              >
                Tutte ({allItems.length})
              </button>
              {polasCategories.map((cat) => {
                const active = polasFilter.toLowerCase() === cat.toLowerCase();
                const count = polasCounts[cat] ?? 0;
                const isCustom = !isDefaultPolasCategory(cat);
                return (
                  <span key={cat} className="inline-flex items-center">
                    <button
                      type="button"
                      onClick={() => {
                        setPolasFilter(cat);
                        setUploadPolasCategory(cat);
                      }}
                      className={`px-2.5 py-1 ${isCustom ? 'rounded-l-md pr-1.5' : 'rounded-md'} text-[11px] font-medium border transition-colors ${
                        active
                          ? 'bg-[#111111] text-white border-[#111111]'
                          : 'bg-white text-[#525252] border-[#E5E5E5] hover:border-[#111111]'
                      }`}
                    >
                      {cat} <span className={active ? 'text-white/70' : 'text-[#9A9A9A]'}>({count})</span>
                    </button>
                    {isCustom && (
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomPolasCategory(cat)}
                        title={`Rimuovi sottocategoria ${cat}`}
                        className={`px-1.5 py-1 rounded-r-md border border-l-0 text-[11px] transition-colors ${
                          active
                            ? 'bg-[#111111] text-white/80 border-[#111111] hover:text-white'
                            : 'bg-white text-[#9A9A9A] border-[#E5E5E5] hover:text-red-600 hover:bg-red-50'
                        }`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </span>
                );
              })}
              {addingPolasCat ? (
                <div className="inline-flex items-center gap-1">
                  <input
                    value={newPolasCatName}
                    onChange={(e) => setNewPolasCatName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleCreatePolasCategory();
                      } else if (e.key === 'Escape') {
                        setAddingPolasCat(false);
                        setNewPolasCatName('');
                      }
                    }}
                    placeholder="Es. Polas Capelli"
                    autoFocus
                    className="px-2.5 py-1 rounded-md border border-[#111111] bg-white text-[11px] outline-none w-36"
                  />
                  <button
                    type="button"
                    onClick={handleCreatePolasCategory}
                    className="px-2 py-1 rounded-md bg-[#111111] text-white text-[11px] font-semibold"
                  >
                    Salva
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAddingPolasCat(false);
                      setNewPolasCatName('');
                    }}
                    className="p-1 rounded-md text-[#8A8A8A] hover:text-[#111111]"
                    aria-label="Annulla"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setAddingPolasCat(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-dashed border-[#C7C7C3] text-[11px] font-medium text-[#525252] hover:border-[#111111] hover:text-[#111111] transition-colors"
                >
                  <Plus className="w-3 h-3" /> Nuova Sottocategoria Polas
                </button>
              )}
            </div>
          </div>
        )}

        <div className="flex gap-2">
          <div className="relative flex-1">
            <Link2 className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={urlVal}
              onChange={(e) => setUrlVal(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addMediaUrl(section, urlVal);
                }
              }}
              placeholder={
                isPolas
                  ? `Incolla URL polaroid (assegnata a ${uploadPolasCategory}) e premi Invio`
                  : 'Incolla URL immagine (https://...) e premi Invio'
              }
              className={`${inputCls} pl-8`}
            />
          </div>
          <button
            type="button"
            onClick={() => addMediaUrl(section, urlVal)}
            disabled={!urlVal.trim()}
            className="px-3.5 py-2 rounded-lg border border-[#E5E5E5] bg-white text-[12px] font-semibold text-[#111111] hover:border-[#111111] disabled:opacity-40 whitespace-nowrap"
          >
            + Aggiungi URL
          </button>
        </div>

        {indexedItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#D4D4D4] bg-[#FAFAF9] py-8 text-center text-[12px] text-[#8A8A8A]">
            {isPolas && polasFilter !== 'ALL'
              ? `Nessuna foto in "${polasFilter}". Carica una foto sopra o sposta uno scatto esistente in questa sottocategoria.`
              : `Nessuna immagine presente in ${title}. Carica file o incolla un URL sopra.`}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 grid-flow-dense items-start gap-3">
            {indexedItems.map(({ url, originalIndex }) => (
              <MediaManagerTile
                key={`${section}-${originalIndex}-${url.slice(0, 24)}`}
                url={url}
                section={section}
                title={title}
                otherLabel={otherLabel}
                idx={originalIndex}
                total={allItems.length}
                isCover={draft.cover === url}
                isDragTarget={dragState?.section === section}
                onDragStart={() => setDragState({ section, index: originalIndex })}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragState && dragState.section === section) {
                    reorderMedia(section, dragState.index, originalIndex);
                  }
                  setDragState(null);
                }}
                onDragEnd={() => setDragState(null)}
                onSetCover={() => patchDraft({ cover: url })}
                onMoveSection={() => moveMediaBetweenSections(section, originalIndex)}
                onMoveUp={() => reorderMedia(section, originalIndex, originalIndex - 1)}
                onMoveDown={() => reorderMedia(section, originalIndex, originalIndex + 1)}
                onRemove={() => removeMedia(section, originalIndex)}
                polasCategory={isPolas ? getPolaroidCategory(draft, url) : undefined}
                polasCategories={isPolas ? polasCategories : undefined}
                onChangePolasCategory={
                  isPolas ? (nextCat) => updatePolaroidCategory(url, nextCat) : undefined
                }
              />
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center md:p-5" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/55 backdrop-blur-[1px]" onClick={handleAttemptClose} />
      <div className="relative w-full h-full md:h-[92vh] md:max-w-5xl bg-[#F8F8F7] md:rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-[#E5E5E5]">
        {/* Header */}
        <div className="bg-white border-b border-[#E5E5E5] px-4 sm:px-6 pt-3.5 pb-0 shrink-0">
          <div className="flex items-center justify-between gap-3 pb-3">
            <div className="flex items-center gap-3 min-w-0">
              {draft.cover || (!isCreate && effectiveModel.cover) ? (
                <AdaptiveCoverImg
                  src={draft.cover || effectiveModel.cover}
                  alt={draft.name || 'Modella'}
                  className="w-10 h-12 rounded-lg border border-[#E5E5E5] shrink-0"
                />
              ) : (
                <div className="w-10 h-12 rounded-lg bg-[#F0F0EF] border border-[#E5E5E5] flex items-center justify-center shrink-0">
                  <User className="w-5 h-5 text-[#A3A3A3]" />
                </div>
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-[16px] sm:text-[18px] font-semibold text-[#111111] tracking-tight whitespace-normal break-words leading-snug">
                    {isCreate
                      ? `${`Nuova Modella`}${`${draft.firstName ?? ''} ${draft.lastName ?? ''}`.trim() ? ` — ${`${draft.firstName ?? ''} ${draft.lastName ?? ''}`.trim()}` : ''}`
                      : `Edit Full Profile — ${`${draft.firstName ?? ''} ${draft.lastName ?? ''}`.trim() || draft.name}`}
                  </h2>
                  {isDirty && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-semibold">
                      <AlertCircle className="w-3 h-3" /> Non salvato
                    </span>
                  )}
                </div>
                <p className="text-[11.5px] text-[#8A8A8A] whitespace-normal break-words leading-snug">
                  {formatBoardDepartmentBadge(draft)}
                  {' · '}
                  {draft.city || 'Città non indicata'}
                  {draft.booker ? ` · Booker: ${draft.booker}` : ''}
                  {commissionPct !== null ? ` · Comm. ${commissionPct}%` : ''}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {isCreate && onOpenImportFromUrl && (
                <button
                  type="button"
                  onClick={onOpenImportFromUrl}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5E5E5] bg-white text-[#111111] text-[12px] font-semibold hover:border-[#111111] hover:bg-[#F8F8F7] transition-colors whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Importa da URL Sito</span>
                  <span className="sm:hidden">URL</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleSave}
                disabled={!isCreate && !isDirty}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A] disabled:opacity-35 transition-colors"
              >
                <Check className="w-3.5 h-3.5" /> {isCreate ? 'Crea & Salva Modella' : 'Salva Modifiche'}
              </button>
              <button
                type="button"
                onClick={handleAttemptClose}
                className="w-9 h-9 rounded-lg border border-[#E5E5E5] flex items-center justify-center text-[#525252] hover:bg-[#F8F8F7] hover:text-[#111111]"
                aria-label="Chiudi editor"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex gap-1 overflow-x-auto no-scrollbar -mx-1 px-1">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-1.5 px-3 py-2.5 text-[12px] font-semibold border-b-2 -mb-px whitespace-nowrap transition-colors ${
                  tab === t.id
                    ? 'border-[#111111] text-[#111111]'
                    : 'border-transparent text-[#8A8A8A] hover:text-[#111111]'
                }`}
              >
                {t.icon}
                {t.label}
                {t.badge !== undefined && (
                  <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                    tab === t.id ? 'bg-[#111111] text-white' : 'bg-[#F0F0EF] text-[#6B6B6B]'
                  }`}>
                    {t.badge}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Confirm Discard Banner */}
        {confirmDiscardOpen && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px] shrink-0">
            <span className="font-semibold text-amber-900">
              Hai modifiche non salvate. Vuoi uscire senza salvare?
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmDiscardOpen(false)}
                className="px-3 py-1 rounded-lg border border-amber-300 bg-white text-amber-900 font-medium"
              >
                Continua a modificare
              </button>
              <button
                type="button"
                onClick={() => {
                  const ok = handleSave();
                  if (ok && !isCreate) onClose();
                }}
                className="px-3 py-1 rounded-lg bg-[#111111] text-white font-semibold"
              >
                {isCreate ? 'Crea & Salva Modella' : 'Salva ed esci'}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1 rounded-lg bg-red-600 text-white font-semibold hover:bg-red-700"
              >
                Esci senza salvare
              </button>
            </div>
          </div>
        )}

        {/* Body */}
        <div className={`flex-1 overflow-y-auto px-4 sm:px-6 py-5 ${isDirty ? 'pb-28' : 'pb-8'}`}>
          <div className="max-w-4xl mx-auto space-y-5">
            {/* TAB 1: ANAGRAFICA, CONTATTI & DATI FISCALI/BANCARI */}
            {tab === 'anagrafica' && (
              <>
                <section className="rounded-xl border border-[#E5E5E5] bg-white p-4 sm:p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F0F0EF] pb-3">
                    <h3 className="text-[12.5px] font-semibold uppercase tracking-wider text-[#111111] flex items-center gap-1.5 shrink-0">
                      <User className="w-3.5 h-3.5" /> Anagrafica &amp; Identità
                    </h3>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1 sm:justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          patchDraft({
                            status: draft.status === 'in-town' ? 'available' : 'in-town',
                          })
                        }
                        className={`inline-flex items-center justify-center gap-2 px-3 py-1.5 rounded-full text-[11.5px] font-semibold border transition-colors shrink-0 ${
                          draft.status === 'in-town'
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                            : 'bg-[#F8F8F7] border-[#E5E5E5] text-[#6B6B6B]'
                        }`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${
                            draft.status === 'in-town' ? 'bg-emerald-500' : 'bg-[#B0B0B0]'
                          }`}
                        />
                        In Town: {draft.status === 'in-town' ? 'ON' : 'OFF'}
                      </button>
                      <div className="flex-1 min-w-[210px] max-w-md">
                        <label className="sr-only">Indirizzo Alloggio in In Town</label>
                        <input
                          value={draft.inTownAddress ?? ''}
                          onChange={(e) => patchDraft({ inTownAddress: e.target.value })}
                          placeholder="Indirizzo Alloggio In Town (es. Via Tortona 31, Milano - Int. 4)"
                          title="Usato esclusivamente per ritiri/driver e Call Sheet nei giorni In Town"
                          className={`w-full px-3 py-1.5 text-[12px] rounded-lg border outline-none transition-colors placeholder:text-[#A3A3A3] ${
                            draft.status === 'in-town'
                              ? 'bg-emerald-50/40 border-emerald-200 focus:bg-white focus:border-emerald-500 text-[#111111]'
                              : 'bg-[#F8F8F7] border-[#E5E5E5] focus:bg-white focus:border-[#111111] text-[#111111]'
                          }`}
                        />
                      </div>
                    </div>
                  </div>
                  <p className="text-[11px] text-[#8A8A8A] -mt-2">
                    <strong className="text-[#525252]">Indirizzo Alloggio in In Town:</strong> appartamento o hotel temporaneo usato per driver e Call Sheet durante i giorni in città.
                  </p>

                  {nameError && (
                    <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[12px] font-medium text-red-700 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{nameError}</span>
                    </div>
                  )}

                  <div className="grid sm:grid-cols-3 gap-3">
                    <div>
                      <label className={labelCls}>Nome *</label>
                      <input
                        value={draft.firstName ?? ''}
                        onChange={(e) => patchDraft({ firstName: e.target.value })}
                        placeholder="Es. Sofia"
                        className={`${inputCls} ${nameError ? 'border-red-400 focus:border-red-600' : ''}`}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Cognome *</label>
                      <input
                        value={draft.lastName ?? ''}
                        onChange={(e) => patchDraft({ lastName: e.target.value })}
                        placeholder="Es. Conti"
                        className={`${inputCls} ${nameError ? 'border-red-400 focus:border-red-600' : ''}`}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Nome d’Arte (opzionale)</label>
                      <input
                        value={draft.stageName ?? ''}
                        onChange={(e) => patchDraft({ stageName: e.target.value })}
                        placeholder="Es. Sofia V."
                        className={inputCls}
                      />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-3 gap-3">
                    <div>
                      <label className={labelCls}>Data di Nascita</label>
                      <input
                        type="date"
                        value={draft.birthDate ?? ''}
                        onChange={(e) => patchDraft({ birthDate: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Luogo di Nascita</label>
                      <input
                        value={draft.birthPlace ?? ''}
                        onChange={(e) => patchDraft({ birthPlace: e.target.value })}
                        placeholder="Es. Milano, Italia"
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Nazionalità</label>
                      <input
                        value={draft.nationality ?? ''}
                        onChange={(e) => patchDraft({ nationality: e.target.value })}
                        placeholder="Es. Italiana"
                        className={inputCls}
                      />
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#E5E5E5] bg-[#FAFAF9] p-3.5 space-y-3 mt-1">
                    <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#8A8A8A]">
                      Agency &amp; Placement
                    </p>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className={labelCls}>1. Board *</label>
                        <div className="grid grid-cols-2 gap-1.5">
                          {BOARDS.map((b: Board) => {
                            const active = draft.division === b;
                            return (
                              <button
                                key={b}
                                type="button"
                                onClick={() => {
                                  const conv = convertClothingSize(draft.sizes.it, b);
                                  patchDraft({
                                    division: b,
                                    sizes: {
                                      it: draft.sizes.it,
                                      us: conv?.us ?? '',
                                      uk: conv?.uk ?? '',
                                    },
                                  });
                                }}
                                className={`px-3 py-2 rounded-lg text-[12.5px] font-semibold border transition-colors ${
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
                      </div>
                      <div>
                        <label className={labelCls}>2. Department (selezione singola o multipla)</label>
                        <div className="grid grid-cols-3 gap-1.5">
                          {ROSTER_DEPARTMENTS.map((dept: RosterDepartment) => {
                            const currentDepts = draft.departments ?? [];
                            const active = currentDepts.includes(dept);
                            return (
                              <button
                                key={dept}
                                type="button"
                                onClick={() => {
                                  const next = active
                                    ? currentDepts.filter((x) => x !== dept)
                                    : ROSTER_DEPARTMENTS.filter((x) => x === dept || currentDepts.includes(x));
                                  patchDraft({ departments: next });
                                  setDepartmentId(next[0] ? rosterDepartmentNameToId(next[0]) : '');
                                }}
                                className={`px-2 py-2 rounded-lg text-[12px] font-semibold border transition-colors whitespace-nowrap ${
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
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3 pt-1">
                      <div>
                        <label className={labelCls}>Stato Roster</label>
                        <select
                          value={draft.status}
                          onChange={(e) => patchDraft({ status: e.target.value as Status })}
                          className={inputCls}
                        >
                          {STATUSES.map((s) => (
                            <option key={s} value={s}>{STATUS_LABELS[s]}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className={labelCls}>Booker Assegnato</label>
                        <select
                          value={draft.booker}
                          onChange={(e) => {
                            const nextName = e.target.value;
                            const matched = bookers?.find(
                              (u) => u.name.trim().toLowerCase() === nextName.trim().toLowerCase(),
                            );
                            patchDraft({
                              booker: nextName,
                              bookerName: nextName,
                              bookerId: nextName ? (matched?.id ?? '') : '',
                            });
                          }}
                          className={inputCls}
                        >
                          <option value="">Nessuno assegnato</option>
                          {Array.from(
                            new Set([
                              ...(bookers ? bookers.map((u) => u.name) : []),
                              ...bookerNames,
                              ...(draft.booker ? [draft.booker] : []),
                            ]),
                          ).map((b) => (
                            <option key={b} value={b}>{b}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Nota Stato (es. fino al 15/01)</label>
                      <input
                        value={draft.statusNote ?? ''}
                        onChange={(e) => patchDraft({ statusNote: e.target.value })}
                        placeholder="Opzionale…"
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Commissione Agenzia %</label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={0.5}
                        value={commissionPct ?? ''}
                        onChange={(e) => {
                          const raw = e.target.value;
                          setCommissionPct(raw === '' ? null : Number(raw));
                        }}
                        placeholder="Nessuna fee preimpostata"
                        className={inputCls}
                      />
                    </div>
                  </div>

                  <div>
                    <label className={labelCls}>Bio / Descrizione Editoriale</label>
                    <textarea
                      value={draft.description ?? ''}
                      onChange={(e) => patchDraft({ description: e.target.value })}
                      rows={2}
                      className={`${inputCls} resize-none`}
                    />
                  </div>
                </section>

                <section className="rounded-xl border border-[#E5E5E5] bg-white p-4 sm:p-5 space-y-4">
                  <h3 className="text-[12.5px] font-semibold uppercase tracking-wider text-[#111111] border-b border-[#F0F0EF] pb-2.5">
                    Contatti & Residenza
                  </h3>
                  <div className="grid sm:grid-cols-3 gap-3">
                    <div>
                      <label className={labelCls}>Email</label>
                      <input
                        type="email"
                        value={draft.email ?? ''}
                        onChange={(e) => patchDraft({ email: e.target.value })}
                        placeholder="nome@email.com"
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Telefono</label>
                      <input
                        value={draft.phone ?? ''}
                        onChange={(e) => patchDraft({ phone: e.target.value })}
                        placeholder="+39 340 ..."
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>WhatsApp</label>
                      <input
                        value={draft.whatsapp ?? ''}
                        onChange={(e) => patchDraft({ whatsapp: e.target.value })}
                        placeholder="+39 340 ..."
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Città / Paese di Residenza (Base City)</label>
                      <input
                        value={draft.city ?? ''}
                        onChange={(e) => patchDraft({ city: e.target.value })}
                        placeholder="Es. Varsavia, Polonia / Roma, Italia"
                        className={inputCls}
                      />
                      <p className="text-[10.5px] text-[#8A8A8A] mt-1">
                        Dove vive abitualmente (utile per valutare voli, treni o trasferte).
                      </p>
                    </div>
                    <div>
                      <label className={labelCls}>Indirizzo di Residenza Completo (opzionale)</label>
                      <input
                        value={draft.address ?? ''}
                        onChange={(e) => patchDraft({ address: e.target.value })}
                        placeholder="Via ..., CAP, Città, Paese"
                        className={inputCls}
                      />
                      <p className="text-[10.5px] text-[#8A8A8A] mt-1">
                        Indirizzo anagrafico/contrattuale permanente, distinto dall&apos;alloggio In Town.
                      </p>
                    </div>
                  </div>
                  <div>
                    <label className={labelCls}>Note Interne Booker</label>
                    <textarea
                      value={draft.notes ?? ''}
                      onChange={(e) => patchDraft({ notes: e.target.value })}
                      rows={2}
                      placeholder="Preferenze casting, disponibilità, logistica..."
                      className={`${inputCls} resize-none`}
                    />
                  </div>
                </section>

                <section className="rounded-xl border border-[#E5E5E5] bg-white p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0F0EF] pb-2.5">
                    <h3 className="text-[12.5px] font-semibold uppercase tracking-wider text-[#111111] flex items-center gap-1.5">
                      <Globe2 className="w-3.5 h-3.5" /> Social Media &amp; Digital Presence
                    </h3>
                    <SocialLinksBar model={draft} variant="icons" />
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div className="grid grid-cols-[1fr_104px] gap-2">
                      <div>
                        <label className={labelCls}>Instagram Handle (@)</label>
                        <input
                          value={draft.instagram ?? ''}
                          onChange={(e) => patchDraft({ instagram: e.target.value.replace(/^@/, '') })}
                          placeholder="username"
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Follower IG</label>
                        <input
                          value={draft.instagramFollowers ?? ''}
                          onChange={(e) => patchDraft({ instagramFollowers: e.target.value })}
                          placeholder="45K"
                          className={inputCls}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-[1fr_104px] gap-2">
                      <div>
                        <label className={labelCls}>TikTok Handle (@)</label>
                        <input
                          value={draft.tiktok ?? ''}
                          onChange={(e) => patchDraft({ tiktok: e.target.value.replace(/^@/, '') })}
                          placeholder="username"
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Follower TT</label>
                        <input
                          value={draft.tiktokFollowers ?? ''}
                          onChange={(e) => patchDraft({ tiktokFollowers: e.target.value })}
                          placeholder="18K"
                          className={inputCls}
                        />
                      </div>
                    </div>
                  </div>
                  <div className="grid sm:grid-cols-3 gap-3">
                    <div>
                      <label className={labelCls}>YouTube URL (opzionale)</label>
                      <input
                        value={draft.youtubeUrl ?? ''}
                        onChange={(e) => patchDraft({ youtubeUrl: e.target.value })}
                        placeholder="https://youtube.com/@..."
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Portfolio Website (opzionale)</label>
                      <input
                        value={draft.websiteUrl ?? ''}
                        onChange={(e) => patchDraft({ websiteUrl: e.target.value })}
                        placeholder="https://..."
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Models.com URL (opzionale)</label>
                      <input
                        value={draft.modelsComUrl ?? ''}
                        onChange={(e) => patchDraft({ modelsComUrl: e.target.value })}
                        placeholder="https://models.com/models/..."
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={labelCls}>Engagement / Note Social</label>
                    <textarea
                      value={draft.socialNotes ?? ''}
                      onChange={(e) => patchDraft({ socialNotes: e.target.value })}
                      rows={2}
                      placeholder="Es. ER 4.2%, collaborazioni beauty & fashion, mercato Italia/Francia…"
                      className={`${inputCls} resize-none`}
                    />
                  </div>
                </section>

                <section className="rounded-xl border border-[#E5E5E5] bg-white p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0F0EF] pb-2.5">
                    <h3 className="text-[12.5px] font-semibold uppercase tracking-wider text-[#111111] flex items-center gap-1.5">
                      <Landmark className="w-3.5 h-3.5" /> Dati Fiscali, Residenza & Pagamenti (Accounting)
                    </h3>
                    {draft.taxBank?.fiscalArea && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          draft.taxBank.fiscalArea === 'IT'
                            ? 'bg-slate-50 text-slate-800 border-slate-200'
                            : draft.taxBank.fiscalArea === 'EU'
                              ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                              : 'bg-teal-50 text-teal-800 border-teal-200'
                        }`}
                      >
                        Residenza Fiscale: {TAX_RESIDENCE_AREA_LABELS[draft.taxBank.fiscalArea]}
                      </span>
                    )}
                  </div>

                  {/* Residenza Fiscale & Regime Previdenziale */}
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <div>
                      <label className={labelCls}>Residenza Fiscale</label>
                      <select
                        value={draft.taxBank?.fiscalArea ?? 'IT'}
                        onChange={(e) => {
                          const nextArea = e.target.value as TaxResidenceArea;
                          const prevRegime = draft.taxBank?.regimeCode;
                          if (nextArea !== 'IT' && (!prevRegime || prevRegime === 'OCC_20')) {
                            const nextMode: ForeignWithholdingMode = draft.taxBank?.foreignWithholdingMode ?? '30%';
                            const nextWithholding = nextMode === '0%_TREATY' ? 0 : 30;
                            patchTaxBank({
                              fiscalArea: nextArea,
                              regimeCode: 'FOREIGN_NON_RES',
                              foreignWithholdingMode: nextMode,
                              withholdingPct: nextWithholding,
                              taxRegime: formatModelTaxRegimeLabel({
                                ...draft.taxBank,
                                fiscalArea: nextArea,
                                regimeCode: 'FOREIGN_NON_RES',
                                foreignWithholdingMode: nextMode,
                              }),
                            });
                          } else {
                            patchTaxBank({ fiscalArea: nextArea });
                          }
                        }}
                        className={inputCls}
                      >
                        <option value="IT">{TAX_RESIDENCE_AREA_LABELS.IT}</option>
                        <option value="EU">{TAX_RESIDENCE_AREA_LABELS.EU}</option>
                        <option value="EXTRA_EU">{TAX_RESIDENCE_AREA_LABELS.EXTRA_EU}</option>
                      </select>
                    </div>
                    <div className="lg:col-span-2">
                      <label className={labelCls}>Regime Fiscale & Previdenziale</label>
                      <select
                        value={draft.taxBank?.regimeCode ?? ''}
                        onChange={(e) => {
                          const val = e.target.value as ModelTaxRegimeCode | '';
                          if (!val) {
                            patchTaxBank({ regimeCode: undefined });
                            return;
                          }
                          if (val === 'FOREIGN_NON_RES') {
                            const nextMode: ForeignWithholdingMode = draft.taxBank?.foreignWithholdingMode ?? '30%';
                            const nextW = nextMode === '0%_TREATY' ? 0 : 30;
                            patchTaxBank({
                              regimeCode: 'FOREIGN_NON_RES',
                              foreignWithholdingMode: nextMode,
                              withholdingPct: nextW,
                              taxRegime: formatModelTaxRegimeLabel({
                                ...draft.taxBank,
                                regimeCode: 'FOREIGN_NON_RES',
                                foreignWithholdingMode: nextMode,
                              }),
                            });
                          } else {
                            const meta = MODEL_TAX_REGIME_META[val];
                            patchTaxBank({
                              regimeCode: val,
                              withholdingPct: meta.defaultWithholdingPct,
                              taxRegime: meta.label,
                            });
                          }
                        }}
                        className={inputCls}
                      >
                        <option value="">Seleziona regime fiscale…</option>
                        <option value="PIVA_ORD">Partita IVA Ordinaria (IVA 22%, ritenuta 0%)</option>
                        <option value="PIVA_FORF">Partita IVA Regime Forfettario (IVA 0%, bollo €2 &gt; €77,47)</option>
                        <option value="OCC_20">Prestazione Occasionale / Ritenuta d’Acconto 20%</option>
                        <option value="FOREIGN_NON_RES">Talento Estero Non Residente (Ritenuta 30% / Convenzione 0%)</option>
                      </select>
                    </div>
                  </div>

                  {draft.taxBank?.regimeCode === 'PIVA_FORF' && (
                    <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] text-amber-900">
                      <strong>Regime Forfettario:</strong> IVA 0%, ritenuta d’acconto 0%. Applicare <strong>marca da bollo €2</strong> per importi superiori a €77,47.
                    </div>
                  )}

                  {draft.taxBank?.regimeCode === 'FOREIGN_NON_RES' && (
                    <div className="rounded-xl bg-indigo-50/70 border border-indigo-200 p-3.5 space-y-2.5">
                      <div className="grid sm:grid-cols-2 gap-3">
                        <div>
                          <label className={labelCls}>Trattamento Ritenuta Estero</label>
                          <select
                            value={draft.taxBank?.foreignWithholdingMode ?? '30%'}
                            onChange={(e) => {
                              const mode = e.target.value as ForeignWithholdingMode;
                              const nextW = mode === '0%_TREATY' ? 0 : 30;
                              patchTaxBank({
                                foreignWithholdingMode: mode,
                                withholdingPct: nextW,
                                taxRegime: formatModelTaxRegimeLabel({
                                  ...draft.taxBank,
                                  regimeCode: 'FOREIGN_NON_RES',
                                  foreignWithholdingMode: mode,
                                }),
                              });
                            }}
                            className={inputCls}
                          >
                            <option value="30%">Ritenuta Estero 30% (standard non residenti)</option>
                            <option value="0%_TREATY">Esenzione Convenzione Doppie Imposizioni — 0%</option>
                          </select>
                        </div>
                        <div className="flex items-end pb-1.5">
                          <label className="flex items-center gap-2 cursor-pointer text-[12px] text-[#111111] font-medium select-none">
                            <input
                              type="checkbox"
                              checked={Boolean(draft.taxBank?.taxResidencyCertUploaded)}
                              onChange={(e) => patchTaxBank({ taxResidencyCertUploaded: e.target.checked })}
                              className="w-4 h-4 rounded accent-[#111111]"
                            />
                            Certificato residenza fiscale estera caricato nei documenti
                          </label>
                        </div>
                      </div>
                      {draft.taxBank?.foreignWithholdingMode === '0%_TREATY' && !draft.taxBank?.taxResidencyCertUploaded && (
                        <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-1.5">
                          Nota: per applicare l’esenzione 0% ai sensi della Convenzione contro le doppie imposizioni, carica il certificato di residenza fiscale estera nella scheda Documenti.
                        </p>
                      )}
                    </div>
                  )}

                  <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className={labelCls}>Codice Fiscale / Tax ID</label>
                      <input
                        value={draft.taxBank?.taxId ?? ''}
                        onChange={(e) => patchTaxBank({ taxId: e.target.value })}
                        placeholder="RSSMRA..."
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Partita IVA / VAT (se presente)</label>
                      <input
                        value={draft.taxBank?.vatNumber ?? ''}
                        onChange={(e) => patchTaxBank({ vatNumber: e.target.value })}
                        placeholder="IT01234567890"
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Note / Descrizione Regime</label>
                      <input
                        value={draft.taxBank?.taxRegime ?? ''}
                        onChange={(e) => patchTaxBank({ taxRegime: e.target.value })}
                        placeholder="Es. Forfettario / Convenzione UK-IT"
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Ritenuta d’acconto %</label>
                      <input
                        type="number"
                        min={0}
                        max={50}
                        value={draft.taxBank?.withholdingPct ?? ''}
                        onChange={(e) => {
                          const raw = e.target.value;
                          patchTaxBank({ withholdingPct: raw === '' ? undefined : Number(raw) });
                        }}
                        placeholder="Es. 20"
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="lg:col-span-2">
                      <label className={labelCls}>Intestatario Conto</label>
                      <input
                        value={draft.taxBank?.accountHolder ?? ''}
                        onChange={(e) => patchTaxBank({ accountHolder: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Nome Banca</label>
                      <input
                        value={draft.taxBank?.bankName ?? ''}
                        onChange={(e) => patchTaxBank({ bankName: e.target.value })}
                        placeholder="Es. Intesa Sanpaolo"
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Valuta Preferita</label>
                      <select
                        value={draft.taxBank?.preferredCurrency ?? 'EUR'}
                        onChange={(e) =>
                          patchTaxBank({ preferredCurrency: e.target.value as PreferredCurrency })
                        }
                        className={inputCls}
                      >
                        {CURRENCIES.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className={labelCls}>IBAN</label>
                      <input
                        value={draft.taxBank?.iban ?? ''}
                        onChange={(e) => patchTaxBank({ iban: e.target.value.toUpperCase() })}
                        placeholder="IT60 X054 2811 1010 0000 0123 456"
                        className={`${inputCls} font-mono tracking-wide`}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>BIC / SWIFT</label>
                      <input
                        value={draft.taxBank?.bicSwift ?? ''}
                        onChange={(e) => patchTaxBank({ bicSwift: e.target.value.toUpperCase() })}
                        placeholder="BCITITMM"
                        className={`${inputCls} font-mono`}
                      />
                    </div>
                  </div>
                </section>
              </>
            )}

            {/* TAB 2: MISURE, ASPETTO & SKILL */}
            {tab === 'misure' && (
              <>
                <section className="rounded-xl border border-[#E5E5E5] bg-white p-4 sm:p-5 space-y-4">
                  <h3 className="text-[12.5px] font-semibold uppercase tracking-wider text-[#111111] border-b border-[#F0F0EF] pb-2.5">
                    Misure & Taglie (EU / US / UK)
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className={labelCls}>Altezza (cm)</label>
                      <input
                        type="number"
                        value={draft.heightCm || ''}
                        onChange={(e) => patchDraft({ heightCm: e.target.value === '' ? 0 : Number(e.target.value) })}
                        placeholder="Es. 178"
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Busto (cm)</label>
                      <input
                        type="number"
                        value={draft.bust || ''}
                        onChange={(e) => patchDraft({ bust: e.target.value === '' ? 0 : Number(e.target.value) })}
                        placeholder="Es. 82"
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Vita (cm)</label>
                      <input
                        type="number"
                        value={draft.waist || ''}
                        onChange={(e) => patchDraft({ waist: e.target.value === '' ? 0 : Number(e.target.value) })}
                        placeholder="Es. 60"
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Fianchi (cm)</label>
                      <input
                        type="number"
                        value={draft.hips || ''}
                        onChange={(e) => patchDraft({ hips: e.target.value === '' ? 0 : Number(e.target.value) })}
                        placeholder="Es. 90"
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Taglia Abbigliamento (EU)</label>
                      <select
                        value={draft.sizes.it}
                        onChange={(e) => {
                          const nextEu = e.target.value;
                          const conv = convertClothingSize(nextEu, draft.division);
                          patchDraft({
                            sizes: {
                              it: nextEu,
                              us: conv?.us ?? '',
                              uk: conv?.uk ?? '',
                            },
                          });
                        }}
                        className={inputCls}
                      >
                        <option value="">Non specificata</option>
                        {Array.from(
                          new Set([
                            ...CLOTHING_EU_OPTIONS,
                            ...(draft.sizes.it ? [draft.sizes.it] : []),
                          ]),
                        )
                          .sort((a, b) => Number(a) - Number(b))
                          .map((sz) => (
                            <option key={sz} value={sz}>
                              EU {sz}
                            </option>
                          ))}
                      </select>
                      {draft.sizes.it && (
                        <p className="mt-1 text-[10.5px] font-medium text-[#6B6B6B]">
                          Auto: {formatClothingSizeFull(draft.sizes.it, draft.division)}
                        </p>
                      )}
                    </div>
                    <div>
                      <label className={labelCls}>Scarpe (EU)</label>
                      <select
                        value={draft.shoe}
                        onChange={(e) => patchDraft({ shoe: e.target.value })}
                        className={inputCls}
                      >
                        <option value="">Non specificate</option>
                        {Array.from(
                          new Set([
                            ...SHOE_EU_OPTIONS,
                            ...(draft.shoe ? [draft.shoe] : []),
                          ]),
                        )
                          .sort((a, b) => Number(a) - Number(b))
                          .map((sz) => (
                            <option key={sz} value={sz}>
                              EU {sz}
                            </option>
                          ))}
                      </select>
                      {draft.shoe && (
                        <p className="mt-1 text-[10.5px] font-medium text-[#6B6B6B]">
                          Auto: {formatShoeSizeFull(draft.shoe)}
                        </p>
                      )}
                    </div>
                    <div>
                      <label className={labelCls}>Coppa</label>
                      <select
                        value={draft.cup}
                        onChange={(e) => patchDraft({ cup: e.target.value })}
                        className={inputCls}
                      >
                        <option value="">Non specificata</option>
                        {Array.from(new Set([...CUPS, ...(draft.cup ? [draft.cup] : [])])).map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>Peso (kg)</label>
                      <input
                        type="number"
                        value={draft.weightKg || ''}
                        onChange={(e) => patchDraft({ weightKg: e.target.value === '' ? 0 : Number(e.target.value) })}
                        placeholder="Es. 55"
                        className={inputCls}
                      />
                    </div>
                  </div>
                </section>

                <section className="rounded-xl border border-[#E5E5E5] bg-white p-4 sm:p-5 space-y-4">
                  <h3 className="text-[12.5px] font-semibold uppercase tracking-wider text-[#111111] border-b border-[#F0F0EF] pb-2.5">
                    Aspetto & Caratteristiche Fisiche
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className={labelCls}>Colore Capelli</label>
                      <select
                        value={draft.hair}
                        onChange={(e) => patchDraft({ hair: e.target.value })}
                        className={inputCls}
                      >
                        <option value="">Non specificato</option>
                        {HAIR_COLORS.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>Hairstyle</label>
                      <select
                        value={draft.hairstyle}
                        onChange={(e) => patchDraft({ hairstyle: e.target.value as Hairstyle })}
                        className={inputCls}
                      >
                        <option value="">Non specificato</option>
                        {HAIRSTYLES.map((l) => (
                          <option key={l} value={l}>{l}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>Colore Occhi</label>
                      <select
                        value={draft.eyes}
                        onChange={(e) => patchDraft({ eyes: e.target.value })}
                        className={inputCls}
                      >
                        <option value="">Non specificato</option>
                        {EYE_COLORS.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Ethnicity / Etnia</label>
                      <select
                        value={draft.ethnicity ?? ''}
                        onChange={(e) => patchDraft({ ethnicity: e.target.value })}
                        className={inputCls}
                      >
                        <option value="">Non specificata</option>
                        {ETHNICITIES.map((et) => (
                          <option key={et} value={et}>{et}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>Tono Pelle / Incarnato</label>
                      <select
                        value={draft.skinTone ?? ''}
                        onChange={(e) => patchDraft({ skinTone: e.target.value })}
                        className={inputCls}
                      >
                        <option value="">Non specificato</option>
                        {SKIN_TONES.map((t) => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {([
                      ['tattoos', 'Tatuaggi'],
                      ['piercings', 'Piercing'],
                      ['scars', 'Cicatrici'],
                      ['freckles', 'Lentiggini'],
                      ['teeth', 'Denti Perfetti / Sorriso'],
                      ['sport', 'Sport / Atletica'],
                    ] as const).map(([key, label]) => {
                      const active = draft.traits[key];
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() =>
                            patchDraft({ traits: { ...draft.traits, [key]: !active } })
                          }
                          className={`flex items-center justify-between px-3 py-2.5 rounded-lg border text-[12px] font-medium transition-colors ${
                            active
                              ? 'bg-[#111111] border-[#111111] text-white'
                              : 'bg-[#F8F8F7] border-[#E5E5E5] text-[#525252] hover:border-[#111111]'
                          }`}
                        >
                          <span>{label}</span>
                          <span className="text-[10.5px] font-bold uppercase">{active ? 'Sì' : 'No'}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid sm:grid-cols-3 gap-3">
                    <div>
                      <label className={labelCls}>Descrizione Tatuaggi</label>
                      <input
                        value={draft.tattoosDesc ?? ''}
                        onChange={(e) => patchDraft({ tattoosDesc: e.target.value })}
                        placeholder="Es. piccolo segno sul polso sx"
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Dettaglio Denti</label>
                      <input
                        value={draft.teethDesc ?? ''}
                        onChange={(e) => patchDraft({ teethDesc: e.target.value })}
                        placeholder="Es. naturali, sorriso regolare"
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Dettaglio Sport</label>
                      <input
                        value={draft.sportDesc ?? ''}
                        onChange={(e) => patchDraft({ sportDesc: e.target.value })}
                        placeholder="Es. equitazione, nuoto, yoga"
                        className={inputCls}
                      />
                    </div>
                  </div>
                </section>

                <section className="rounded-xl border border-[#E5E5E5] bg-white p-4 sm:p-5 space-y-4">
                  <h3 className="text-[12.5px] font-semibold uppercase tracking-wider text-[#111111] border-b border-[#F0F0EF] pb-2.5">
                    Tag Categoria, Lingue & Skill
                  </h3>

                  <div>
                    <label className={labelCls}>Tag Categoria</label>
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      {Array.from(new Set([...ALL_TAGS, ...draft.tags])).map((tag) => {
                        const selected = draft.tags.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() =>
                              patchDraft({
                                tags: selected
                                  ? draft.tags.filter((t) => t !== tag)
                                  : [...draft.tags, tag],
                              })
                            }
                            className={`px-2.5 py-1 rounded-full text-[11.5px] font-medium border transition-colors ${
                              selected
                                ? 'bg-[#111111] border-[#111111] text-white'
                                : 'bg-[#F8F8F7] border-[#E5E5E5] text-[#525252] hover:border-[#111111]'
                            }`}
                          >
                            {tag}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex gap-2 max-w-sm">
                      <input
                        value={newTag}
                        onChange={(e) => setNewTag(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && newTag.trim()) {
                            e.preventDefault();
                            if (!draft.tags.includes(newTag.trim())) {
                              patchDraft({ tags: [...draft.tags, newTag.trim()] });
                            }
                            setNewTag('');
                          }
                        }}
                        placeholder="Aggiungi tag personalizzato…"
                        className={inputCls}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newTag.trim()) return;
                          if (!draft.tags.includes(newTag.trim())) {
                            patchDraft({ tags: [...draft.tags, newTag.trim()] });
                          }
                          setNewTag('');
                        }}
                        className="px-3 rounded-lg border border-[#E5E5E5] bg-white text-[12px] font-semibold hover:border-[#111111]"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4 pt-1">
                    <div>
                      <label className={labelCls}>Lingue Parlate</label>
                      <div className="flex flex-wrap gap-1.5 mb-2 min-h-[26px]">
                        {(draft.languages ?? []).map((lang) => (
                          <span
                            key={lang}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F8F8F7] border border-[#E5E5E5] text-[11.5px] font-medium text-[#111111]"
                          >
                            {lang}
                            <button
                              type="button"
                              onClick={() =>
                                patchDraft({
                                  languages: (draft.languages ?? []).filter((x) => x !== lang),
                                })
                              }
                              className="text-[#8A8A8A] hover:text-red-600"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                      <div className="flex gap-2">
                        <input
                          value={newLang}
                          onChange={(e) => setNewLang(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && newLang.trim()) {
                              e.preventDefault();
                              patchDraft({
                                languages: Array.from(new Set([...(draft.languages ?? []), newLang.trim()])),
                              });
                              setNewLang('');
                            }
                          }}
                          placeholder="Es. Italiano, Inglese C1..."
                          className={inputCls}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!newLang.trim()) return;
                            patchDraft({
                              languages: Array.from(new Set([...(draft.languages ?? []), newLang.trim()])),
                            });
                            setNewLang('');
                          }}
                          className="px-3 rounded-lg border border-[#E5E5E5] bg-white hover:border-[#111111]"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className={labelCls}>Sport & Skill Speciali</label>
                      <div className="flex flex-wrap gap-1.5 mb-2 min-h-[26px]">
                        {(draft.skills ?? []).map((skill) => (
                          <span
                            key={skill}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F8F8F7] border border-[#E5E5E5] text-[11.5px] font-medium text-[#111111]"
                          >
                            {skill}
                            <button
                              type="button"
                              onClick={() =>
                                patchDraft({
                                  skills: (draft.skills ?? []).filter((x) => x !== skill),
                                })
                              }
                              className="text-[#8A8A8A] hover:text-red-600"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                      <div className="flex gap-2">
                        <input
                          value={newSkill}
                          onChange={(e) => setNewSkill(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && newSkill.trim()) {
                              e.preventDefault();
                              patchDraft({
                                skills: Array.from(new Set([...(draft.skills ?? []), newSkill.trim()])),
                              });
                              setNewSkill('');
                            }
                          }}
                          placeholder="Es. Danza classica, Patente B..."
                          className={inputCls}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!newSkill.trim()) return;
                            patchDraft({
                              skills: Array.from(new Set([...(draft.skills ?? []), newSkill.trim()])),
                            });
                            setNewSkill('');
                          }}
                          className="px-3 rounded-lg border border-[#E5E5E5] bg-white hover:border-[#111111]"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </section>
              </>
            )}

            {/* TAB 3: MEDIA MANAGER */}
            {tab === 'media' && (
              <>
                {renderMediaGrid(
                  'photos',
                  'Portfolio',
                  'Trascina le foto o usa le frecce per riordinare. Clicca la stella per impostare la copertina.',
                )}
                {renderMediaGrid(
                  'polaroids',
                  'Digitals / Polaroids',
                  'Scatti naturali aggiornati. Puoi spostarli nel Portfolio o impostarli come copertina.',
                )}

                <div className="rounded-xl border border-[#E5E5E5] bg-white p-4 space-y-3.5">
                  <div>
                    <h4 className="text-[13px] font-semibold text-[#111111] flex items-center gap-1.5">
                      <Video className="w-4 h-4" /> Video & Showreel ({(draft.videos ?? []).length})
                    </h4>
                    <p className="text-[11px] text-[#8A8A8A]">
                      Aggiungi link YouTube, Vimeo o MP4 diretti. Il primo video sarà usato come principale nella scheda.
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={videoUrlInput}
                      onChange={(e) => setVideoUrlInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && videoUrlInput.trim()) {
                          e.preventDefault();
                          patchDraft({ videos: [...(draft.videos ?? []), videoUrlInput.trim()] });
                          setVideoUrlInput('');
                        }
                      }}
                      placeholder="https://vimeo.com/... oppure https://youtu.be/..."
                      className={inputCls}
                    />
                    <button
                      type="button"
                      disabled={!videoUrlInput.trim()}
                      onClick={() => {
                        patchDraft({ videos: [...(draft.videos ?? []), videoUrlInput.trim()] });
                        setVideoUrlInput('');
                      }}
                      className="px-3.5 py-2 rounded-lg bg-[#111111] text-white text-[12px] font-semibold disabled:opacity-40 whitespace-nowrap"
                    >
                      + Aggiungi Video
                    </button>
                  </div>
                  {(draft.videos ?? []).length === 0 ? (
                    <p className="text-[12px] text-[#8A8A8A] py-3 text-center rounded-lg border border-dashed border-[#D4D4D4] bg-[#FAFAF9]">
                      Nessun video inserito.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {(draft.videos ?? []).map((vUrl, idx) => (
                        <div
                          key={`vid-${idx}`}
                          className="flex items-center gap-2 px-3 py-2 rounded-lg border border-[#E5E5E5] bg-[#FAFAF9]"
                        >
                          <Video className="w-4 h-4 text-[#6B6B6B] shrink-0" />
                          <span className="text-[12px] text-[#111111] break-all flex-1">{vUrl}</span>
                          {idx === 0 && (
                            <span className="px-2 py-0.5 rounded bg-[#111111] text-white text-[9.5px] font-bold">
                              Principale
                            </span>
                          )}
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => {
                              const next = [...(draft.videos ?? [])];
                              [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                              patchDraft({ videos: next });
                            }}
                            className="p-1 rounded hover:bg-white text-[#6B6B6B] disabled:opacity-25"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              patchDraft({ videos: (draft.videos ?? []).filter((_, i) => i !== idx) })
                            }
                            className="p-1 rounded hover:bg-red-50 text-[#8A8A8A] hover:text-red-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

            {/* TAB 4: RAPPRESENTANZE, MOTHER AGENCY & PLACEMENT */}
            {tab === 'rappresentanze' && (
              <>
                <section className="rounded-xl border border-[#E5E5E5] bg-white p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0F0EF] pb-2.5">
                    <h3 className="text-[12.5px] font-semibold uppercase tracking-wider text-[#111111] flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5" /> Mother Agency
                    </h3>
                    {motherAgencies.length > 0 && (
                      <select
                        value=""
                        onChange={(e) => {
                          const found = motherAgencies.find((m) => m.id === e.target.value);
                          if (found) {
                            patchMotherAgency({
                              name: found.name,
                              fiscalArea: inferFiscalAreaFromCountry(found.country) ?? 'EU',
                              contactName: found.contactName,
                              email: found.email,
                              commissionPct: found.defaultSplitPct,
                            });
                          }
                        }}
                        className="px-2.5 py-1 text-[11px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none text-[#111111]"
                      >
                        <option value="">Compila da rubrica Mother Agencies…</option>
                        {motherAgencies.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} ({m.city}) — {m.defaultSplitPct}%
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    <div>
                      <label className={labelCls}>Nome Agenzia</label>
                      <input
                        value={draft.motherAgencyDetails?.name ?? ''}
                        onChange={(e) => patchMotherAgency({ name: e.target.value })}
                        placeholder="Es. Stockholm Elite Mgmt"
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Area Territoriale MA</label>
                      <select
                        value={draft.motherAgencyDetails?.fiscalArea ?? ''}
                        onChange={(e) =>
                          patchMotherAgency({
                            fiscalArea: e.target.value ? (e.target.value as TaxResidenceArea) : undefined,
                          })
                        }
                        className={inputCls}
                      >
                        <option value="">Seleziona area…</option>
                        <option value="IT">{TAX_RESIDENCE_AREA_LABELS.IT}</option>
                        <option value="EU">{TAX_RESIDENCE_AREA_LABELS.EU}</option>
                        <option value="EXTRA_EU">{TAX_RESIDENCE_AREA_LABELS.EXTRA_EU}</option>
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>Referente</label>
                      <input
                        value={draft.motherAgencyDetails?.contactName ?? ''}
                        onChange={(e) => patchMotherAgency({ contactName: e.target.value })}
                        placeholder="Es. Astrid Lind"
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Email</label>
                      <input
                        type="email"
                        value={draft.motherAgencyDetails?.email ?? ''}
                        onChange={(e) => patchMotherAgency({ email: e.target.value })}
                        placeholder="bookings@..."
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>% Split Commissione MA</label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={0.5}
                        value={draft.motherAgencyDetails?.commissionPct ?? ''}
                        onChange={(e) => {
                          const raw = e.target.value;
                          patchMotherAgency({ commissionPct: raw === '' ? undefined : Number(raw) });
                        }}
                        placeholder="Es. 10"
                        className={inputCls}
                      />
                    </div>
                  </div>
                </section>

                <section className="rounded-xl border border-[#E5E5E5] bg-white p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0F0EF] pb-2.5">
                    <div>
                      <h3 className="text-[12.5px] font-semibold uppercase tracking-wider text-[#111111] flex items-center gap-1.5">
                        <Globe2 className="w-3.5 h-3.5" /> Rappresentanze / Agenzie Partner Estere
                      </h3>
                      <p className="text-[11px] text-[#8A8A8A]">
                        Gestisci placement esteri, presentazioni e split commissioni per mercato.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={addRepresentation}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111111] text-white text-[11.5px] font-semibold hover:bg-[#2A2A2A]"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Representation
                    </button>
                  </div>

                  {(draft.representations ?? []).length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#D4D4D4] bg-[#FAFAF9] py-10 text-center space-y-2">
                      <p className="text-[12.5px] font-medium text-[#525252]">Nessuna rappresentanza estera registrata</p>
                      <button
                        type="button"
                        onClick={addRepresentation}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11.5px] font-semibold text-[#111111] hover:border-[#111111]"
                      >
                        <Plus className="w-3.5 h-3.5" /> Aggiungi prima agenzia partner
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {(draft.representations ?? []).map((rep) => (
                        <div
                          key={rep.id}
                          className="rounded-xl border border-[#E5E5E5] bg-[#FAFAF9] p-3.5 space-y-3"
                        >
                          <div className="grid sm:grid-cols-3 gap-2.5">
                            <div>
                              <label className={labelCls}>Città / Mercato</label>
                              <input
                                value={rep.cityMarket}
                                onChange={(e) => updateRepresentation(rep.id, { cityMarket: e.target.value })}
                                placeholder="Es. Parigi, Londra, NYC"
                                className={inputCls}
                              />
                            </div>
                            <div>
                              <label className={labelCls}>Nome Agenzia Partner</label>
                              <input
                                value={rep.agencyName}
                                onChange={(e) => updateRepresentation(rep.id, { agencyName: e.target.value })}
                                placeholder="Es. Premier Paris"
                                className={inputCls}
                              />
                            </div>
                            <div>
                              <label className={labelCls}>Stato</label>
                              <select
                                value={rep.status}
                                onChange={(e) =>
                                  updateRepresentation(rep.id, { status: e.target.value as RepresentationStatus })
                                }
                                className={inputCls}
                              >
                                {REP_STATUSES.map((st) => (
                                  <option key={st} value={st}>{st}</option>
                                ))}
                              </select>
                            </div>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 items-end">
                            <div>
                              <label className={labelCls}>Data Inizio</label>
                              <input
                                type="date"
                                value={rep.startDate}
                                onChange={(e) => updateRepresentation(rep.id, { startDate: e.target.value })}
                                className={inputCls}
                              />
                            </div>
                            <div>
                              <label className={labelCls}>Data Fine</label>
                              <input
                                type="date"
                                value={rep.endDate}
                                onChange={(e) => updateRepresentation(rep.id, { endDate: e.target.value })}
                                className={inputCls}
                              />
                            </div>
                            <div>
                              <label className={labelCls}>% Ripartizione</label>
                              <input
                                type="number"
                                min={0}
                                max={100}
                                step={0.5}
                                value={rep.commissionSplitPct}
                                onChange={(e) =>
                                  updateRepresentation(rep.id, { commissionSplitPct: Number(e.target.value) })
                                }
                                className={inputCls}
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => deleteRepresentation(rep.id)}
                              className="h-[37px] px-3 rounded-lg border border-red-200 bg-white text-red-600 text-[11.5px] font-semibold hover:bg-red-50 flex items-center justify-center gap-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Rimuovi
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </>
            )}

            {/* TAB 5: DOCUMENTI, VISTI & SCADENZE */}
            {tab === 'documenti' && (
              <div className="space-y-3">
                <div className="rounded-xl border border-[#E5E5E5] bg-white px-4 py-3 text-[12px] text-[#525252] flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#111111] shrink-0" />
                  <span>
                    Stato e scadenza di tutti i documenti (<strong>Passaporto</strong>, <strong>Carta d’Identità</strong>, <strong>Visto</strong>, <strong>Certificato Medico</strong> e <strong>Contratto Agenzia</strong>) si sincronizzano in tempo reale con Dashboard, Scheda Modella e AI Compliance Sentinel.
                  </span>
                </div>

                {(draft.documentsList ?? []).map((doc) => {
                  const meta = DOC_TYPE_META[doc.type];
                  return (
                    <section
                      key={doc.type}
                      className="rounded-xl border border-[#E5E5E5] bg-white p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0F0EF] pb-2">
                        <h4 className="text-[13px] font-semibold text-[#111111] flex items-center gap-2">
                          <FileText className="w-4 h-4 text-[#6B6B6B]" />
                          {meta.label}
                        </h4>
                        <div className="flex items-center gap-1.5">
                          {DOC_STATUSES.map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => updateDocument(doc.type, { status: st })}
                              className={`px-2.5 py-1 rounded-full text-[10.5px] font-semibold border transition-colors ${
                                doc.status === st
                                  ? st === 'Valido'
                                    ? 'bg-emerald-600 border-emerald-600 text-white'
                                    : st === 'Scaduto'
                                      ? 'bg-red-600 border-red-600 text-white'
                                      : 'bg-[#111111] border-[#111111] text-white'
                                  : 'bg-[#F8F8F7] border-[#E5E5E5] text-[#6B6B6B] hover:border-[#111111]'
                              }`}
                            >
                              {st}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <div>
                          <label className={labelCls}>Numero Documento</label>
                          <input
                            value={doc.number}
                            onChange={(e) => updateDocument(doc.type, { number: e.target.value })}
                            placeholder="Es. YB1234567"
                            className={inputCls}
                          />
                        </div>
                        <div>
                          <label className={labelCls}>Paese di Rilascio</label>
                          <input
                            value={doc.issuingCountry}
                            onChange={(e) => updateDocument(doc.type, { issuingCountry: e.target.value })}
                            placeholder="Es. Italia"
                            className={inputCls}
                          />
                        </div>
                        <div>
                          <label className={labelCls}>Data Rilascio</label>
                          <input
                            type="date"
                            value={doc.issueDate}
                            onChange={(e) => updateDocument(doc.type, { issueDate: e.target.value })}
                            className={inputCls}
                          />
                        </div>
                        <div>
                          <label className={labelCls}>Data Scadenza</label>
                          <input
                            type="date"
                            value={doc.expiryDate}
                            onChange={(e) => {
                              const expiry = e.target.value;
                              const days = expiry ? daysUntilDate(expiry) : null;
                              const autoStatus: ModelDocumentStatus = expiry
                                ? days !== null && days < 0
                                  ? 'Scaduto'
                                  : 'Valido'
                                : 'Mancante';
                              updateDocument(doc.type, { expiryDate: expiry, status: autoStatus });
                            }}
                            className={inputCls}
                          />
                        </div>
                      </div>

                      <div className="grid sm:grid-cols-2 gap-3 items-start">
                        <div>
                          <label className={labelCls}>Allegato File / Foto o URL</label>
                          <div className="flex items-center gap-2">
                            <input
                              value={doc.attachmentUrl?.startsWith('data:') ? doc.attachmentName || 'File caricato' : doc.attachmentUrl ?? ''}
                              readOnly={Boolean(doc.attachmentUrl?.startsWith('data:'))}
                              onChange={(e) =>
                                updateDocument(doc.type, { attachmentUrl: e.target.value, attachmentName: '' })
                              }
                              placeholder="https://... oppure carica file"
                              className={`${inputCls} flex-1`}
                            />
                            <label className="px-3 py-2 rounded-lg border border-[#E5E5E5] bg-white text-[11.5px] font-semibold text-[#111111] hover:border-[#111111] cursor-pointer whitespace-nowrap flex items-center gap-1">
                              <Upload className="w-3.5 h-3.5" />
                              {uploadingSection === `doc-${doc.type}` ? '…' : 'Carica'}
                              <input
                                type="file"
                                accept="image/*,.pdf"
                                className="hidden"
                                onChange={(e) => {
                                  handleUploadDocAttachment(doc.type, e.target.files?.[0] ?? null);
                                  e.currentTarget.value = '';
                                }}
                              />
                            </label>
                            {doc.attachmentUrl && (
                              <button
                                type="button"
                                onClick={() => updateDocument(doc.type, { attachmentUrl: '', attachmentName: '' })}
                                className="p-2 rounded-lg border border-[#E5E5E5] text-[#8A8A8A] hover:text-red-600 hover:bg-red-50"
                                title="Rimuovi allegato"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                          {doc.attachmentUrl && (
                            <div className="mt-2 flex items-center gap-2">
                              {doc.attachmentUrl.startsWith('data:image/') || /\.(jpg|jpeg|png|webp)(\?|$)/i.test(doc.attachmentUrl) ? (
                                <img
                                  src={doc.attachmentUrl}
                                  alt={meta.short}
                                  className="h-12 w-16 object-cover rounded border border-[#E5E5E5]"
                                />
                              ) : null}
                              <a
                                href={doc.attachmentUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#111111] underline"
                              >
                                <ExternalLink className="w-3 h-3" /> Apri allegato
                              </a>
                            </div>
                          )}
                        </div>
                        <div>
                          <label className={labelCls}>Note</label>
                          <input
                            value={doc.notes ?? ''}
                            onChange={(e) => updateDocument(doc.type, { notes: e.target.value })}
                            placeholder="Note rinnovo, appuntamento questura..."
                            className={inputCls}
                          />
                        </div>
                      </div>
                    </section>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Floating Persistent Save Bar */}
        {(isDirty || isCreate) && (
          <div className="absolute bottom-3 left-3 right-3 sm:left-6 sm:right-6 z-20 flex justify-center pointer-events-none pb-[env(safe-area-inset-bottom)]">
            <div className="pointer-events-auto w-full max-w-2xl rounded-2xl bg-[#111111] text-white px-4 py-3 shadow-2xl border border-white/10 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-[12.5px] font-medium">
                <span className={`w-2 h-2 rounded-full shrink-0 ${isDirty ? 'bg-amber-400 animate-pulse' : 'bg-white/40'}`} />
                <span>{isCreate ? 'Compila le sezioni desiderate (Nome/Cognome obbligatorio)' : 'Hai modifiche non salvate'}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={isCreate ? onClose : handleRevert}
                  className="px-3.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[12px] font-semibold transition-colors"
                >
                  Annulla
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-white text-[#111111] hover:bg-[#F0F0EF] text-[12px] font-semibold transition-colors"
                >
                  <Check className="w-3.5 h-3.5" /> {isCreate ? 'Crea & Salva Modella' : 'Salva Modifiche'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default ModelProfileEditor;

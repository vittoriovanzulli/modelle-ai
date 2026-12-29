import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Heart,
  Link2,
  Maximize2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { formatAgencyContactLine, getPublicAppBaseUrl, type AgencySettings, type Model } from '../../lib/types';
import type { BookingEvent } from '../../lib/bookingTypes';
import {
  PACKAGE_AVAILABILITY_META,
  computePackageModelAvailability,
  formatPackageDateRangeLabel,
  getPackageShootDates,
  type ClientFeedbackState,
  type CuratedPackage,
} from '../../lib/packageTypes';
import type { ClientRequest } from '../../lib/clientRequestsTypes';
import ComparisonStudioModal from './ComparisonStudioModal';
import ClientBookingRequestDrawer from './ClientBookingRequestDrawer';
import SocialLinksBar from '../SocialLinksBar';
import { buildSocialLinks, isSocialRoleOrDivision } from '../../lib/socialLinks';
import { formatClothingSizeFull, formatShoeSizeFull } from '../../lib/sizeCharts';
import {
  getLandscapeAspectClass,
  getUniformCoverFitClass,
  useImageOrientation,
} from '../../lib/imageOrientation';
import {
  getPolaroidCategory,
  getPolaroidsForCategories,
  usePolasCategories,
} from '../../lib/polasCategories';
import {
  LanguageSwitcher,
  translateEthnicity,
  translateEyeColor,
  translateHairColor,
  translateHairstyle,
  translatePackageAvailability,
  useI18n,
} from '../../lib/i18n';

interface Props {
  pkg: CuratedPackage;
  models: Model[];
  settings: AgencySettings;
  bookingEvents: BookingEvent[];
  initialRecipientId?: string;
  initialModelId?: string | null;
  onBack: () => void;
  onSelectModelUrl?: (modelId: string | null) => void;
  onTrackView: (recipientId: string, modelId: string, tab: 'portfolio' | 'digitals' | 'video') => void;
  onSubmitFeedback: (recipientId: string, modelId: string, state: ClientFeedbackState, comment: string) => void;
  onSubmitClientRequest: (request: ClientRequest) => void;
  onToast?: (msg: string) => void;
}

function EditorialImage({
  src,
  alt,
  className = '',
  fallbackLabel,
  adaptiveFit = false,
  onLoad,
}: {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel: string;
  adaptiveFit?: boolean;
  onLoad?: React.ReactEventHandler<HTMLImageElement>;
}) {
  const [failed, setFailed] = useState(false);
  const { isLandscape, onLoad: detectLoad } = useImageOrientation(adaptiveFit ? src : null);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`w-full h-full flex items-center justify-center bg-[#EFEFED] text-[#8A8A8A] p-4 text-center ${className}`}
        aria-label={alt}
      >
        <span className="font-editorial text-[15px] tracking-tight leading-snug text-[#6B6B6B]">
          {fallbackLabel}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      onLoad={(e) => {
        if (adaptiveFit) detectLoad(e);
        onLoad?.(e);
      }}
      className={`${className} ${adaptiveFit ? getUniformCoverFitClass(isLandscape) : ''}`}
    />
  );
}

function EditorialGalleryTile({
  imgUrl,
  alt,
  fallbackLabel,
  ariaLabel,
  onClick,
}: {
  imgUrl: string;
  alt: string;
  fallbackLabel: string;
  ariaLabel: string;
  onClick: () => void;
}) {
  const { dims, isLandscape, onLoad } = useImageOrientation(imgUrl);
  const aspectClass = getLandscapeAspectClass(dims);

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className={`group relative ${aspectClass} ${
        isLandscape ? 'sm:col-span-2' : 'col-span-1'
      } w-full overflow-hidden rounded-md bg-neutral-100 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111] focus-visible:ring-offset-2`}
    >
      <EditorialImage
        src={imgUrl}
        alt={alt}
        fallbackLabel={fallbackLabel}
        onLoad={onLoad}
        className={`w-full h-full ${
          isLandscape ? 'object-contain bg-neutral-100' : 'object-cover'
        } transition-transform duration-300 ease-out group-hover:scale-[1.02]`}
      />
      <span className="absolute bottom-3 right-3 w-8 h-8 rounded-md bg-black/60 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200 backdrop-blur-sm">
        <Maximize2 className="w-3.5 h-3.5" />
      </span>
    </button>
  );
}

function buildDirectModelUrl(pkgId: string, modelId: string): string {
  const base = getPublicAppBaseUrl();
  return `${base}#/package/${encodeURIComponent(pkgId)}/model/${encodeURIComponent(modelId)}`;
}

function buildPackageUrl(pkgId: string): string {
  const base = getPublicAppBaseUrl();
  return `${base}#/package/${encodeURIComponent(pkgId)}`;
}

function copyTextSafe(text: string): Promise<boolean> {
  if (navigator.clipboard && window.isSecureContext) {
    return navigator.clipboard
      .writeText(text)
      .then(() => true)
      .catch(() => fallbackCopy(text));
  }
  return Promise.resolve(fallbackCopy(text));
}

function fallbackCopy(text: string): boolean {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

function formatSizeSummary(m: Model): string {
  return formatClothingSizeFull(m.sizes?.it, m.division);
}

export default function ClientPortalView({
  pkg,
  models,
  settings,
  bookingEvents,
  initialRecipientId,
  initialModelId = null,
  onBack,
  onSelectModelUrl,
  onTrackView,
  onSubmitFeedback,
  onSubmitClientRequest,
  onToast,
}: Props) {
  const { t, lang, tr, fmt } = useI18n();
  const [recipientId, setRecipientId] = useState<string>(
    initialRecipientId ?? pkg.recipients[0]?.id ?? 'preview-guest',
  );
  const [activeModelId, setActiveModelId] = useState<string | null>(initialModelId);
  const { categories: knownPolasCategories } = usePolasCategories();
  const [spreadTab, setSpreadTab] = useState<'portfolio' | 'digitals' | 'video'>('portfolio');
  const [activePolasCategory, setActivePolasCategory] = useState<string>('ALL');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [commentDraft, setCommentDraft] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  // Interactive B2B Casting Room states
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [bookingDrawerModelIds, setBookingDrawerModelIds] = useState<string[] | null>(null);

  const modelMap = useMemo(() => new Map(models.map((m) => [m.id, m])), [models]);

  const orderedItems = useMemo(
    () => pkg.items.filter((i) => modelMap.has(i.modelId)),
    [pkg.items, modelMap],
  );

  const itemsByModelId = useMemo(
    () => new Map(orderedItems.map((it) => [it.modelId, it])),
    [orderedItems],
  );

  const packageShootDates = useMemo(
    () => getPackageShootDates(pkg),
    [pkg.shootStartDate, pkg.shootEndDate],
  );
  const shootDateLabel = useMemo(
    () => formatPackageDateRangeLabel(pkg.shootStartDate, pkg.shootEndDate),
    [pkg.shootStartDate, pkg.shootEndDate],
  );
  const shouldShowAvailability =
    pkg.showAvailabilityToClient !== false && packageShootDates.length > 0;

  const feedbackFor = useCallback(
    (modelId: string) =>
      pkg.feedbacks.find((f) => f.recipientId === recipientId && f.modelId === modelId),
    [pkg.feedbacks, recipientId],
  );

  const shortlistedIds = useMemo(
    () =>
      orderedItems
        .filter((it) => {
          const st = feedbackFor(it.modelId)?.state;
          return st === 'shortlist' || st === 'request_option';
        })
        .map((it) => it.modelId),
    [orderedItems, feedbackFor],
  );

  const syncHashForModel = useCallback(
    (modelId: string | null) => {
      if (onSelectModelUrl) {
        onSelectModelUrl(modelId);
        return;
      }
      const nextUrl = modelId ? buildDirectModelUrl(pkg.id, modelId) : buildPackageUrl(pkg.id);
      try {
        window.history.replaceState(null, '', nextUrl);
      } catch {
        // Ignore restricted iframe history errors
      }
    },
    [onSelectModelUrl, pkg.id],
  );

  // Sync external initialModelId changes (e.g. browser hash navigation)
  useEffect(() => {
    setActiveModelId(initialModelId ?? null);
    setLightboxIdx(null);
  }, [initialModelId]);

  // Initialize comment draft and default tab when landing directly on a deep-linked model
  useEffect(() => {
    if (!activeModelId) return;
    const item = itemsByModelId.get(activeModelId);
    if (!item) return;
    const defaultTab: 'portfolio' | 'digitals' | 'video' = item.books.portfolio
      ? 'portfolio'
      : item.books.digitals
        ? 'digitals'
        : 'video';
    setSpreadTab(defaultTab);
    setActivePolasCategory('ALL');
    setCommentDraft(feedbackFor(activeModelId)?.comment ?? '');
    setCopiedLink(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeModelId]);

  const openModelPage = useCallback(
    (modelId: string) => {
      const item = itemsByModelId.get(modelId);
      const defaultTab: 'portfolio' | 'digitals' | 'video' = item?.books.portfolio
        ? 'portfolio'
        : item?.books.digitals
          ? 'digitals'
          : 'video';
      setActiveModelId(modelId);
      setSpreadTab(defaultTab);
      setActivePolasCategory('ALL');
      setLightboxIdx(null);
      setCommentDraft(feedbackFor(modelId)?.comment ?? '');
      setCopiedLink(false);
      syncHashForModel(modelId);
      onTrackView(recipientId, modelId, defaultTab);
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [itemsByModelId, feedbackFor, syncHashForModel, onTrackView, recipientId],
  );

  const closeModelPage = useCallback(() => {
    setActiveModelId(null);
    setActivePolasCategory('ALL');
    setLightboxIdx(null);
    syncHashForModel(null);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [syncHashForModel]);

  const switchSpreadTab = (nextTab: 'portfolio' | 'digitals' | 'video') => {
    setSpreadTab(nextTab);
    setActivePolasCategory('ALL');
    setLightboxIdx(null);
    if (activeModelId) onTrackView(recipientId, activeModelId, nextTab);
  };

  const toggleCompare = (modelId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(modelId)) return prev.filter((id) => id !== modelId);
      if (prev.length >= 3) {
        onToast?.('Puoi confrontare al massimo 3 modelle contemporaneamente');
        return prev;
      }
      return [...prev, modelId];
    });
  };

  const handleCopyModelLink = async (modelId: string, modelName: string) => {
    const url = buildDirectModelUrl(pkg.id, modelId);
    const ok = await copyTextSafe(url);
    if (ok) {
      setCopiedLink(true);
      onToast?.(`Link diretto di ${modelName} copiato`);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } else {
      onToast?.('Impossibile copiare automaticamente il link');
    }
  };

  const activeItem = activeModelId ? itemsByModelId.get(activeModelId) : undefined;
  const activeModel = activeModelId ? modelMap.get(activeModelId) : undefined;
  const activeFeedback = activeModelId ? feedbackFor(activeModelId) : undefined;

  const allowedPolaroids = useMemo(() => {
    if (!activeModel || !activeItem) return [];
    return getPolaroidsForCategories(activeModel, activeItem.selectedPolasCategories);
  }, [activeModel, activeItem]);

  // Only show Polas subcategories that actually contain at least 1 photo
  const nonEmptyPolasCategories = useMemo(() => {
    if (!activeModel || allowedPolaroids.length === 0) return [];
    const counts = new Map<string, { label: string; count: number }>();
    for (const url of allowedPolaroids) {
      const cat = getPolaroidCategory(activeModel, url);
      const key = cat.toLowerCase();
      const prev = counts.get(key);
      if (prev) prev.count += 1;
      else counts.set(key, { label: cat, count: 1 });
    }
    const ordered: { label: string; count: number }[] = [];
    const added = new Set<string>();
    for (const cat of knownPolasCategories) {
      const entry = counts.get(cat.toLowerCase());
      if (entry) {
        ordered.push(entry);
        added.add(cat.toLowerCase());
      }
    }
    for (const [key, entry] of counts.entries()) {
      if (!added.has(key)) ordered.push(entry);
    }
    return ordered;
  }, [activeModel, allowedPolaroids, knownPolasCategories]);

  const galleryImages = useMemo(() => {
    if (!activeModel || !activeItem) return [];
    if (spreadTab === 'digitals') {
      if (activePolasCategory === 'ALL') return allowedPolaroids;
      return allowedPolaroids.filter(
        (url) =>
          getPolaroidCategory(activeModel, url).toLowerCase() ===
          activePolasCategory.toLowerCase(),
      );
    }
    if (spreadTab === 'portfolio') {
      const selected = activeItem.selectedPhotos.filter(Boolean);
      return selected.length ? selected : activeModel.photos.filter(Boolean);
    }
    return [];
  }, [activeModel, activeItem, spreadTab, allowedPolaroids, activePolasCategory]);

  const modelVideos = useMemo(() => {
    if (!activeModel) return [];
    const list = Array.isArray(activeModel.videos) ? activeModel.videos.filter(Boolean) : [];
    if (list.length > 0) return list;
    return activeModel.videoUrl ? [activeModel.videoUrl] : [];
  }, [activeModel]);

  // Keyboard navigation for Lightbox
  useEffect(() => {
    if (lightboxIdx === null || galleryImages.length === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxIdx(null);
      } else if (e.key === 'ArrowRight') {
        setLightboxIdx((i) => (i === null ? null : (i + 1) % galleryImages.length));
      } else if (e.key === 'ArrowLeft') {
        setLightboxIdx((i) => (i === null ? null : (i - 1 + galleryImages.length) % galleryImages.length));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIdx, galleryImages.length]);

  const currentIdxInPackage = orderedItems.findIndex((i) => i.modelId === activeModelId);
  const prevItem =
    orderedItems.length > 1 && currentIdxInPackage >= 0
      ? orderedItems[(currentIdxInPackage - 1 + orderedItems.length) % orderedItems.length]
      : undefined;
  const nextItem =
    orderedItems.length > 1 && currentIdxInPackage >= 0
      ? orderedItems[(currentIdxInPackage + 1) % orderedItems.length]
      : undefined;
  const prevModel = prevItem ? modelMap.get(prevItem.modelId) : undefined;
  const nextModel = nextItem ? modelMap.get(nextItem.modelId) : undefined;

  const activeRecipient = pkg.recipients.find((r) => r.id === recipientId);
  const recipientName = activeRecipient?.name ?? `${pkg.client} Guest`;
  const recipientEmail =
    activeRecipient?.email ?? `casting@${pkg.client.toLowerCase().replace(/\s+/g, '')}.com`;

  const compareModels = compareIds
    .map((id) => modelMap.get(id))
    .filter((m): m is Model => Boolean(m));

  const bookingDrawerModels = (bookingDrawerModelIds ?? [])
    .map((id) => modelMap.get(id))
    .filter((m): m is Model => Boolean(m));

  const renderAgencyMark = () =>
    settings.logoUrl ? (
      <img
        src={settings.logoUrl}
        alt={settings.name || settings.logoText}
        referrerPolicy="no-referrer"
        className="h-7 max-w-[140px] object-contain shrink-0"
      />
    ) : (
      <span
        className="font-serif text-[15px] font-medium tracking-[0.14em] uppercase whitespace-nowrap shrink-0"
        style={{ color: settings.accentColor || '#111111' }}
      >
        {settings.name || settings.logoText}
      </span>
    );
  const agencyContactLine = formatAgencyContactLine(settings);

  // =========================================================================
  // 3. DEDICATED FULL-PAGE MODEL VIEW (#/package/:packageId/model/:modelId)
  // =========================================================================
  if (activeModel && activeItem) {
    const showSocial =
      (pkg.showSocialLinks === true ||
        (pkg.showSocialLinks !== false &&
          isSocialRoleOrDivision(activeItem.role, activeModel.division, activeModel.tags))) &&
      buildSocialLinks(activeModel).length > 0;

    const specs: { label: string; value: string }[] = [
      { label: t.packages.clientPortal.height, value: activeModel.heightCm ? `${activeModel.heightCm} cm` : '' },
      { label: t.packages.clientPortal.bust, value: activeModel.bust ? `${activeModel.bust} cm` : '' },
      { label: t.packages.clientPortal.waist, value: activeModel.waist ? `${activeModel.waist} cm` : '' },
      { label: t.packages.clientPortal.hips, value: activeModel.hips ? `${activeModel.hips} cm` : '' },
      { label: t.packages.clientPortal.size, value: formatSizeSummary(activeModel) },
      { label: t.packages.clientPortal.shoes, value: activeModel.shoe ? formatShoeSizeFull(activeModel.shoe) : '' },
      { label: t.packages.clientPortal.eyes, value: activeModel.eyes ? translateEyeColor(activeModel.eyes, lang) : '' },
      { label: t.packages.clientPortal.hair, value: activeModel.hair ? translateHairColor(activeModel.hair, lang) : '' },
      { label: t.packages.clientPortal.hairstyle, value: activeModel.hairstyle ? translateHairstyle(activeModel.hairstyle, lang) : '' },
      { label: t.packages.clientPortal.ethnicity, value: activeModel.ethnicity ? translateEthnicity(activeModel.ethnicity, lang) : '' },
    ].filter((s) => Boolean(s.value));

    const availableTabs: { id: 'portfolio' | 'digitals' | 'video'; label: string }[] = [];
    if (activeItem.books.portfolio || activeModel.photos.length > 0 || activeItem.selectedPhotos.length > 0) {
      availableTabs.push({ id: 'portfolio', label: t.packages.clientPortal.portfolio });
    }
    if (activeItem.books.digitals && allowedPolaroids.length > 0) {
      availableTabs.push({ id: 'digitals', label: 'Digitals / Polaroids' });
    } else if (!activeItem.selectedPolasCategories && activeModel.polaroids.length > 0 && activeItem.books.digitals) {
      availableTabs.push({ id: 'digitals', label: 'Digitals / Polaroids' });
    }
    if (activeItem.books.video || modelVideos.length > 0) {
      availableTabs.push({ id: 'video', label: t.packages.clientPortal.video });
    }

    return (
      <div className="min-h-screen bg-[#FCFCFB] text-[#111111] flex flex-col">
        {/* Minimal Sticky Top Bar */}
        <header className="sticky top-0 z-30 bg-[#FCFCFB]/95 backdrop-blur-sm border-b border-[#E8E8E4]">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-8 h-14 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 sm:gap-4 min-w-0">
              {renderAgencyMark()}
              <span className="hidden sm:inline-block h-4 w-px bg-[#E0E0DC] shrink-0" />
              <button
                type="button"
                onClick={closeModelPage}
                className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#111111] hover:text-[#6B6B6B] transition-colors min-w-fit whitespace-normal break-words text-left leading-tight"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span>
                  {tr(`Torna al Package ${pkg.title}`, `Back to ${pkg.title}`)}
                </span>
              </button>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <LanguageSwitcher compact />
              <button
                type="button"
                onClick={() => handleCopyModelLink(activeModel.id, activeModel.name)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  copiedLink
                    ? 'border-[#111111] bg-[#111111] text-white'
                    : 'border-[#E0E0DC] bg-white text-[#111111] hover:border-[#111111]'
                }`}
              >
                {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">
                  {copiedLink ? t.common.copied : tr('Copia Link Modella', 'Copy Model Link')}
                </span>
                <span className="sm:hidden">{copiedLink ? t.common.copied : t.common.copyLink}</span>
              </button>

              {orderedItems.length > 1 && (
                <div className="hidden sm:flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => prevModel && openModelPage(prevModel.id)}
                    aria-label={tr('Modella precedente', 'Previous model')}
                    title={prevModel ? `${tr('Precedente', 'Previous')}: ${prevModel.name}` : undefined}
                    className="w-8 h-8 rounded-md border border-[#E0E0DC] bg-white flex items-center justify-center text-[#111111] hover:border-[#111111] transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => nextModel && openModelPage(nextModel.id)}
                    aria-label={tr('Modella successiva', 'Next model')}
                    title={nextModel ? `${tr('Successiva', 'Next')}: ${nextModel.name}` : undefined}
                    className="w-8 h-8 rounded-md border border-[#E0E0DC] bg-white flex items-center justify-center text-[#111111] hover:border-[#111111] transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Dedicated Model Editorial Content */}
        <main className="max-w-[1440px] w-full mx-auto px-4 sm:px-8 py-8 sm:py-12 flex-1 space-y-10">
          {/* Header: Name + Actions + Complete Measurements */}
          <section className="space-y-7">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="space-y-2 max-w-3xl">
                {activeItem.role && (
                  <p className="text-[12px] text-[#737373] tracking-wide">
                    {activeItem.role}
                    {activeModel.city ? ` · ${activeModel.city}` : ''}
                  </p>
                )}
                <h1 className="font-editorial text-[clamp(2.15rem,4.5vw,3.5rem)] leading-[1.08] font-normal tracking-tight text-[#111111] [text-wrap:balance]">
                  {activeModel.name}
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    onSubmitFeedback(
                      recipientId,
                      activeModel.id,
                      activeFeedback?.state === 'shortlist' ? 'none' : 'shortlist',
                      commentDraft,
                    )
                  }
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-md border text-[12.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    activeFeedback?.state === 'shortlist'
                      ? 'bg-[#111111] border-[#111111] text-white'
                      : 'bg-white border-[#D6D6D2] text-[#111111] hover:border-[#111111]'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${activeFeedback?.state === 'shortlist' ? 'fill-current' : ''}`} />
                  {activeFeedback?.state === 'shortlist'
                    ? tr('In Shortlist', 'Shortlisted')
                    : t.packages.clientPortal.shortlist}
                </button>
                <button
                  type="button"
                  onClick={() => setBookingDrawerModelIds([activeModel.id])}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#111111] text-white text-[12.5px] font-medium hover:bg-[#2B2B2B] transition-colors whitespace-nowrap shrink-0"
                >
                  <CalendarPlus className="w-4 h-4" />
                  {tr('Richiedi Opzione / Booking', 'Request Option / Book')}
                </button>
              </div>
            </div>

            {/* Clean Hairline Spec Sheet */}
            {specs.length > 0 && (
              <dl className="grid grid-cols-2 sm:grid-cols-5 gap-x-6 gap-y-4 py-5 border-y border-[#E8E8E4]">
                {specs.map((spec) => (
                  <div key={spec.label} className="min-w-0">
                    <dt className="text-[11px] text-[#737373] tracking-wide">{spec.label}</dt>
                    <dd className="text-[14px] sm:text-[15px] font-medium text-[#111111] mt-0.5 tabular-nums whitespace-normal break-words leading-snug">
                      {spec.value}
                    </dd>
                  </div>
                ))}
              </dl>
            )}

            {/* Day-by-Day Privacy-Safe Availability Breakdown */}
            {shouldShowAvailability && (() => {
              const avail = computePackageModelAvailability(activeModel.id, pkg, bookingEvents);
              if (!avail) return null;
              const overallMeta = PACKAGE_AVAILABILITY_META[avail.overall];
              const overallLabel = translatePackageAvailability(avail.overall, lang);
              const overallHint =
                lang === 'en'
                  ? avail.overall === 'available'
                    ? 'Available for all selected dates with no overlapping bookings.'
                    : avail.overall === 'optioned'
                      ? 'Existing option hold on one or more dates (other clients stay private).'
                      : 'Confirmed booking on one or more selected dates.'
                  : overallMeta.hintText;
              return (
                <div className="rounded-xl border border-[#E8E8E4] bg-white p-4 sm:p-5 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#111111]">
                        <CalendarDays className="w-4 h-4 text-[#6B6B6B]" />
                        {fmt(t.packages.clientPortal.availabilityLabel, { dates: shootDateLabel })}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${overallMeta.badgeClass}`}
                      >
                        <span aria-hidden="true">{overallMeta.symbol}</span>
                        <span>{overallLabel}</span>
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[10.5px] text-[#737373]">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      {tr('Privacy clienti protetta', 'Client privacy protected')}
                    </span>
                  </div>

                  <p className="text-[12px] text-[#525252] leading-relaxed">
                    {overallHint}
                  </p>

                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2">
                    {avail.days.map((day) => {
                      const dMeta = PACKAGE_AVAILABILITY_META[day.status];
                      return (
                        <div
                          key={day.date}
                          className={`rounded-lg border px-3 py-2 flex flex-col gap-0.5 ${dMeta.dayCardClass}`}
                        >
                          <div className="flex items-center justify-between gap-1 text-[10.5px] opacity-80">
                            <span>{day.weekday}</span>
                            <span className={`w-2 h-2 rounded-full ${dMeta.dotClass}`} aria-hidden="true" />
                          </div>
                          <span className="text-[13px] font-semibold tabular-nums leading-tight">
                            {day.shortLabel}
                          </span>
                          <span className="text-[10.5px] font-medium mt-0.5">
                            {dMeta.symbol} {translatePackageAvailability(day.status, lang)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {/* Optional Booker Note & Social Links */}
            {(activeItem.note || showSocial) && (
              <div className="flex flex-wrap items-center justify-between gap-4">
                {activeItem.note && (
                  <p className="text-[13.5px] text-[#525252] leading-relaxed max-w-2xl">
                    <span className="text-[#8A8A8A] mr-1.5">{tr('Nota booker:', 'Booker note:')}</span>
                    {activeItem.note}
                  </p>
                )}
                {showSocial && <SocialLinksBar model={activeModel} variant="chips" />}
              </div>
            )}
          </section>

          {/* Media Section Switcher */}
          <section className="space-y-6">
            {availableTabs.length > 0 && (
              <div className="flex items-center gap-6 border-b border-[#E8E8E4] overflow-x-auto no-scrollbar">
                {availableTabs.map((t) => {
                  const active = spreadTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => switchSpreadTab(t.id)}
                      className={`pb-3 text-[13px] font-medium border-b-2 -mb-px whitespace-nowrap shrink-0 transition-colors ${
                        active
                          ? 'border-[#111111] text-[#111111]'
                          : 'border-transparent text-[#8A8A8A] hover:text-[#111111]'
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Dynamic Polas Subcategory Filter Pills (hides empty subcategories automatically) */}
            {spreadTab === 'digitals' && nonEmptyPolasCategories.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                {nonEmptyPolasCategories.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      setActivePolasCategory('ALL');
                      setLightboxIdx(null);
                    }}
                    className={`px-3 py-1.5 rounded-md text-[12px] font-medium border transition-colors ${
                      activePolasCategory === 'ALL'
                        ? 'bg-[#111111] text-white border-[#111111]'
                        : 'bg-white text-[#525252] border-[#E0E0DC] hover:border-[#111111] hover:text-[#111111]'
                    }`}
                  >
                    Tutte <span className={activePolasCategory === 'ALL' ? 'text-white/70' : 'text-[#9A9A9A]'}>({allowedPolaroids.length})</span>
                  </button>
                )}
                {nonEmptyPolasCategories.map(({ label, count }) => {
                  const active =
                    nonEmptyPolasCategories.length === 1 ||
                    activePolasCategory.toLowerCase() === label.toLowerCase();
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => {
                        setActivePolasCategory(nonEmptyPolasCategories.length === 1 ? 'ALL' : label);
                        setLightboxIdx(null);
                      }}
                      className={`px-3 py-1.5 rounded-md text-[12px] font-medium border transition-colors ${
                        active
                          ? 'bg-[#111111] text-white border-[#111111]'
                          : 'bg-white text-[#525252] border-[#E0E0DC] hover:border-[#111111] hover:text-[#111111]'
                      }`}
                    >
                      {label} <span className={active ? 'text-white/70' : 'text-[#9A9A9A]'}>({count})</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* High-Resolution Editorial Gallery / Video */}
            {spreadTab === 'video' ? (
              modelVideos.length === 0 ? (
                <div className="py-20 text-center border border-[#E8E8E4] bg-white rounded-lg text-[13px] text-[#737373]">
                  Nessun video disponibile per {activeModel.name}.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {modelVideos.map((vidUrl, idx) => (
                    <div
                      key={`${vidUrl}-${idx}`}
                      className="rounded-lg overflow-hidden bg-black aspect-video"
                    >
                      <video src={vidUrl} controls className="w-full h-full object-contain bg-black" />
                    </div>
                  ))}
                </div>
              )
            ) : galleryImages.length === 0 ? (
              <div className="py-20 text-center border border-[#E8E8E4] bg-white rounded-lg text-[13px] text-[#737373]">
                Nessuna immagine disponibile in questa sezione.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 grid-flow-dense items-start gap-4 sm:gap-5">
                {galleryImages.map((imgUrl, idx) => (
                  <EditorialGalleryTile
                    key={`${imgUrl}-${idx}`}
                    imgUrl={imgUrl}
                    alt={`${activeModel.name} — ${spreadTab} ${idx + 1}`}
                    fallbackLabel={activeModel.name}
                    ariaLabel={`Ingrandisci foto ${idx + 1} di ${activeModel.name}`}
                    onClick={() => setLightboxIdx(idx)}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Compact Client Note */}
          <section className="pt-6 border-t border-[#E8E8E4] flex flex-wrap items-center gap-3">
            <input
              value={commentDraft}
              onChange={(e) => setCommentDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  onSubmitFeedback(
                    recipientId,
                    activeModel.id,
                    activeFeedback?.state ?? 'shortlist',
                    commentDraft,
                  );
                }
              }}
              placeholder={`Aggiungi una nota cliente per ${activeModel.name}…`}
              className="flex-1 min-w-[220px] px-3.5 py-2 text-[13px] bg-white border border-[#E0E0DC] rounded-md outline-none focus:border-[#111111] transition-colors"
            />
            <button
              type="button"
              onClick={() =>
                onSubmitFeedback(
                  recipientId,
                  activeModel.id,
                  activeFeedback?.state ?? 'shortlist',
                  commentDraft,
                )
              }
              className="px-4 py-2 rounded-md border border-[#111111] bg-white text-[#111111] text-[12.5px] font-medium hover:bg-[#111111] hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Salva nota
            </button>
          </section>

          {/* Previous / Next Model Navigation */}
          {orderedItems.length > 1 && prevModel && nextModel && (
            <nav
              aria-label="Navigazione tra le modelle del package"
              className="pt-8 border-t border-[#E8E8E4] flex items-center justify-between gap-4"
            >
              <button
                type="button"
                onClick={() => openModelPage(prevModel.id)}
                className="group text-left min-w-0 flex items-center gap-3"
              >
                <ArrowLeft className="w-4 h-4 text-[#737373] group-hover:text-[#111111] transition-colors shrink-0" />
                <div className="min-w-0">
                  <p className="text-[11px] text-[#737373]">Modella Precedente</p>
                  <p className="font-editorial text-[18px] text-[#111111] whitespace-normal break-words leading-snug group-hover:underline underline-offset-4">
                    {prevModel.name}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => openModelPage(nextModel.id)}
                className="group text-right min-w-0 flex items-center gap-3 ml-auto"
              >
                <div className="min-w-0">
                  <p className="text-[11px] text-[#737373]">Modella Successiva</p>
                  <p className="font-editorial text-[18px] text-[#111111] whitespace-normal break-words leading-snug group-hover:underline underline-offset-4">
                    {nextModel.name}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-[#737373] group-hover:text-[#111111] transition-colors shrink-0" />
              </button>
            </nav>
          )}
        </main>

        {/* Fullscreen High-Resolution Lightbox */}
        {lightboxIdx !== null && galleryImages[lightboxIdx] && (
          <div
            className="fixed inset-0 z-[95] bg-black/95 flex items-center justify-center p-4 sm:p-8"
            role="dialog"
            aria-modal="true"
            aria-label={`Galleria foto ${activeModel.name}`}
            onClick={() => setLightboxIdx(null)}
          >
            <div className="absolute top-4 left-4 right-4 flex items-center justify-between text-white/85 pointer-events-none">
              <span className="text-[12.5px] font-medium tabular-nums">
                {activeModel.name} · {lightboxIdx + 1} / {galleryImages.length}
              </span>
              <button
                type="button"
                onClick={() => setLightboxIdx(null)}
                aria-label="Chiudi immagine"
                className="pointer-events-auto w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {galleryImages.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIdx((i) =>
                    i === null ? null : (i - 1 + galleryImages.length) % galleryImages.length,
                  );
                }}
                aria-label="Foto precedente"
                className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/10 hover:bg-white/25 text-white flex items-center justify-center transition-colors"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}

            <img
              src={galleryImages[lightboxIdx]}
              alt={`${activeModel.name} — ${lightboxIdx + 1}`}
              referrerPolicy="no-referrer"
              onClick={(e) => e.stopPropagation()}
              className="max-h-[85vh] max-w-[90vw] w-auto h-auto object-contain rounded-sm shadow-2xl"
            />

            {galleryImages.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIdx((i) => (i === null ? null : (i + 1) % galleryImages.length));
                }}
                aria-label="Foto successiva"
                className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/10 hover:bg-white/25 text-white flex items-center justify-center transition-colors"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}
          </div>
        )}

        {/* Booking Request Drawer (still reachable from Dedicated Model Page) */}
        {bookingDrawerModelIds && bookingDrawerModels.length > 0 && (
          <ClientBookingRequestDrawer
            pkgId={pkg.id}
            pkgTitle={pkg.title}
            projectId={pkg.projectId}
            client={pkg.client}
            recipientName={recipientName}
            recipientEmail={recipientEmail}
            selectedModels={bookingDrawerModels}
            bookingEvents={bookingEvents}
            defaultDates={packageShootDates}
            excludeProjectId={pkg.projectId}
            onSubmit={(req) => {
              onSubmitClientRequest(req);
              req.modelIds.forEach((mid) => {
                onSubmitFeedback(
                  recipientId,
                  mid,
                  'request_option',
                  feedbackFor(mid)?.comment || req.notes,
                );
              });
            }}
            onClose={() => setBookingDrawerModelIds(null)}
          />
        )}
      </div>
    );
  }

  // =========================================================================
  // 1 & 2. MINIMAL EDITORIAL PACKAGE GRID VIEW
  // =========================================================================
  return (
    <div className="min-h-screen bg-[#FCFCFB] text-[#111111] flex flex-col">
      {/* Essential 1-Row Header: Discreet Logo + Essential Client Tools */}
      <header className="sticky top-0 z-30 bg-[#FCFCFB]/95 backdrop-blur-sm border-b border-[#E8E8E4]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 h-14 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0 shrink-0">
            {renderAgencyMark()}
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {shortlistedIds.length > 0 && (
              <button
                type="button"
                onClick={() => setBookingDrawerModelIds(shortlistedIds)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#111111] text-white text-[12px] font-medium hover:bg-[#2A2A2A] transition-colors whitespace-nowrap shrink-0 tabular-nums"
              >
                <Heart className="w-3.5 h-3.5 fill-current" />
                <span>Shortlist ({shortlistedIds.length})</span>
              </button>
            )}

            {compareIds.length > 0 && (
              <button
                type="button"
                onClick={() => setCompareOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#111111] bg-white text-[#111111] text-[12px] font-medium hover:bg-[#F4F4F2] transition-colors whitespace-nowrap shrink-0 tabular-nums"
              >
                <Columns3 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Compare ({compareIds.length}/3)</span>
                <span className="sm:hidden">{compareIds.length}/3</span>
              </button>
            )}

            {pkg.recipients.length > 1 && (
              <select
                value={recipientId}
                onChange={(e) => setRecipientId(e.target.value)}
                aria-label="Seleziona destinatario"
                className="hidden md:block px-2.5 py-1.5 text-[11.5px] bg-white border border-[#E0E0DC] rounded-md outline-none text-[#111111]"
              >
                {pkg.recipients.map((r) => (
                  <option key={r.id} value={r.id}>{r.name}</option>
                ))}
              </select>
            )}

            <LanguageSwitcher compact />

            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[12px] font-medium text-[#6B6B6B] hover:text-[#111111] transition-colors whitespace-nowrap shrink-0"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{tr('Vista Agenzia', 'Agency View')}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-[1440px] w-full mx-auto px-4 sm:px-8 pt-8 sm:pt-12 pb-24 flex-1 space-y-10">
        {/* Clean Editorial Masthead: Strictly the Project / Package Title + Reference Dates */}
        <div className="text-center pb-8 border-b border-[#E8E8E4] space-y-2.5">
          <h1 className="font-editorial text-[clamp(1.85rem,3.6vw,3rem)] leading-[1.12] font-normal tracking-tight text-[#111111] mx-auto max-w-3xl [text-wrap:balance]">
            {pkg.title}
          </h1>
          {shouldShowAvailability && (
            <p className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#6B6B6B] bg-white border border-[#E8E8E4] rounded-full px-3.5 py-1">
              <CalendarDays className="w-3.5 h-3.5 text-[#8A8A8A]" />
              <span>{fmt(t.packages.clientPortal.availabilityFor, { dates: shootDateLabel })}</span>
            </p>
          )}
        </div>

        {/* Unified Compact Editorial Grid */}
        {orderedItems.length === 0 ? (
          <div className="py-24 text-center text-[13.5px] text-[#737373]">
            {t.packages.clientPortal.noTalents}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5 sm:gap-4">
            {orderedItems.map((item) => {
              const m = modelMap.get(item.modelId);
              if (!m) return null;
              const fb = feedbackFor(m.id);
              const isShortlisted = fb?.state === 'shortlist' || fb?.state === 'request_option';
              const isComparing = compareIds.includes(m.id);
              const cover = item.selectedPhotos[0] || m.cover;
              const hasMeasurements = Boolean(
                m.heightCm || m.bust || m.waist || m.hips || m.sizes?.it || m.shoe || m.eyes || m.hair,
              );

              return (
                <article key={m.id} className="group flex flex-col">
                  {/* Portrait Container with Hover Measurement Overlay */}
                  <div className="relative aspect-[3/4] rounded-md overflow-hidden bg-[#EFEFED]">
                    <button
                      type="button"
                      onClick={() => openModelPage(m.id)}
                      aria-label={`Apri scheda completa di ${m.name}`}
                      className="block w-full h-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111] focus-visible:ring-offset-2"
                    >
                      <EditorialImage
                        src={cover}
                        alt={m.name}
                        fallbackLabel={m.name}
                        adaptiveFit
                        className="w-full h-full transition-transform duration-300 ease-out group-hover:scale-[1.03] group-hover:brightness-50"
                      />

                      {/* High-Contrast Hover Measurements Overlay */}
                      <div className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-200 flex flex-col items-center justify-center px-3 py-4 text-center text-white pointer-events-none">
                        {hasMeasurements ? (
                          <div className="space-y-2.5 w-full">
                            {m.heightCm > 0 && (
                              <p className="text-[22px] sm:text-[24px] font-semibold leading-none tracking-tight tabular-nums">
                                {m.heightCm} cm
                              </p>
                            )}

                            {(m.bust > 0 || m.waist > 0 || m.hips > 0) && (
                              <p className="text-[14px] sm:text-[15px] font-medium tracking-wide tabular-nums text-white/95">
                                {m.bust || '—'} · {m.waist || '—'} · {m.hips || '—'}
                              </p>
                            )}

                            <div className="pt-1.5 border-t border-white/25 space-y-1 text-[12px] sm:text-[12.5px] leading-snug text-white/95">
                              {m.sizes?.it && (
                                <p className="tabular-nums">
                                  <span className="text-white/65">{t.packages.clientPortal.size} </span>
                                  <strong className="font-semibold">{formatClothingSizeFull(m.sizes.it, m.division)}</strong>
                                </p>
                              )}
                              {m.shoe && (
                                <p className="tabular-nums">
                                  <span className="text-white/65">{t.packages.clientPortal.shoes} </span>
                                  <strong className="font-semibold">{formatShoeSizeFull(m.shoe)}</strong>
                                </p>
                              )}
                              {m.eyes && (
                                <p>
                                  <span className="text-white/65">{t.packages.clientPortal.eyes} </span>
                                  <strong className="font-semibold">{translateEyeColor(m.eyes, lang)}</strong>
                                </p>
                              )}
                              {m.hair && (
                                <p>
                                  <span className="text-white/65">{t.packages.clientPortal.hair} </span>
                                  <strong className="font-semibold">{translateHairColor(m.hair, lang)}</strong>
                                </p>
                              )}
                            </div>
                          </div>
                        ) : (
                          <span className="text-[12.5px] font-medium tracking-wide text-white">
                            {tr('Apri profilo', 'Open profile')}
                          </span>
                        )}
                      </div>
                    </button>

                    {/* Discreet Corner Actions: Compare (Top-Left) & Shortlist (Top-Right) */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleCompare(m.id);
                      }}
                      aria-label={isComparing ? `Rimuovi ${m.name} dal confronto` : `Aggiungi ${m.name} al confronto`}
                      title="Compare"
                      className={`absolute top-2 left-2 z-10 w-7 h-7 rounded-md flex items-center justify-center transition-all ${
                        isComparing
                          ? 'bg-[#111111] text-white opacity-100'
                          : 'bg-white/85 text-[#111111] opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-white'
                      }`}
                    >
                      {isComparing ? (
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      ) : (
                        <Columns3 className="w-3.5 h-3.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSubmitFeedback(
                          recipientId,
                          m.id,
                          fb?.state === 'shortlist' ? 'none' : 'shortlist',
                          fb?.comment ?? '',
                        );
                      }}
                      aria-label={isShortlisted ? `Rimuovi ${m.name} dalla shortlist` : `Aggiungi ${m.name} alla shortlist`}
                      title="Shortlist"
                      className={`absolute top-2 right-2 z-10 w-7 h-7 rounded-md flex items-center justify-center transition-all ${
                        isShortlisted
                          ? 'bg-[#111111] text-white opacity-100'
                          : 'bg-white/85 text-[#111111] opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-white'
                      }`}
                    >
                      <Heart className={`w-3.5 h-3.5 ${isShortlisted ? 'fill-current' : ''}`} />
                    </button>
                  </div>

                  {/* Clean Caption: Model Name + Optional Privacy-Safe Availability Badge */}
                  <button
                    type="button"
                    onClick={() => openModelPage(m.id)}
                    className="pt-3 text-left min-w-0 space-y-1.5"
                  >
                    <p className="text-base md:text-lg font-medium tracking-wide text-[#111111] whitespace-normal break-words leading-snug group-hover:underline underline-offset-4">
                      {m.name}
                    </p>
                    {shouldShowAvailability && (() => {
                      const avail = computePackageModelAvailability(m.id, pkg, bookingEvents);
                      if (!avail) return null;
                      const meta = PACKAGE_AVAILABILITY_META[avail.overall];
                      return (
                        <div className="flex flex-col items-start gap-1">
                          <span
                            title={avail.breakdownText}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10.5px] font-semibold leading-tight w-auto whitespace-normal break-words ${meta.badgeClass}`}
                          >
                            <span aria-hidden="true">{meta.symbol}</span>
                            <span>{translatePackageAvailability(avail.overall, lang)}</span>
                          </span>
                          {avail.isMixed && (
                            <span className="text-[10px] leading-snug text-[#6B6B6B] whitespace-normal break-words">
                              {avail.breakdownText}
                            </span>
                          )}
                        </div>
                      );
                    })()}
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Floating Comparison Bar */}
      {compareIds.length > 0 && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 px-4 py-2.5 rounded-xl bg-[#111111] text-white shadow-2xl flex items-center gap-3 max-w-[95vw]">
          <div className="flex items-center -space-x-2">
            {compareModels.map((m) => (
              <img
                key={m.id}
                src={m.cover}
                alt={m.name}
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-full object-cover border-2 border-[#111111]"
              />
            ))}
          </div>
          <span className="text-[12px] font-medium whitespace-nowrap tabular-nums">
            {t.packages.clientPortal.compare} ({compareIds.length}/3)
          </span>
          <button
            type="button"
            onClick={() => setCompareOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white text-[#111111] text-[12px] font-semibold hover:bg-neutral-100 whitespace-nowrap"
          >
            <Columns3 className="w-3.5 h-3.5" /> {t.common.open}
          </button>
          <button
            type="button"
            onClick={() => setCompareIds([])}
            className="p-1 rounded-md text-white/60 hover:text-white"
            aria-label="Svuota confronto"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Side-by-Side Comparison Studio Modal */}
      {compareOpen && compareModels.length > 0 && (
        <ComparisonStudioModal
          models={compareModels}
          itemsByModelId={itemsByModelId}
          feedbackFor={(id) => feedbackFor(id)?.state}
          onToggleShortlist={(id) => {
            const fb = feedbackFor(id);
            onSubmitFeedback(
              recipientId,
              id,
              fb?.state === 'shortlist' ? 'none' : 'shortlist',
              fb?.comment ?? '',
            );
          }}
          onRequestOption={(id) => setBookingDrawerModelIds([id])}
          onRemoveFromCompare={(id) =>
            setCompareIds((prev) => prev.filter((x) => x !== id))
          }
          onClose={() => setCompareOpen(false)}
        />
      )}

      {/* Self-Service Booking & Option Request Drawer */}
      {bookingDrawerModelIds && bookingDrawerModels.length > 0 && (
        <ClientBookingRequestDrawer
          pkgId={pkg.id}
          pkgTitle={pkg.title}
          projectId={pkg.projectId}
          client={pkg.client}
          recipientName={recipientName}
          recipientEmail={recipientEmail}
          selectedModels={bookingDrawerModels}
          bookingEvents={bookingEvents}
          defaultDates={packageShootDates}
          excludeProjectId={pkg.projectId}
          onSubmit={(req) => {
            onSubmitClientRequest(req);
            req.modelIds.forEach((mid) => {
              onSubmitFeedback(
                recipientId,
                mid,
                'request_option',
                feedbackFor(mid)?.comment || req.notes,
              );
            });
          }}
          onClose={() => setBookingDrawerModelIds(null)}
        />
      )}
      {(settings.name || agencyContactLine) && (
        <footer className="border-t border-[#E8E8E4] py-5 px-4 sm:px-8 text-center text-[11px] text-[#8A8A8A] mt-auto">
          <strong className="font-semibold text-[#525252]">{settings.name || settings.logoText}</strong>
          {agencyContactLine ? ` · ${agencyContactLine}` : ''}
        </footer>
      )}
    </div>
  );
}

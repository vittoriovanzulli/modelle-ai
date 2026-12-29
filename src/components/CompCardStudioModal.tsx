import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  ChevronDown,
  Download,
  GripVertical,
  Image as ImageIcon,
  Loader2,
  Printer,
  Trash2,
  X,
} from 'lucide-react';
import {
  getAgencyDisplayName,
  type AgencySettings,
  type Model,
} from '../lib/types';
import {
  buildCompCardMeasures,
  computeBackGridSlots,
  exportCompCardPng,
  getDefaultCompCardSelection,
  getModelPhotoCandidates,
  normalizeInstagramHandle,
  resolveAgencyLogo,
  type CompCardExportMode,
  type CompCardLogoVariant,
  type CompCardOptions,
  type CompCardStyle,
} from '../lib/compCardExport';
import { recordImageDimensions, useImageOrientation } from '../lib/imageOrientation';
import { useI18n } from '../lib/i18n';

interface Props {
  open: boolean;
  model: Model;
  agency: AgencySettings;
  onClose: () => void;
  onToast: (msg: string) => void;
}

type GalleryFilter = 'all' | 'portfolio' | 'digitals';
type ActiveSlot = { kind: 'cover' } | { kind: 'back'; index: number };
type DragPayload =
  | { source: 'gallery'; url: string }
  | { source: 'cover'; url: string }
  | { source: 'back'; index: number; url: string };
type DropTargetKey = 'cover-preview' | 'cover-slot' | `back-preview-${number}` | `back-slot-${number}` | 'back-grid';

function SmartCardPhoto({
  src,
  alt,
  bg,
  forceCover,
  isLandscapeHint,
  onDimensions,
  className = '',
}: {
  src: string;
  alt: string;
  bg: string;
  forceCover?: boolean;
  isLandscapeHint?: boolean;
  onDimensions?: (url: string, isLandscape: boolean) => void;
  className?: string;
}) {
  const { dims, isLandscape, onLoad } = useImageOrientation(src);
  const effectiveLand = dims ? isLandscape : Boolean(isLandscapeHint);
  const useContain = !forceCover && Boolean(dims?.isLandscape) && !isLandscapeHint;

  useEffect(() => {
    if (dims && onDimensions) {
      onDimensions(src, dims.isLandscape);
    }
  }, [dims, onDimensions, src]);

  if (!src) {
    return (
      <div
        className={`flex items-center justify-center ${className}`}
        style={{ backgroundColor: bg }}
      >
        <ImageIcon className="w-6 h-6 text-neutral-400/60" />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden ${className}`}
      style={{ backgroundColor: bg }}
    >
      <img
        src={src}
        alt={alt}
        draggable={false}
        referrerPolicy="no-referrer"
        onLoad={(e) => {
          onLoad(e);
          const el = e.currentTarget;
          if (el.naturalWidth > 0 && el.naturalHeight > 0) {
            recordImageDimensions(src, el.naturalWidth, el.naturalHeight);
            onDimensions?.(src, el.naturalWidth > el.naturalHeight);
          }
        }}
        className={`w-full h-full select-none ${
          useContain
            ? 'object-contain'
            : effectiveLand
              ? 'object-cover object-center'
              : 'object-cover object-[50%_18%]'
        }`}
      />
    </div>
  );
}

function AgencyLogoOrWordmark({
  agency,
  variant,
  className = '',
  textClassName = '',
}: {
  agency: AgencySettings;
  variant: CompCardLogoVariant;
  className?: string;
  textClassName?: string;
}) {
  const [logoError, setLogoError] = useState(false);
  const displayName = getAgencyDisplayName(agency);
  const resolved = resolveAgencyLogo(agency, variant);

  useEffect(() => {
    setLogoError(false);
  }, [resolved.src]);

  if (variant === 'none') {
    return null;
  }

  if (resolved.src && !logoError) {
    return (
      <img
        src={resolved.src}
        alt={displayName}
        referrerPolicy="no-referrer"
        onError={() => setLogoError(true)}
        className={`object-contain ${resolved.cssInvert ? 'brightness-0 invert' : ''} ${className}`}
      />
    );
  }

  return (
    <span className={`font-editorial tracking-[0.22em] uppercase leading-none ${textClassName}`}>
      {displayName}
    </span>
  );
}

export default function CompCardStudioModal({
  open,
  model,
  agency,
  onClose,
  onToast,
}: Props) {
  const { lang, tr } = useI18n();
  const candidates = useMemo(() => getModelPhotoCandidates(model), [model]);

  const [coverUrl, setCoverUrl] = useState<string>('');
  const [backUrls, setBackUrls] = useState<string[]>([]);
  const [activeSlot, setActiveSlot] = useState<ActiveSlot>({ kind: 'cover' });
  const [galleryFilter, setGalleryFilter] = useState<GalleryFilter>('all');
  const [options, setOptions] = useState<CompCardOptions>({
    style: 'editorial-classic',
    frontLogoVariant: 'standard',
    backLogoVariant: 'standard',
    showUsUk: true,
    showInstagram: true,
    showEyesHair: true,
    showContacts: true,
  });
  const [orientations, setOrientations] = useState<Record<string, boolean>>({});
  const [exporting, setExporting] = useState<CompCardExportMode | null>(null);
  const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);
  const [dragPayload, setDragPayload] = useState<DragPayload | null>(null);
  const [dropTarget, setDropTarget] = useState<DropTargetKey | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const probedUrlsRef = useRef<Set<string>>(new Set());
  const dragPayloadRef = useRef<DragPayload | null>(null);

  // Initialize sensible defaults whenever modal opens for a model
  useEffect(() => {
    if (!open) return;
    const def = getDefaultCompCardSelection(model);
    setCoverUrl(def.coverUrl);
    setBackUrls(def.backUrls);
    setActiveSlot({ kind: 'cover' });
    setGalleryFilter('all');
    setDownloadMenuOpen(false);
  }, [open, model]);

  // Pre-probe orientations of all candidate images once so the back grid arranges gracefully immediately
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    candidates.forEach((c) => {
      if (probedUrlsRef.current.has(c.url)) return;
      probedUrlsRef.current.add(c.url);
      const img = new Image();
      img.referrerPolicy = 'no-referrer';
      img.onload = () => {
        if (cancelled || img.naturalWidth <= 0 || img.naturalHeight <= 0) return;
        recordImageDimensions(c.url, img.naturalWidth, img.naturalHeight);
        setOrientations((prev) =>
          prev[c.url] === (img.naturalWidth > img.naturalHeight)
            ? prev
            : { ...prev, [c.url]: img.naturalWidth > img.naturalHeight },
        );
      };
      img.src = c.url;
    });
    return () => {
      cancelled = true;
    };
  }, [open, candidates]);

  // Escape closes modal (or dropdown)
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (downloadMenuOpen) setDownloadMenuOpen(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, downloadMenuOpen, onClose]);

  // Click outside download dropdown
  useEffect(() => {
    if (!downloadMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setDownloadMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [downloadMenuOpen]);

  const handleDimensions = useCallback((url: string, isLand: boolean) => {
    setOrientations((prev) => (prev[url] === isLand ? prev : { ...prev, [url]: isLand }));
  }, []);

  const filteredCandidates = useMemo(() => {
    if (galleryFilter === 'all') return candidates;
    if (galleryFilter === 'portfolio') {
      return candidates.filter((c) => c.source === 'portfolio' || c.source === 'cover');
    }
    return candidates.filter((c) => c.source === 'digitals');
  }, [candidates, galleryFilter]);

  const measures = useMemo(
    () => buildCompCardMeasures(model, options, lang),
    [model, options, lang],
  );

  const backSlots = useMemo(
    () => computeBackGridSlots(backUrls, orientations, 0.024, 0.018),
    [backUrls, orientations],
  );

  const igHandle = options.showInstagram ? normalizeInstagramHandle(model.instagram) : '';
  const contactDirectLine = options.showContacts
    ? [agency.email?.trim(), agency.phone?.trim()].filter(Boolean).join(' · ')
    : '';
  const websiteLine = options.showContacts ? (agency.website?.trim() ?? '') : '';
  const isClassic = options.style === 'editorial-classic';
  const backFooterDark = options.backLogoVariant === 'negative';
  const displayAgencyName = getAgencyDisplayName(agency);
  const logoVariantOptions: Array<{ id: CompCardLogoVariant; label: string }> = [
    { id: 'standard', label: tr('Standard (Scuro)', 'Standard (Dark)') },
    { id: 'negative', label: tr('Negativo (Bianco)', 'Negative (White)') },
    { id: 'none', label: tr('Nessuno', 'None') },
  ];

  const handleSelectPhoto = (url: string) => {
    if (activeSlot.kind === 'cover') {
      setCoverUrl(url);
      return;
    }

    const idx = activeSlot.index;
    setBackUrls((prev) => {
      const next = [...prev];
      const existingIdx = next.indexOf(url);
      if (existingIdx !== -1 && existingIdx !== idx) {
        // Swap cleanly if already used in another back slot
        const oldAtIdx = next[idx];
        next[existingIdx] = oldAtIdx ?? '';
        next[idx] = url;
        return next.filter(Boolean).slice(0, 4);
      }
      if (idx < next.length) {
        next[idx] = url;
      } else if (next.length < 4) {
        next.push(url);
      }
      return next.slice(0, 4);
    });
  };

  const handleRemoveBackSlot = (idx: number) => {
    setBackUrls((prev) => prev.filter((_, i) => i !== idx));
    setActiveSlot({ kind: 'back', index: Math.max(0, idx - 1) });
  };

  const beginDrag = (e: React.DragEvent, payload: DragPayload) => {
    dragPayloadRef.current = payload;
    setDragPayload(payload);
    e.dataTransfer.effectAllowed = 'move';
    try {
      e.dataTransfer.setData('text/plain', JSON.stringify(payload));
    } catch {
      // fallback relies on ref
    }
  };

  const endDrag = () => {
    dragPayloadRef.current = null;
    setDragPayload(null);
    setDropTarget(null);
  };

  const readDragPayload = (e: React.DragEvent): DragPayload | null => {
    if (dragPayloadRef.current) return dragPayloadRef.current;
    try {
      const raw = e.dataTransfer.getData('text/plain');
      if (raw) {
        const parsed = JSON.parse(raw) as DragPayload;
        if (parsed && typeof parsed.url === 'string' && parsed.url) return parsed;
      }
    } catch {
      // ignore malformed payloads
    }
    return null;
  };

  const handleDropOnCover = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const payload = readDragPayload(e);
    endDrag();
    if (!payload) return;

    if (payload.source === 'cover') return;
    if (payload.source === 'back') {
      // Swap Cover <-> Back slot
      const prevCover = coverUrl;
      const incoming = backUrls[payload.index];
      if (!incoming) return;
      setCoverUrl(incoming);
      setBackUrls((prev) => {
        const next = [...prev];
        if (prevCover) next[payload.index] = prevCover;
        else next.splice(payload.index, 1);
        return next.filter(Boolean).slice(0, 4);
      });
      setActiveSlot({ kind: 'cover' });
      return;
    }

    // From gallery
    setCoverUrl(payload.url);
    setActiveSlot({ kind: 'cover' });
  };

  const handleDropOnBackSlot = (e: React.DragEvent, targetIdx: number) => {
    e.preventDefault();
    e.stopPropagation();
    const payload = readDragPayload(e);
    endDrag();
    if (!payload) return;

    if (payload.source === 'cover') {
      // Swap Cover <-> Back slot
      const prevBack = backUrls[targetIdx];
      setBackUrls((prev) => {
        const next = [...prev];
        if (targetIdx < next.length) {
          next[targetIdx] = payload.url;
        } else {
          next.push(payload.url);
        }
        return next.filter(Boolean).slice(0, 4);
      });
      if (prevBack) setCoverUrl(prevBack);
      setActiveSlot({ kind: 'back', index: Math.min(targetIdx, 3) });
      return;
    }

    if (payload.source === 'back') {
      if (payload.index === targetIdx) return;
      setBackUrls((prev) => {
        const next = [...prev];
        const moving = next[payload.index];
        if (!moving) return prev;
        if (targetIdx < next.length) {
          const temp = next[targetIdx];
          next[targetIdx] = moving;
          next[payload.index] = temp;
        } else {
          next.splice(payload.index, 1);
          next.push(moving);
        }
        return next.filter(Boolean).slice(0, 4);
      });
      setActiveSlot({ kind: 'back', index: Math.min(targetIdx, Math.max(0, backUrls.length - 1)) });
      return;
    }

    // From gallery
    setBackUrls((prev) => {
      const next = [...prev];
      const existingIdx = next.indexOf(payload.url);
      if (existingIdx !== -1 && existingIdx !== targetIdx) {
        const oldAtTarget = next[targetIdx];
        if (oldAtTarget) {
          next[existingIdx] = oldAtTarget;
          next[targetIdx] = payload.url;
        } else {
          next.splice(existingIdx, 1);
          next.push(payload.url);
        }
        return next.filter(Boolean).slice(0, 4);
      }
      if (targetIdx < next.length) {
        next[targetIdx] = payload.url;
      } else if (next.length < 4) {
        next.push(payload.url);
      }
      return next.slice(0, 4);
    });
    setActiveSlot({ kind: 'back', index: Math.min(targetIdx, 3) });
  };

  const handleDropOnBackGrid = (e: React.DragEvent) => {
    e.preventDefault();
    const payload = readDragPayload(e);
    endDrag();
    if (!payload) return;

    if (payload.source === 'back') return;
    if (backUrls.includes(payload.url)) return;

    if (backUrls.length < 4) {
      setBackUrls((prev) => [...prev, payload.url].slice(0, 4));
      setActiveSlot({ kind: 'back', index: Math.min(backUrls.length, 3) });
    } else if (payload.source === 'cover') {
      const replaced = backUrls[3];
      setBackUrls((prev) => [...prev.slice(0, 3), payload.url]);
      if (replaced) setCoverUrl(replaced);
      setActiveSlot({ kind: 'back', index: 3 });
    } else {
      setBackUrls((prev) => [...prev.slice(0, 3), payload.url]);
      setActiveSlot({ kind: 'back', index: 3 });
    }
  };

  const makeDragOverHandler = (key: DropTargetKey) => (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    if (dropTarget !== key) setDropTarget(key);
  };

  const handlePrint = () => {
    const styleId = 'comp-card-page-style';
    let pageStyle = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!pageStyle) {
      pageStyle = document.createElement('style');
      pageStyle.id = styleId;
      pageStyle.textContent = '@page { size: A4 landscape; margin: 0mm; }';
      document.head.appendChild(pageStyle);
    }

    document.body.classList.add('printing-comp-card');

    const cleanup = () => {
      document.body.classList.remove('printing-comp-card');
      const el = document.getElementById(styleId);
      if (el) el.remove();
      window.removeEventListener('afterprint', cleanup);
    };

    window.addEventListener('afterprint', cleanup);
    requestAnimationFrame(() => {
      setTimeout(() => {
        window.print();
        // Fallback cleanup for environments that don't fire afterprint reliably
        setTimeout(cleanup, 1200);
      }, 60);
    });
  };

  const handleExportPng = async (mode: CompCardExportMode) => {
    setDownloadMenuOpen(false);
    setExporting(mode);
    try {
      const res = await exportCompCardPng({
        model,
        agency,
        coverUrl,
        backUrls,
        options,
        mode,
        lang,
      });
      if (res.skippedRemoteImages > 0) {
        onToast(
          tr(
            `PNG scaricato (${res.skippedRemoteImages} foto esterna bloccata dal server remoto; usa Stampa / PDF per qualità completa).`,
            `PNG downloaded (${res.skippedRemoteImages} remote image blocked by CORS; use Print / PDF for full fidelity).`,
          ),
        );
      } else {
        onToast(
          mode === 'spread'
            ? tr('Comp Card PNG (Fronte + Retro) scaricata.', 'Comp Card PNG (Front + Back) downloaded.')
            : mode === 'front'
              ? tr('Comp Card PNG (Solo Fronte) scaricata.', 'Comp Card PNG (Front only) downloaded.')
              : tr('Comp Card PNG (Solo Retro) scaricata.', 'Comp Card PNG (Back only) downloaded.'),
        );
      }
    } catch {
      onToast(
        tr(
          'Esportazione PNG non riuscita. Usa "Stampa / Salva PDF".',
          'PNG export failed. Use "Print / Save PDF".',
        ),
      );
    } finally {
      setExporting(null);
    }
  };

  if (!open) return null;

  const frontCardKicker = [agency.city?.trim(), model.division].filter(Boolean).join(' · ');
  const modernFrontKicker = [displayAgencyName, agency.city?.trim(), model.division]
    .filter(Boolean)
    .join(' · ');

  const modalContent = (
    <div
      className="comp-card-portal-root fixed inset-0 z-[80] flex flex-col bg-[#F4F3F0] text-[#111111]"
      role="dialog"
      aria-modal="true"
      aria-label={tr('Comp Card Builder & Print Studio', 'Comp Card Builder & Print Studio')}
    >
      {/* Top Studio Toolbar */}
      <header className="comp-card-no-print h-16 px-4 sm:px-6 bg-white border-b border-[#E5E3DD] flex items-center justify-between gap-4 shrink-0">
        <div className="min-w-0 flex items-center gap-3">
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold tracking-tight text-[#111111] whitespace-normal break-words leading-tight">
              Comp Card Studio
            </h2>
            <p className="text-[11.5px] text-[#75726B] whitespace-normal break-words leading-snug">
              {model.name} · A5 Fronte &amp; Retro
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Primary Print / Save PDF */}
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#111111] text-white text-[12px] font-medium hover:bg-[#2A2A2A] transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{tr('Stampa / Salva PDF', 'Print / Save PDF')}</span>
            <span className="sm:hidden">PDF</span>
          </button>

          {/* High-Res PNG Download Split Button */}
          <div className="relative" ref={menuRef}>
            <div className="inline-flex rounded-lg border border-[#D4D1C8] bg-white overflow-hidden">
              <button
                type="button"
                disabled={exporting !== null}
                onClick={() => handleExportPng('spread')}
                className="inline-flex items-center gap-1.5 h-9 px-3 text-[12px] font-medium text-[#111111] hover:bg-[#F5F4F0] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              >
                {exporting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span className="hidden sm:inline">
                  {exporting
                    ? tr('Esportazione...', 'Exporting...')
                    : tr('Scarica PNG Alta Risoluzione', 'Download Hi-Res PNG')}
                </span>
                <span className="sm:hidden">PNG</span>
              </button>
              <button
                type="button"
                disabled={exporting !== null}
                onClick={() => setDownloadMenuOpen((v) => !v)}
                aria-label={tr('Opzioni download PNG', 'PNG download options')}
                className="h-9 px-2 border-l border-[#E5E3DD] text-[#57534E] hover:bg-[#F5F4F0] hover:text-[#111111] disabled:opacity-60 transition-colors"
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
            </div>

            {downloadMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-52 rounded-xl bg-white border border-[#E5E3DD] shadow-lg py-1.5 z-30 text-[12px]">
                <button
                  type="button"
                  onClick={() => handleExportPng('spread')}
                  className="w-full text-left px-3.5 py-2 hover:bg-[#F5F4F0] flex items-center justify-between text-[#111111]"
                >
                  <span>{tr('Fronte + Retro (Unico file)', 'Front + Back (Combined)')}</span>
                  <span className="text-[10px] text-[#75726B] tabular-nums">A4</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExportPng('front')}
                  className="w-full text-left px-3.5 py-2 hover:bg-[#F5F4F0] flex items-center justify-between text-[#111111]"
                >
                  <span>{tr('Solo Fronte (Cover)', 'Front Only (Cover)')}</span>
                  <span className="text-[10px] text-[#75726B] tabular-nums">A5</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExportPng('back')}
                  className="w-full text-left px-3.5 py-2 hover:bg-[#F5F4F0] flex items-center justify-between text-[#111111]"
                >
                  <span>{tr('Solo Retro (Misure & Grid)', 'Back Only (Grid & Stats)')}</span>
                  <span className="text-[10px] text-[#75726B] tabular-nums">A5</span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={tr('Chiudi', 'Close')}
            className="w-9 h-9 rounded-lg border border-transparent hover:border-[#E5E3DD] hover:bg-[#F5F4F0] flex items-center justify-center text-[#57534E] hover:text-[#111111] transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Quick Logo Variant Toolbar */}
      <div className="comp-card-no-print px-4 sm:px-6 py-2.5 bg-[#FAF9F6] border-b border-[#E5E3DD] flex flex-wrap items-center gap-x-6 gap-y-2 shrink-0">
        {/* Front (Cover) Logo Selector */}
        <div className="flex flex-wrap items-center gap-2 min-w-fit">
          <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#6E6B63]">
            {tr('Logo Fronte (Cover):', 'Front Logo (Cover):')}
          </span>
          <div className="flex flex-wrap items-center gap-1 p-0.5 rounded-lg bg-[#ECEAE3]">
            {logoVariantOptions.map((opt) => {
              const active = options.frontLogoVariant === opt.id;
              return (
                <button
                  key={`front-${opt.id}`}
                  type="button"
                  onClick={() => setOptions((prev) => ({ ...prev, frontLogoVariant: opt.id }))}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors min-w-fit ${
                    active
                      ? opt.id === 'negative'
                        ? 'bg-[#111111] text-white shadow-sm'
                        : 'bg-white text-[#111111] shadow-sm'
                      : 'text-[#5C5953] hover:text-[#111111]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Back Logo Selector */}
        <div className="flex flex-wrap items-center gap-2 min-w-fit">
          <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#6E6B63]">
            {tr('Logo Retro (Back):', 'Back Logo:')}
          </span>
          <div className="flex flex-wrap items-center gap-1 p-0.5 rounded-lg bg-[#ECEAE3]">
            {logoVariantOptions.map((opt) => {
              const active = options.backLogoVariant === opt.id;
              return (
                <button
                  key={`back-${opt.id}`}
                  type="button"
                  onClick={() => setOptions((prev) => ({ ...prev, backLogoVariant: opt.id }))}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors min-w-fit ${
                    active
                      ? opt.id === 'negative'
                        ? 'bg-[#111111] text-white shadow-sm'
                        : 'bg-white text-[#111111] shadow-sm'
                      : 'text-[#5C5953] hover:text-[#111111]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Studio Body */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Left Controls Sidebar */}
        <aside className="comp-card-no-print w-full lg:w-[348px] max-h-[40vh] lg:max-h-none bg-white border-b lg:border-b-0 lg:border-r border-[#E5E3DD] overflow-y-auto shrink-0">
          <div className="p-5 space-y-6">
            {/* Style Switcher */}
            <section className="space-y-2.5">
              <div className="text-[11px] font-semibold tracking-wider uppercase text-[#75726B]">
                {tr('Stile Grafico', 'Editorial Style')}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    {
                      id: 'editorial-classic',
                      title: 'Editorial Classic',
                      desc: tr('Carta avorio · Serif', 'Ivory paper · Serif'),
                    },
                    {
                      id: 'full-bleed-modern',
                      title: 'Full-Bleed Modern',
                      desc: tr('Tutta pagina · Contrasto', 'Edge-to-edge · Bold'),
                    },
                  ] as Array<{ id: CompCardStyle; title: string; desc: string }>
                ).map((preset) => {
                  const active = options.style === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        setOptions((prev) => ({
                          ...prev,
                          style: preset.id,
                          frontLogoVariant: preset.id === 'full-bleed-modern' ? 'negative' : 'standard',
                        }))
                      }
                      className={`text-left p-2.5 rounded-xl border transition-colors ${
                        active
                          ? 'border-[#111111] bg-[#FAF9F6]'
                          : 'border-[#E5E3DD] bg-white hover:border-[#C7C3BA]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 mb-2">
                        <span
                          className={`w-6 h-8 rounded-[2px] border flex items-end justify-center p-0.5 ${
                            preset.id === 'editorial-classic'
                              ? 'bg-[#FAF9F6] border-[#D8D4CB]'
                              : 'bg-[#111111] border-[#111111]'
                          }`}
                        >
                          <span
                            className={`w-full h-1 ${
                              preset.id === 'editorial-classic' ? 'bg-[#111111]/70' : 'bg-white/90'
                            }`}
                          />
                        </span>
                        <span
                          className={`w-6 h-8 rounded-[2px] border grid grid-cols-2 gap-px p-0.5 ${
                            preset.id === 'editorial-classic'
                              ? 'bg-[#FAF9F6] border-[#D8D4CB]'
                              : 'bg-white border-[#111111]'
                          }`}
                        >
                          <span className="bg-[#D5D1C8]" />
                          <span className="bg-[#C2BEB4]" />
                          <span className="bg-[#C2BEB4]" />
                          <span className="bg-[#D5D1C8]" />
                        </span>
                      </div>
                      <p className="text-[11.5px] font-semibold text-[#111111] leading-tight">
                        {preset.title}
                      </p>
                      <p className="text-[10.5px] text-[#75726B] mt-0.5">{preset.desc}</p>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Selected Photo Slots */}
            <section className="space-y-2.5 pt-5 border-t border-[#EFECE6]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold tracking-wider uppercase text-[#75726B]">
                  {tr('Slot Foto', 'Photo Slots')}
                </span>
                <span className="text-[11px] text-[#75726B] tabular-nums">
                  {tr('1 Cover', '1 Cover')} · {backUrls.length}/4 {tr('Retro', 'Back')}
                </span>
              </div>

              <div className="grid grid-cols-5 gap-1.5">
                {/* Cover Slot */}
                <button
                  type="button"
                  draggable={Boolean(coverUrl)}
                  onDragStart={(e) => coverUrl && beginDrag(e, { source: 'cover', url: coverUrl })}
                  onDragEnd={endDrag}
                  onDragOver={makeDragOverHandler('cover-slot')}
                  onDragLeave={() => dropTarget === 'cover-slot' && setDropTarget(null)}
                  onDrop={handleDropOnCover}
                  onClick={() => setActiveSlot({ kind: 'cover' })}
                  className={`group relative aspect-[3/4] rounded-md overflow-hidden border-2 transition-all cursor-grab active:cursor-grabbing ${
                    dropTarget === 'cover-slot'
                      ? 'border-[#111111] border-dashed ring-2 ring-[#111111]/30 scale-[1.04]'
                      : activeSlot.kind === 'cover'
                        ? 'border-[#111111]'
                        : 'border-[#E5E3DD] hover:border-[#A8A399]'
                  }`}
                  title={tr('Clicca o trascina per modificare la Cover', 'Click or drag to change Cover')}
                >
                  <SmartCardPhoto
                    src={coverUrl}
                    alt="Cover"
                    bg="#EFECE6"
                    forceCover
                    className="w-full h-full"
                  />
                  {dropTarget === 'cover-slot' && (
                    <span className="absolute inset-0 bg-[#111111]/45 flex items-center justify-center text-[9px] font-semibold text-white">
                      {tr('Cover', 'Cover')}
                    </span>
                  )}
                  <span className="absolute inset-x-0 bottom-0 bg-[#111111]/75 text-white text-[9px] font-medium py-0.5 text-center">
                    Cover
                  </span>
                </button>

                {/* Back Slots 1..4 */}
                {[0, 1, 2, 3].map((idx) => {
                  const url = backUrls[idx] ?? '';
                  const isActive = activeSlot.kind === 'back' && activeSlot.index === idx;
                  const targetKey: DropTargetKey = `back-slot-${idx}`;
                  const isOver = dropTarget === targetKey;
                  return (
                    <div key={idx} className="relative">
                      <button
                        type="button"
                        draggable={Boolean(url)}
                        onDragStart={(e) => url && beginDrag(e, { source: 'back', index: idx, url })}
                        onDragEnd={endDrag}
                        onDragOver={makeDragOverHandler(targetKey)}
                        onDragLeave={() => dropTarget === targetKey && setDropTarget(null)}
                        onDrop={(e) => handleDropOnBackSlot(e, idx)}
                        onClick={() => setActiveSlot({ kind: 'back', index: idx })}
                        className={`w-full aspect-[3/4] rounded-md overflow-hidden border-2 transition-all ${
                          url ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                        } ${
                          isOver
                            ? 'border-[#111111] border-dashed ring-2 ring-[#111111]/30 scale-[1.04]'
                            : isActive
                              ? 'border-[#111111]'
                              : 'border-[#E5E3DD] hover:border-[#A8A399]'
                        }`}
                        title={`${tr('Retro', 'Back')} #${idx + 1}`}
                      >
                        {url ? (
                          <SmartCardPhoto
                            src={url}
                            alt={`Back ${idx + 1}`}
                            bg="#EFECE6"
                            forceCover
                            className="w-full h-full"
                          />
                        ) : (
                          <div className="w-full h-full bg-[#F8F7F4] flex items-center justify-center text-[10px] text-[#9A968E] tabular-nums">
                            +{idx + 1}
                          </div>
                        )}
                        {isOver && (
                          <span className="absolute inset-0 bg-[#111111]/45 flex items-center justify-center text-[9px] font-semibold text-white">
                            #{idx + 1}
                          </span>
                        )}
                      </button>
                      {url && backUrls.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveBackSlot(idx);
                          }}
                          aria-label={tr('Rimuovi foto', 'Remove photo')}
                          className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-[#111111] text-white flex items-center justify-center hover:bg-red-600 transition-colors"
                        >
                          <Trash2 className="w-2.5 h-2.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <p className="text-[11px] text-[#75726B]">
                {dragPayload
                  ? tr(
                      'Rilascia la foto su Cover, sugli slot #1–#4 o direttamente sull’anteprima A5.',
                      'Drop the photo onto Cover, slots #1–#4, or directly on the A5 preview.',
                    )
                  : activeSlot.kind === 'cover'
                    ? tr(
                        'Clicca o trascina una foto dalla galleria sulla Cover o sugli slot Retro.',
                        'Click or drag a photo from the gallery onto the Cover or Back slots.',
                      )
                    : tr(
                        `Clicca o trascina una foto per lo slot Retro ${activeSlot.index + 1}.`,
                        `Click or drag a photo into Back slot ${activeSlot.index + 1}.`,
                      )}
              </p>
            </section>

            {/* Gallery Picker */}
            <section className="space-y-2.5 pt-5 border-t border-[#EFECE6]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold tracking-wider uppercase text-[#75726B]">
                  {tr('Galleria Modella', 'Model Gallery')}
                </span>
                <span className="text-[11px] text-[#75726B] tabular-nums">
                  {filteredCandidates.length}
                </span>
              </div>

              <div className="flex items-center gap-1 p-1 bg-[#F4F3EF] rounded-lg">
                {(
                  [
                    { id: 'all', label: tr('Tutte', 'All') },
                    { id: 'portfolio', label: 'Portfolio' },
                    { id: 'digitals', label: 'Polaroids' },
                  ] as Array<{ id: GalleryFilter; label: string }>
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setGalleryFilter(t.id)}
                    className={`flex-1 py-1.5 px-2 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                      galleryFilter === t.id
                        ? 'bg-white text-[#111111] shadow-sm'
                        : 'text-[#6E6B63] hover:text-[#111111]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {filteredCandidates.length === 0 ? (
                <div className="py-8 text-center rounded-lg border border-dashed border-[#DFDCD5] text-[11.5px] text-[#75726B]">
                  {tr('Nessuna foto disponibile in questa sezione.', 'No photos available in this section.')}
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  {filteredCandidates.map((cand) => {
                    const isCover = coverUrl === cand.url;
                    const backIdx = backUrls.indexOf(cand.url);
                    const isSelectedInActive =
                      (activeSlot.kind === 'cover' && isCover) ||
                      (activeSlot.kind === 'back' && backIdx === activeSlot.index);
                    const isLand = Boolean(orientations[cand.url]);
                    return (
                      <button
                        key={cand.url}
                        type="button"
                        draggable
                        onDragStart={(e) => beginDrag(e, { source: 'gallery', url: cand.url })}
                        onDragEnd={endDrag}
                        onClick={() => handleSelectPhoto(cand.url)}
                        title={tr('Trascina sulla Comp Card oppure clicca per assegnare', 'Drag onto the Comp Card or click to assign')}
                        className={`group relative aspect-[3/4] rounded-lg overflow-hidden border transition-all cursor-grab active:cursor-grabbing ${
                          dragPayload?.source === 'gallery' && dragPayload.url === cand.url
                            ? 'opacity-45 border-[#111111] scale-[0.97]'
                            : isSelectedInActive
                              ? 'border-[#111111] ring-2 ring-[#111111]/20'
                              : 'border-[#E5E3DD] hover:border-[#111111]/60'
                        }`}
                      >
                        <SmartCardPhoto
                          src={cand.url}
                          alt={cand.label}
                          bg="#EFECE6"
                          isLandscapeHint={isLand}
                          onDimensions={handleDimensions}
                          className="w-full h-full"
                        />
                        <span className="pointer-events-none absolute top-1 right-1 w-4 h-4 rounded bg-black/55 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <GripVertical className="w-2.5 h-2.5" />
                        </span>
                        {(isCover || backIdx !== -1) && (
                          <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-[#111111]/85 text-white text-[9px] font-medium leading-none">
                            {isCover && backIdx !== -1
                              ? `C · ${backIdx + 1}`
                              : isCover
                                ? 'Cover'
                                : `#${backIdx + 1}`}
                          </span>
                        )}
                        {isLand && (
                          <span className="absolute bottom-1 right-1 px-1 py-0.5 rounded bg-white/90 text-[#111111] text-[8.5px] font-semibold leading-none">
                            16:9
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Toggles */}
            <section className="space-y-2.5 pt-5 border-t border-[#EFECE6]">
              <div className="text-[11px] font-semibold tracking-wider uppercase text-[#75726B]">
                {tr('Misure & Contatti', 'Stats & Contacts')}
              </div>

              {(
                [
                  {
                    key: 'showUsUk' as const,
                    label: tr('Conversioni US / UK e pollici', 'US / UK & imperial conversions'),
                  },
                  {
                    key: 'showEyesHair' as const,
                    label: tr('Colore occhi e capelli', 'Eye and hair color'),
                  },
                  {
                    key: 'showInstagram' as const,
                    label: model.instagram
                      ? `${tr('Handle Instagram', 'Instagram handle')} (${normalizeInstagramHandle(model.instagram)})`
                      : tr('Handle Instagram (non presente)', 'Instagram handle (empty)'),
                  },
                  {
                    key: 'showContacts' as const,
                    label: tr('Sito web e contatti booking agenzia', 'Agency website & booking contacts'),
                  },
                ]
              ).map((item) => {
                const checked = options[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="switch"
                    aria-checked={checked}
                    onClick={() => setOptions((prev) => ({ ...prev, [item.key]: !prev[item.key] }))}
                    className="w-full flex items-center justify-between gap-3 py-1.5 text-left text-[12px] text-[#111111] hover:opacity-80 transition-opacity"
                  >
                    <span className="leading-snug">{item.label}</span>
                    <span
                      className={`w-8 h-4.5 rounded-full p-0.5 flex items-center transition-colors shrink-0 ${
                        checked ? 'bg-[#111111] justify-end' : 'bg-[#D6D3CB] justify-start'
                      }`}
                    >
                      <span className="w-3.5 h-3.5 rounded-full bg-white shadow-sm flex items-center justify-center">
                        {checked && <Check className="w-2.5 h-2.5 text-[#111111]" />}
                      </span>
                    </span>
                  </button>
                );
              })}
            </section>
          </div>
        </aside>

        {/* Right Live Preview Stage */}
        <main className="comp-card-stage flex-1 min-w-0 overflow-auto p-5 sm:p-8 lg:p-10 flex flex-col items-center justify-start lg:justify-center bg-[#EAE8E2]">
          <div className="comp-card-no-print mb-4 flex items-center gap-3 text-[11px] text-[#66635C]">
            <span>{tr('Anteprima live A5 Fronte & Retro', 'Live A5 Front & Back preview')}</span>
            <span aria-hidden="true">·</span>
            <span>{tr('Trascina e rilascia le foto per comporre o riordinare', 'Drag & drop photos to compose or reorder')}</span>
          </div>

          {/* Exact side-by-side A5 spread (2× 148.5mm × 210mm = A4 Landscape 297mm × 210mm) */}
          <div className="comp-card-print-root w-full max-w-[1040px] flex flex-col md:flex-row items-stretch justify-center gap-6 md:gap-7">
            {/* ==================== FRONT (COVER) ==================== */}
            <article
              draggable={Boolean(coverUrl)}
              onDragStart={(e) => coverUrl && beginDrag(e, { source: 'cover', url: coverUrl })}
              onDragEnd={endDrag}
              onDragOver={makeDragOverHandler('cover-preview')}
              onDragLeave={() => dropTarget === 'cover-preview' && setDropTarget(null)}
              onDrop={handleDropOnCover}
              onClick={() => setActiveSlot({ kind: 'cover' })}
              className={`comp-card-sheet relative flex-1 min-w-0 aspect-[148.5/210] overflow-hidden transition-shadow ${
                coverUrl ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
              } ${
                isClassic ? 'bg-[#FAF9F6]' : 'bg-[#0D0D0D]'
              } ${
                dropTarget === 'cover-preview'
                  ? 'shadow-[0_18px_45px_rgba(0,0,0,0.2)] ring-2 ring-dashed ring-[#111111]'
                  : activeSlot.kind === 'cover'
                    ? 'shadow-[0_18px_45px_rgba(0,0,0,0.16)] ring-2 ring-[#111111]/60'
                    : 'shadow-[0_14px_38px_rgba(0,0,0,0.12)]'
              }`}
              title={tr('Clicca o rilascia una foto per la Cover', 'Click or drop a photo for Cover')}
            >
              {dropTarget === 'cover-preview' && (
                <div className="comp-card-no-print pointer-events-none absolute inset-0 z-30 bg-[#111111]/35 backdrop-blur-[1px] flex items-center justify-center p-4">
                  <span className="px-4 py-2 rounded-lg bg-[#111111] text-white text-[12px] font-medium shadow-lg">
                    {tr('Rilascia per impostare come Cover', 'Drop to set as Cover')}
                  </span>
                </div>
              )}
              {isClassic ? (
                <div className="w-full h-full flex flex-col px-[10%] pt-[3.6%] pb-[5%]">
                  {/* Top Agency Logo / Wordmark */}
                  <div className="h-[5.5%] flex items-center justify-center border-b border-[#D8D4CB] pb-[1.5%] mb-[2.5%]">
                    {options.frontLogoVariant === 'negative' ? (
                      <div className="h-[88%] px-5 bg-[#111111] flex items-center justify-center">
                        <AgencyLogoOrWordmark
                          agency={agency}
                          variant="negative"
                          className="max-h-[76%] max-w-full"
                          textClassName="text-[11px] sm:text-[12.5px] font-medium text-white"
                        />
                      </div>
                    ) : (
                      <AgencyLogoOrWordmark
                        agency={agency}
                        variant={options.frontLogoVariant}
                        className="max-h-[75%] max-w-[55%]"
                        textClassName="text-[11px] sm:text-[12.5px] font-medium text-[#111111]"
                      />
                    )}
                  </div>

                  {/* Framed Portrait (~0.73 vertical ratio) */}
                  <div className="flex-1 min-h-0 border border-black/8 overflow-hidden bg-[#EFECE5]">
                    <SmartCardPhoto
                      src={coverUrl}
                      alt={model.name}
                      bg="#EFECE5"
                      onDimensions={handleDimensions}
                      className="w-full h-full"
                    />
                  </div>

                  {/* Model Name + Agency City / Division */}
                  <div className="pt-[4.5%] text-center shrink-0">
                    <h1
                      className="font-editorial font-medium text-[#111111] leading-[1.08] tracking-[0.04em]"
                      style={{
                        fontSize: 'clamp(1.35rem, 2.5vw, 2.15rem)',
                        textWrap: 'balance',
                      }}
                    >
                      {model.name}
                    </h1>
                    {frontCardKicker && (
                      <p className="mt-1.5 text-[9.5px] sm:text-[10px] font-medium tracking-[0.22em] uppercase text-[#6E6B63]">
                        {frontCardKicker}
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="relative w-full h-full">
                  <SmartCardPhoto
                    src={coverUrl}
                    alt={model.name}
                    bg="#161616"
                    forceCover
                    onDimensions={handleDimensions}
                    className="w-full h-full"
                  />

                  {/* Top scrim tailored to selected logo variant */}
                  {options.frontLogoVariant === 'negative' && (
                    <div className="pointer-events-none absolute inset-x-0 top-0 h-[22%] bg-gradient-to-b from-black/62 to-transparent" />
                  )}
                  {options.frontLogoVariant === 'standard' && (
                    <div className="pointer-events-none absolute inset-x-0 top-0 h-[18%] bg-gradient-to-b from-white/82 via-white/40 to-transparent" />
                  )}

                  {/* Bottom measured scrim */}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[38%] bg-gradient-to-t from-black/85 via-black/40 to-transparent" />

                  {/* Top Agency Mark */}
                  {options.frontLogoVariant !== 'none' && (
                    <div className="absolute inset-x-0 top-[5%] flex items-center justify-center px-[8%]">
                      <AgencyLogoOrWordmark
                        agency={agency}
                        variant={options.frontLogoVariant}
                        className="max-h-7 sm:max-h-8 max-w-[52%]"
                        textClassName={`text-[11px] sm:text-[12.5px] font-medium ${
                          options.frontLogoVariant === 'negative' ? 'text-white' : 'text-[#111111]'
                        }`}
                      />
                    </div>
                  )}

                  {/* Monumental White Model Name */}
                  <div className="absolute inset-x-0 bottom-[5.5%] px-[7.5%] text-center">
                    <h1
                      className="font-editorial font-medium text-white leading-[1.05] tracking-[0.04em]"
                      style={{
                        fontSize: 'clamp(1.55rem, 2.9vw, 2.55rem)',
                        textWrap: 'balance',
                      }}
                    >
                      {model.name}
                    </h1>
                    <div className="mx-auto mt-2.5 mb-2 w-12 h-px bg-white/55" />
                    {modernFrontKicker && (
                      <p className="text-[9px] sm:text-[9.5px] font-medium tracking-[0.22em] uppercase text-white/90">
                        {modernFrontKicker}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </article>

            {/* Hairline studio divider (hidden in print) */}
            <div className="comp-card-sheet-divider hidden md:block w-px bg-black/5 self-stretch" />

            {/* ==================== BACK (GRID + STATS + CONTACTS) ==================== */}
            <article
              className={`comp-card-sheet relative flex-1 min-w-0 aspect-[148.5/210] overflow-hidden flex flex-col shadow-[0_14px_38px_rgba(0,0,0,0.12)] ${
                isClassic ? 'bg-[#FAF9F6] text-[#111111]' : 'bg-white text-[#0A0A0A]'
              }`}
            >
              {/* Back Content Area */}
              <div className="flex-1 min-h-0 flex flex-col px-[6.5%] pt-[3.2%] pb-[1.6%]">
                {/* Header */}
                <div
                  className={`flex items-baseline justify-between gap-3 pb-[1.8%] mb-[2%] border-b ${
                    isClassic ? 'border-[#D8D4CB]' : 'border-[#111111]'
                  }`}
                >
                  <h2 className="font-editorial font-medium text-[15px] sm:text-[18px] tracking-[0.02em] leading-tight whitespace-normal break-words">
                    {model.name}
                  </h2>
                  <span
                    className={`text-[9px] sm:text-[9.5px] font-semibold tracking-[0.2em] uppercase shrink-0 ${
                      isClassic ? 'text-[#6E6B63]' : 'text-[#111111]'
                    }`}
                  >
                    {isClassic ? displayAgencyName : model.division}
                  </span>
                </div>

                {/* Orientation-Aware Photo Grid — centered vertical column for true 3:4 portrait shots */}
                <div
                  onDragOver={makeDragOverHandler('back-grid')}
                  onDragLeave={() => dropTarget === 'back-grid' && setDropTarget(null)}
                  onDrop={handleDropOnBackGrid}
                  className={`relative flex-1 min-h-0 w-[88.5%] mx-auto transition-shadow ${
                    dropTarget === 'back-grid' && backSlots.length > 0 && backUrls.length < 4
                      ? 'ring-2 ring-dashed ring-[#111111]/60 ring-offset-2'
                      : ''
                  }`}
                >
                  {backSlots.length === 0 ? (
                    <div
                      onClick={() => setActiveSlot({ kind: 'back', index: 0 })}
                      className={`w-full h-full border border-dashed flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors ${
                        dropTarget === 'back-grid'
                          ? 'border-[#111111] bg-[#111111]/5 text-[#111111]'
                          : 'border-[#CFCBC2] text-[#807C74]'
                      }`}
                    >
                      <ImageIcon className="w-7 h-7 opacity-50" />
                      <span className="text-[11px] text-center px-4">
                        {dropTarget === 'back-grid'
                          ? tr('Rilascia qui per aggiungere al Retro', 'Drop here to add to Back')
                          : tr('Trascina o seleziona 3–4 foto dalla galleria', 'Drag or select 3–4 photos from gallery')}
                      </span>
                    </div>
                  ) : (
                    backSlots.map((slot, idx) => {
                      const isSelected = activeSlot.kind === 'back' && activeSlot.index === idx;
                      const previewKey: DropTargetKey = `back-preview-${idx}`;
                      const isOver = dropTarget === previewKey;
                      const isBeingDragged =
                        dragPayload?.source === 'back' && dragPayload.index === idx;
                      return (
                        <button
                          key={`${slot.url}-${idx}`}
                          type="button"
                          draggable
                          onDragStart={(e) => {
                            e.stopPropagation();
                            beginDrag(e, { source: 'back', index: idx, url: slot.url });
                          }}
                          onDragEnd={endDrag}
                          onDragOver={makeDragOverHandler(previewKey)}
                          onDragLeave={() => dropTarget === previewKey && setDropTarget(null)}
                          onDrop={(e) => handleDropOnBackSlot(e, idx)}
                          onClick={() => setActiveSlot({ kind: 'back', index: idx })}
                          style={{
                            position: 'absolute',
                            left: `${slot.x * 100}%`,
                            top: `${slot.y * 100}%`,
                            width: `${slot.w * 100}%`,
                            height: `${slot.h * 100}%`,
                          }}
                          className={`group overflow-hidden transition-all cursor-grab active:cursor-grabbing ${
                            isBeingDragged
                              ? 'opacity-40 scale-[0.98]'
                              : isOver
                                ? 'ring-2 ring-[#111111] z-20'
                                : isSelected
                                  ? 'ring-2 ring-[#111111]/70 z-10'
                                  : ''
                          }`}
                          title={`${tr('Trascina per riordinare o sostituire Retro', 'Drag to reorder or replace Back')} #${idx + 1}`}
                        >
                          <SmartCardPhoto
                            src={slot.url}
                            alt={`${model.name} ${idx + 1}`}
                            bg={isClassic ? '#EFECE5' : '#F3F3F1'}
                            isLandscapeHint={slot.isLandscape}
                            onDimensions={handleDimensions}
                            className="w-full h-full"
                          />
                          {isOver && (
                            <span className="comp-card-no-print pointer-events-none absolute inset-0 bg-[#111111]/45 flex items-center justify-center p-2">
                              <span className="px-2.5 py-1 rounded bg-[#111111] text-white text-[10px] font-medium">
                                {dragPayload?.source === 'back' || dragPayload?.source === 'cover'
                                  ? tr('Scambia foto', 'Swap photo')
                                  : tr('Sostituisci qui', 'Replace here')}
                              </span>
                            </span>
                          )}
                        </button>
                      );
                    })
                  )}
                  {dropTarget === 'back-grid' && backSlots.length > 0 && backUrls.length < 4 && (
                    <div className="comp-card-no-print pointer-events-none absolute inset-x-0 bottom-2 flex justify-center z-30">
                      <span className="px-3 py-1.5 rounded-lg bg-[#111111] text-white text-[11px] font-medium shadow-md">
                        {tr('Rilascia per aggiungere al Retro', 'Drop to add to Back')} ({backUrls.length}/4)
                      </span>
                    </div>
                  )}
                </div>

                {/* Measurements Strip */}
                {measures.length > 0 && (
                  <div
                    className={`mt-[2.2%] pt-[2%] pb-[0.6%] border-t shrink-0 ${
                      isClassic ? 'border-[#D8D4CB]' : 'border-[#111111]'
                    }`}
                  >
                    <div
                      className="grid gap-y-1.5 gap-x-1.5 text-center"
                      style={{
                        gridTemplateColumns: `repeat(${
                          measures.length <= 4 ? measures.length : Math.ceil(measures.length / 2)
                        }, minmax(0, 1fr))`,
                      }}
                    >
                      {measures.map((m) => (
                        <div key={m.key} className="min-w-0">
                          <div
                            className={`text-[7.5px] sm:text-[8px] font-semibold tracking-[0.16em] uppercase leading-tight ${
                              isClassic ? 'text-[#7A766E]' : 'text-[#555555]'
                            }`}
                          >
                            {m.label}
                          </div>
                          <div
                            className={`mt-0.5 font-semibold text-[#111111] tabular-nums leading-tight whitespace-normal break-words ${
                              options.showUsUk
                                ? 'text-[8px] sm:text-[9px]'
                                : 'text-[9.5px] sm:text-[10.5px]'
                            }`}
                          >
                            {m.value}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Discreet Editorial Footer — contrast matched to backLogoVariant */}
              <footer
                className={`px-[6.5%] h-[10.4%] flex items-center justify-between gap-3 shrink-0 ${
                  backFooterDark
                    ? 'bg-[#0D0D0D] text-white'
                    : isClassic
                      ? 'border-t border-[#D8D4CB] bg-[#FAF9F6] text-[#111111]'
                      : 'border-t border-[#111111] bg-white text-[#111111]'
                }`}
              >
                <div className="shrink-0 max-w-[34%] flex items-center">
                  <AgencyLogoOrWordmark
                    agency={agency}
                    variant={options.backLogoVariant}
                    className="max-h-5 sm:max-h-6 max-w-full"
                    textClassName={`text-[10px] sm:text-[11.5px] font-medium ${
                      backFooterDark ? 'text-white' : 'text-[#111111]'
                    }`}
                  />
                </div>
                <div className="min-w-0 flex-1 text-right leading-[1.35] space-y-0.5">
                  {contactDirectLine && (
                    <p
                      className={`text-[7.5px] sm:text-[8px] ${
                        backFooterDark ? 'text-white/75' : 'text-[#6E6B63]'
                      }`}
                    >
                      {contactDirectLine}
                    </p>
                  )}
                  {websiteLine && (
                    <p
                      className={`text-[7.5px] sm:text-[8px] break-all ${
                        backFooterDark ? 'text-white/80' : 'text-[#6E6B63]'
                      }`}
                    >
                      {websiteLine}
                    </p>
                  )}
                  {igHandle && (
                    <p
                      className={`text-[8px] sm:text-[8.5px] font-semibold ${
                        backFooterDark ? 'text-white' : 'text-[#111111]'
                      }`}
                    >
                      Instagram {igHandle}
                    </p>
                  )}
                </div>
              </footer>
            </article>
          </div>
        </main>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}

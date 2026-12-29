import { useEffect, useMemo, useState } from 'react';
import { Star, Plus, Copy, Check, Lock, Globe, Play, Camera, X, ChevronLeft, ChevronRight, Maximize2 } from 'lucide-react';
import { makeMedia, type MediaItem, type Book } from '../../lib/modelDetail';
import type { Model } from '../../lib/types';
import {
  getLandscapeAspectClass,
  recordImageDimensions,
  useImageOrientation,
} from '../../lib/imageOrientation';
import {
  DEFAULT_POLAS_CATEGORY,
  getPolaroidCategory,
  isDefaultPolasCategory,
  usePolasCategories,
} from '../../lib/polasCategories';

interface Props {
  model: Model;
  onToast: (msg: string) => void;
  onUpdateModel?: (next: Model) => void;
}

function MediaGalleryTile({
  item,
  rating,
  onSetRating,
  onSetProfile,
  onOpenLightbox,
  polasCategory,
  polasCategories,
  onChangePolasCategory,
}: {
  item: MediaItem;
  rating: number;
  onSetRating: (r: number) => void;
  onSetProfile: () => void;
  onOpenLightbox: () => void;
  polasCategory?: string;
  polasCategories?: string[];
  onChangePolasCategory?: (nextCat: string) => void;
}) {
  const { dims, isLandscape: imgLandscape, onLoad } = useImageOrientation(
    item.kind === 'photo' ? item.url : null,
  );
  const [videoLandscape, setVideoLandscape] = useState(false);
  const [videoAspect, setVideoAspect] = useState<string>('aspect-[3/4]');

  const isLandscape = item.kind === 'video' ? videoLandscape : imgLandscape;
  const aspectClass = item.kind === 'video' ? videoAspect : getLandscapeAspectClass(dims);

  return (
    <div
      className={`group relative rounded-lg overflow-hidden border border-[#E5E5E5] bg-neutral-100 ${
        isLandscape ? 'col-span-2' : 'col-span-1'
      }`}
    >
      <button
        type="button"
        onClick={onOpenLightbox}
        aria-label={item.kind === 'video' ? 'Apri video a schermo intero' : 'Ingrandisci foto'}
        className={`relative block w-full ${aspectClass} overflow-hidden text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111]`}
      >
        {item.kind === 'video' ? (
          <>
            <video
              src={item.url}
              className={`w-full h-full ${isLandscape ? 'object-contain bg-black' : 'object-cover'}`}
              muted
              onLoadedMetadata={(e) => {
                const v = e.currentTarget;
                const d = recordImageDimensions(item.url, v.videoWidth, v.videoHeight);
                if (d?.isLandscape) {
                  setVideoLandscape(true);
                  setVideoAspect(getLandscapeAspectClass(d));
                }
              }}
            />
            <span className="absolute inset-0 flex items-center justify-center bg-black/15">
              <Play className="w-7 h-7 text-white drop-shadow" />
            </span>
          </>
        ) : (
          <img
            src={item.url}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            onLoad={onLoad}
            className={`w-full h-full ${isLandscape ? 'object-contain bg-neutral-100' : 'object-cover'} transition-transform duration-300 group-hover:scale-[1.02]`}
          />
        )}
        <span className="absolute top-2 right-2 w-7 h-7 rounded-md bg-black/55 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity backdrop-blur-sm">
          <Maximize2 className="w-3.5 h-3.5" />
        </span>
      </button>

      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-2 pointer-events-none">
        <div className="flex items-center gap-0.5 pointer-events-auto">
          {[1, 2, 3, 4, 5].map((r) => (
            <button
              key={r}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSetRating(r);
              }}
              aria-label={`${r} stelle`}
            >
              <Star className={`w-3 h-3 ${r <= rating ? 'fill-amber-400 text-amber-400' : 'text-white/60'}`} />
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1 mt-1 pointer-events-auto">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSetProfile();
            }}
            className="text-[9.5px] font-semibold text-white bg-white/20 rounded px-1.5 py-0.5 hover:bg-white/30 transition-colors"
          >
            Set profilo
          </button>
          {item.shotDate && (
            <span className="text-[9px] text-white/75 ml-auto">
              {new Date(item.shotDate).toLocaleDateString('it-IT')}
            </span>
          )}
        </div>
      </div>

      {item.section === 'digitals' && polasCategory && (
        <div className="px-1.5 py-1 bg-white border-t border-[#ECECE8]">
          {polasCategories && onChangePolasCategory ? (
            <select
              value={polasCategory}
              onChange={(e) => onChangePolasCategory(e.target.value)}
              onClick={(e) => e.stopPropagation()}
              aria-label="Cambia sottocategoria Polas"
              className="w-full px-1.5 py-0.5 rounded border border-[#E5E5E5] bg-[#FAFAF9] text-[10px] font-medium text-[#111111] outline-none focus:border-[#111111]"
            >
              {polasCategories.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          ) : (
            <p className="text-[10px] font-medium text-[#525252] whitespace-normal break-words leading-snug px-1">{polasCategory}</p>
          )}
        </div>
      )}
    </div>
  );
}

function BookBuilderTile({
  item,
  orderNumber,
  onToggle,
}: {
  item: MediaItem;
  orderNumber: number | null;
  onToggle: () => void;
}) {
  const { dims, isLandscape, onLoad } = useImageOrientation(item.url);
  const inBook = orderNumber !== null;
  const aspectClass = getLandscapeAspectClass(dims);

  return (
    <button
      type="button"
      onClick={onToggle}
      className={`relative rounded-lg overflow-hidden border-2 bg-neutral-100 transition-colors ${
        isLandscape ? 'col-span-2' : 'col-span-1'
      } ${inBook ? 'border-[#111111]' : 'border-transparent hover:border-[#D4D4D4]'}`}
    >
      <img
        src={item.url}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        onLoad={onLoad}
        className={`w-full ${aspectClass} ${isLandscape ? 'object-contain bg-neutral-100' : 'object-cover'}`}
      />
      {inBook && (
        <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[#111111] text-white text-[9px] font-bold flex items-center justify-center">
          {orderNumber}
        </span>
      )}
    </button>
  );
}

function BookOrderThumb({
  item,
  canMoveLeft,
  canMoveRight,
  onMoveLeft,
  onMoveRight,
}: {
  item: MediaItem;
  canMoveLeft: boolean;
  canMoveRight: boolean;
  onMoveLeft: () => void;
  onMoveRight: () => void;
}) {
  const { isLandscape, onLoad } = useImageOrientation(item.url);
  return (
    <div className="relative">
      <img
        src={item.url}
        alt=""
        referrerPolicy="no-referrer"
        onLoad={onLoad}
        className={`${
          isLandscape ? 'w-24 h-[75px] object-contain bg-neutral-100' : 'w-14 h-[75px] object-cover'
        } rounded-md border border-[#E5E5E5]`}
      />
      <div className="absolute -top-1.5 -right-1.5 flex gap-0.5">
        <button
          type="button"
          onClick={onMoveLeft}
          disabled={!canMoveLeft}
          className="w-4 h-4 rounded-full bg-[#111111] text-white text-[8px] flex items-center justify-center disabled:opacity-30"
          aria-label="Sposta avanti"
        >←</button>
        <button
          type="button"
          onClick={onMoveRight}
          disabled={!canMoveRight}
          className="w-4 h-4 rounded-full bg-[#111111] text-white text-[8px] flex items-center justify-center disabled:opacity-30"
          aria-label="Sposta indietro"
        >→</button>
      </div>
    </div>
  );
}

export default function MediaTab({ model, onToast, onUpdateModel }: Props) {
  const media = useMemo(() => makeMedia(model), [model]);
  const [section, setSection] = useState<'portfolio' | 'digitals'>('portfolio');
  const [kind, setKind] = useState<'all' | 'photo' | 'video'>('all');
  const [author, setAuthor] = useState<'all' | string>('all');
  const {
    categories: polasCategories,
    addCategory: addPolasCategory,
    removeCategory: removePolasCategory,
  } = usePolasCategories();
  const [polasFilter, setPolasFilter] = useState<string>('ALL');
  const [addingPolasCat, setAddingPolasCat] = useState(false);
  const [newPolasCatName, setNewPolasCatName] = useState('');
  const [ratings, setRatings] = useState<Record<string, number>>(
    Object.fromEntries(media.map((m) => [m.id, m.rating])),
  );
  const [books, setBooks] = useState<Book[]>([]);
  const [builderBook, setBuilderBook] = useState<Book | null>(null);
  const [copiedBook, setCopiedBook] = useState<string | null>(null);
  const [newBookOpen, setNewBookOpen] = useState(false);
  const [newBookName, setNewBookName] = useState('');
  const [newBookPublic, setNewBookPublic] = useState(true);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const digitalsItems = useMemo(() => media.filter((m) => m.section === 'digitals'), [media]);
  const polasCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of digitalsItems) {
      const cat = getPolaroidCategory(model, item.url);
      counts[cat] = (counts[cat] ?? 0) + 1;
    }
    return counts;
  }, [digitalsItems, model]);

  const authors = Array.from(new Set(media.map((m) => m.uploadedBy).filter(Boolean)));
  const filtered = media
    .filter((m) => m.section === section)
    .filter((m) => (kind === 'all' ? true : m.kind === kind))
    .filter((m) => (author === 'all' ? true : m.uploadedBy === author))
    .filter((m) =>
      section !== 'digitals' || polasFilter === 'ALL'
        ? true
        : getPolaroidCategory(model, m.url).toLowerCase() === polasFilter.toLowerCase(),
    );

  const handleChangePolasCategory = (url: string, nextCat: string) => {
    if (!onUpdateModel) return;
    onUpdateModel({
      ...model,
      polaroidCategories: {
        ...(model.polaroidCategories ?? {}),
        [url]: nextCat || DEFAULT_POLAS_CATEGORY,
      },
      lastUpdated: new Date().toISOString().slice(0, 10),
    });
    onToast(`Polaroid spostata in "${nextCat}"`);
  };

  const handleCreatePolasCat = () => {
    const res = addPolasCategory(newPolasCatName);
    if (!res.name) return;
    setPolasFilter(res.name);
    setNewPolasCatName('');
    setAddingPolasCat(false);
    onToast(
      res.added
        ? `Sottocategoria "${res.name}" creata`
        : `Sottocategoria "${res.name}" già presente`,
    );
  };

  const handleRemoveCustomPolasCat = (cat: string) => {
    removePolasCategory(cat);
    if (onUpdateModel && model.polaroidCategories) {
      const nextCats = { ...model.polaroidCategories };
      let changed = false;
      for (const [k, v] of Object.entries(nextCats)) {
        if (v.toLowerCase() === cat.toLowerCase()) {
          nextCats[k] = DEFAULT_POLAS_CATEGORY;
          changed = true;
        }
      }
      if (changed) {
        onUpdateModel({
          ...model,
          polaroidCategories: nextCats,
          lastUpdated: new Date().toISOString().slice(0, 10),
        });
      }
    }
    if (polasFilter.toLowerCase() === cat.toLowerCase()) setPolasFilter('ALL');
    onToast(`Sottocategoria "${cat}" rimossa`);
  };

  useEffect(() => {
    if (lightboxIdx === null) return;
    if (filtered.length === 0) {
      setLightboxIdx(null);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null);
      else if (e.key === 'ArrowRight') {
        setLightboxIdx((i) => (i === null ? null : (i + 1) % filtered.length));
      } else if (e.key === 'ArrowLeft') {
        setLightboxIdx((i) => (i === null ? null : (i - 1 + filtered.length) % filtered.length));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxIdx, filtered.length]);

  const setRating = (id: string, r: number) => {
    setRatings((prev) => ({ ...prev, [id]: r }));
    onToast('Rating aggiornato');
  };

  const setProfilePhoto = (m: MediaItem) => onToast(`Foto profilo aggiornata con il media selezionato (${m.kind === 'video' ? 'frame video' : 'foto'})`);

  const createBook = () => {
    if (!newBookName.trim()) return;
    const b: Book = { id: `b${Date.now()}`, name: newBookName.trim(), isPublic: newBookPublic, photoIds: [] };
    setBooks((prev) => [...prev, b]);
    setBuilderBook(b);
    setNewBookOpen(false);
    setNewBookName('');
    onToast(`Book "${b.name}" creato`);
  };

  const toggleInBook = (book: Book, photoId: string) => {
    const updated = {
      ...book,
      photoIds: book.photoIds.includes(photoId)
        ? book.photoIds.filter((x) => x !== photoId)
        : [...book.photoIds, photoId],
    };
    setBooks((prev) => prev.map((b) => (b.id === book.id ? updated : b)));
    setBuilderBook(updated);
  };

  const moveInBook = (book: Book, photoId: string, dir: -1 | 1) => {
    const idx = book.photoIds.indexOf(photoId);
    const next = idx + dir;
    if (idx < 0 || next < 0 || next >= book.photoIds.length) return;
    const ids = [...book.photoIds];
    [ids[idx], ids[next]] = [ids[next], ids[idx]];
    const updated = { ...book, photoIds: ids };
    setBooks((prev) => prev.map((b) => (b.id === book.id ? updated : b)));
    setBuilderBook(updated);
  };

  const copyBookLink = (b: Book) => {
    navigator.clipboard?.writeText(`${window.location.origin}/book/${b.id}`).catch(() => {});
    setCopiedBook(b.id);
    setTimeout(() => setCopiedBook(null), 2000);
  };

  const activeLightboxItem = lightboxIdx !== null ? filtered[lightboxIdx] : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-lg border border-[#E5E5E5] overflow-hidden">
          {(['portfolio', 'digitals'] as const).map((s) => (
            <button
              key={s}
              onClick={() => setSection(s)}
              className={`px-3 py-1.5 text-[12px] font-medium transition-colors ${
                section === s ? 'bg-[#111111] text-white' : 'text-[#6B6B6B] hover:bg-[#F8F8F7]'
              }`}
            >
              {s === 'portfolio' ? 'Portfolio' : 'Digitals / Polaroid'}
            </button>
          ))}
        </div>
        <div className="flex rounded-lg border border-[#E5E5E5] overflow-hidden">
          {(['all', 'photo', 'video'] as const).map((k) => (
            <button
              key={k}
              onClick={() => setKind(k)}
              className={`px-2.5 py-1.5 text-[11.5px] font-medium transition-colors ${
                kind === k ? 'bg-[#F8F8F7] text-[#111111]' : 'text-[#8A8A8A] hover:text-[#111111]'
              }`}
            >
              {k === 'all' ? 'Tutti' : k === 'photo' ? 'Foto' : 'Video'}
            </button>
          ))}
        </div>
        {authors.length > 0 && (
          <select
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            className="px-2.5 py-1.5 text-[11.5px] bg-white border border-[#E5E5E5] rounded-lg outline-none text-[#111111]"
          >
            <option value="all">Tutti gli autori</option>
            {authors.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        )}
      </div>

      {section === 'digitals' && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#6B6B6B] mr-1">
              <Camera className="w-3.5 h-3.5" /> Polas:
            </span>
            <button
              type="button"
              onClick={() => setPolasFilter('ALL')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                polasFilter === 'ALL'
                  ? 'bg-[#111111] text-white border-[#111111]'
                  : 'bg-[#F8F8F7] text-[#525252] border-[#E5E5E5] hover:border-[#111111]'
              }`}
            >
              Tutte ({digitalsItems.length})
            </button>
            {polasCategories.map((cat) => {
              const active = polasFilter.toLowerCase() === cat.toLowerCase();
              const count = polasCounts[cat] ?? 0;
              const isCustom = !isDefaultPolasCategory(cat);
              return (
                <span key={cat} className="inline-flex items-center">
                  <button
                    type="button"
                    onClick={() => setPolasFilter(cat)}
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
                      onClick={() => handleRemoveCustomPolasCat(cat)}
                      title={`Rimuovi ${cat}`}
                      className={`px-1.5 py-1 rounded-r-md border border-l-0 transition-colors ${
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
                      handleCreatePolasCat();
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
                  onClick={handleCreatePolasCat}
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
                  className="p-1 text-[#8A8A8A] hover:text-[#111111]"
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

      <div className="grid grid-cols-2 sm:grid-cols-4 grid-flow-dense items-start gap-2.5">
        {filtered.map((m, idx) => (
          <MediaGalleryTile
            key={m.id}
            item={m}
            rating={ratings[m.id] ?? 0}
            onSetRating={(r) => setRating(m.id, r)}
            onSetProfile={() => setProfilePhoto(m)}
            onOpenLightbox={() => setLightboxIdx(idx)}
            polasCategory={m.section === 'digitals' ? getPolaroidCategory(model, m.url) : undefined}
            polasCategories={m.section === 'digitals' && onUpdateModel ? polasCategories : undefined}
            onChangePolasCategory={
              m.section === 'digitals' && onUpdateModel
                ? (nextCat) => handleChangePolasCategory(m.url, nextCat)
                : undefined
            }
          />
        ))}
        {filtered.length === 0 && (
          <p className="col-span-full text-[12.5px] text-[#8A8A8A] py-6 text-center">
            {section === 'digitals' && polasFilter !== 'ALL'
              ? `Nessuna polaroid in "${polasFilter}".`
              : 'Nessun media con questi filtri.'}
          </p>
        )}
      </div>

      <div className="rounded-xl border border-[#E5E5E5] bg-white p-4">
        <div className="flex items-center justify-between mb-3">
          <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8A8A]">Book Builder</h4>
          <button
            onClick={() => setNewBookOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111111] text-white text-[11.5px] font-semibold hover:bg-[#2A2A2A] transition-colors"
          >
            <Plus className="w-3.5 h-3.5" /> Crea Nuovo Book
          </button>
        </div>

        <div className="flex flex-wrap gap-2 mb-4">
          {books.map((b) => (
            <div
              key={b.id}
              className={`flex items-center gap-2 pl-3 pr-1.5 py-1.5 rounded-lg border text-[12px] transition-colors ${
                builderBook?.id === b.id ? 'border-[#111111] bg-[#F8F8F7]' : 'border-[#E5E5E5] hover:border-[#B0B0B0]'
              }`}
            >
              <button onClick={() => setBuilderBook(builderBook?.id === b.id ? null : b)} className="flex items-center gap-1.5 font-medium text-[#111111]">
                {b.isPublic ? <Globe className="w-3 h-3 text-emerald-600" /> : <Lock className="w-3 h-3 text-[#8A8A8A]" />}
                {b.name}
                <span className="text-[10px] text-[#B0B0B0]">({b.photoIds.length})</span>
              </button>
              <button
                onClick={() => copyBookLink(b)}
                className="p-1 rounded hover:bg-[#EDEDEB] transition-colors"
                aria-label="Copia link book"
              >
                {copiedBook === b.id ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3 text-[#6B6B6B]" />}
              </button>
            </div>
          ))}
        </div>

        {builderBook ? (
          <div>
            <p className="text-[11.5px] text-[#8A8A8A] mb-2.5">
              Seleziona le foto dalla libreria per comporle nel book. Le selected appaiono nell’anteprima qui sotto.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 grid-flow-dense items-start gap-2">
              {media.filter((m) => m.kind === 'photo').map((m) => {
                const orderIdx = builderBook.photoIds.indexOf(m.id);
                return (
                  <BookBuilderTile
                    key={m.id}
                    item={m}
                    orderNumber={orderIdx >= 0 ? orderIdx + 1 : null}
                    onToggle={() => toggleInBook(builderBook, m.id)}
                  />
                );
              })}
            </div>
            {builderBook.photoIds.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8A8A] mr-1">Ordine:</span>
                {builderBook.photoIds.map((pid, i) => {
                  const m = media.find((x) => x.id === pid);
                  if (!m) return null;
                  return (
                    <BookOrderThumb
                      key={pid}
                      item={m}
                      canMoveLeft={i > 0}
                      canMoveRight={i < builderBook.photoIds.length - 1}
                      onMoveLeft={() => moveInBook(builderBook, pid, -1)}
                      onMoveRight={() => moveInBook(builderBook, pid, 1)}
                    />
                  );
                })}
                <button
                  onClick={() => { setBooks((prev) => prev.map((b) => (b.id === builderBook.id ? builderBook : b))); onToast(`Link del book "${builderBook.name}" pronto per la condivisione`); copyBookLink(builderBook); }}
                  className="ml-2 px-3.5 py-2 rounded-lg bg-[#111111] text-white text-[11.5px] font-semibold hover:bg-[#2A2A2A] transition-colors"
                >
                  Genera link condivisibile
                </button>
              </div>
            )}
          </div>
        ) : (
          <p className="text-[12px] text-[#8A8A8A]">
            {books.length === 0
              ? 'Nessun book creato. Crea un nuovo book per selezionare foto e video.'
              : 'Seleziona un book per comporlo, oppure creane uno nuovo.'}
          </p>
        )}
      </div>

      {activeLightboxItem && lightboxIdx !== null && (
        <div
          className="fixed inset-0 z-[95] bg-black/95 flex items-center justify-center p-4 sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label={`Anteprima media ${model.name}`}
          onClick={() => setLightboxIdx(null)}
        >
          <div className="absolute top-4 left-4 right-4 flex items-center justify-between text-white/85 pointer-events-none">
            <span className="text-[12.5px] font-medium tabular-nums">
              {model.name} · {lightboxIdx + 1} / {filtered.length}
            </span>
            <button
              type="button"
              onClick={() => setLightboxIdx(null)}
              aria-label="Chiudi anteprima"
              className="pointer-events-auto w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {filtered.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxIdx((i) => (i === null ? null : (i - 1 + filtered.length) % filtered.length));
              }}
              aria-label="Media precedente"
              className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/10 hover:bg-white/25 text-white flex items-center justify-center transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}

          {activeLightboxItem.kind === 'video' ? (
            <video
              src={activeLightboxItem.url}
              controls
              autoPlay
              onClick={(e) => e.stopPropagation()}
              className="max-h-[85vh] max-w-[90vw] w-auto h-auto object-contain rounded-sm shadow-2xl bg-black"
            />
          ) : (
            <img
              src={activeLightboxItem.url}
              alt={`${model.name} — ${lightboxIdx + 1}`}
              referrerPolicy="no-referrer"
              onClick={(e) => e.stopPropagation()}
              className="max-h-[85vh] max-w-[90vw] w-auto h-auto object-contain rounded-sm shadow-2xl"
            />
          )}

          {filtered.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxIdx((i) => (i === null ? null : (i + 1) % filtered.length));
              }}
              aria-label="Media successivo"
              className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/10 hover:bg-white/25 text-white flex items-center justify-center transition-colors"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          )}
        </div>
      )}

      {newBookOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => setNewBookOpen(false)} />
          <div className="relative w-full max-w-xs bg-white rounded-2xl shadow-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[14px] font-semibold text-[#111111]">Nuovo Book</h3>
              <button onClick={() => setNewBookOpen(false)} className="p-1.5 hover:bg-[#F8F8F7] rounded-md" aria-label="Chiudi">
                <X className="w-4 h-4 text-[#6B6B6B]" />
              </button>
            </div>
            <input
              value={newBookName}
              onChange={(e) => setNewBookName(e.target.value)}
              placeholder='Es. "Commercial", "Runway", "My Book"'
              autoFocus
              className="w-full px-3 py-2 text-[13px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:border-[#E5E5E5] mb-3"
            />
            <div className="flex rounded-lg border border-[#E5E5E5] overflow-hidden mb-4">
              {([[true, 'Pubblico', <Globe key="g" className="w-3 h-3" />], [false, 'Privato', <Lock key="l" className="w-3 h-3" />]] as [boolean, string, React.ReactNode][]).map(([v, label, icon]) => (
                <button
                  key={label}
                  onClick={() => setNewBookPublic(v as boolean)}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-[12px] font-medium transition-colors ${
                    newBookPublic === v ? 'bg-[#111111] text-white' : 'text-[#6B6B6B] hover:bg-[#F8F8F7]'
                  }`}
                >
                  {icon} {label}
                </button>
              ))}
            </div>
            <button
              onClick={createBook}
              className="w-full py-2 bg-[#111111] text-white text-[12.5px] font-semibold rounded-lg hover:bg-[#2A2A2A] transition-colors"
            >
              Crea Book
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

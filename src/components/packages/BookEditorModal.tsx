import { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, RotateCcw, X } from 'lucide-react';
import type { Model } from '../../lib/types';
import { getLandscapeAspectClass, useImageOrientation } from '../../lib/imageOrientation';

interface Props {
  model: Model;
  selectedPhotos: string[];
  onSave: (photos: string[]) => void;
  onClose: () => void;
}

function SelectedBookTile({
  url,
  idx,
  total,
  onRemove,
  onMoveLeft,
  onMoveRight,
}: {
  url: string;
  idx: number;
  total: number;
  onRemove: () => void;
  onMoveLeft: () => void;
  onMoveRight: () => void;
}) {
  const { dims, isLandscape, onLoad } = useImageOrientation(url);
  const aspectClass = getLandscapeAspectClass(dims);

  return (
    <div
      className={`rounded-xl border border-[#111111] overflow-hidden bg-white ${
        isLandscape ? 'col-span-2' : 'col-span-1'
      }`}
    >
      <div className={`relative ${aspectClass} bg-neutral-100`}>
        <img
          src={url}
          alt=""
          referrerPolicy="no-referrer"
          onLoad={onLoad}
          className={`w-full h-full ${isLandscape ? 'object-contain bg-neutral-100' : 'object-cover'}`}
        />
        <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-[#111111] text-white text-[9.5px] font-bold">
          #{idx + 1}
        </span>
        <button
          onClick={onRemove}
          aria-label="Rimuovi scatto"
          className="absolute top-1.5 right-1.5 w-6 h-6 rounded-md bg-white/90 text-[#111111] flex items-center justify-center hover:bg-red-50 hover:text-red-600"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="flex items-center justify-between px-1.5 py-1 bg-[#FAFAF9] border-t border-[#E5E5E5]">
        <button
          onClick={onMoveLeft}
          disabled={idx === 0}
          className="p-1 rounded hover:bg-[#EFEFED] disabled:opacity-30"
          aria-label="Sposta prima"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={onMoveRight}
          disabled={idx === total - 1}
          className="p-1 rounded hover:bg-[#EFEFED] disabled:opacity-30"
          aria-label="Sposta dopo"
        >
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

function LibraryBookTile({
  url,
  active,
  onToggle,
}: {
  url: string;
  active: boolean;
  onToggle: () => void;
}) {
  const { dims, isLandscape, onLoad } = useImageOrientation(url);
  const aspectClass = getLandscapeAspectClass(dims);

  return (
    <button
      onClick={onToggle}
      className={`relative ${aspectClass} rounded-lg overflow-hidden border-2 bg-neutral-100 transition-all ${
        isLandscape ? 'col-span-2' : 'col-span-1'
      } ${active ? 'border-[#111111] opacity-100' : 'border-transparent opacity-60 hover:opacity-90'}`}
    >
      <img
        src={url}
        alt=""
        referrerPolicy="no-referrer"
        onLoad={onLoad}
        className={`w-full h-full ${isLandscape ? 'object-contain bg-neutral-100' : 'object-cover'}`}
      />
      {active && (
        <span className="absolute bottom-1.5 right-1.5 w-5 h-5 rounded-full bg-[#111111] text-white flex items-center justify-center">
          <Check className="w-3 h-3" />
        </span>
      )}
    </button>
  );
}

export default function BookEditorModal({ model, selectedPhotos, onSave, onClose }: Props) {
  const allPhotos = Array.from(new Set([model.cover, ...model.photos]));
  const [order, setOrder] = useState<string[]>(() =>
    selectedPhotos.length > 0 ? selectedPhotos.filter((p) => allPhotos.includes(p)) : [...allPhotos],
  );

  const togglePhoto = (url: string) => {
    setOrder((prev) =>
      prev.includes(url) ? prev.filter((u) => u !== url) : [...prev, url],
    );
  };

  const move = (idx: number, dir: -1 | 1) => {
    const next = idx + dir;
    if (next < 0 || next >= order.length) return;
    setOrder((prev) => {
      const copy = [...prev];
      [copy[idx], copy[next]] = [copy[next], copy[idx]];
      return copy;
    });
  };

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full max-w-3xl max-h-[88vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 h-14 border-b border-[#E5E5E5] shrink-0">
          <div>
            <h3 className="text-[14px] font-semibold text-[#111111]">Edit Book — {model.name}</h3>
            <p className="text-[11px] text-[#8A8A8A]">
              Seleziona e riordina gli scatti visibili in questo package (non modifica il portfolio originale).
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-[#F8F8F7] rounded-md" aria-label="Chiudi">
            <X className="w-4 h-4 text-[#6B6B6B]" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Ordered selection */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8A8A]">
                Sequenza selezionata ({order.length} scatti)
              </p>
              <button
                onClick={() => setOrder([...allPhotos])}
                className="flex items-center gap-1 text-[11px] text-[#6B6B6B] hover:text-[#111111]"
              >
                <RotateCcw className="w-3 h-3" /> Includi tutti
              </button>
            </div>

            {order.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#D4D4D4] p-6 text-center text-[12px] text-[#8A8A8A]">
                Seleziona almeno uno scatto dalla libreria sottostante.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 grid-flow-dense items-start gap-3">
                {order.map((url, idx) => (
                  <SelectedBookTile
                    key={url}
                    url={url}
                    idx={idx}
                    total={order.length}
                    onRemove={() => togglePhoto(url)}
                    onMoveLeft={() => move(idx, -1)}
                    onMoveRight={() => move(idx, 1)}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Full library */}
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8A8A] mb-2.5">
              Libreria Portfolio originale
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-5 grid-flow-dense items-start gap-2.5">
              {allPhotos.map((url) => (
                <LibraryBookTile
                  key={url}
                  url={url}
                  active={order.includes(url)}
                  onToggle={() => togglePhoto(url)}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-[#E5E5E5] flex justify-end gap-2 shrink-0">
          <button onClick={onClose} className="px-4 py-2 text-[12.5px] text-[#6B6B6B] hover:text-[#111111]">
            Annulla
          </button>
          <button
            onClick={() => {
              onSave(order.length ? order : allPhotos.slice(0, 3));
              onClose();
            }}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111111] text-white text-[12.5px] font-semibold hover:bg-[#2A2A2A]"
          >
            <Check className="w-3.5 h-3.5" /> Salva curatela book
          </button>
        </div>
      </div>
    </div>
  );
}

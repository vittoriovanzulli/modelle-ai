import { useState } from 'react';
import { Bookmark, FileDown, Plus, PlusCircle, Sparkles, X } from 'lucide-react';
import type { ModelSet } from '../lib/types';

interface Props {
  count: number;
  sets: ModelSet[];
  onCreatePackage: () => void;
  onAddToSet: (setId: string) => void;
  onCreateSetAndAdd: (name: string) => void;
  onAddOption: () => void;
  onExportPdf: () => void;
  onClear: () => void;
}

export default function SelectionBar({
  count,
  sets,
  onCreatePackage,
  onAddToSet,
  onCreateSetAndAdd,
  onAddOption,
  onExportPdf,
  onClear,
}: Props) {
  const [listMenuOpen, setListMenuOpen] = useState(false);
  const [newSetName, setNewSetName] = useState('');

  if (count === 0) return null;

  const submitNewSet = () => {
    const trimmed = newSetName.trim();
    if (!trimmed) return;
    onCreateSetAndAdd(trimmed);
    setNewSetName('');
    setListMenuOpen(false);
  };

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex flex-wrap items-center justify-center gap-2 px-4 py-2.5 bg-[#111111] text-white rounded-xl shadow-2xl max-w-[calc(100vw-2rem)]">
      <span className="text-[12px] font-medium text-white/80 mr-1 whitespace-nowrap">
        {count} selezionat{count === 1 ? 'a' : 'e'}
      </span>
      <button
        onClick={onCreatePackage}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-[#111111] text-[12px] font-semibold hover:bg-[#E5E5E5] transition-colors whitespace-nowrap"
      >
        <Sparkles className="w-3.5 h-3.5" /> Crea Smart Package
      </button>

      <div className="relative">
        <button
          onClick={() => setListMenuOpen((v) => !v)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/20 text-[12px] font-medium hover:bg-white/10 transition-colors whitespace-nowrap"
        >
          <Bookmark className="w-3.5 h-3.5" /> Aggiungi a Lista
        </button>

        {listMenuOpen && (
          <div className="absolute bottom-full mb-2 left-0 w-56 rounded-xl bg-white text-[#111111] border border-[#E5E5E5] shadow-2xl p-2 z-50">
            <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A]">
              Scegli un Set
            </p>
            <div className="max-h-40 overflow-y-auto space-y-0.5 mb-1.5">
              {sets.map((s) => (
                <button
                  key={s.id}
                  onClick={() => {
                    onAddToSet(s.id);
                    setListMenuOpen(false);
                  }}
                  className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg text-[12px] hover:bg-[#F8F8F7] transition-colors text-left"
                >
                  <span className="whitespace-normal break-words leading-snug">{s.name}</span>
                  <span className="text-[10px] text-[#8A8A8A] ml-2">{s.modelIds.length}</span>
                </button>
              ))}
            </div>
            <div className="pt-1.5 border-t border-[#E5E5E5] flex items-center gap-1">
              <input
                value={newSetName}
                onChange={(e) => setNewSetName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') submitNewSet();
                }}
                placeholder="Nuovo set..."
                className="flex-1 min-w-0 px-2 py-1 text-[11.5px] bg-[#F8F8F7] rounded-md outline-none border border-transparent focus:border-[#D4D4D4]"
              />
              <button
                onClick={submitNewSet}
                aria-label="Crea set e aggiungi"
                className="p-1.5 rounded-md bg-[#111111] text-white hover:bg-[#2A2A2A] transition-colors"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>
        )}
      </div>

      <button
        onClick={onAddOption}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/20 text-[12px] font-medium hover:bg-white/10 transition-colors whitespace-nowrap"
      >
        <PlusCircle className="w-3.5 h-3.5" /> Aggiungi Opzione
      </button>
      <button
        onClick={onExportPdf}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/20 text-[12px] font-medium hover:bg-white/10 transition-colors whitespace-nowrap"
      >
        <FileDown className="w-3.5 h-3.5" /> Esporta Composit
      </button>
      <button
        onClick={() => {
          setListMenuOpen(false);
          onClear();
        }}
        aria-label="Deseleziona tutte"
        className="p-1.5 rounded-lg hover:bg-white/10 transition-colors ml-1"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

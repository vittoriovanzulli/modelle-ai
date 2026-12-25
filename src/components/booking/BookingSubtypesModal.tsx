import { useState } from 'react';
import { Plus, Trash2, X, Check } from 'lucide-react';
import type { BookingSubtype } from '../../lib/bookingTypes';

interface Props {
  subtypes: BookingSubtype[];
  onSave: (next: BookingSubtype[]) => void;
  onClose: () => void;
}

const COLOR_PRESETS = ['#111111', '#0F172A', '#2563EB', '#059669', '#D97706', '#EA580C', '#7C3AED', '#BE123C'];

export default function BookingSubtypesModal({ subtypes, onSave, onClose }: Props) {
  const [draft, setDraft] = useState<BookingSubtype[]>(() => subtypes.map((s) => ({ ...s })));
  const [newName, setNewName] = useState('');

  const update = (id: string, patch: Partial<BookingSubtype>) => {
    setDraft((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const addSubtype = () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    setDraft((prev) => [
      ...prev,
      { id: `st-${Date.now()}`, name: trimmed, optionColor: '#D97706', jobColor: '#111111' },
    ]);
    setNewName('');
  };

  const remove = (id: string) => {
    if (draft.length <= 1) return;
    setDraft((prev) => prev.filter((s) => s.id !== id));
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative w-full max-w-xl bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="flex items-center justify-between px-6 h-14 border-b border-[#E5E5E5] shrink-0">
          <div>
            <h3 className="text-[14px] font-semibold text-[#111111]">Event Subtypes & Color Codes</h3>
            <p className="text-[11px] text-[#8A8A8A]">Personalizza sottotipi e colori per Option e Job nel calendario.</p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-[#F8F8F7] rounded-md" aria-label="Chiudi">
            <X className="w-4 h-4 text-[#6B6B6B]" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-2.5">
          <div className="grid grid-cols-[1fr_110px_110px_32px] gap-2 px-2 text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A]">
            <span>Sottotipo</span>
            <span>Colore Option</span>
            <span>Colore Job</span>
            <span />
          </div>

          {draft.map((s) => (
            <div
              key={s.id}
              className="grid grid-cols-[1fr_110px_110px_32px] gap-2 items-center p-2 rounded-xl border border-[#E5E5E5] bg-[#FAFAF9]"
            >
              <input
                value={s.name}
                onChange={(e) => update(s.id, { name: e.target.value })}
                className="px-2.5 py-1.5 text-[12.5px] font-medium text-[#111111] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
              />
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  value={s.optionColor}
                  onChange={(e) => update(s.id, { optionColor: e.target.value })}
                  className="w-7 h-7 rounded cursor-pointer border border-[#E5E5E5] bg-white"
                  aria-label={`Colore Option ${s.name}`}
                />
                <div className="flex flex-wrap gap-0.5">
                  {COLOR_PRESETS.slice(2, 6).map((c) => (
                    <button
                      key={c}
                      onClick={() => update(s.id, { optionColor: c })}
                      className={`w-3 h-3 rounded-full border ${s.optionColor === c ? 'border-[#111111] scale-110' : 'border-transparent'}`}
                      style={{ backgroundColor: c }}
                      aria-label={c}
                    />
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  value={s.jobColor}
                  onChange={(e) => update(s.id, { jobColor: e.target.value })}
                  className="w-7 h-7 rounded cursor-pointer border border-[#E5E5E5] bg-white"
                  aria-label={`Colore Job ${s.name}`}
                />
                <div className="flex flex-wrap gap-0.5">
                  {COLOR_PRESETS.slice(0, 4).map((c) => (
                    <button
                      key={c}
                      onClick={() => update(s.id, { jobColor: c })}
                      className={`w-3 h-3 rounded-full border ${s.jobColor === c ? 'border-[#111111] scale-110' : 'border-transparent'}`}
                      style={{ backgroundColor: c }}
                      aria-label={c}
                    />
                  ))}
                </div>
              </div>
              <button
                onClick={() => remove(s.id)}
                disabled={draft.length <= 1}
                className="p-1.5 text-[#B0B0B0] hover:text-red-600 disabled:opacity-30 transition-colors"
                aria-label={`Elimina ${s.name}`}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}

          <div className="flex gap-2 pt-2">
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') addSubtype();
              }}
              placeholder="Nuovo sottotipo (es. E-Commerce, Fitting)..."
              className="flex-1 px-3 py-2 text-[12.5px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none focus:bg-white focus:border-[#111111]"
            />
            <button
              onClick={addSubtype}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5E5E5] text-[12px] font-semibold text-[#111111] hover:bg-[#F8F8F7] transition-colors"
            >
              <Plus className="w-3.5 h-3.5" /> Aggiungi
            </button>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-[#E5E5E5] flex justify-end gap-2 shrink-0">
          <button onClick={onClose} className="px-4 py-2 text-[12.5px] text-[#6B6B6B] hover:text-[#111111]">
            Annulla
          </button>
          <button
            onClick={() => {
              onSave(draft);
              onClose();
            }}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111111] text-white text-[12.5px] font-semibold hover:bg-[#2A2A2A] transition-colors"
          >
            <Check className="w-3.5 h-3.5" /> Salva sottotipi
          </button>
        </div>
      </div>
    </div>
  );
}

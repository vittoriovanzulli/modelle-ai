import { useState } from 'react';
import { CalendarPlus, Sparkles, X } from 'lucide-react';
import type { Model } from '../lib/types';

interface Props {
  models: Model[];
  initialModelId?: string;
  initialModelNote?: string;
  initialClient: string;
  initialDate: string;
  onConfirm: (payload: {
    modelId: string;
    client: string;
    title: string;
    date: string;
    endDate: string;
    location: string;
    notes: string;
  }) => void;
  onClose: () => void;
}

export default function QuickOptionModal({
  models,
  initialModelId,
  initialModelNote,
  initialClient,
  initialDate,
  onConfirm,
  onClose,
}: Props) {
  const [modelId, setModelId] = useState(initialModelId || models[0]?.id || '');
  const [client, setClient] = useState(initialClient || 'Gap Multimedia');
  const [title, setTitle] = useState(`Opzione ${initialClient || 'Nuovo Cliente'}`);
  const [date, setDate] = useState(initialDate);
  const [endDate, setEndDate] = useState(initialDate);
  const [location, setLocation] = useState('Milano');
  const [notes, setNotes] = useState(
    initialModelNote ? `Richiesta AI per "${initialModelNote}".` : 'Creata tramite Global AI Command Bar.',
  );

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-[#E5E5E5] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E5E5E5] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-lg bg-[#111111] text-white flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8A8A8A]">
                AI Quick Booking
              </p>
              <h2 className="text-[16px] font-semibold text-[#111111] tracking-tight">
                Crea Opzione Precompilata
              </h2>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[#F8F8F7] text-[#6B6B6B]">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {initialModelNote && !initialModelId && (
            <div className="px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-[11.5px] text-amber-900">
              “{initialModelNote}” non è presente esattamente nel roster seed: seleziona la modella corrispondente qui sotto.
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-[#8A8A8A]">
              Modella
            </label>
            <select
              value={modelId}
              onChange={(e) => setModelId(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-[#F8F8F7] border border-[#E5E5E5] text-[13px] outline-none focus:bg-white focus:border-[#111111]"
            >
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.city} · {m.heightCm} cm)
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#8A8A8A]">
                Cliente
              </label>
              <input
                value={client}
                onChange={(e) => setClient(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#F8F8F7] border border-[#E5E5E5] text-[13px] outline-none focus:bg-white focus:border-[#111111]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#8A8A8A]">
                Location
              </label>
              <input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#F8F8F7] border border-[#E5E5E5] text-[13px] outline-none focus:bg-white focus:border-[#111111]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-[#8A8A8A]">
              Titolo Evento
            </label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#F8F8F7] border border-[#E5E5E5] text-[13px] outline-none focus:bg-white focus:border-[#111111]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#8A8A8A]">
                Data Inizio
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  if (endDate < e.target.value) setEndDate(e.target.value);
                }}
                className="w-full px-3 py-2 rounded-xl bg-[#F8F8F7] border border-[#E5E5E5] text-[13px] outline-none focus:bg-white focus:border-[#111111]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#8A8A8A]">
                Data Fine
              </label>
              <input
                type="date"
                value={endDate}
                min={date}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#F8F8F7] border border-[#E5E5E5] text-[13px] outline-none focus:bg-white focus:border-[#111111]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-[#8A8A8A]">
              Note
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              className="w-full px-3 py-2 rounded-xl bg-[#F8F8F7] border border-[#E5E5E5] text-[13px] outline-none focus:bg-white focus:border-[#111111] resize-none"
            />
          </div>
        </div>

        <div className="px-6 py-4 border-t border-[#E5E5E5] bg-[#FAFAF9] flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-[#E5E5E5] bg-white text-[12.5px] font-semibold text-[#6B6B6B] hover:text-[#111111]"
          >
            Annulla
          </button>
          <button
            onClick={() =>
              onConfirm({
                modelId,
                client: client.trim() || 'Nuovo Cliente',
                title: title.trim() || `Opzione ${client}`,
                date,
                endDate: endDate < date ? date : endDate,
                location: location.trim() || 'Milano',
                notes: notes.trim(),
              })
            }
            disabled={!modelId || !date}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#111111] text-white text-[12.5px] font-semibold hover:bg-[#2A2A2A] disabled:opacity-40"
          >
            <CalendarPlus className="w-4 h-4" /> Inserisci Opzione in Calendario
          </button>
        </div>
      </div>
    </div>
  );
}

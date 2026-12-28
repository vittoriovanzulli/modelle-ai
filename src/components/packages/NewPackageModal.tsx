import { useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import type { Model } from '../../lib/types';
import type { BookingProject } from '../../lib/bookingTypes';
import { DEFAULT_PACKAGE_ROLES } from '../../lib/packageTypes';
import { usePolasCategories } from '../../lib/polasCategories';

interface Props {
  models: Model[];
  selectedModelIds: string[];
  projects: BookingProject[];
  onClose: () => void;
  onCreate: (payload: {
    title: string;
    client: string;
    projectId?: string;
    expiresAt: string;
    role: string;
    note: string;
    modelIds: string[];
    selectedPolasCategories?: string[];
  }) => void;
}

export default function NewPackageModal({
  models,
  selectedModelIds,
  projects,
  onClose,
  onCreate,
}: Props) {
  const { categories: polasCategories } = usePolasCategories();
  const [title, setTitle] = useState(
    selectedModelIds.length ? `Selezione Casting (${selectedModelIds.length} Talenti)` : 'Nuova Selezione Casting',
  );
  const [client, setClient] = useState('');
  const [projectId, setProjectId] = useState<string>('');
  const [expiresAt, setExpiresAt] = useState('2027-01-15');
  const [role, setRole] = useState<string>('MODELS');
  const [note, setNote] = useState('');
  const [polasSelection, setPolasSelection] = useState<string[]>([]);

  const selectedModels = models.filter((m) => selectedModelIds.includes(m.id));

  const togglePolasCategory = (cat: string) => {
    setPolasSelection((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat],
    );
  };

  const submit = () => {
    const cleanClient =
      client.trim() ||
      projects.find((p) => p.id === projectId)?.client ||
      'Cliente';
    onCreate({
      title: title.trim() || `${cleanClient} — Package`,
      client: cleanClient,
      projectId: projectId || undefined,
      expiresAt,
      role,
      note,
      modelIds: selectedModelIds,
      selectedPolasCategories: polasSelection.length > 0 ? polasSelection : undefined,
    });
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/45" onClick={onClose} />
      <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 h-14 border-b border-[#E5E5E5]">
          <h3 className="text-[14px] font-semibold text-[#111111]">New Package</h3>
          <button onClick={onClose} className="p-1.5 hover:bg-[#F8F8F7] rounded-md" aria-label="Chiudi">
            <X className="w-4 h-4 text-[#6B6B6B]" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-3.5 max-h-[75vh] overflow-y-auto">
          <div>
            <label className="text-[11.5px] font-medium text-[#111111] block mb-1">Titolo Package</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 text-[13px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#E5E5E5]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11.5px] font-medium text-[#111111] block mb-1">Cliente</label>
              <input
                value={client}
                onChange={(e) => setClient(e.target.value)}
                placeholder="Es. Prada, Gucci…"
                className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#E5E5E5]"
              />
            </div>
            <div>
              <label className="text-[11.5px] font-medium text-[#111111] block mb-1">Scadenza link</label>
              <input
                type="date"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#E5E5E5]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11.5px] font-medium text-[#111111] block mb-1">Collega a Progetto</label>
              <select
                value={projectId}
                onChange={(e) => {
                  const id = e.target.value;
                  setProjectId(id);
                  const proj = projects.find((p) => p.id === id);
                  if (proj && !client) setClient(proj.client);
                }}
                className="w-full px-2.5 py-2 text-[12px] bg-[#F8F8F7] rounded-lg outline-none"
              >
                <option value="">Nessun progetto</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.client} — {p.title}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11.5px] font-medium text-[#111111] block mb-1">Sezione / Ruolo</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full px-2.5 py-2 text-[12px] bg-[#F8F8F7] rounded-lg outline-none"
              >
                {DEFAULT_PACKAGE_ROLES.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-[11.5px] font-medium text-[#111111] block mb-1">
              Sottocategorie Polas da includere
            </label>
            <p className="text-[10.5px] text-[#8A8A8A] mb-2">
              Lascia su “Tutte” oppure seleziona solo quelle richieste (es. Polas Mani).
            </p>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setPolasSelection([])}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                  polasSelection.length === 0
                    ? 'bg-[#111111] text-white border-[#111111]'
                    : 'bg-[#F8F8F7] text-[#525252] border-[#E5E5E5] hover:border-[#111111]'
                }`}
              >
                Tutte
              </button>
              {polasCategories.map((cat) => {
                const active = polasSelection.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => togglePolasCategory(cat)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                      active
                        ? 'bg-[#111111] text-white border-[#111111]'
                        : 'bg-white text-[#525252] border-[#E5E5E5] hover:border-[#111111]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="text-[11.5px] font-medium text-[#111111] block mb-1">Messaggio iniziale (opzionale)</label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Es. Disponibilità verificate su Milano, contattateci per opzioni…"
              className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none focus:bg-white focus:border-[#E5E5E5] resize-none"
            />
          </div>

          {selectedModels.length > 0 && (
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8A8A] mb-1.5">
                Talenti inclusi ({selectedModels.length})
              </p>
              <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                {selectedModels.map((m) => (
                  <span key={m.id} className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-[#F8F8F7] border border-[#E5E5E5] text-[11px]">
                    <img src={m.cover} alt="" className="w-4 h-4 rounded-full object-cover" />
                    {m.name}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-[#E5E5E5] flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 text-[12.5px] text-[#6B6B6B]">
            Annulla
          </button>
          <button
            onClick={submit}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111111] text-white text-[12.5px] font-semibold hover:bg-[#2A2A2A]"
          >
            <Sparkles className="w-3.5 h-3.5" /> Crea Package
          </button>
        </div>
      </div>
    </div>
  );
}

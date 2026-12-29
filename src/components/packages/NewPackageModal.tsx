import { useMemo, useState } from 'react';
import { CalendarDays, Check, Link2, Mail, Plus, Send, Sparkles, X } from 'lucide-react';
import type { Model } from '../../lib/types';
import {
  PROJECT_STATUS_SHORT_LABELS,
  getEffectiveProjectStatus,
  sortProjectsByActivePriority,
  type BookingEvent,
  type BookingProject,
} from '../../lib/bookingTypes';
import type { ClientBrand, ContactPerson } from '../../lib/contactsTypes';
import {
  DEFAULT_PACKAGE_ROLES,
  collectSuggestedProjectEmails,
  createTrackingToken,
  getProjectDateRangeFromEvents,
  type CuratedPackage,
  type PackageRecipient,
} from '../../lib/packageTypes';
import { usePolasCategories } from '../../lib/polasCategories';
import PackageShareReadyView from './PackageShareReadyView';

export interface NewPackageCreatePayload {
  title: string;
  client: string;
  projectId?: string;
  expiresAt: string;
  shootStartDate?: string;
  shootEndDate?: string;
  showAvailabilityToClient: boolean;
  role: string;
  note: string;
  modelIds: string[];
  selectedPolasCategories?: string[];
  shareMode: 'link' | 'email';
  shareToken?: string;
  emailSubject?: string;
  recipients?: PackageRecipient[];
}

interface Props {
  models: Model[];
  selectedModelIds: string[];
  projects: BookingProject[];
  bookingEvents?: BookingEvent[];
  clients?: ClientBrand[];
  contacts?: ContactPerson[];
  agencyName?: string;
  onClose: () => void;
  onCreate: (payload: NewPackageCreatePayload) => CuratedPackage | void;
  onOpenClientPortal?: (pkgId: string) => void;
  onOpenEditor?: (pkgId: string) => void;
}

const SOURCE_LABELS: Record<'project' | 'client' | 'contact', string> = {
  project: 'Progetto',
  contact: 'Referente',
  client: 'CRM Cliente',
};

export default function NewPackageModal({
  models,
  selectedModelIds,
  projects,
  bookingEvents = [],
  clients = [],
  contacts = [],
  agencyName = 'Maison Nova',
  onClose,
  onCreate,
  onOpenClientPortal,
  onOpenEditor,
}: Props) {
  const { categories: polasCategories } = usePolasCategories();
  const [title, setTitle] = useState(
    selectedModelIds.length ? `Selezione Casting (${selectedModelIds.length} Talenti)` : 'Nuova Selezione Casting',
  );
  const [client, setClient] = useState('');
  const [projectId, setProjectId] = useState<string>('');
  const [expiresAt, setExpiresAt] = useState('2027-01-15');
  const [shootStartDate, setShootStartDate] = useState('');
  const [shootEndDate, setShootEndDate] = useState('');
  const [showAvailabilityToClient, setShowAvailabilityToClient] = useState(true);
  const [role, setRole] = useState<string>('MODELS');
  const [note, setNote] = useState('');
  const [polasSelection, setPolasSelection] = useState<string[]>([]);

  // Modalità consegna: genera link da copiare oppure invia alla mail associata al progetto
  const [shareMode, setShareMode] = useState<'link' | 'email'>('link');
  const [selectedEmails, setSelectedEmails] = useState<string[]>([]);
  const [customEmails, setCustomEmails] = useState<string[]>([]);
  const [newEmailInput, setNewEmailInput] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [createdResult, setCreatedResult] = useState<{ pkg: CuratedPackage; mode: 'link' | 'email' } | null>(null);

  const selectedModels = models.filter((m) => selectedModelIds.includes(m.id));
  const selectedProject = useMemo(
    () => projects.find((p) => p.id === projectId) ?? null,
    [projects, projectId],
  );

  const suggestedProjectEmails = useMemo(
    () => collectSuggestedProjectEmails(selectedProject, clients, contacts),
    [selectedProject, clients, contacts],
  );

  const allAvailableEmails = useMemo(() => {
    const merged = [...suggestedProjectEmails];
    const seen = new Set(merged.map((e) => e.email.toLowerCase()));
    for (const extra of customEmails) {
      const k = extra.toLowerCase();
      if (!seen.has(k)) {
        seen.add(k);
        merged.push({ email: extra, name: extra.split('@')[0], source: 'project' });
      }
    }
    return merged;
  }, [suggestedProjectEmails, customEmails]);

  const handleProjectChange = (nextId: string) => {
    setProjectId(nextId);
    const proj = projects.find((p) => p.id === nextId);
    if (proj) {
      if (!client.trim()) setClient(proj.client);
      const found = collectSuggestedProjectEmails(proj, clients, contacts);
      setSelectedEmails(found.map((f) => f.email));
      setEmailSubject(`${agencyName} — Selezione Talenti`);
      const range = getProjectDateRangeFromEvents(proj.id, bookingEvents);
      if (range) {
        setShootStartDate(range.startDate);
        setShootEndDate(range.endDate);
      }
    } else {
      setSelectedEmails([]);
    }
  };

  const toggleEmail = (email: string) => {
    setSelectedEmails((prev) =>
      prev.includes(email) ? prev.filter((e) => e !== email) : [...prev, email],
    );
  };

  const addCustomEmail = () => {
    const clean = newEmailInput.trim();
    if (!clean || !clean.includes('@')) return;
    if (!customEmails.some((e) => e.toLowerCase() === clean.toLowerCase())) {
      setCustomEmails((prev) => [...prev, clean]);
    }
    if (!selectedEmails.some((e) => e.toLowerCase() === clean.toLowerCase())) {
      setSelectedEmails((prev) => [...prev, clean]);
    }
    setNewEmailInput('');
  };

  const togglePolasCategory = (cat: string) => {
    setPolasSelection((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat],
    );
  };

  const canSubmitEmail = shareMode !== 'email' || selectedEmails.length > 0;

  const submit = () => {
    if (!canSubmitEmail) return;
    const cleanClient = client.trim() || selectedProject?.client || 'Cliente';
    const cleanTitle = title.trim() || `${cleanClient} — Package`;
    const resolvedSubject = emailSubject.trim() || `${agencyName} — Selezione Talenti`;
    const resolvedBody =
      note.trim() ||
      `Buongiorno${cleanClient ? ` Team ${cleanClient}` : ''},\n\ncon piacere condividiamo di seguito il link per visionare la nostra selezione di talenti.\n\nRestiamo a completa disposizione per qualsiasi informazione o disponibilità.\n\nUn cordiale saluto,\n${agencyName}`;

    const shareToken = createTrackingToken();
    const recipients: PackageRecipient[] =
      shareMode === 'email'
        ? selectedEmails.map((email, idx) => {
            const meta = allAvailableEmails.find((e) => e.email.toLowerCase() === email.toLowerCase());
            return {
              id: `rec-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
              name:
                meta?.name ||
                email
                  .split('@')[0]
                  .replace(/[._-]+/g, ' ')
                  .replace(/\b\w/g, (c) => c.toUpperCase()),
              email,
              company: cleanClient,
              token: createTrackingToken(),
              status: 'not_visited',
              lastVisitedAt: null,
              openCount: 0,
              modelViews: {},
            };
          })
        : [];

    const payload: NewPackageCreatePayload = {
      title: cleanTitle,
      client: cleanClient,
      projectId: projectId || undefined,
      expiresAt,
      shootStartDate: shootStartDate || undefined,
      shootEndDate:
        shootStartDate && shootEndDate && shootEndDate >= shootStartDate
          ? shootEndDate
          : shootStartDate || undefined,
      showAvailabilityToClient,
      role,
      note: resolvedBody,
      modelIds: selectedModelIds,
      selectedPolasCategories: polasSelection.length > 0 ? polasSelection : undefined,
      shareMode,
      shareToken,
      emailSubject: resolvedSubject,
      recipients,
    };

    const created = onCreate(payload);
    if (created) {
      setCreatedResult({ pkg: created, mode: shareMode });
    } else {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/45" onClick={onClose} />
      <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 h-14 border-b border-[#E5E5E5]">
          <h3 className="text-[14px] font-semibold text-[#111111]">
            {createdResult ? 'Package Pronto' : 'New Package'}
          </h3>
          <button onClick={onClose} className="p-1.5 hover:bg-[#F8F8F7] rounded-md cursor-pointer" aria-label="Chiudi">
            <X className="w-4 h-4 text-[#6B6B6B]" />
          </button>
        </div>

        {createdResult ? (
          <PackageShareReadyView
            pkg={createdResult.pkg}
            mode={createdResult.mode}
            onOpenClientPortal={onOpenClientPortal}
            onOpenEditor={onOpenEditor}
            onClose={onClose}
          />
        ) : (
          <>
            <div className="px-6 py-5 space-y-4 max-h-[75vh] overflow-y-auto">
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
                    onChange={(e) => handleProjectChange(e.target.value)}
                    className="w-full px-2.5 py-2 text-[12px] bg-[#F8F8F7] rounded-lg outline-none"
                  >
                    <option value="">Nessun progetto</option>
                    {sortProjectsByActivePriority(projects, bookingEvents).map((p) => {
                      const st = getEffectiveProjectStatus(p, bookingEvents);
                      return (
                        <option key={p.id} value={p.id}>
                          [{PROJECT_STATUS_SHORT_LABELS[st]}] {p.client} — {p.title}
                        </option>
                      );
                    })}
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

              {/* Date Lavoro / Shooting di Riferimento + Toggle Disponibilità */}
              <div className="rounded-xl border border-[#E5E5E5] bg-[#FAFAF9] p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-[11px] font-semibold text-[#111111] flex items-center gap-1.5">
                    <CalendarDays className="w-3.5 h-3.5 text-[#6B6B6B]" />
                    Date Lavoro / Shooting di Riferimento
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#525252] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={showAvailabilityToClient}
                      onChange={(e) => setShowAvailabilityToClient(e.target.checked)}
                      className="w-3.5 h-3.5 accent-[#111111] rounded cursor-pointer"
                    />
                    Mostra disponibilità al cliente
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <span className="text-[10px] font-medium text-[#8A8A8A] block mb-0.5">Dal</span>
                    <input
                      type="date"
                      value={shootStartDate}
                      onChange={(e) => {
                        const next = e.target.value;
                        setShootStartDate(next);
                        if (next && (!shootEndDate || shootEndDate < next)) {
                          setShootEndDate(next);
                        }
                      }}
                      className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] font-medium text-[#8A8A8A] block mb-0.5">Al (opzionale)</span>
                    <input
                      type="date"
                      value={shootEndDate}
                      min={shootStartDate || undefined}
                      onChange={(e) => setShootEndDate(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
                    />
                  </div>
                </div>
                <p className="text-[10.5px] text-[#8A8A8A] leading-snug">
                  Se collegate al calendario, il cliente vedrà solo se ogni modella è disponibile, opzionata o occupata — mai il nome di altri clienti.
                </p>
              </div>

              {/* Modalità di condivisione: Link da copiare vs Invio diretto alla mail del progetto */}
              <div className="rounded-xl border border-[#E5E5E5] bg-[#FAFAF9] p-3.5 space-y-3">
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A]">
                  Modalità di invio
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setShareMode('link')}
                    className={`flex items-start gap-2.5 p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      shareMode === 'link'
                        ? 'bg-white border-[#111111] shadow-sm'
                        : 'bg-white/60 border-[#E5E5E5] hover:border-[#BDBDBD]'
                    }`}
                  >
                    <Link2 className={`w-4 h-4 mt-0.5 shrink-0 ${shareMode === 'link' ? 'text-[#111111]' : 'text-[#8A8A8A]'}`} />
                    <div className="min-w-0">
                      <p className="text-[12px] font-semibold text-[#111111]">Genera link da copiare</p>
                      <p className="text-[10.5px] text-[#6B6B6B] leading-snug mt-0.5">
                        Copia il link per incollarlo in una mail esterna.
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShareMode('email')}
                    className={`flex items-start gap-2.5 p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      shareMode === 'email'
                        ? 'bg-white border-[#111111] shadow-sm'
                        : 'bg-white/60 border-[#E5E5E5] hover:border-[#BDBDBD]'
                    }`}
                  >
                    <Mail className={`w-4 h-4 mt-0.5 shrink-0 ${shareMode === 'email' ? 'text-[#111111]' : 'text-[#8A8A8A]'}`} />
                    <div className="min-w-0">
                      <p className="text-[12px] font-semibold text-[#111111]">Invia alla mail progetto</p>
                      <p className="text-[10.5px] text-[#6B6B6B] leading-snug mt-0.5">
                        Prepara e invia con link tracciato alle email del progetto.
                      </p>
                    </div>
                  </button>
                </div>

                {shareMode === 'email' && (
                  <div className="space-y-2.5 pt-2 border-t border-[#E5E5E5]">
                    {allAvailableEmails.length > 0 ? (
                      <div className="space-y-1.5">
                        <p className="text-[10.5px] font-semibold text-[#6B6B6B]">
                          Email associate ({selectedEmails.length} selezionat{selectedEmails.length === 1 ? 'a' : 'e'})
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {allAvailableEmails.map((entry) => {
                            const active = selectedEmails.includes(entry.email);
                            return (
                              <button
                                key={entry.email}
                                type="button"
                                onClick={() => toggleEmail(entry.email)}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-medium transition-colors cursor-pointer ${
                                  active
                                    ? 'bg-[#111111] border-[#111111] text-white'
                                    : 'bg-white border-[#E5E5E5] text-[#525252] hover:border-[#111111]'
                                }`}
                              >
                                {active && <Check className="w-3 h-3" />}
                                <span>{entry.email}</span>
                                <span
                                  className={`text-[9.5px] px-1.5 py-0.2 rounded-full ${
                                    active ? 'bg-white/20 text-white' : 'bg-[#F0F0EE] text-[#8A8A8A]'
                                  }`}
                                >
                                  {SOURCE_LABELS[entry.source]}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-2">
                        {selectedProject
                          ? 'Nessuna email associata a questo progetto. Aggiungine una qui sotto per inviare.'
                          : 'Seleziona un progetto con email oppure inserisci un indirizzo email qui sotto.'}
                      </p>
                    )}

                    <div className="flex gap-2">
                      <input
                        type="email"
                        value={newEmailInput}
                        onChange={(e) => setNewEmailInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addCustomEmail();
                          }
                        }}
                        placeholder="email@cliente.com"
                        className="flex-1 px-2.5 py-1.5 text-[12px] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
                      />
                      <button
                        type="button"
                        onClick={addCustomEmail}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11.5px] font-semibold text-[#111111] hover:border-[#111111] cursor-pointer"
                      >
                        <Plus className="w-3 h-3" /> Aggiungi
                      </button>
                    </div>

                    <input
                      value={emailSubject}
                      onChange={(e) => setEmailSubject(e.target.value)}
                      placeholder={`Oggetto: ${agencyName} — Selezione Talenti`}
                      className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
                    />
                  </div>
                )}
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
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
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
                        className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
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

            <div className="px-6 py-4 border-t border-[#E5E5E5] flex items-center justify-end gap-2">
              <button onClick={onClose} className="px-4 py-2 text-[12.5px] text-[#6B6B6B] cursor-pointer">
                Annulla
              </button>
              <button
                onClick={submit}
                disabled={!canSubmitEmail}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111111] text-white text-[12.5px] font-semibold hover:bg-[#2A2A2A] disabled:opacity-40 cursor-pointer"
              >
                {shareMode === 'email' ? (
                  <>
                    <Send className="w-3.5 h-3.5" /> Crea &amp; Invia Email
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" /> Crea &amp; Genera Link
                  </>
                )}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

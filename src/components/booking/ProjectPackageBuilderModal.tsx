import { useMemo, useState } from 'react';
import {
  CalendarDays, Check, Link2, Mail, Plus, Search, Send, Sparkles, Users, X,
} from 'lucide-react';
import { CURRENT_USER, DIVISIONS, type AgencySettings, type Model } from '../../lib/types';
import type { BookingEvent, BookingProject } from '../../lib/bookingTypes';
import type { ClientBrand, ContactPerson } from '../../lib/contactsTypes';
import {
  collectSuggestedProjectEmails,
  createTrackingToken,
  DEFAULT_PACKAGE_ROLES,
  getProjectDateRangeFromEvents,
  type CuratedPackage,
  type PackageRecipient,
} from '../../lib/packageTypes';
import PackageShareReadyView from '../packages/PackageShareReadyView';

interface Props {
  project: BookingProject;
  projectModels: Model[];
  allModels: Model[];
  bookingEvents?: BookingEvent[];
  settings?: AgencySettings;
  clients?: ClientBrand[];
  contacts?: ContactPerson[];
  onSave: (pkg: CuratedPackage) => void;
  onOpenClientPortal?: (pkgId: string) => void;
  onOpenEditor?: (pkgId: string) => void;
  onClose: () => void;
}

function defaultExpiryDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 30);
  return d.toISOString().slice(0, 10);
}

export default function ProjectPackageBuilderModal({
  project,
  projectModels,
  allModels,
  bookingEvents = [],
  settings,
  clients = [],
  contacts = [],
  onSave,
  onOpenClientPortal,
  onOpenEditor,
  onClose,
}: Props) {
  const initialRange = useMemo(
    () => getProjectDateRangeFromEvents(project.id, bookingEvents),
    [project.id, bookingEvents],
  );
  const [title, setTitle] = useState(`${project.client} — ${project.title}`);
  const [client, setClient] = useState(project.client);
  const [expiresAt, setExpiresAt] = useState(defaultExpiryDate);
  const [shootStartDate, setShootStartDate] = useState(initialRange?.startDate ?? '');
  const [shootEndDate, setShootEndDate] = useState(initialRange?.endDate ?? '');
  const [showAvailabilityToClient, setShowAvailabilityToClient] = useState(true);
  const [role, setRole] = useState<string>('MODELS');
  const [note, setNote] = useState(
    `Buongiorno${project.client ? ` Team ${project.client}` : ''},\n\ncon piacere condividiamo di seguito il link per visionare la nostra selezione di talenti.\n\nRestiamo a completa disposizione per qualsiasi informazione o disponibilità.\n\nUn cordiale saluto,\n${settings?.emailSignature?.trim() ? [project.booker || CURRENT_USER, settings.emailSignature.trim()].filter(Boolean).join('\n') : [project.booker || CURRENT_USER, settings?.name || settings?.logoText || 'Agenzia'].filter(Boolean).join(' / ')}`,
  );

  // Pre-select all models already involved in the project
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    projectModels.map((m) => m.id),
  );

  // Collect all emails linked to the project + CRM client/contacts
  const suggestedFromProjectAndCrm = useMemo(
    () => collectSuggestedProjectEmails(project, clients, contacts),
    [project, clients, contacts],
  );
  const [shareMode, setShareMode] = useState<'link' | 'email'>(() =>
    suggestedFromProjectAndCrm.length > 0 ? 'email' : 'link',
  );
  const [recipientEmails, setRecipientEmails] = useState<string[]>(() =>
    suggestedFromProjectAndCrm.map((s) => s.email),
  );
  const [selectedRecipientEmails, setSelectedRecipientEmails] = useState<string[]>(() =>
    suggestedFromProjectAndCrm.map((s) => s.email),
  );
  const [newRecipientEmail, setNewRecipientEmail] = useState('');
  const [newRecipientName, setNewRecipientName] = useState('');
  const [createdResult, setCreatedResult] = useState<{ pkg: CuratedPackage; mode: 'link' | 'email' } | null>(null);

  // Roster search / filter for adding extra models
  const [rosterQuery, setRosterQuery] = useState('');
  const [rosterDivision, setRosterDivision] = useState<string>('ALL');
  const [showFullRoster, setShowFullRoster] = useState(projectModels.length === 0);

  const projectModelIdSet = useMemo(
    () => new Set(projectModels.map((m) => m.id)),
    [projectModels],
  );
  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const otherModels = useMemo(() => {
    const q = rosterQuery.trim().toLowerCase();
    return allModels.filter((m) => {
      if (projectModelIdSet.has(m.id)) return false;
      if (rosterDivision !== 'ALL' && m.division !== rosterDivision) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.city.toLowerCase().includes(q) ||
        m.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [allModels, projectModelIdSet, rosterQuery, rosterDivision]);

  const toggleModel = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const selectAllProjectModels = () => {
    const projIds = projectModels.map((m) => m.id);
    setSelectedIds((prev) => Array.from(new Set([...prev, ...projIds])));
  };

  const clearProjectModels = () => {
    setSelectedIds((prev) => prev.filter((id) => !projectModelIdSet.has(id)));
  };

  const toggleRecipient = (email: string) => {
    setSelectedRecipientEmails((prev) =>
      prev.includes(email) ? prev.filter((e) => e !== email) : [...prev, email],
    );
  };

  const addRecipientEmail = () => {
    const clean = newRecipientEmail.trim();
    if (!clean) return;
    if (!recipientEmails.includes(clean)) {
      setRecipientEmails((prev) => [...prev, clean]);
    }
    if (!selectedRecipientEmails.includes(clean)) {
      setSelectedRecipientEmails((prev) => [...prev, clean]);
    }
    setNewRecipientEmail('');
    setNewRecipientName('');
  };

  const canSubmitEmail = shareMode !== 'email' || selectedRecipientEmails.length > 0;

  const handleSave = () => {
    if (!canSubmitEmail) return;
    const now = new Date().toISOString();
    const modelMap = new Map(allModels.map((m) => [m.id, m]));
    const cleanClient = client.trim() || project.client;
    const cleanTitle = title.trim() || `${cleanClient} — ${project.title}`;
    const agencyLabel = settings?.logoText || settings?.name || 'Maison Nova';
    const shareToken = createTrackingToken();

    const recipients: PackageRecipient[] =
      shareMode === 'email'
        ? selectedRecipientEmails.map((email, idx) => {
            const matched = suggestedFromProjectAndCrm.find(
              (s) => s.email.toLowerCase() === email.toLowerCase(),
            );
            return {
              id: `rec-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
              name:
                matched?.name ||
                (email === newRecipientEmail.trim() && newRecipientName.trim()
                  ? newRecipientName.trim()
                  : email
                      .split('@')[0]
                      .replace(/[._-]+/g, ' ')
                      .replace(/\b\w/g, (c) => c.toUpperCase())),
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

    const pkg: CuratedPackage = {
      id: `pkg-${Date.now()}`,
      title: cleanTitle,
      client: cleanClient,
      projectId: project.id,
      status: shareMode === 'email' && recipients.length > 0 ? 'sent' : 'draft',
      expiresAt: expiresAt || defaultExpiryDate(),
      shootStartDate: shootStartDate || undefined,
      shootEndDate:
        shootStartDate && shootEndDate && shootEndDate >= shootStartDate
          ? shootEndDate
          : shootStartDate || undefined,
      showAvailabilityToClient,
      booker: project.booker || CURRENT_USER,
      emailSubject: `${agencyLabel} — Selezione Talenti`,
      emailBody: note.trim(),
      items: selectedIds.map((id) => {
        const m = modelMap.get(id);
        return {
          modelId: id,
          role,
          books: { portfolio: true, digitals: true, video: Boolean(m?.videoUrl) },
          selectedPhotos: m ? m.photos.slice(0, 4) : [],
          note: '',
        };
      }),
      recipients,
      feedbacks: [],
      shareToken,
      shareMode,
      lastSentAt: shareMode === 'email' && recipients.length > 0 ? now : undefined,
      createdAt: now,
      updatedAt: now,
    };

    onSave(pkg);
    setCreatedResult({ pkg, mode: shareMode });
  };

  const selectedProjectCount = projectModels.filter((m) => selectedIdSet.has(m.id)).length;
  const extraSelectedCount = selectedIds.length - selectedProjectCount;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-5">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-[1px]" onClick={onClose} />
      <div className="relative w-full max-w-3xl max-h-[92vh] bg-white rounded-2xl shadow-2xl border border-[#E5E5E5] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E5E5E5] flex items-start justify-between gap-3 shrink-0 bg-[#FAFAF9]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#111111] text-white text-[10px] font-bold uppercase tracking-wider">
                <Sparkles className="w-3 h-3" /> Progetto collegato
              </span>
              <span className="text-[11px] font-semibold text-[#6B6B6B] whitespace-normal break-words">
                {project.client} — {project.title}
              </span>
            </div>
            <h3 className="text-[16px] font-semibold text-[#111111] tracking-tight">
              {createdResult ? 'Smart Package Pronto' : 'Crea Smart Package per questo Progetto'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[#E5E5E5]/60 text-[#6B6B6B] cursor-pointer"
            aria-label="Chiudi"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {createdResult ? (
          <div className="overflow-y-auto">
            <PackageShareReadyView
              pkg={createdResult.pkg}
              mode={createdResult.mode}
              onOpenClientPortal={onOpenClientPortal}
              onOpenEditor={onOpenEditor}
              onClose={onClose}
            />
          </div>
        ) : (
        <>
        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* 1. Core Package Info */}
          <div className="grid sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-1">
                Titolo Package
              </label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3.5 py-2 text-[13px] font-medium bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#111111]"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-1">
                Cliente (pre-compilato)
              </label>
              <input
                value={client}
                onChange={(e) => setClient(e.target.value)}
                className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#111111]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-1">
                  Scadenza link
                </label>
                <input
                  type="date"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                  className="w-full px-2.5 py-2 text-[12px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#111111]"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-1">
                  Sezione / Ruolo
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full px-2.5 py-2 text-[12px] bg-[#F8F8F7] rounded-lg outline-none border border-transparent focus:bg-white focus:border-[#111111]"
                >
                  {DEFAULT_PACKAGE_ROLES.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Date Lavoro / Shooting di Riferimento + Toggle Disponibilità */}
            <div className="sm:col-span-2 rounded-xl border border-[#E5E5E5] bg-[#FAFAF9] p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-[11px] font-semibold text-[#111111] flex items-center gap-1.5">
                  <CalendarDays className="w-3.5 h-3.5 text-[#6B6B6B]" />
                  Date Lavoro / Shooting di Riferimento
                  {initialRange && (
                    <span className="text-[10px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-full">
                      Precompilate dal progetto
                    </span>
                  )}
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
            </div>
          </div>

          {/* 2. Quick Section: Modelle già nel Progetto */}
          <div className="rounded-xl border border-[#111111]/15 bg-[#FAFAF9] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#111111]" />
                <div>
                  <p className="text-[12.5px] font-semibold text-[#111111]">
                    Modelle già nel Progetto ({selectedProjectCount}/{projectModels.length})
                  </p>
                  <p className="text-[11px] text-[#8A8A8A]">
                    Seleziona o deseleziona con un click le modelle già assegnate a {project.client}.
                  </p>
                </div>
              </div>
              {projectModels.length > 0 && (
                <div className="flex items-center gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={selectAllProjectModels}
                    className="px-2.5 py-1 rounded-lg border border-[#E5E5E5] bg-white font-semibold text-[#111111] hover:border-[#111111]"
                  >
                    Tutte
                  </button>
                  <button
                    type="button"
                    onClick={clearProjectModels}
                    className="px-2.5 py-1 rounded-lg border border-[#E5E5E5] bg-white font-medium text-[#6B6B6B] hover:text-[#111111]"
                  >
                    Nessuna
                  </button>
                </div>
              )}
            </div>

            {projectModels.length === 0 ? (
              <p className="text-[12px] text-[#8A8A8A] py-2">
                Nessuna modella assegnata agli eventi di questo progetto. Aggiungile dal roster completo qui sotto.
              </p>
            ) : (
              <div className="grid sm:grid-cols-2 gap-2">
                {projectModels.map((m) => {
                  const checked = selectedIdSet.has(m.id);
                  return (
                    <label
                      key={m.id}
                      className={`flex items-center gap-3 p-2.5 rounded-xl border cursor-pointer transition-colors ${
                        checked
                          ? 'bg-white border-[#111111] shadow-sm'
                          : 'bg-white/60 border-[#E5E5E5] hover:border-[#BDBDBD]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleModel(m.id)}
                        className="w-4 h-4 accent-[#111111] shrink-0"
                      />
                      <img
                        src={m.cover}
                        alt={m.name}
                        className="w-9 h-11 rounded-lg object-cover shrink-0 border border-[#E5E5E5]"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-[12.5px] font-semibold text-[#111111] whitespace-normal break-words leading-snug">{m.name}</p>
                        <p className="text-[10.5px] text-[#8A8A8A] whitespace-normal break-words leading-snug">
                          {m.division} · {m.heightCm} cm · {m.city}
                        </p>
                      </div>
                      {checked && (
                        <span className="w-5 h-5 rounded-full bg-[#111111] text-white flex items-center justify-center shrink-0">
                          <Check className="w-3 h-3" />
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {/* 3. Add Extra Models from Full Roster */}
          <div className="rounded-xl border border-[#E5E5E5] bg-white overflow-hidden">
            <button
              type="button"
              onClick={() => setShowFullRoster((v) => !v)}
              className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-[#FAFAF9] transition-colors"
            >
              <div>
                <p className="text-[12.5px] font-semibold text-[#111111]">
                  Aggiungi altre modelle dal roster completo
                  {extraSelectedCount > 0 && (
                    <span className="ml-2 px-2 py-0.5 rounded-full bg-[#111111] text-white text-[10px] font-bold">
                      +{extraSelectedCount} extra
                    </span>
                  )}
                </p>
                <p className="text-[11px] text-[#8A8A8A]">
                  Cerca per nome, città o tag e filtra per board per completare la selezione.
                </p>
              </div>
              <span className="text-[11.5px] font-semibold text-[#111111] shrink-0">
                {showFullRoster ? 'Nascondi' : '+ Sfoglia roster'}
              </span>
            </button>

            {showFullRoster && (
              <div className="border-t border-[#EFEFED] p-4 space-y-3">
                <div className="flex flex-wrap gap-2">
                  <div className="relative flex-1 min-w-[180px]">
                    <Search className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      value={rosterQuery}
                      onChange={(e) => setRosterQuery(e.target.value)}
                      placeholder="Cerca nel roster…"
                      className="w-full pl-8 pr-3 py-1.5 text-[12px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none focus:bg-white focus:border-[#111111]"
                    />
                  </div>
                  <select
                    value={rosterDivision}
                    onChange={(e) => setRosterDivision(e.target.value)}
                    className="px-2.5 py-1.5 text-[12px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none"
                  >
                    <option value="ALL">Tutte le board</option>
                    {DIVISIONS.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>

                <div className="grid sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                  {otherModels.length === 0 ? (
                    <p className="sm:col-span-2 text-[12px] text-[#8A8A8A] text-center py-4">
                      Nessuna altra modella trovata con questi filtri.
                    </p>
                  ) : (
                    otherModels.map((m) => {
                      const checked = selectedIdSet.has(m.id);
                      return (
                        <label
                          key={m.id}
                          className={`flex items-center gap-2.5 p-2 rounded-lg border cursor-pointer transition-colors ${
                            checked
                              ? 'bg-[#FAFAF9] border-[#111111]'
                              : 'bg-white border-[#EFEFED] hover:border-[#BDBDBD]'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleModel(m.id)}
                            className="w-3.5 h-3.5 accent-[#111111] shrink-0"
                          />
                          <img
                            src={m.cover}
                            alt={m.name}
                            className="w-8 h-10 rounded object-cover shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-[12px] font-semibold text-[#111111] whitespace-normal break-words leading-snug">{m.name}</p>
                            <p className="text-[10px] text-[#8A8A8A] whitespace-normal break-words leading-snug">
                              {m.division} · {m.heightCm} cm · {m.city}
                            </p>
                          </div>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {/* 4. Modalità di Condivisione: Link da Copiare vs Invia alla Mail del Progetto */}
          <div className="rounded-xl border border-[#E5E5E5] bg-[#FAFAF9] p-4 space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#8A8A8A]">
              Modalità di invio &amp; condivisione
            </p>
            <div className="grid sm:grid-cols-2 gap-2.5">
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
                  <p className="text-[12.5px] font-semibold text-[#111111]">Genera link da copiare</p>
                  <p className="text-[11px] text-[#6B6B6B] leading-snug mt-0.5">
                    Copia il link riservato per incollarlo in una mail separata o WhatsApp.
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
                  <p className="text-[12.5px] font-semibold text-[#111111]">Invia alla mail del progetto</p>
                  <p className="text-[11px] text-[#6B6B6B] leading-snug mt-0.5">
                    Prepara l&apos;invio diretto con link tracciato alle email di {project.client}.
                  </p>
                </div>
              </button>
            </div>

            {shareMode === 'email' && (
              <div className="pt-2.5 border-t border-[#E5E5E5] space-y-2.5">
                <div className="flex items-center gap-2">
                  <p className="text-[11px] font-semibold text-[#6B6B6B]">
                    Destinatari associati al progetto ({selectedRecipientEmails.length})
                  </p>
                </div>
                {recipientEmails.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {recipientEmails.map((email) => {
                      const active = selectedRecipientEmails.includes(email);
                      return (
                        <button
                          key={email}
                          type="button"
                          onClick={() => toggleRecipient(email)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11.5px] font-medium transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#111111] border-[#111111] text-white'
                              : 'bg-white border-[#E5E5E5] text-[#6B6B6B] hover:border-[#111111]'
                          }`}
                        >
                          {active && <Check className="w-3 h-3" />}
                          {email}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-2">
                    Nessuna email ancora associata al progetto. Aggiungine una qui sotto per procedere con l&apos;invio.
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  <input
                    value={newRecipientEmail}
                    onChange={(e) => setNewRecipientEmail(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addRecipientEmail();
                      }
                    }}
                    placeholder={`Aggiungi email per ${project.client}…`}
                    className="flex-1 min-w-[200px] px-3 py-1.5 text-[12px] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
                  />
                  <button
                    type="button"
                    onClick={addRecipientEmail}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11.5px] font-semibold text-[#111111] hover:border-[#111111] cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Aggiungi
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 5. Cover Note */}
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-1">
              Messaggio di presentazione (opzionale)
            </label>
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#111111] resize-none leading-relaxed"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[#E5E5E5] bg-[#FAFAF9] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <p className="text-[12px] text-[#6B6B6B]">
            <strong className="text-[#111111]">{selectedIds.length}</strong> modell{selectedIds.length === 1 ? 'a' : 'e'} selezionat{selectedIds.length === 1 ? 'a' : 'e'}
            {shareMode === 'email' && selectedRecipientEmails.length > 0 && (
              <> · <strong className="text-[#111111]">{selectedRecipientEmails.length}</strong> destinatari{selectedRecipientEmails.length === 1 ? 'o' : ''} email</>
            )}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#E5E5E5] bg-white text-[12.5px] font-semibold text-[#6B6B6B] hover:text-[#111111] cursor-pointer"
            >
              Annulla
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={selectedIds.length === 0 || !canSubmitEmail}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#111111] text-white text-[12.5px] font-semibold hover:bg-[#2A2A2A] disabled:opacity-40 transition-colors cursor-pointer"
            >
              {shareMode === 'email' ? (
                <>
                  <Send className="w-4 h-4" /> Crea &amp; Invia Email
                </>
              ) : (
                <>
                  <Link2 className="w-4 h-4" /> Crea &amp; Genera Link
                </>
              )}
            </button>
          </div>
        </div>
        </>
        )}
      </div>
    </div>
  );
}

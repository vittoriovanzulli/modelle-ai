import { useMemo, useState } from 'react';
import { AlertTriangle, Check, Copy, Mail, Plus, Search, Send, ShieldAlert, Trash2, UserPlus, X } from 'lucide-react';
import {
  CONTACT_DIRECTORY,
  buildPackageMailtoUrl,
  buildPackageShareUrl,
  createTrackingToken,
  type CuratedPackage,
  type PackageRecipient,
} from '../../lib/packageTypes';
import type { ClientBrand, ContactPerson } from '../../lib/contactsTypes';
import {
  checkExclusivityConflict,
  type ExclusivityConflict,
  type UsageRightsContract,
} from '../../lib/usageRightsTypes';
import type { Model } from '../../lib/types';

interface Props {
  pkg: CuratedPackage;
  models?: Model[];
  usageRights?: UsageRightsContract[];
  clients?: ClientBrand[];
  contacts?: ContactPerson[];
  onRemoveModel?: (modelId: string) => void;
  onSaveAndSend: (patch: {
    recipients: PackageRecipient[];
    emailSubject: string;
    emailBody: string;
    status: CuratedPackage['status'];
  }) => void;
  onGeneratePitch?: (options?: { recipientName?: string; packageLink?: string }) => {
    emailSubject: string;
    emailBody: string;
  };
  onOpenSendModal?: () => void;
  onClose: () => void;
}

export default function AddRecipientsDrawer({
  pkg,
  models = [],
  usageRights = [],
  clients = [],
  contacts = [],
  onRemoveModel,
  onSaveAndSend,
  onOpenSendModal,
  onClose,
}: Props) {
  const [query, setQuery] = useState('');
  const [subject, setSubject] = useState(pkg.emailSubject);
  const [body, setBody] = useState(pkg.emailBody);
  const [recipients, setRecipients] = useState<PackageRecipient[]>(() => [...pkg.recipients]);
  const [customName, setCustomName] = useState('');
  const [customEmail, setCustomEmail] = useState('');
  const [customCompany, setCustomCompany] = useState(pkg.client);
  const [waiverAccepted, setWaiverAccepted] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const shareUrl = buildPackageShareUrl({
    id: pkg.id,
    shareToken: pkg.shareToken,
    recipients,
  });
  const mailtoUrl = buildPackageMailtoUrl({
    emails: recipients.map((r) => r.email),
    subject,
    body,
    url: shareUrl,
  });

  const exclusivityConflicts = useMemo<ExclusivityConflict[]>(() => {
    if (!models.length || !usageRights.length) return [];
    const modelMap = new Map(models.map((m) => [m.id, m]));
    const targetBrands = Array.from(
      new Set([pkg.client, ...recipients.map((r) => r.company)].filter(Boolean)),
    );
    const found: ExclusivityConflict[] = [];
    const seen = new Set<string>();
    for (const item of pkg.items) {
      const m = modelMap.get(item.modelId);
      if (!m) continue;
      for (const brand of targetBrands) {
        const cf = checkExclusivityConflict({
          model: m,
          clientName: `${brand} ${pkg.title}`,
          contracts: usageRights,
        });
        if (cf && !seen.has(`${cf.modelId}-${cf.contract.id}`)) {
          seen.add(`${cf.modelId}-${cf.contract.id}`);
          found.push(cf);
        }
      }
    }
    return found;
  }, [pkg.items, pkg.client, pkg.title, recipients, models, usageRights]);

  const filteredContacts = useMemo(() => {
    const clientNameById = new Map(clients.map((c) => [c.id, c.name]));
    const combined: { name: string; email: string; company: string }[] = [];
    const seen = new Set<string>();
    const push = (name: string, email: string, company: string) => {
      const clean = email.trim();
      if (!clean || seen.has(clean.toLowerCase())) return;
      seen.add(clean.toLowerCase());
      combined.push({ name: name.trim() || clean.split('@')[0], email: clean, company });
    };
    for (const ct of contacts) {
      push(ct.name, ct.email, (ct.clientId ? clientNameById.get(ct.clientId) : '') || pkg.client);
    }
    for (const cl of clients) {
      push(cl.name, cl.email, cl.name);
    }
    for (const d of CONTACT_DIRECTORY) {
      push(d.name, d.email, d.company);
    }
    const q = query.trim().toLowerCase();
    return combined.filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.company.toLowerCase().includes(q),
    );
  }, [query, clients, contacts, pkg.client]);

  const addFromDirectory = (name: string, email: string, company: string) => {
    if (recipients.some((r) => r.email.toLowerCase() === email.toLowerCase())) return;
    setRecipients((prev) => [
      ...prev,
      {
        id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        name,
        email,
        company,
        token: createTrackingToken(),
        status: 'not_visited',
        lastVisitedAt: null,
        openCount: 0,
        modelViews: {},
      },
    ]);
  };

  const addCustom = () => {
    const email = customEmail.trim();
    if (!email) return;
    addFromDirectory(customName.trim() || email.split('@')[0], email, customCompany.trim() || pkg.client);
    setCustomName('');
    setCustomEmail('');
  };

  const removeRecipient = (id: string) => {
    setRecipients((prev) => prev.filter((r) => r.id !== id));
  };

  return (
    <div className="fixed inset-0 z-[70] flex justify-end">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <aside
        className="relative w-full max-w-[520px] h-full bg-white border-l border-[#E5E5E5] shadow-2xl flex flex-col overflow-hidden"
        style={{ animation: 'slideIn 0.2s ease-out' }}
      >
        <div className="px-6 py-4 border-b border-[#E5E5E5] flex items-center justify-between shrink-0">
          <div>
            <h3 className="text-[15px] font-semibold text-[#111111]">Add Recipients &amp; Invio</h3>
            <p className="text-[11px] text-[#8A8A8A]">Ogni destinatario riceve un link univoco tracciato.</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-md hover:bg-[#F8F8F7]" aria-label="Chiudi">
            <X className="w-4 h-4 text-[#6B6B6B]" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* AI Exclusivity Guard Alert */}
          {exclusivityConflicts.length > 0 && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 space-y-2.5">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-red-800 flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" /> AI Exclusivity Guard ({exclusivityConflicts.length})
                  </p>
                  <div className="mt-1.5 space-y-1.5">
                    {exclusivityConflicts.map((cf) => (
                      <div
                        key={`${cf.modelId}-${cf.contract.id}`}
                        className="flex items-center justify-between gap-2 bg-white/80 border border-red-200 rounded-lg px-2.5 py-2"
                      >
                        <p className="text-[11.5px] font-medium text-red-900 leading-snug">
                          {cf.message}
                        </p>
                        {onRemoveModel && (
                          <button
                            onClick={() => onRemoveModel(cf.modelId)}
                            className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded bg-red-600 text-white text-[10.5px] font-semibold hover:bg-red-700"
                          >
                            <Trash2 className="w-3 h-3" /> Rimuovi
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <label className="flex items-center gap-2 pt-1 text-[11.5px] font-semibold text-red-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={waiverAccepted}
                  onChange={(e) => setWaiverAccepted(e.target.checked)}
                  className="w-3.5 h-3.5 accent-red-600"
                />
                Procedi comunque con deroga esplicita del booker
              </label>
            </div>
          )}

          {/* Directory Search */}
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A] mb-2">
              Rubrica contatti cliente
            </p>
            <div className="relative mb-2">
              <Search className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cerca per nome, email o brand…"
                className="w-full pl-8 pr-3 py-2 text-[12px] bg-[#F8F8F7] rounded-lg border border-transparent outline-none focus:bg-white focus:border-[#E5E5E5]"
              />
            </div>
            <div className="max-h-40 overflow-y-auto rounded-xl border border-[#E5E5E5] divide-y divide-[#E5E5E5]">
              {filteredContacts.map((c) => {
                const added = recipients.some((r) => r.email.toLowerCase() === c.email.toLowerCase());
                return (
                  <button
                    key={c.email}
                    onClick={() => addFromDirectory(c.name, c.email, c.company)}
                    disabled={added}
                    className="w-full flex items-center justify-between px-3 py-2 text-left hover:bg-[#FAFAF9] disabled:opacity-50 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-[12px] font-semibold text-[#111111] whitespace-normal break-words leading-snug">
                        {c.name} <span className="font-normal text-[#8A8A8A]">· {c.company}</span>
                      </p>
                      <p className="text-[11px] text-[#8A8A8A] break-all">{c.email}</p>
                    </div>
                    {added ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    ) : (
                      <Plus className="w-3.5 h-3.5 text-[#8A8A8A] shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Add Custom Contact */}
          <div className="rounded-xl border border-[#E5E5E5] p-3.5 bg-[#FAFAF9] space-y-2">
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A] flex items-center gap-1.5">
              <UserPlus className="w-3.5 h-3.5" /> Aggiungi nuovo contatto
            </p>
            <div className="grid grid-cols-2 gap-2">
              <input
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="Nome"
                className="px-2.5 py-1.5 text-[12px] bg-white border border-[#E5E5E5] rounded-lg outline-none"
              />
              <input
                value={customCompany}
                onChange={(e) => setCustomCompany(e.target.value)}
                placeholder="Azienda / Brand"
                className="px-2.5 py-1.5 text-[12px] bg-white border border-[#E5E5E5] rounded-lg outline-none"
              />
            </div>
            <div className="flex gap-2">
              <input
                value={customEmail}
                onChange={(e) => setCustomEmail(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') addCustom();
                }}
                placeholder="email@cliente.com"
                className="flex-1 px-2.5 py-1.5 text-[12px] bg-white border border-[#E5E5E5] rounded-lg outline-none"
              />
              <button
                onClick={addCustom}
                className="px-3 py-1.5 rounded-lg bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A]"
              >
                Aggiungi
              </button>
            </div>
          </div>

          {/* Selected Recipients */}
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A] mb-2">
              Destinatari selezionati ({recipients.length})
            </p>
            <div className="flex flex-wrap gap-1.5">
              {recipients.map((r) => (
                <span
                  key={r.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F8F8F7] border border-[#E5E5E5] text-[11px] text-[#111111]"
                >
                  <span className="font-medium">{r.name}</span>
                  <span className="text-[#8A8A8A]">{r.email}</span>
                  <button
                    onClick={() => removeRecipient(r.id)}
                    aria-label={`Rimuovi ${r.name}`}
                    className="text-[#8A8A8A] hover:text-red-600"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </div>

          {/* Email Composer */}
          <div className="space-y-2.5 pt-2 border-t border-[#E5E5E5]">
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A]">
              Messaggio di invio
            </p>
            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Oggetto email"
              className="w-full px-3 py-2 text-[12.5px] font-medium bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#E5E5E5]"
            />
            <textarea
              rows={6}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Testo email di accompagnamento…"
              className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#E5E5E5] resize-none leading-relaxed"
            />
          </div>
        </div>

        <div className="px-6 py-4 border-t border-[#E5E5E5] flex flex-wrap items-center justify-between gap-2 shrink-0 bg-white">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard
                  ?.writeText(shareUrl)
                  .then(() => {
                    setCopiedLink(true);
                    setTimeout(() => setCopiedLink(false), 2000);
                  })
                  .catch(() => {});
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5E5E5] bg-white text-[12px] font-semibold text-[#111111] hover:border-[#111111] cursor-pointer"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedLink ? 'Copiato!' : 'Copia Link'}
            </button>
            {recipients.length > 0 && (
              <a
                href={mailtoUrl}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5E5E5] bg-white text-[12px] font-semibold text-[#111111] hover:border-[#111111]"
                title="Apri bozza email precompilata"
              >
                <Mail className="w-3.5 h-3.5" /> Apri Email
              </a>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button onClick={onClose} className="px-3 py-2 text-[12.5px] text-[#6B6B6B] cursor-pointer">
              Annulla
            </button>
            <button
              disabled={exclusivityConflicts.length > 0 && !waiverAccepted}
              onClick={() => {
                onSaveAndSend({
                  recipients,
                  emailSubject: subject,
                  emailBody: body,
                  status: pkg.status,
                });
                onClose();
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E5E5E5] bg-white text-[#111111] text-[12px] font-semibold hover:border-[#111111] disabled:opacity-40 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" /> Salva &amp; Genera Link
            </button>
            {onOpenSendModal && (
              <button
                type="button"
                disabled={exclusivityConflicts.length > 0 && !waiverAccepted}
                onClick={() => {
                  onSaveAndSend({
                    recipients,
                    emailSubject: subject,
                    emailBody: body,
                    status: pkg.status,
                  });
                  onClose();
                  onOpenSendModal();
                }}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A] disabled:opacity-40 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" /> Invia Package
              </button>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}

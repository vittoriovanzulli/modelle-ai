import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Link2,
  Mail,
  MessageCircle,
  Plus,
  Search,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import type { AgencySettings, Model } from '../../lib/types';
import type { BookingProject } from '../../lib/bookingTypes';
import type { ClientBrand, ContactPerson } from '../../lib/contactsTypes';
import {
  CONTACT_DIRECTORY,
  buildPackageMailtoUrl,
  buildPackageShareUrl,
  collectSuggestedProjectEmails,
  createTrackingToken,
  type CuratedPackage,
  type PackageRecipient,
} from '../../lib/packageTypes';
import { generateCoverPitch } from '../../lib/packageAi';
import { useI18n } from '../../lib/i18n';

export interface SendPackageCommitPatch {
  status: CuratedPackage['status'];
  shareToken: string;
  shareMode: 'email' | 'link';
  lastSentAt: string;
  emailSubject: string;
  emailBody: string;
  recipients: PackageRecipient[];
  channel: 'email' | 'whatsapp';
}

interface Props {
  pkg: CuratedPackage;
  models: Model[];
  settings: AgencySettings;
  project?: BookingProject;
  clients?: ClientBrand[];
  contacts?: ContactPerson[];
  onCommitSend: (patch: SendPackageCommitPatch) => void;
  onClose: () => void;
  onToast?: (msg: string) => void;
}

interface QuickDirectoryEntry {
  name: string;
  email: string;
  company: string;
  badge?: string;
}

function formatSentDateTime(iso?: string): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString('it-IT', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function SendPackageModal({
  pkg,
  models,
  settings,
  project,
  clients = [],
  contacts = [],
  onCommitSend,
  onClose,
  onToast,
}: Props) {
  const { t, lang, locale, tr, fmt } = useI18n();
  const [shareToken] = useState<string>(() => pkg.recipients[0]?.token || pkg.shareToken || createTrackingToken());
  const [recipients, setRecipients] = useState<PackageRecipient[]>(() => [...pkg.recipients]);
  const [recipientQuery, setRecipientQuery] = useState('');
  const [showDirectory, setShowDirectory] = useState(false);
  const [manualName, setManualName] = useState('');
  const [manualEmail, setManualEmail] = useState('');
  const defaultSubject = `${settings.logoText || settings.name} — ${lang === 'en' ? 'Talent Selection' : 'Selezione Talenti'}`;
  const [subject, setSubject] = useState<string>(() => pkg.emailSubject || defaultSubject);
  const [body, setBody] = useState<string>(() => pkg.emailBody || '');
  const [copiedLink, setCopiedLink] = useState(false);
  const [sentFeedback, setSentFeedback] = useState<'email' | 'whatsapp' | null>(null);

  const primaryToken = recipients[0]?.token || shareToken;
  const packageUrl = buildPackageShareUrl(
    { id: pkg.id, shareToken, recipients },
    primaryToken,
    settings,
  );

  const directoryEntries = useMemo<QuickDirectoryEntry[]>(() => {
    const out: QuickDirectoryEntry[] = [];
    const seen = new Set<string>();
    const push = (entry: QuickDirectoryEntry) => {
      const clean = entry.email.trim();
      if (!clean || !clean.includes('@')) return;
      const key = clean.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      out.push({ ...entry, email: clean });
    };

    for (const s of collectSuggestedProjectEmails(project, clients, contacts)) {
      push({
        name: s.name,
        email: s.email,
        company: project?.client || pkg.client,
        badge:
          s.source === 'project'
            ? t.packages.sourceProject
            : s.source === 'contact'
              ? t.packages.sourceContact
              : t.packages.sourceClientCrm,
      });
    }

    const clientNameById = new Map(clients.map((c) => [c.id, c.name]));
    for (const ct of contacts) {
      push({
        name: ct.name,
        email: ct.email,
        company: (ct.clientId ? clientNameById.get(ct.clientId) : '') || pkg.client,
        badge: 'CRM',
      });
    }
    for (const cl of clients) {
      push({
        name: cl.name,
        email: cl.email,
        company: cl.name,
        badge: t.packages.sourceClient,
      });
    }
    for (const d of CONTACT_DIRECTORY) {
      push({ name: d.name, email: d.email, company: d.company });
    }
    return out;
  }, [project, clients, contacts, pkg.client]);

  const filteredDirectory = useMemo(() => {
    const q = recipientQuery.trim().toLowerCase();
    if (!q) return directoryEntries.slice(0, 12);
    return directoryEntries
      .filter(
        (e) =>
          e.name.toLowerCase().includes(q) ||
          e.email.toLowerCase().includes(q) ||
          e.company.toLowerCase().includes(q),
      )
      .slice(0, 20);
  }, [directoryEntries, recipientQuery]);

  const addRecipient = (name: string, email: string, company?: string) => {
    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) return;
    if (recipients.some((r) => r.email.toLowerCase() === cleanEmail.toLowerCase())) return;
    const derivedName =
      name.trim() ||
      cleanEmail
        .split('@')[0]
        .replace(/[._-]+/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());
    setRecipients((prev) => [
      ...prev,
      {
        id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        name: derivedName,
        email: cleanEmail,
        company: (company || pkg.client || '').trim(),
        token: prev.length === 0 ? shareToken : createTrackingToken(),
        status: 'not_visited',
        lastVisitedAt: null,
        openCount: 0,
        modelViews: {},
      },
    ]);
  };

  const handleAddManual = () => {
    if (!manualEmail.trim() || !manualEmail.includes('@')) return;
    addRecipient(manualName, manualEmail, pkg.client);
    setManualName('');
    setManualEmail('');
  };

  const removeRecipient = (id: string) => {
    setRecipients((prev) => prev.filter((r) => r.id !== id));
  };

  // Se l'utente ha digitato un'email valida senza premere "+", la includiamo automaticamente al momento dell'invio / generazione
  const resolveEffectiveRecipients = (): PackageRecipient[] => {
    const clean = manualEmail.trim();
    if (clean && clean.includes('@') && !recipients.some((r) => r.email.toLowerCase() === clean.toLowerCase())) {
      const derivedName =
        manualName.trim() ||
        clean
          .split('@')[0]
          .replace(/[._-]+/g, ' ')
          .replace(/\b\w/g, (c) => c.toUpperCase());
      return [
        ...recipients,
        {
          id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          name: derivedName,
          email: clean,
          company: pkg.client,
          token: recipients.length === 0 ? shareToken : createTrackingToken(),
          status: 'not_visited',
          lastVisitedAt: null,
          openCount: 0,
          modelViews: {},
        },
      ];
    }
    return recipients;
  };

  const handleGenerateCleanEmail = () => {
    const effRecipients = resolveEffectiveRecipients();
    const targetName = manualName.trim() || effRecipients[0]?.name;
    const generated = generateCoverPitch(pkg, models, settings, {
      recipientName: targetName,
      packageLink: packageUrl,
      lang,
    });
    setSubject(generated.emailSubject);
    setBody(generated.emailBody);
    onToast?.(t.packages.toastEmailGenerated);
  };

  const effectiveRecipientsForLinks = resolveEffectiveRecipients();
  const effectiveEmails = effectiveRecipientsForLinks.map((r) => r.email);
  const effectiveBody = body.trim()
    ? body
    : generateCoverPitch(pkg, models, settings, {
        recipientName: effectiveRecipientsForLinks[0]?.name,
        packageLink: packageUrl,
        lang,
      }).emailBody;

  const finalBodyWithLink = effectiveBody.includes(packageUrl)
    ? effectiveBody
    : `${effectiveBody.trim()}\n\n${packageUrl}`;

  const mailtoUrl = buildPackageMailtoUrl({
    emails: effectiveEmails,
    subject: subject.trim() || defaultSubject,
    body: finalBodyWithLink,
    url: packageUrl,
  });

  const waUrl = `https://wa.me/?text=${encodeURIComponent(finalBodyWithLink)}`;

  const handleCopyLink = () => {
    navigator.clipboard
      ?.writeText(packageUrl)
      .then(() => {
        setCopiedLink(true);
        onToast?.(t.packages.toastLinkCopied);
        setTimeout(() => setCopiedLink(false), 2200);
      })
      .catch(() => {});
  };

  const commitSend = (channel: 'email' | 'whatsapp') => {
    const nextRecipients = resolveEffectiveRecipients();
    if (nextRecipients.length !== recipients.length) {
      setRecipients(nextRecipients);
      setManualEmail('');
      setManualName('');
    }
    const now = new Date().toISOString();
    onCommitSend({
      status: 'sent',
      shareToken,
      shareMode: 'email',
      lastSentAt: now,
      emailSubject: subject.trim() || defaultSubject,
      emailBody: finalBodyWithLink,
      recipients: nextRecipients,
      channel,
    });
    setSentFeedback(channel);
    onToast?.(
      fmt(channel === 'email' ? t.packages.toastSentEmail : t.packages.toastSentWhatsApp, {
        title: pkg.title,
      }),
    );
  };

  const lastSentFormatted = pkg.lastSentAt
    ? (() => {
        const d = new Date(pkg.lastSentAt);
        return Number.isNaN(d.getTime())
          ? formatSentDateTime(pkg.lastSentAt)
          : d.toLocaleString(locale, {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });
      })()
    : null;

  return (
    <div className="fixed inset-0 z-[85] flex items-center justify-center p-3 sm:p-5">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-[1px]" onClick={onClose} />
      <div className="relative w-full max-w-2xl max-h-[92vh] bg-white rounded-2xl shadow-2xl border border-[#E5E5E5] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E5E5E5] bg-[#FAFAF9] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-[16px] font-semibold text-[#111111] tracking-tight">
                {t.packages.sendModalTitle}
              </h3>
              {lastSentFormatted && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-semibold text-emerald-800">
                  <Check className="w-3 h-3" /> {fmt(t.packages.sentAt, { date: lastSentFormatted })}
                </span>
              )}
            </div>
            <p className="text-[12px] text-[#6B6B6B] whitespace-normal break-words leading-snug mt-0.5">
              {pkg.title} · {pkg.client} · {pkg.items.length} {pkg.items.length === 1 ? t.common.talent : t.common.talents}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[#E5E5E5]/60 text-[#6B6B6B] cursor-pointer"
            aria-label={t.common.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* 1. Unique Shareable Link */}
          <div className="rounded-xl border border-[#E5E5E5] bg-[#FAFAF9] p-4 space-y-2">
            <div className="flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5 text-[#111111]" />
              <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A]">
                {t.packages.uniqueLink}
              </p>
            </div>
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
              <input
                type="text"
                readOnly
                value={packageUrl}
                onFocus={(e) => e.currentTarget.select()}
                className="flex-1 min-w-0 px-3 py-2 text-[12px] font-mono bg-white border border-[#E5E5E5] rounded-lg text-[#111111] outline-none"
              />
              <button
                type="button"
                onClick={handleCopyLink}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[12px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  copiedLink
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[#111111] text-white hover:bg-[#2A2A2A]'
                }`}
              >
                {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedLink ? t.common.copied : t.common.copyLink}
              </button>
            </div>
          </div>

          {/* 2. Recipients: Quick CRM picker + Manual Input */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-[#111111]" />
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A]">
                  {t.packages.recipients} ({recipients.length})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDirectory((v) => !v)}
                className="text-[11px] font-semibold text-[#111111] hover:underline cursor-pointer"
              >
                {showDirectory ? t.packages.hideDirectory : t.packages.showDirectory}
              </button>
            </div>

            {recipients.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {recipients.map((r) => (
                  <span
                    key={r.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#111111] text-white text-[11px] font-medium"
                  >
                    <span>{r.name}</span>
                    <span className="text-white/65">{r.email}</span>
                    <button
                      type="button"
                      onClick={() => removeRecipient(r.id)}
                      className="text-white/75 hover:text-white ml-0.5 cursor-pointer"
                      aria-label={tr(`Rimuovi ${r.name}`, `Remove ${r.name}`)}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="grid sm:grid-cols-[1fr_1.3fr_auto] gap-2">
              <input
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                placeholder={t.packages.recipientNamePlaceholder}
                className="px-3 py-2 text-[12px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#111111]"
              />
              <input
                type="email"
                value={manualEmail}
                onChange={(e) => setManualEmail(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddManual();
                  }
                }}
                placeholder={t.packages.recipientEmailPlaceholder}
                className="px-3 py-2 text-[12px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#111111]"
              />
              <button
                type="button"
                onClick={handleAddManual}
                disabled={!manualEmail.trim() || !manualEmail.includes('@')}
                className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg border border-[#E5E5E5] bg-white text-[12px] font-semibold text-[#111111] hover:border-[#111111] disabled:opacity-40 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> {t.common.add}
              </button>
            </div>

            {showDirectory && (
              <div className="rounded-xl border border-[#E5E5E5] bg-white overflow-hidden">
                <div className="p-2 border-b border-[#EFEFED] relative">
                  <Search className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    value={recipientQuery}
                    onChange={(e) => setRecipientQuery(e.target.value)}
                    placeholder={t.packages.searchContactsPlaceholder}
                    className="w-full pl-8 pr-3 py-1.5 text-[12px] bg-[#F8F8F7] rounded-lg outline-none"
                  />
                </div>
                <div className="max-h-40 overflow-y-auto divide-y divide-[#F0F0EE]">
                  {filteredDirectory.length === 0 ? (
                    <p className="px-3 py-4 text-center text-[11.5px] text-[#8A8A8A]">
                      {t.packages.noContactsFound}
                    </p>
                  ) : (
                    filteredDirectory.map((entry) => {
                      const alreadyAdded = recipients.some(
                        (r) => r.email.toLowerCase() === entry.email.toLowerCase(),
                      );
                      return (
                        <button
                          key={entry.email}
                          type="button"
                          disabled={alreadyAdded}
                          onClick={() => addRecipient(entry.name, entry.email, entry.company)}
                          className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-[#FAFAF9] disabled:opacity-50 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="text-[12px] font-semibold text-[#111111] whitespace-normal break-words leading-snug">
                              {entry.name}{' '}
                              <span className="font-normal text-[#8A8A8A]">· {entry.company}</span>
                            </p>
                            <p className="text-[11px] text-[#8A8A8A] break-all">{entry.email}</p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {entry.badge && (
                              <span className="px-1.5 py-0.5 rounded bg-[#F0F0EE] text-[9.5px] font-semibold text-[#6B6B6B]">
                                {entry.badge}
                              </span>
                            )}
                            {alreadyAdded ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Plus className="w-3.5 h-3.5 text-[#8A8A8A]" />
                            )}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {/* 3. Subject & Message + Unique Clean Email Generator */}
          <div className="space-y-2.5 pt-3 border-t border-[#E5E5E5]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A]">
                {t.packages.subjectAndBody}
              </p>
              <button
                type="button"
                onClick={handleGenerateCleanEmail}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111111] text-white text-[11px] font-semibold hover:bg-[#2A2A2A] cursor-pointer"
              >
                <Sparkles className="w-3 h-3" /> {t.packages.generateEmailBtn}
              </button>
            </div>
            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder={t.packages.emailSubjectPlaceholder}
              className="w-full px-3 py-2 text-[12.5px] font-medium bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#111111]"
            />
            <textarea
              rows={6}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={
                lang === 'en'
                  ? `Hello,\n\nwe are pleased to share the link below to view our talent selection:\n${packageUrl}\n\nPlease feel free to reach out for any further information.\nWarm regards,\n${settings.emailSignature?.trim() || settings.name}`
                  : `Buongiorno,\n\ncon piacere condividiamo di seguito il link per visionare la nostra selezione di talenti:\n${packageUrl}\n\nRestiamo a completa disposizione.\nUn cordiale saluto,\n${settings.emailSignature?.trim() || settings.name}`
              }
              className="w-full px-3 py-2.5 text-[12.5px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#111111] resize-none leading-relaxed"
            />
            {sentFeedback && (
              <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 flex items-center gap-2 text-[12px] font-medium text-emerald-800">
                <Check className="w-4 h-4 shrink-0" />
                <span>
                  {sentFeedback === 'email'
                    ? t.packages.statusUpdatedEmail
                    : t.packages.statusUpdatedWhatsApp}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Footer: Real Send Actions */}
        <div className="px-6 py-4 border-t border-[#E5E5E5] bg-[#FAFAF9] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-[12.5px] font-medium text-[#6B6B6B] hover:text-[#111111] cursor-pointer"
          >
            {t.common.close}
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => commitSend('whatsapp')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-900 text-[12.5px] font-semibold hover:bg-emerald-100 transition-colors"
            >
              <MessageCircle className="w-4 h-4" /> {t.packages.sendWhatsApp}
            </a>
            <a
              href={mailtoUrl}
              onClick={() => commitSend('email')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111111] text-white text-[12.5px] font-semibold hover:bg-[#2A2A2A] transition-colors"
            >
              <Mail className="w-4 h-4" /> {t.packages.sendEmail}
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

import { useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Check,
  Copy,
  Eye,
  Mail,
  MessageCircle,
  Pencil,
  Send,
  Trash2,
} from 'lucide-react';
import type { Model } from '../../lib/types';
import type { BookingProject } from '../../lib/bookingTypes';
import {
  PACKAGE_BUCKET_LABELS,
  PACKAGE_STATUS_LABELS,
  PACKAGE_STATUS_STYLES,
  buildPackageMailtoUrl,
  buildPackageShareUrl,
  formatPackageDateRangeLabel,
  getPackageBucket,
  isPackageExpired,
  type CuratedPackage,
  type PackageBucket,
} from '../../lib/packageTypes';
import { useI18n, translatePackageStatus } from '../../lib/i18n';

const BUCKET_ORDER: PackageBucket[] = ['draft', 'sent', 'archived'];

interface TabsProps {
  activeBucket: PackageBucket;
  counts: Record<PackageBucket, number>;
  onChange: (bucket: PackageBucket) => void;
}

export function PackageStatusTabs({ activeBucket, counts, onChange }: TabsProps) {
  const { tr } = useI18n();
  const bucketLabels: Record<PackageBucket, string> = {
    draft: tr('Bozze', 'Drafts'),
    sent: tr('Inviati', 'Sent'),
    archived: tr('Archiviati', 'Archived'),
  };
  return (
    <div
      role="tablist"
      aria-label={tr('Stato Smart Packages', 'Smart Packages Status')}
      className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#EFEFED] border border-[#E5E5E5]/70 max-w-full w-fit"
    >
      {BUCKET_ORDER.map((bucket) => {
        const active = activeBucket === bucket;
        return (
          <button
            key={bucket}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(bucket)}
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-[12px] font-semibold transition-all whitespace-nowrap shrink-0 min-w-fit w-auto cursor-pointer ${
              active
                ? 'bg-white text-[#111111] shadow-sm'
                : 'text-[#6B6B6B] hover:text-[#111111]'
            }`}
          >
            <span>{bucketLabels[bucket] ?? PACKAGE_BUCKET_LABELS[bucket]}</span>
            <span
              className={`tabular-nums text-[11px] font-semibold px-1.5 py-0.5 rounded-md ${
                active ? 'bg-[#111111] text-white' : 'bg-[#E5E5E5]/80 text-[#6B6B6B]'
              }`}
            >
              {counts[bucket]}
            </span>
          </button>
        );
      })}
    </div>
  );
}

interface CardProps {
  pkg: CuratedPackage;
  models: Model[];
  project?: BookingProject;
  hideProjectBadge?: boolean;
  onOpenEditor?: () => void;
  onOpenClientPortal?: () => void;
  onOpenRecipients?: () => void;
  onSendPackage?: () => void;
  onToggleArchive?: () => void;
  onDuplicate?: () => void;
  onDelete?: () => void;
  onToast?: (msg: string) => void;
}

function formatShortDate(dateValue: string, locale = 'it-IT'): string {
  if (!dateValue) return '—';
  const dt = new Date(dateValue.length === 10 ? `${dateValue}T00:00:00` : dateValue);
  if (Number.isNaN(dt.getTime())) return dateValue;
  return dt.toLocaleDateString(locale, { day: '2-digit', month: 'short', year: 'numeric' });
}

function ThumbnailTile({ model }: { model: Model }) {
  const [imgFailed, setImgFailed] = useState(false);
  const initials = model.name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="relative group/thumb shrink-0" title={model.name}>
      {!imgFailed && model.cover ? (
        <img
          src={model.cover}
          alt={model.name}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-[44px] h-[56px] rounded-md object-cover border border-[#E5E5E5] bg-[#F8F8F7] transition-transform duration-150 group-hover/thumb:-translate-y-0.5"
        />
      ) : (
        <div className="w-[44px] h-[56px] rounded-md border border-[#E5E5E5] bg-[#F4F4F2] flex items-center justify-center text-[10px] font-semibold text-[#6B6B6B]">
          {initials}
        </div>
      )}
      <span
        role="tooltip"
        className="pointer-events-none opacity-0 group-hover/thumb:opacity-100 transition-opacity duration-150 absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#111111] px-2 py-0.5 text-[10px] font-medium text-white shadow-md z-20"
      >
        {model.name}
      </span>
    </div>
  );
}

const MAX_THUMBS = 10;

export default function PackageListCard({
  pkg,
  models,
  project,
  hideProjectBadge = false,
  onOpenEditor,
  onOpenClientPortal,
  onOpenRecipients,
  onSendPackage,
  onToggleArchive,
  onDuplicate,
  onDelete,
  onToast,
}: CardProps) {
  const { lang, locale, t, tr } = useI18n();
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const modelMap = new Map(models.map((m) => [m.id, m]));
  const pkgModels = pkg.items
    .map((item) => modelMap.get(item.modelId))
    .filter((m): m is Model => Boolean(m));

  const visibleModels = pkgModels.slice(0, MAX_THUMBS);
  const overflowCount = Math.max(0, pkgModels.length - MAX_THUMBS);

  const bucket = getPackageBucket(pkg);
  const isArchived = bucket === 'archived';
  const expired = isPackageExpired(pkg.expiresAt);
  const visitedCount = pkg.recipients.filter((r) => r.status === 'visited').length;
  const shortlistCount = pkg.feedbacks.filter((f) => f.state !== 'none').length;

  const trackedUrl = buildPackageShareUrl(pkg);
  const waText = encodeURIComponent(
    `Ciao! Ecco lo Smart Package "${pkg.title}" per ${pkg.client} (${pkg.items.length} talenti): ${trackedUrl}`,
  );
  const mailTo = buildPackageMailtoUrl({
    emails: pkg.recipients.map((r) => r.email),
    subject: pkg.emailSubject,
    body: pkg.emailBody,
    url: trackedUrl,
  });

  const handleCopyLink = () => {
    navigator.clipboard?.writeText(trackedUrl).catch(() => {});
    setCopied(true);
    onToast?.('Link tracciato copiato negli appunti');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <article className="rounded-2xl border border-[#E5E5E5] bg-white px-5 py-4 transition-colors hover:border-[#C8C8C8] space-y-3">
      {/* Row 1: Top Header — Title & Badges Left | Quick Actions Right */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="min-w-0 flex flex-wrap items-center gap-2">
          {onOpenEditor ? (
            <button
              type="button"
              onClick={onOpenEditor}
              className="text-left text-[15px] font-semibold text-[#111111] tracking-tight hover:underline whitespace-normal break-words leading-snug cursor-pointer"
            >
              {pkg.title}
            </button>
          ) : (
            <h3 className="text-[15px] font-semibold text-[#111111] tracking-tight whitespace-normal break-words leading-snug">
              {pkg.title}
            </h3>
          )}

          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border w-auto min-w-fit whitespace-nowrap shrink-0 ${PACKAGE_STATUS_STYLES[isArchived && pkg.status !== 'expired' ? 'archived' : pkg.status]}`}
          >
            {isArchived && pkg.status !== 'expired'
              ? tr('Archiviato', 'Archived')
              : translatePackageStatus(pkg.status, lang) || PACKAGE_STATUS_LABELS[pkg.status]}
          </span>

          {project && !hideProjectBadge && (
            <span className="px-2 py-0.5 rounded-full bg-[#F8F8F7] border border-[#E5E5E5] text-[10px] font-medium text-[#525252] w-auto whitespace-normal break-words leading-tight">
              {project.client}
            </span>
          )}
        </div>

        {/* Right Quick Actions — aligned on same top row */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {onOpenEditor && (
            <button
              type="button"
              onClick={onOpenEditor}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11.5px] font-medium text-[#111111] hover:border-[#111111] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5 text-[#6B6B6B]" />
              <span>{tr('Apri Editor', 'Open Editor')}</span>
            </button>
          )}

          {onOpenClientPortal && (
            <button
              type="button"
              onClick={onOpenClientPortal}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#111111] text-white text-[11.5px] font-medium hover:bg-[#2A2A2A] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{t.common.preview}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleCopyLink}
            title={tr('Copia link tracciato', 'Copy tracked link')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11.5px] font-medium text-[#111111] hover:border-[#111111] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-[#6B6B6B]" />
            )}
            <span>{copied ? t.common.copied : t.common.copyLink}</span>
          </button>

          {onSendPackage && !isArchived && (
            <button
              type="button"
              onClick={onSendPackage}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111111] text-white text-[11.5px] font-semibold hover:bg-[#2A2A2A] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{t.packages.sendPackage}</span>
            </button>
          )}

          {onOpenRecipients ? (
            <button
              type="button"
              onClick={onOpenRecipients}
              title="Gestisci destinatari e link tracciati"
              className="inline-flex items-center justify-center p-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[#525252] hover:text-[#111111] hover:border-[#111111] cursor-pointer"
              aria-label={`Destinatari per ${pkg.title}`}
            >
              <Mail className="w-3.5 h-3.5" />
            </button>
          ) : (
            <a
              href={mailTo}
              title="Invia via Email"
              className="inline-flex items-center justify-center p-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[#525252] hover:text-[#111111] hover:border-[#111111]"
              aria-label={`Invia email per ${pkg.title}`}
            >
              <Mail className="w-3.5 h-3.5" />
            </a>
          )}

          <a
            href={`https://wa.me/?text=${waText}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => onToast?.('Messaggio WhatsApp pronto con link tracciato')}
            title="Condividi via WhatsApp"
            className="inline-flex items-center justify-center p-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
            aria-label={`Condividi ${pkg.title} su WhatsApp`}
          >
            <MessageCircle className="w-3.5 h-3.5" />
          </a>

          {onToggleArchive && (
            <button
              type="button"
              onClick={onToggleArchive}
              title={isArchived ? 'Ripristina in Bozza' : 'Archivia package'}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11.5px] font-medium text-[#525252] hover:text-[#111111] hover:border-[#111111] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isArchived ? (
                <>
                  <ArchiveRestore className="w-3.5 h-3.5" />
                  <span>Ripristina</span>
                </>
              ) : (
                <>
                  <Archive className="w-3.5 h-3.5" />
                  <span>Archivia</span>
                </>
              )}
            </button>
          )}

          {onDuplicate && (
            <button
              type="button"
              onClick={onDuplicate}
              title="Duplica package"
              aria-label={`Duplica ${pkg.title}`}
              className="inline-flex items-center justify-center p-1.5 rounded-lg text-[#8A8A8A] hover:text-[#111111] hover:bg-[#F8F8F7] cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
          )}

          {onDelete && (
            confirmDelete ? (
              <div className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-red-50 border border-red-200 text-[11px] shrink-0">
                <span className="font-semibold text-red-800">Eliminare?</span>
                <button
                  type="button"
                  onClick={() => {
                    onDelete();
                    setConfirmDelete(false);
                  }}
                  className="px-1.5 py-0.5 rounded bg-red-600 text-white font-semibold cursor-pointer"
                >
                  Sì
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-1.5 py-0.5 rounded bg-white border border-red-200 text-red-800 cursor-pointer"
                >
                  No
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                title="Elimina package"
                aria-label={`Elimina ${pkg.title}`}
                className="inline-flex items-center justify-center p-1.5 rounded-lg text-[#A3A3A3] hover:text-red-600 hover:bg-red-50 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )
          )}
        </div>
      </div>

      {/* Row 2: Clean Metadata Line (unboxed text with typographic separators) */}
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-[#737373] tabular-nums">
        <span>{tr('Creato', 'Created')} {formatShortDate(pkg.createdAt, locale)}</span>
        <span aria-hidden="true" className="text-[#D4D4D4]">·</span>
        <span className={expired && !isArchived ? 'text-red-600 font-medium' : ''}>
          {expired ? tr('Scaduto il', 'Expired') : tr('Scade', 'Expires')} {formatShortDate(pkg.expiresAt, locale)}
        </span>
        <span aria-hidden="true" className="text-[#D4D4D4]">·</span>
        <span>
          {pkg.items.length} {pkg.items.length === 1 ? t.common.talent : t.common.talents}
        </span>
        <span aria-hidden="true" className="text-[#D4D4D4]">·</span>
        <span>
          {pkg.recipients.length === 0
            ? tr('Nessun destinatario', 'No recipients')
            : `${visitedCount}/${pkg.recipients.length} ${tr('aperture', 'views')}`}
        </span>
        {pkg.shootStartDate && (
          <>
            <span aria-hidden="true" className="text-[#D4D4D4]">·</span>
            <span className="text-[#111111] font-medium">
              {tr('Shooting', 'Shoot')} {formatPackageDateRangeLabel(pkg.shootStartDate, pkg.shootEndDate)}
            </span>
          </>
        )}
        {shortlistCount > 0 && (
          <>
            <span aria-hidden="true" className="text-[#D4D4D4]">·</span>
            <span className="text-[#111111] font-medium">
              {shortlistCount} {shortlistCount === 1 ? tr('preferenza cliente', 'client pick') : tr('preferenze cliente', 'client picks')}
            </span>
          </>
        )}
      </div>

      {/* Row 3: Bottom Strip — Compact 44x56px (3:4) Portrait Thumbnails */}
      <div className="pt-3 border-t border-[#F0F0EE] flex flex-wrap items-center gap-2">
        {visibleModels.length > 0 ? (
          <>
            {visibleModels.map((m) => (
              <ThumbnailTile key={m.id} model={m} />
            ))}
            {overflowCount > 0 && (
              <div
                className="w-[44px] h-[56px] rounded-md border border-[#E5E5E5] bg-[#F4F4F2] flex items-center justify-center text-[11px] font-semibold text-[#525252] tabular-nums shrink-0"
                title={`Altri ${overflowCount} talenti inclusi nel package`}
              >
                +{overflowCount}
              </div>
            )}
          </>
        ) : (
          <p className="text-[11.5px] text-[#8A8A8A]">
            Nessun talento incluso — aggiungi modelle dall&apos;editor.
          </p>
        )}
      </div>
    </article>
  );
}

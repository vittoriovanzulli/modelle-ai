import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Link2,
  Mail,
  Send,
} from 'lucide-react';
import {
  buildPackageMailtoUrl,
  buildPackageShareUrl,
  type CuratedPackage,
} from '../../lib/packageTypes';

interface Props {
  pkg: CuratedPackage;
  mode: 'link' | 'email';
  onOpenClientPortal?: (pkgId: string) => void;
  onOpenEditor?: (pkgId: string) => void;
  onClose: () => void;
}

export default function PackageShareReadyView({
  pkg,
  mode,
  onOpenClientPortal,
  onOpenEditor,
  onClose,
}: Props) {
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedFullEmail, setCopiedFullEmail] = useState(false);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  const shareUrl = buildPackageShareUrl(pkg);
  const recipients = pkg.recipients;
  const emailList = recipients.map((r) => r.email);
  const fullEmailBody = pkg.emailBody.includes(shareUrl)
    ? pkg.emailBody
    : `${pkg.emailBody.trim()}\n\nLink riservato al package:\n${shareUrl}`;
  const mailtoUrl = buildPackageMailtoUrl({
    emails: emailList,
    subject: pkg.emailSubject,
    body: pkg.emailBody,
    url: shareUrl,
  });

  // In modalità "Copia Link", copia automaticamente negli appunti appena il package viene creato
  useEffect(() => {
    if (mode === 'link') {
      navigator.clipboard
        ?.writeText(shareUrl)
        .then(() => {
          setCopiedUrl(true);
          setTimeout(() => setCopiedUrl(false), 3000);
        })
        .catch(() => {});
    }
  }, [mode, shareUrl]);

  const copyText = (text: string, onDone: () => void) => {
    navigator.clipboard
      ?.writeText(text)
      .then(() => {
        onDone();
        setTimeout(() => {}, 0);
      })
      .catch(() => {});
  };

  return (
    <div className="px-6 py-6 space-y-5">
      <div className="flex items-start gap-3">
        <div
          className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
            mode === 'email' ? 'bg-sky-50 text-sky-700' : 'bg-emerald-50 text-emerald-700'
          }`}
        >
          {mode === 'email' ? <Send className="w-5 h-5" /> : <Link2 className="w-5 h-5" />}
        </div>
        <div className="min-w-0">
          <h4 className="text-[15px] font-semibold text-[#111111]">
            {mode === 'email'
              ? 'Package creato e pronto per l’invio'
              : 'Package creato — link pronto da copiare'}
          </h4>
          <p className="text-[12px] text-[#6B6B6B] mt-0.5 leading-relaxed">
            {mode === 'email'
              ? `Registrato come inviato a ${recipients.length} destinatari${recipients.length === 1 ? 'o' : ''} con link univoci tracciati. Completa la spedizione aprendo il tuo client email o copiando il messaggio.`
              : 'Incolla questo link riservato nella tua mail separata, WhatsApp o chat. Scadenza attiva fino al ' + pkg.expiresAt + '.'}
          </p>
        </div>
      </div>

      {/* Shareable URL box */}
      <div className="rounded-xl border border-[#E5E5E5] bg-[#FAFAF9] p-3.5 space-y-2">
        <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A]">
          {mode === 'email' && recipients.length > 0 ? 'Link tracciato principale' : 'Link condivisibile'}
        </p>
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
          <input
            type="text"
            readOnly
            value={shareUrl}
            onFocus={(e) => e.currentTarget.select()}
            className="flex-1 min-w-0 px-3 py-2 text-[12px] font-mono bg-white border border-[#E5E5E5] rounded-lg text-[#111111] outline-none"
          />
          <button
            type="button"
            onClick={() =>
              copyText(shareUrl, () => {
                setCopiedUrl(true);
                setTimeout(() => setCopiedUrl(false), 2500);
              })
            }
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[12px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              copiedUrl
                ? 'bg-emerald-600 text-white'
                : 'bg-[#111111] text-white hover:bg-[#2A2A2A]'
            }`}
          >
            {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedUrl ? 'Copiato!' : 'Copia Link'}
          </button>
        </div>
      </div>

      {/* Email recipients & direct mailto dispatch */}
      {mode === 'email' && (
        <div className="rounded-xl border border-[#E5E5E5] bg-white p-4 space-y-3">
          {recipients.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A]">
                Destinatari ({recipients.length})
              </p>
              <div className="space-y-1.5 max-h-32 overflow-y-auto">
                {recipients.map((rec) => {
                  const recUrl = buildPackageShareUrl(pkg, rec.token);
                  const isCopied = copiedToken === rec.token;
                  return (
                    <div
                      key={rec.id}
                      className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#F8F8F7] border border-[#EFEFED]"
                    >
                      <div className="min-w-0">
                        <p className="text-[12px] font-semibold text-[#111111] break-all">{rec.email}</p>
                        <p className="text-[10.5px] text-[#8A8A8A] whitespace-normal break-words leading-snug">{rec.name}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          copyText(recUrl, () => {
                            setCopiedToken(rec.token);
                            setTimeout(() => setCopiedToken(null), 2000);
                          })
                        }
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[#E5E5E5] bg-white text-[10.5px] font-semibold text-[#111111] hover:border-[#111111] shrink-0 cursor-pointer"
                      >
                        {isCopied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                        {isCopied ? 'Copiato' : 'Link'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-1 pt-2 border-t border-[#F0F0EE]">
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A]">
              Oggetto &amp; testo pronti
            </p>
            <p className="text-[12px] font-semibold text-[#111111]">{pkg.emailSubject}</p>
            <p className="text-[11.5px] text-[#6B6B6B] whitespace-pre-line break-words">{fullEmailBody}</p>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            {emailList.length > 0 && (
              <a
                href={mailtoUrl}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A]"
              >
                <Mail className="w-3.5 h-3.5" /> Apri in Client Email
              </a>
            )}
            <button
              type="button"
              onClick={() =>
                copyText(`Oggetto: ${pkg.emailSubject}\n\n${fullEmailBody}`, () => {
                  setCopiedFullEmail(true);
                  setTimeout(() => setCopiedFullEmail(false), 2500);
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E5E5E5] bg-white text-[12px] font-semibold text-[#111111] hover:border-[#111111] cursor-pointer"
            >
              {copiedFullEmail ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedFullEmail ? 'Testo copiato!' : 'Copia Oggetto + Testo'}
            </button>
          </div>
        </div>
      )}

      {/* Footer Navigation */}
      <div className="pt-3 border-t border-[#E5E5E5] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {onOpenClientPortal && (
            <button
              type="button"
              onClick={() => {
                onOpenClientPortal(pkg.id);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[12px] font-semibold text-[#111111] hover:border-[#111111] cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Client View
            </button>
          )}
          {onOpenEditor && (
            <button
              type="button"
              onClick={() => {
                onOpenEditor(pkg.id);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[12px] font-semibold text-[#111111] hover:border-[#111111] cursor-pointer"
            >
              Apri Editor
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-lg bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A] cursor-pointer"
        >
          Fatto
        </button>
      </div>
    </div>
  );
}

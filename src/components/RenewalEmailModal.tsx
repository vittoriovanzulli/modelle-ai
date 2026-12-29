import { useEffect, useState } from 'react';
import { Check, Copy, Mail, MessageCircle, Sparkles, X } from 'lucide-react';
import {
  formatItalianShortDate,
  generateRenewalEmail,
  type UsageRightsContract,
} from '../lib/usageRightsTypes';
import type { Model } from '../lib/types';
import { useI18n } from '../lib/i18n';

interface Props {
  contract: UsageRightsContract;
  model?: Model;
  agencyName: string;
  bookerName: string;
  emailSignature?: string;
  onSend: (via: 'Email' | 'WhatsApp', extensionMonths: 6 | 12, proposedFeeEur: number) => void;
  onClose: () => void;
}

export default function RenewalEmailModal({
  contract,
  model,
  agencyName,
  bookerName,
  emailSignature,
  onSend,
  onClose,
}: Props) {
  const { t, lang, fmt } = useI18n();
  const [extensionMonths, setExtensionMonths] = useState<6 | 12>(6);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [proposedFeeEur, setProposedFeeEur] = useState(0);
  const [whatsappText, setWhatsappText] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const draft = generateRenewalEmail({
      contract,
      model,
      extensionMonths,
      agencyName,
      bookerName,
      emailSignature,
      lang,
    });
    setSubject(draft.subject);
    setBody(draft.body);
    setProposedFeeEur(draft.proposedFeeEur);
    setWhatsappText(draft.whatsappText);
  }, [contract, model, extensionMonths, agencyName, bookerName, emailSignature, lang]);

  const copyAll = () => {
    navigator.clipboard?.writeText(`${subject}\n\n${body}`).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-2xl max-h-[90vh] bg-white rounded-2xl shadow-2xl border border-[#E5E5E5] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E5E5E5] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-[#111111] text-white flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8A8A8A]">
                {t.ai.renewalSubtitle}
              </p>
              <h2 className="text-[16px] font-semibold text-[#111111] tracking-tight">
                {t.ai.renewalTitle} — {contract.client}
              </h2>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[#F8F8F7] text-[#6B6B6B]">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3">
            <div>
              <p className="text-[12px] font-semibold text-amber-900">
                {contract.campaignTitle} · {model?.name ?? t.common.model}
              </p>
              <p className="text-[11px] text-amber-800">
                {t.ai.currentExpiry} <strong>{formatItalianShortDate(contract.expirationDate)}</strong> ·{' '}
                {contract.territory}
              </p>
            </div>
            <div className="flex rounded-lg bg-white border border-amber-200 p-0.5">
              {([6, 12] as Array<6 | 12>).map((m) => (
                <button
                  key={m}
                  onClick={() => setExtensionMonths(m)}
                  className={`px-3 py-1 rounded-md text-[11.5px] font-bold transition-colors ${
                    extensionMonths === m
                      ? 'bg-[#111111] text-white'
                      : 'text-amber-900 hover:bg-amber-50'
                  }`}
                >
                  {fmt(t.ai.monthsPlus, { n: m })}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[10.5px] font-bold uppercase tracking-wider text-[#8A8A8A]">
              {t.ai.emailSubject}
            </label>
            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-[#F8F8F7] border border-[#E5E5E5] text-[13px] font-medium outline-none focus:bg-white focus:border-[#111111]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[10.5px] font-bold uppercase tracking-wider text-[#8A8A8A]">
              {t.ai.emailBodyEditable}
            </label>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={11}
              className="w-full px-3.5 py-3 rounded-xl bg-[#F8F8F7] border border-[#E5E5E5] text-[12.5px] leading-relaxed outline-none focus:bg-white focus:border-[#111111] resize-none"
            />
          </div>

          <div className="rounded-xl border border-[#E5E5E5] bg-[#FAFAF9] p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#8A8A8A] mb-1">
              {t.ai.whatsappPreview}
            </p>
            <p className="text-[11.5px] text-[#525252] leading-snug">{whatsappText}</p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[#E5E5E5] bg-[#FAFAF9] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <button
            onClick={copyAll}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E5E5E5] bg-white text-[12px] font-semibold text-[#111111] hover:border-[#111111]"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? t.common.copied : t.common.copyText}
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={() => onSend('WhatsApp', extensionMonths, proposedFeeEur)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-[12px] font-semibold hover:bg-emerald-700"
            >
              <MessageCircle className="w-3.5 h-3.5" /> {t.ai.sendWhatsApp}
            </button>
            <button
              onClick={() => onSend('Email', extensionMonths, proposedFeeEur)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A]"
            >
              <Mail className="w-3.5 h-3.5" /> {t.ai.sendRenewalEmail}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

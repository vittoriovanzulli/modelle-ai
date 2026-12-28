import { useState } from 'react';
import { CheckCircle2, Clock, Eye, EyeOff, Pencil, ShieldCheck, Sparkles, Trash2 } from 'lucide-react';
import {
  formatItalianShortDate,
  getContractStatus,
  getDaysUntilExpiration,
  getRightsProgressPct,
  type UsageRightsContract,
} from '../../lib/usageRightsTypes';

interface Props {
  contracts: UsageRightsContract[];
  onProposeRenewal: (contract: UsageRightsContract) => void;
  onDismissAlert?: (contractId: string) => void;
  onRestoreAlert?: (contractId: string) => void;
  onEditContract?: (contract: UsageRightsContract) => void;
  onDeleteContract?: (contractId: string) => void;
}

const STATUS_STYLE = {
  active: { label: 'Attivo', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200', bar: 'bg-emerald-600' },
  expiring: { label: 'In scadenza', badge: 'bg-amber-50 text-amber-800 border-amber-200', bar: 'bg-amber-500' },
  expired: { label: 'Scaduto', badge: 'bg-neutral-100 text-neutral-600 border-neutral-200', bar: 'bg-neutral-400' },
};

export default function RightsTab({
  contracts,
  onProposeRenewal,
  onDismissAlert,
  onRestoreAlert,
  onEditContract,
  onDeleteContract,
}: Props) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const sorted = [...contracts].sort((a, b) => {
    const da = getDaysUntilExpiration(a) ?? 9999;
    const db = getDaysUntilExpiration(b) ?? 9999;
    return da - db;
  });

  if (!sorted.length) {
    return (
      <div className="py-12 text-center rounded-2xl border border-dashed border-[#D4D4D4] bg-[#FAFAF9] space-y-2">
        <ShieldCheck className="w-8 h-8 text-[#B0B0B0] mx-auto" />
        <p className="text-[13.5px] font-semibold text-[#111111]">
          Nessun contratto diritti d&apos;uso attivo per questa modella.
        </p>
        <p className="text-[12px] text-[#8A8A8A] max-w-sm mx-auto">
          I diritti e le eventuali esclusive vengono salvati automaticamente ogni volta che un&apos;opzione viene confermata come Job.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-[#8A8A8A]">
            Usage &amp; Exclusivity Radar
          </p>
          <p className="text-[12.5px] text-[#6B6B6B]">
            Timeline contratti diritti d&apos;uso, esclusive merceologiche attive e rinnovi consigliati.
          </p>
        </div>
        <span className="px-2.5 py-1 rounded-lg bg-[#F8F8F7] border border-[#E5E5E5] text-[11px] font-bold text-[#111111]">
          {sorted.length} contratt{sorted.length === 1 ? 'o' : 'i'}
        </span>
      </div>

      <div className="space-y-3">
        {sorted.map((c) => {
          const st = getContractStatus(c);
          const meta = STATUS_STYLE[st];
          const days = getDaysUntilExpiration(c);
          const pct = getRightsProgressPct(c);
          const proposal = c.renewalProposal;
          const isConfirming = confirmDeleteId === c.id;

          return (
            <div
              key={c.id}
              className={`rounded-2xl border p-4 space-y-3 ${
                proposal
                  ? 'border-emerald-200 bg-emerald-50/30'
                  : st === 'expiring' && !c.reminderDismissed
                    ? 'border-amber-200 bg-amber-50/30'
                    : 'border-[#E5E5E5] bg-white'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded bg-[#111111] text-white text-[9.5px] font-bold uppercase tracking-wider">
                      {c.client}
                    </span>
                    <span className={`px-2 py-0.5 rounded border text-[9.5px] font-bold uppercase ${meta.badge}`}>
                      {meta.label}
                      {days !== null && days >= 0 && ` · ${days} gg`}
                    </span>
                    {proposal && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[9.5px] font-bold uppercase">
                        <CheckCircle2 className="w-3 h-3" /> Proposta inviata ({proposal.via})
                      </span>
                    )}
                    {c.reminderDismissed && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-neutral-100 border border-neutral-200 text-neutral-600 text-[9.5px] font-bold uppercase">
                        <EyeOff className="w-3 h-3" /> Avviso nascosto
                      </span>
                    )}
                    {c.exclusivityEnabled && c.exclusivityCategory && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-50 border border-red-200 text-red-700 text-[9.5px] font-bold uppercase">
                        <ShieldCheck className="w-3 h-3" /> Esclusiva {c.exclusivityCategory}
                      </span>
                    )}
                  </div>
                  <h4 className="text-[14px] font-semibold text-[#111111] mt-1.5">{c.campaignTitle}</h4>
                  <p className="text-[11.5px] text-[#6B6B6B] mt-0.5">
                    {c.channels.join(', ')} · {c.territory} · Valore stimato €{c.estimatedValueEur.toLocaleString('it-IT')}
                  </p>
                  {proposal && (
                    <p className="text-[11.5px] font-medium text-emerald-700 mt-1">
                      Proposta di rinnovo inviata il {new Date(proposal.sentAt).toLocaleDateString('it-IT')} via {proposal.via} · +{proposal.extensionMonths} mesi · €{proposal.proposedFeeEur.toLocaleString('it-IT')}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {isConfirming ? (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-50 border border-red-200 text-[11px]">
                      <span className="font-semibold text-red-800">Eliminare?</span>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteContract?.(c.id);
                          setConfirmDeleteId(null);
                        }}
                        className="px-2 py-0.5 rounded bg-red-600 text-white font-semibold"
                      >
                        Sì
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-0.5 rounded bg-white border border-red-200 text-red-800"
                      >
                        No
                      </button>
                    </div>
                  ) : (
                    <>
                      {(st === 'expiring' || st === 'active') && c.expirationDate && (
                        <button
                          onClick={() => onProposeRenewal(c)}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11.5px] font-semibold transition-colors whitespace-nowrap ${
                            st === 'expiring' && !proposal
                              ? 'bg-[#111111] text-white hover:bg-[#2A2A2A]'
                              : 'border border-[#E5E5E5] bg-white text-[#111111] hover:border-[#111111]'
                          }`}
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          {proposal ? 'Rinvia Proposta' : 'Proponi Rinnovo (Upsell)'}
                        </button>
                      )}
                      {st === 'expiring' && !c.reminderDismissed && onDismissAlert && (
                        <button
                          type="button"
                          onClick={() => onDismissAlert(c.id)}
                          title="Nascondi avviso dal radar"
                          className="p-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[#6B6B6B] hover:text-[#111111] hover:border-[#111111]"
                        >
                          <EyeOff className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {c.reminderDismissed && onRestoreAlert && (
                        <button
                          type="button"
                          onClick={() => onRestoreAlert(c.id)}
                          title="Riattiva avviso nel radar"
                          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11px] font-medium text-[#525252] hover:text-[#111111] hover:border-[#111111]"
                        >
                          <Eye className="w-3.5 h-3.5" /> Riattiva
                        </button>
                      )}
                      {onEditContract && (
                        <button
                          type="button"
                          onClick={() => onEditContract(c)}
                          title="Modifica contratto diritti"
                          className="p-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[#6B6B6B] hover:text-[#111111] hover:border-[#111111]"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {onDeleteContract && (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(c.id)}
                          title="Elimina contratto diritti"
                          className="p-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[#8A8A8A] hover:text-red-600 hover:bg-red-50 hover:border-red-200"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Temporal progress bar */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10.5px] text-[#8A8A8A]">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" /> Inizio: {formatItalianShortDate(c.rightsStartDate)}
                  </span>
                  <span className="font-semibold text-[#111111]">
                    Scadenza: {formatItalianShortDate(c.expirationDate)}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-[#EFEFED] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${meta.bar}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              {c.notes && (
                <p className="text-[11.5px] text-[#6B6B6B] border-l-2 border-[#E5E5E5] pl-3">
                  {c.notes}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

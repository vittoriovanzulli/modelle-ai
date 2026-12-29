import { useMemo, useState } from 'react';
import {
  CalendarCheck2,
  CalendarDays,
  Clock,
  Euro,
  Globe2,
  Inbox,
  MapPin,
  X,
  XCircle,
} from 'lucide-react';
import {
  OPTION_TYPE_LABELS,
  formatCurrencyEur,
  formatRequestedUsageSummary,
  type ClientRequest,
  type ClientRequestStatus,
} from '../lib/clientRequestsTypes';
import type { Model } from '../lib/types';

interface Props {
  open: boolean;
  requests: ClientRequest[];
  models: Model[];
  onApproveAndPlace: (request: ClientRequest) => void;
  onDecline: (requestId: string) => void;
  onClose: () => void;
}

const STATUS_BADGE: Record<ClientRequestStatus, { label: string; style: string }> = {
  pending: {
    label: 'In attesa',
    style: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  approved: {
    label: 'Approvata',
    style: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  declined: {
    label: 'Gestita / Declinata',
    style: 'bg-neutral-100 text-neutral-600 border-neutral-200',
  },
};

export default function ClientRequestsInboxDrawer({
  open,
  requests,
  models,
  onApproveAndPlace,
  onDecline,
  onClose,
}: Props) {
  const [filter, setFilter] = useState<'all' | ClientRequestStatus>('pending');
  const modelMap = useMemo(() => new Map(models.map((m) => [m.id, m])), [models]);

  if (!open) return null;

  const pendingCount = requests.filter((r) => r.status === 'pending').length;
  const visible = requests
    .filter((r) => (filter === 'all' ? true : r.status === filter))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div className="fixed inset-0 z-[85] flex justify-end bg-black/45 backdrop-blur-sm">
      <div className="w-full h-full md:max-w-xl bg-white shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-[#E5E5E5] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-[#111111] text-white flex items-center justify-center shrink-0">
              <Inbox className="w-4 h-4" />
            </span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8A8A8A]">
                Casting Room Sync
              </p>
              <h2 className="text-[17px] font-semibold text-[#111111] tracking-tight">
                Client Requests Inbox ({pendingCount})
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-[#F8F8F7] text-[#6B6B6B]"
            aria-label="Chiudi inbox"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter pills */}
        <div className="px-5 sm:px-6 py-3 border-b border-[#EFEFED] bg-[#FAFAF9] flex items-center gap-1.5 overflow-x-auto shrink-0">
          {(
            [
              ['pending', `In attesa (${pendingCount})`],
              ['approved', 'Approvate'],
              ['declined', 'Declinate'],
              ['all', `Tutte (${requests.length})`],
            ] as Array<['all' | ClientRequestStatus, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setFilter(id)}
              className={`px-3 py-1.5 rounded-lg text-[11.5px] font-semibold whitespace-nowrap transition-colors ${
                filter === id
                  ? 'bg-[#111111] text-white'
                  : 'bg-white border border-[#E5E5E5] text-[#6B6B6B] hover:text-[#111111]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-[#F8F8F7]">
          {visible.length === 0 ? (
            <div className="py-16 text-center space-y-2">
              <Inbox className="w-8 h-8 text-[#C5C5C5] mx-auto" />
              <p className="text-[13.5px] font-medium text-[#111111]">
                Nessuna richiesta in questa sezione.
              </p>
              <p className="text-[12px] text-[#8A8A8A]">
                Le richieste inviate dal Client Presentation Portal appariranno qui in tempo reale.
              </p>
            </div>
          ) : (
            visible.map((req) => {
              const badge = STATUS_BADGE[req.status];
              const isConfirmedJob = req.optionType === 'Direct Booking';
              const optionLabel = OPTION_TYPE_LABELS[req.optionType] ?? req.optionType;
              const usageSummary = formatRequestedUsageSummary(req);
              const reqModels = req.modelIds
                .map((id) => modelMap.get(id))
                .filter((m): m is Model => Boolean(m));
              return (
                <article
                  key={req.id}
                  className="rounded-2xl bg-white border border-[#E5E5E5] p-4 shadow-sm space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded bg-[#111111] text-white text-[9.5px] font-bold uppercase tracking-wider">
                          {req.client}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[9.5px] font-bold uppercase tracking-wider ${
                            isConfirmedJob
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-sky-50 text-sky-800 border-sky-200'
                          }`}
                        >
                          <CalendarDays className="w-3 h-3" /> {optionLabel}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded border text-[9.5px] font-bold uppercase ${badge.style}`}
                        >
                          {badge.label}
                        </span>
                      </div>
                      <h3 className="text-[14px] font-semibold text-[#111111] mt-1.5">
                        {req.pkgTitle}
                      </h3>
                      <p className="text-[11px] text-[#8A8A8A] flex items-center gap-1.5 mt-0.5">
                        <Clock className="w-3 h-3 shrink-0" />
                        <span className="whitespace-normal break-words">
                          {req.recipientName} ({req.recipientEmail})
                        </span>
                      </p>
                    </div>
                  </div>

                  {/* Models */}
                  <div className="flex flex-wrap gap-1.5">
                    {reqModels.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center gap-1.5 pr-2.5 pl-1 py-0.5 rounded-full bg-[#F8F8F7] border border-[#E5E5E5]"
                      >
                        <img src={m.cover} alt={m.name} className="w-5 h-5 rounded-full object-cover" />
                        <span className="text-[11px] font-semibold text-[#111111]">{m.name}</span>
                      </div>
                    ))}
                  </div>

                  {/* Dates & Location */}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11.5px] text-[#525252] bg-[#FAFAF9] border border-[#EFEFED] rounded-xl px-3 py-2">
                    <span className="flex items-center gap-1 font-medium">
                      <CalendarDays className="w-3.5 h-3.5 text-[#8A8A8A] shrink-0" />
                      {req.dates.length ? req.dates.join(', ') : 'Da definire'}
                    </span>
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#8A8A8A] shrink-0" />
                      {req.location}
                    </span>
                  </div>

                  {/* Offered Fee & Requested Usage Terms */}
                  {(typeof req.offeredFeeEur === 'number' && req.offeredFeeEur > 0) || usageSummary ? (
                    <div className="rounded-xl bg-[#FAFAF9] border border-[#EFEFED] px-3 py-2.5 space-y-1.5 text-[11.5px]">
                      {typeof req.offeredFeeEur === 'number' && req.offeredFeeEur > 0 && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 text-[#6B6B6B] font-medium">
                            <Euro className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                            Budget / Fee offerto dal cliente
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold text-[12px]">
                            {formatCurrencyEur(req.offeredFeeEur)}
                          </span>
                        </div>
                      )}
                      {usageSummary && (
                        <div className="flex items-start gap-1.5 text-[#525252]">
                          <Globe2 className="w-3.5 h-3.5 text-[#8A8A8A] shrink-0 mt-0.5" />
                          <span className="leading-snug">
                            <strong className="text-[#111111]">Utilizzi richiesti:</strong> {usageSummary}
                          </span>
                        </div>
                      )}
                    </div>
                  ) : null}

                  {req.notes && (
                    <p className="text-[12px] text-[#525252] leading-relaxed border-l-2 border-[#E5E5E5] pl-3">
                      {req.notes}
                    </p>
                  )}

                  {/* Actions */}
                  {req.status === 'pending' && (
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        onClick={() => onApproveAndPlace(req)}
                        className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A] transition-colors"
                      >
                        <CalendarCheck2 className="w-3.5 h-3.5" />
                        {isConfirmedJob ? 'Approva & Conferma Job' : 'Approve & Place on Calendar'}
                      </button>
                      <button
                        onClick={() => onDecline(req.id)}
                        className="px-3 py-2 rounded-xl border border-[#E5E5E5] text-[#6B6B6B] text-[12px] font-semibold hover:border-red-300 hover:text-red-700 hover:bg-red-50 transition-colors flex items-center gap-1"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Declina
                      </button>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

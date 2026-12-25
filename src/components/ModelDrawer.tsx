import { useState } from 'react';
import {
  X, Instagram, Youtube, Phone as PhoneIcon, Mail, MessageCircle, Ruler, Info, Send, Edit3, Trash2,
} from 'lucide-react';
import { STATUS_LABELS, type Model } from '../lib/types';
import { StatusBadge } from './ModelCard';
import OverviewTab from './detail/OverviewTab';
import MediaTab from './detail/MediaTab';
import DetailsTab from './detail/DetailsTab';
import DocsTab from './detail/DocsTab';
import FinanceTab from './detail/FinanceTab';
import RightsTab from './detail/RightsTab';
import type { UsageRightsContract } from '../lib/usageRightsTypes';

import type { FullEditorTab } from './ModelFullEditorModal';

type Tab = 'overview' | 'media' | 'details' | 'docs' | 'finance' | 'rights';

interface Props {
  model: Model | null;
  onClose: () => void;
  onToast: (msg: string) => void;
  checklistProgress?: { done: number; total: number; pct: number; missingLabels: string[] };
  commissionPct?: number;
  rightsContracts?: UsageRightsContract[];
  onProposeRenewal?: (contract: UsageRightsContract) => void;
  onDismissRightsAlert?: (contractId: string) => void;
  onRestoreRightsAlert?: (contractId: string) => void;
  onDeleteRightsContract?: (contractId: string) => void;
  onEditModel?: (model: Model, tab?: FullEditorTab) => void;
  onDeleteModel?: (modelId: string) => void;
}

function docAlert(exp: string | null): { soon: boolean; expired: boolean; days: number } | null {
  if (!exp) return null;
  const days = Math.round((new Date(exp).getTime() - Date.now()) / 86400000);
  return { expired: days < 0, soon: days >= 0 && days <= 60, days };
}

function QuickAction({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      className="w-8 h-8 rounded-lg border border-[#E5E5E5] flex items-center justify-center text-[#6B6B6B] hover:bg-[#F8F8F7] hover:text-[#111111] transition-colors"
    >
      {icon}
    </button>
  );
}

function MeasureChip({ label, value, updated }: { label: string; value: string; updated: string }) {
  return (
    <span className="group relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-[#E5E5E5] text-[11.5px]">
      <span className="text-[#8A8A8A]">{label}</span>
      <span className="font-semibold text-[#111111]">{value}</span>
      <span className="absolute top-full left-1/2 -translate-x-1/2 mt-1.5 px-2 py-1 rounded-md bg-[#111111] text-white text-[10px] whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
        {updated}
      </span>
    </span>
  );
}

export default function ModelDrawer({
  model,
  onClose,
  onToast,
  checklistProgress,
  commissionPct,
  rightsContracts = [],
  onProposeRenewal,
  onDismissRightsAlert,
  onRestoreRightsAlert,
  onDeleteRightsContract,
  onEditModel,
  onDeleteModel,
}: Props) {
  const [tab, setTab] = useState<Tab>('overview');
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!model) return null;

  const modelRights = rightsContracts.filter((c) => c.modelId === model.id);

  const tabs: { id: Tab; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'media', label: 'Media & Book' },
    { id: 'rights', label: modelRights.length ? `Rights & Exclusivity (${modelRights.length})` : 'Rights & Exclusivity' },
    { id: 'details', label: 'Dettagli & Location' },
    { id: 'docs', label: 'Documenti & Fisco' },
    { id: 'finance', label: 'Contabilità' },
  ];

  const passport = docAlert(model.passportExpiry);
  const visa = docAlert(model.visaExpiry);
  const contract = docAlert('2027-01-31');
  const alerts = [
    passport?.soon ? { key: 'pass', level: passport.expired ? 'red' : 'amber', text: `Passaporto ${passport.expired ? 'scaduto' : `in scadenza tra ${passport.days} giorni`} (${new Date(model.passportExpiry!).toLocaleDateString('it-IT')})` } : null,
    visa?.soon ? { key: 'visa', level: visa.expired ? 'red' : 'amber', text: `Visto ${visa.expired ? 'scaduto' : `in scadenza tra ${visa.days} giorni`}` } : null,
    contract?.soon ? { key: 'contr', level: 'amber', text: `Contratto rappresentanza in scadenza il 31/01/2027` } : null,
  ].filter(Boolean) as { key: string; level: string; text: string }[];

  const measuresUpdated = 'Ultimo aggiornamento: 12/12/2026 — Giulia Sartori';

  const sendReminder = (via: string) => onToast(`Promemoria ${via} inviato a ${model.name}`);

  return (
    <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative ml-auto w-full max-w-[820px] h-full bg-white md:border-l border-[#E5E5E5] flex flex-col animate-[slideIn_.25s_ease]">
        <div className="overflow-visible">
          {alerts.length > 0 && (
            <div className="px-6 pt-4 space-y-1.5">
              {alerts.map((a) => (
                <div key={a.key} className={`flex items-center gap-2.5 px-3.5 py-2 rounded-lg border text-[12px] ${
                  a.level === 'red' ? 'bg-red-50 border-red-200 text-red-700' : 'bg-amber-50 border-amber-200 text-amber-800'
                }`}>
                  <Info className="w-3.5 h-3.5 shrink-0" />
                  <span className="flex-1 font-medium">{a.text}</span>
                  <button
                    onClick={() => sendReminder('WhatsApp')}
                    className="flex items-center gap-1 px-2 py-1 rounded-md bg-white/70 border border-current/20 text-[10.5px] font-semibold hover:bg-white transition-colors"
                  >
                    <MessageCircle className="w-3 h-3" /> WhatsApp
                  </button>
                  <button
                    onClick={() => sendReminder('Email')}
                    className="flex items-center gap-1 px-2 py-1 rounded-md bg-white/70 border border-current/20 text-[10.5px] font-semibold hover:bg-white transition-colors"
                  >
                    <Mail className="w-3 h-3" /> Email
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-4 px-4 sm:px-6 pt-4 sm:pt-5 pb-3 sm:pb-4">
            <div className="flex items-start justify-between gap-3 sm:block">
              <img
                src={model.cover}
                alt={model.name}
                className="w-[76px] h-[102px] sm:w-[88px] sm:h-[117px] rounded-xl object-cover border border-[#E5E5E5] shrink-0"
              />
              <button
                onClick={onClose}
                className="sm:hidden w-10 h-10 rounded-xl bg-[#F8F8F7] border border-[#E5E5E5] flex items-center justify-center text-[#111111] shrink-0"
                aria-label="Chiudi"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold text-[#111111] tracking-tight">{model.name}</h2>
                  <p className="text-[12px] text-[#8A8A8A] mt-0.5">
                    Mother agency {model.motherAgency} · Booker: {model.booker} · Board: {model.division}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    <StatusBadge model={model} />
                    <span className="text-[11px] text-[#B0B0B0]">fino al 15/01/2027</span>
                    {typeof commissionPct === 'number' && (
                      <span className="px-2 py-0.5 rounded bg-[#F8F8F7] border border-[#E5E5E5] text-[10.5px] font-semibold text-[#111111]">
                        Comm. {commissionPct}%
                      </span>
                    )}
                  </div>
                  {checklistProgress && checklistProgress.total > 0 && (
                    <div className="mt-2.5 flex items-center gap-2 max-w-xs" title={checklistProgress.missingLabels.length ? `Mancanti: ${checklistProgress.missingLabels.join(', ')}` : 'Documentazione completa'}>
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A] shrink-0">
                        Checklist Docs
                      </span>
                      <div className="flex-1 h-1.5 rounded-full bg-[#EFEFED] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            checklistProgress.pct === 100
                              ? 'bg-emerald-500'
                              : checklistProgress.pct >= 66
                                ? 'bg-amber-500'
                                : 'bg-red-500'
                          }`}
                          style={{ width: `${checklistProgress.pct}%` }}
                        />
                      </div>
                      <span className="text-[10.5px] font-semibold text-[#111111] tabular-nums">
                        {checklistProgress.done}/{checklistProgress.total} ({checklistProgress.pct}%)
                      </span>
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {onEditModel && (
                    <button
                      onClick={() => {
                        const targetTab: FullEditorTab =
                          tab === 'media'
                            ? 'media'
                            : tab === 'details'
                              ? 'misure'
                              : tab === 'docs'
                                ? 'documenti'
                                : 'anagrafica';
                        onEditModel(model, targetTab);
                      }}
                      className="flex items-center gap-1.5 px-3 h-9 sm:h-8 rounded-lg bg-[#111111] text-white text-[11px] font-semibold hover:bg-[#2A2A2A] transition-colors whitespace-nowrap"
                      title="Apri l’editor completo del profilo in 5 tab"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Edit Full Profile
                    </button>
                  )}
                  {onDeleteModel && (
                    <button
                      onClick={() => setConfirmDelete(true)}
                      className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg border border-[#E5E5E5] flex items-center justify-center text-[#8A8A8A] hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-colors"
                      title="Elimina modella"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <QuickAction icon={<MessageCircle className="w-4 h-4" />} label="WhatsApp" onClick={() => sendReminder('WhatsApp')} />
                  <QuickAction icon={<Mail className="w-4 h-4" />} label="Email" onClick={() => sendReminder('Email')} />
                  <QuickAction icon={<PhoneIcon className="w-4 h-4" />} label="Chiama" onClick={() => onToast(`Chiamata a ${model.name} (${model.phone || '+39 340 123 4567'})`)} />
                  <a
                    href={`https://instagram.com/${model.instagram}`}
                    target="_blank" rel="noreferrer"
                    title={`Instagram @${model.instagram} · 48.2K follower`}
                    className="w-8 h-8 rounded-lg border border-[#E5E5E5] flex items-center justify-center text-[#6B6B6B] hover:bg-[#F8F8F7] hover:text-[#111111] transition-colors"
                  >
                    <Instagram className="w-4 h-4" />
                  </a>
                  <a
                    href={`https://tiktok.com/@${model.tiktok}`}
                    target="_blank" rel="noreferrer"
                    title={`TikTok @${model.tiktok} · 12.8K follower`}
                    className="w-8 h-8 rounded-lg border border-[#E5E5E5] flex items-center justify-center text-[#6B6B6B] hover:bg-[#F8F8F7] hover:text-[#111111] transition-colors"
                  >
                    <Youtube className="w-4 h-4" />
                  </a>
                  <button onClick={onClose} className="hidden sm:flex p-1.5 hover:bg-[#F8F8F7] rounded-md ml-1" aria-label="Chiudi">
                    <X className="w-[18px] h-[18px] text-[#6B6B6B]" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {confirmDelete && onDeleteModel && (
            <div className="mx-6 mb-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px]">
              <span className="font-semibold text-red-900">
                Eliminare definitivamente {model.name} dal roster?
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    onDeleteModel(model.id);
                    setConfirmDelete(false);
                    onClose();
                  }}
                  className="px-3 py-1 rounded-lg bg-red-600 text-white font-semibold hover:bg-red-700"
                >
                  Elimina
                </button>
                <button
                  onClick={() => setConfirmDelete(false)}
                  className="px-3 py-1 rounded-lg border border-red-200 bg-white text-red-800"
                >
                  Annulla
                </button>
              </div>
            </div>
          )}

          <div className="px-4 sm:px-6 pb-3 flex flex-wrap gap-1.5">
            <MeasureChip label="A" value={`${model.heightCm}cm`} updated={measuresUpdated} />
            <MeasureChip label="B" value={`${model.bust}`} updated={measuresUpdated} />
            <MeasureChip label="V" value={`${model.waist}`} updated={measuresUpdated} />
            <MeasureChip label="F" value={`${model.hips}`} updated={measuresUpdated} />
            <MeasureChip label="Scarpa" value={model.shoe} updated={measuresUpdated} />
            <MeasureChip label="Occhi" value={model.eyes} updated={measuresUpdated} />
            <MeasureChip label="Capelli" value={model.hair} updated={measuresUpdated} />
            <span className="hidden sm:flex items-center gap-1 px-2 py-1.5 text-[10px] text-[#B0B0B0]">
              <Ruler className="w-3 h-3" /> con hover: audit log aggiornamento
            </span>
          </div>

          <div className="flex px-4 sm:px-6 gap-1 border-b border-[#E5E5E5] bg-white overflow-x-auto no-scrollbar">
            {tabs.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`px-3 py-2.5 text-[12.5px] font-medium border-b-2 -mb-px transition-colors whitespace-nowrap ${
                  tab === t.id
                    ? 'border-[#111111] text-[#111111]'
                    : 'border-transparent text-[#8A8A8A] hover:text-[#111111]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5">
          {tab === 'overview' && <OverviewTab model={model} />}
          {tab === 'media' && <MediaTab model={model} onToast={onToast} />}
          {tab === 'rights' && (
            <RightsTab
              contracts={modelRights}
              onProposeRenewal={(c) => onProposeRenewal?.(c)}
              onDismissAlert={onDismissRightsAlert}
              onRestoreAlert={onRestoreRightsAlert}
              onDeleteContract={onDeleteRightsContract}
            />
          )}
          {tab === 'details' && (
            <DetailsTab
              model={model}
              onToast={onToast}
              onEditSection={onEditModel ? (sec) => onEditModel(model, sec) : undefined}
            />
          )}
          {tab === 'docs' && (
            <DocsTab
              model={model}
              onToast={onToast}
              onEditSection={onEditModel ? (sec) => onEditModel(model, sec) : undefined}
            />
          )}
          {tab === 'finance' && <FinanceTab model={model} onToast={onToast} />}
        </div>

        <div className="px-4 sm:px-6 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-[#E5E5E5] flex flex-wrap items-center justify-between gap-2 bg-white">
          <span className="text-[11px] text-[#B0B0B0]">
            {STATUS_LABELS[model.status]} · {model.city} · ultima modifica 5gg fa
          </span>
          <button
            onClick={() => onToast(`Agenda completa inviata a ${model.name}`)}
            className="flex items-center gap-1.5 px-3 py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 rounded-lg border border-[#E5E5E5] text-[11.5px] font-medium text-[#111111] hover:bg-[#F8F8F7] transition-colors"
          >
            <Send className="w-3.5 h-3.5" /> Invia Agenda settimanale
          </button>
        </div>
      </div>
    </div>
  );
}

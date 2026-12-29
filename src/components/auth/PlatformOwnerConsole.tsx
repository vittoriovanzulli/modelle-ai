import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Building2,
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Lock,
  Plus,
  Power,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  buildInviteQueryUrl,
  generateAgencyInviteCode,
  type AgencySubscription,
  type PlatformOwnerAccount,
  type SubscriptionPlan,
  type SubscriptionStatus,
} from '../../lib/platformStore';
import { hashPassword, verifyPassword } from '../../lib/authStore';

interface Props {
  agencies: AgencySubscription[];
  ownerAccount: PlatformOwnerAccount | null;
  onClaimOwner: (account: PlatformOwnerAccount) => void;
  onUpsertAgency: (agency: AgencySubscription, isNew: boolean) => void;
  onDeleteAgency: (agencyId: string) => void;
  onOpenInviteLink: (code: string) => void;
  onClose: () => void;
  onToast?: (msg: string) => void;
}

const PLAN_OPTIONS: SubscriptionPlan[] = ['Starter', 'Pro', 'Enterprise'];

function defaultExpiryOneYear(): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() + 1);
  return d.toISOString().slice(0, 10);
}

export default function PlatformOwnerConsole({
  agencies,
  ownerAccount,
  onClaimOwner,
  onUpsertAgency,
  onDeleteAgency,
  onOpenInviteLink,
  onClose,
  onToast,
}: Props) {
  const [unlocked, setUnlocked] = useState(false);

  // Owner auth form (first-run setup OR sign in)
  const [authEmail, setAuthEmail] = useState(ownerAccount?.email ?? '');
  const [authPassword, setAuthPassword] = useState('');
  const [authConfirm, setAuthConfirm] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  // Create Agency modal
  const [createOpen, setCreateOpen] = useState(false);
  const [agencyName, setAgencyName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [plan, setPlan] = useState<SubscriptionPlan>('Pro');
  const [expiresAt, setExpiresAt] = useState(defaultExpiryOneYear());
  const [status, setStatus] = useState<SubscriptionStatus>('active');
  const [createError, setCreateError] = useState<string | null>(null);

  const [latestInvite, setLatestInvite] = useState<AgencySubscription | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const stats = useMemo(() => {
    const active = agencies.filter((a) => a.status === 'active' && !a.invitePending).length;
    const pending = agencies.filter((a) => a.invitePending).length;
    const suspended = agencies.filter((a) => a.status === 'suspended').length;
    return { total: agencies.length, active, pending, suspended };
  }, [agencies]);

  const handleOwnerSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const cleanEmail = authEmail.trim().toLowerCase();

    if (!ownerAccount) {
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        setAuthError('Inserisci un’email valida per l’account Platform Owner.');
        return;
      }
      if (authPassword.length < 6) {
        setAuthError('La password deve avere almeno 6 caratteri.');
        return;
      }
      if (authPassword !== authConfirm) {
        setAuthError('Le password non coincidono.');
        return;
      }
      setAuthBusy(true);
      try {
        const passwordHash = await hashPassword(authPassword);
        onClaimOwner({
          email: cleanEmail,
          passwordHash,
          createdAt: new Date().toISOString(),
        });
        setUnlocked(true);
        onToast?.('Account Platform Owner configurato');
      } finally {
        setAuthBusy(false);
      }
      return;
    }

    if (cleanEmail !== ownerAccount.email.trim().toLowerCase()) {
      setAuthError('Email Platform Owner non riconosciuta.');
      return;
    }
    setAuthBusy(true);
    try {
      const ok = await verifyPassword(authPassword, ownerAccount.passwordHash);
      if (!ok) {
        setAuthError('Password non corretta.');
        return;
      }
      setUnlocked(true);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleCreateAgency = (e: FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    const cleanName = agencyName.trim();
    const cleanEmail = ownerEmail.trim().toLowerCase();
    if (!cleanName) {
      setCreateError('Inserisci il nome dell’agenzia cliente.');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setCreateError('Inserisci un’email valida per il titolare (Admin).');
      return;
    }
    if (!expiresAt) {
      setCreateError('Seleziona una data di scadenza abbonamento.');
      return;
    }

    const code = generateAgencyInviteCode();
    const created: AgencySubscription = {
      id: `agency-${Date.now()}`,
      agencyName: cleanName,
      ownerEmail: cleanEmail,
      plan,
      status,
      expiresAt,
      inviteCode: code,
      invitePending: true,
      createdAt: new Date().toISOString(),
    };

    onUpsertAgency(created, true);
    setLatestInvite(created);
    setCreateOpen(false);
    setAgencyName('');
    setOwnerEmail('');
    setPlan('Pro');
    setExpiresAt(defaultExpiryOneYear());
    setStatus('active');
    onToast?.(`Abbonamento creato per ${cleanName} — codice: ${code}`);
  };

  const handleCopyLink = async (agency: AgencySubscription) => {
    const url = buildInviteQueryUrl(agency.inviteCode);
    try {
      await navigator.clipboard.writeText(url);
      onToast?.(`Link invito agenzia copiato (${agency.inviteCode})`);
    } catch {
      onToast?.(`Codice invito: ${agency.inviteCode}`);
    }
  };

  const handleToggleStatus = (agency: AgencySubscription) => {
    const nextStatus: SubscriptionStatus = agency.status === 'active' ? 'suspended' : 'active';
    onUpsertAgency({ ...agency, status: nextStatus }, false);
    onToast?.(
      nextStatus === 'suspended'
        ? `Abbonamento sospeso per ${agency.agencyName}`
        : `Abbonamento riattivato per ${agency.agencyName}`,
    );
  };

  const handleRegenerateCode = (agency: AgencySubscription) => {
    const nextCode = generateAgencyInviteCode();
    const updated: AgencySubscription = {
      ...agency,
      inviteCode: nextCode,
      invitePending: true,
    };
    onUpsertAgency(updated, false);
    setLatestInvite(updated);
    onToast?.(`Nuovo link invito generato per ${agency.agencyName}: ${nextCode}`);
  };

  if (!unlocked) {
    return (
      <div className="min-h-screen bg-[#F7F6F3] flex items-center justify-center p-5">
        <div className="w-full max-w-[440px] rounded-2xl bg-white border border-[#E5E2DA] p-8 space-y-6">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#6B6B6B] hover:text-[#111111] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" /> Torna al Login
            </button>
            <ShieldCheck className="w-5 h-5 text-[#111111]" />
          </div>

          <div className="space-y-1.5">
            <h1 className="font-serif text-[28px] leading-[1.15] text-[#111111] font-normal">
              Platform Owner Console
            </h1>
            <p className="text-[13px] text-[#6B6B6B]">
              {ownerAccount
                ? 'Accedi con le credenziali del proprietario della piattaforma per gestire abbonamenti e inviti agenzia.'
                : 'Prima configurazione: imposta email e password del proprietario della piattaforma per gestire gli abbonamenti B2B.'}
            </p>
          </div>

          <form onSubmit={handleOwnerSubmit} className="space-y-4">
            <div>
              <label className="block text-[12px] font-medium text-[#3F3F3D] mb-1">
                Email Platform Owner
              </label>
              <input
                type="email"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                placeholder="owner@piattaforma.it"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#DCD8D0] text-[13.5px] text-[#111111] focus:outline-none focus:border-[#111111]"
              />
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[#3F3F3D] mb-1">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPw ? 'text' : 'password'}
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder="Min. 6 caratteri"
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-lg border border-[#DCD8D0] text-[13.5px] text-[#111111] focus:outline-none focus:border-[#111111]"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8A8A85] hover:text-[#111111] cursor-pointer"
                  aria-label="Mostra o nascondi password"
                >
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {!ownerAccount && (
              <div>
                <label className="block text-[12px] font-medium text-[#3F3F3D] mb-1">
                  Conferma Password
                </label>
                <input
                  type={showPw ? 'text' : 'password'}
                  value={authConfirm}
                  onChange={(e) => setAuthConfirm(e.target.value)}
                  placeholder="Ripeti password"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#DCD8D0] text-[13.5px] text-[#111111] focus:outline-none focus:border-[#111111]"
                />
              </div>
            )}

            {authError && (
              <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-[12.5px]">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={authBusy}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#111111] text-white text-[13.5px] font-medium hover:bg-[#2A2A2A] disabled:opacity-50 cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              {ownerAccount ? 'Accedi alla Console' : 'Configura & Apri Console'}
            </button>
          </form>

          {!ownerAccount && (
            <div className="pt-4 border-t border-[#EFECE7]">
              <button
                type="button"
                onClick={() => setUnlocked(true)}
                className="w-full py-2 rounded-lg border border-[#DCD8D0] text-[12px] font-medium text-[#525250] hover:border-[#111111] hover:text-[#111111] cursor-pointer"
              >
                Esplora in modalità anteprima locale
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F6F3] text-[#111111]">
      {/* Header */}
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-[#E5E2DA]">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#6B6B6B] hover:text-[#111111] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" /> Login
            </button>
            <div className="h-5 w-px bg-[#E5E2DA] shrink-0" />
            <h1 className="font-serif text-[20px] text-[#111111] font-normal whitespace-normal break-words leading-snug">
              Platform Owner Console
            </h1>
          </div>

          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111111] text-white text-[12.5px] font-medium hover:bg-[#2A2A2A] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Nuovo Abbonamento Agenzia
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-5 sm:px-8 py-8 space-y-6">
        {/* Clean editorial summary strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Agenzie Totali', value: stats.total },
            { label: 'Abbonamenti Attivi', value: stats.active },
            { label: 'In Attesa Attivazione', value: stats.pending },
            { label: 'Sospese', value: stats.suspended },
          ].map((stat) => (
            <div key={stat.label} className="rounded-xl bg-white border border-[#E5E2DA] px-5 py-4">
              <p className="text-[12px] text-[#737373]">{stat.label}</p>
              <p className="mt-1 text-[28px] font-semibold text-[#111111] tabular-nums leading-none">
                {stat.value}
              </p>
            </div>
          ))}
        </div>

        {/* Latest generated invite banner */}
        {latestInvite && (
          <div className="rounded-xl border border-[#111111]/20 bg-white p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <p className="text-[13.5px] font-semibold text-[#111111]">
                Link di attivazione pronto per {latestInvite.agencyName} ({latestInvite.plan})
              </p>
              <p className="text-[12px] text-[#6B6B6B]">
                Titolare: {latestInvite.ownerEmail} · Scadenza: <span className="tabular-nums">{latestInvite.expiresAt}</span>
              </p>
              <p className="text-[12px] font-mono text-[#111111] break-all pt-1">
                {buildInviteQueryUrl(latestInvite.inviteCode)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleCopyLink(latestInvite)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#111111] text-white text-[12px] font-medium hover:bg-[#2A2A2A] cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" /> Copia Link Invito Agenzia
              </button>
              <button
                type="button"
                onClick={() => onOpenInviteLink(latestInvite.inviteCode)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#DCD8D0] text-[12px] font-medium text-[#111111] hover:border-[#111111] cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Apri Form Attivazione
              </button>
              <button
                type="button"
                onClick={() => setLatestInvite(null)}
                className="p-1.5 text-[#737373] hover:text-[#111111] cursor-pointer"
                aria-label="Chiudi avviso"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Agencies table */}
        <div className="rounded-xl bg-white border border-[#E5E2DA] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#EFECE7] flex items-center justify-between gap-4">
            <div>
              <h2 className="text-[15px] font-semibold text-[#111111]">Agenzie Clienti B2B</h2>
              <p className="text-[12px] text-[#737373]">
                Genera link univoci per l’attivazione di nuovi Admin oppure sospendi/riattiva gli abbonamenti.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EFECE7] text-[11.5px] font-medium text-[#737373] bg-[#FAF9F7]">
                  <th className="px-6 py-3">Agenzia / Titolare</th>
                  <th className="px-4 py-3">Piano</th>
                  <th className="px-4 py-3">Scadenza</th>
                  <th className="px-4 py-3">Stato</th>
                  <th className="px-4 py-3">Codice Invito</th>
                  <th className="px-6 py-3 text-right">Azioni</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE7] text-[13px]">
                {agencies.map((a) => {
                  const isSuspended = a.status === 'suspended';
                  return (
                    <tr key={a.id} className="hover:bg-[#FAF9F7]/70 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-lg bg-[#F2F0EC] text-[#111111] flex items-center justify-center shrink-0">
                            <Building2 className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-[#111111] whitespace-normal break-words leading-snug">
                              {a.agencyName}
                              {a.isCurrentDefault && (
                                <span className="ml-2 text-[11px] font-normal text-[#737373]">· Workspace attivo</span>
                              )}
                            </div>
                            <div className="text-[12px] text-[#737373] break-all">{a.ownerEmail}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4 font-medium text-[#111111]">{a.plan}</td>
                      <td className="px-4 py-4 text-[#525250] tabular-nums">{a.expiresAt}</td>
                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex items-center gap-1 text-[12px] font-medium ${
                            isSuspended
                              ? 'text-rose-700'
                              : a.invitePending
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                          }`}
                        >
                          {isSuspended ? (
                            'Sospeso'
                          ) : a.invitePending ? (
                            'In attesa attivazione'
                          ) : (
                            <>
                              <Check className="w-3.5 h-3.5" /> Attivo
                            </>
                          )}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[12px] text-[#111111]">{a.inviteCode}</span>
                          <button
                            type="button"
                            onClick={() => handleCopyLink(a)}
                            title="Copia Link Invito Agenzia"
                            className="p-1 rounded text-[#737373] hover:text-[#111111] cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          {a.invitePending && (
                            <button
                              type="button"
                              onClick={() => handleRegenerateCode(a)}
                              title="Rigenera codice"
                              className="p-1 rounded text-[#737373] hover:text-[#111111] cursor-pointer"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-2">
                          {a.invitePending && (
                            <button
                              type="button"
                              onClick={() => onOpenInviteLink(a.inviteCode)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#DCD8D0] text-[11.5px] font-medium text-[#111111] hover:border-[#111111] whitespace-nowrap cursor-pointer"
                            >
                              <ExternalLink className="w-3 h-3" /> Testa Invito
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(a)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11.5px] font-medium whitespace-nowrap cursor-pointer ${
                              isSuspended
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:border-emerald-400'
                                : 'border-amber-200 bg-amber-50 text-amber-800 hover:border-amber-400'
                            }`}
                          >
                            <Power className="w-3 h-3" />
                            {isSuspended ? 'Riattiva' : 'Sospendi'}
                          </button>
                          {!a.isCurrentDefault && (
                            confirmDeleteId === a.id ? (
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteAgency(a.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-[11.5px] font-medium cursor-pointer"
                              >
                                Conferma
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(a.id)}
                                title="Elimina agenzia"
                                className="p-1.5 rounded-lg border border-[#E5E2DA] text-[#737373] hover:text-rose-600 hover:border-rose-300 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* New Agency Subscription Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={() => setCreateOpen(false)} />
          <div className="relative w-full max-w-md rounded-2xl bg-white border border-[#E5E2DA] shadow-2xl">
            <div className="px-6 py-4 border-b border-[#EFECE7] flex items-center justify-between">
              <h3 className="text-[16px] font-semibold text-[#111111]">Nuovo Abbonamento Agenzia</h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1.5 text-[#737373] hover:text-[#111111] cursor-pointer"
                aria-label="Chiudi"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateAgency} className="p-6 space-y-4">
              <div>
                <label className="block text-[12px] font-medium text-[#3F3F3D] mb-1">Nome Agenzia Cliente</label>
                <input
                  type="text"
                  value={agencyName}
                  onChange={(e) => setAgencyName(e.target.value)}
                  placeholder="es. Atelier Moda Milano"
                  className="w-full px-3 py-2.5 rounded-lg border border-[#DCD8D0] text-[13px] text-[#111111] focus:outline-none focus:border-[#111111]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#3F3F3D] mb-1">Email del Titolare (Admin)</label>
                <input
                  type="email"
                  value={ownerEmail}
                  onChange={(e) => setOwnerEmail(e.target.value)}
                  placeholder="titolare@ateliermoda.it"
                  className="w-full px-3 py-2.5 rounded-lg border border-[#DCD8D0] text-[13px] text-[#111111] focus:outline-none focus:border-[#111111]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-medium text-[#3F3F3D] mb-1">Piano Abbonamento</label>
                  <select
                    value={plan}
                    onChange={(e) => setPlan(e.target.value as SubscriptionPlan)}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#DCD8D0] bg-white text-[13px] text-[#111111] focus:outline-none focus:border-[#111111]"
                  >
                    {PLAN_OPTIONS.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#3F3F3D] mb-1">Scadenza</label>
                  <input
                    type="date"
                    value={expiresAt}
                    onChange={(e) => setExpiresAt(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#DCD8D0] text-[13px] text-[#111111] focus:outline-none focus:border-[#111111] tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#3F3F3D] mb-1">Stato Iniziale</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as SubscriptionStatus)}
                  className="w-full px-3 py-2.5 rounded-lg border border-[#DCD8D0] bg-white text-[13px] text-[#111111] focus:outline-none focus:border-[#111111]"
                >
                  <option value="active">Attivo</option>
                  <option value="suspended">Sospeso</option>
                </select>
              </div>

              {createError && (
                <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-[12.5px]">
                  {createError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#DCD8D0] text-[12.5px] font-medium text-[#111111] cursor-pointer"
                >
                  Annulla
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#111111] text-white text-[12.5px] font-medium hover:bg-[#2A2A2A] cursor-pointer"
                >
                  Genera Link Invito Agenzia
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Building2,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import editorialLoginImg from '../../assets/images/editorial_agency_login_1798487659398.jpg';
import type { AgencySettings } from '../../lib/types';
import {
  getEffectiveUserPermissions,
  type AgencyRoleDefinition,
  type AgencyUser,
} from '../../lib/managementTypes';
import {
  getUserInitials,
  hashPassword,
  isSafeAvatarUrl,
  verifyPassword,
  type AgencyMeta,
} from '../../lib/authStore';
import type { AgencySubscription } from '../../lib/platformStore';
import { LanguageSwitcher, translateCountry, useI18n } from '../../lib/i18n';

export type AuthTab = 'login' | 'invite';

export interface RegisterAgencyPayload {
  agencySubscriptionId: string;
  meta: AgencyMeta;
  adminName: string;
  adminEmail: string;
  passwordHash: string;
  seedMode: 'empty' | 'demo';
  remember: boolean;
}

interface Props {
  settings: AgencySettings;
  users: AgencyUser[];
  roles: AgencyRoleDefinition[];
  agencies: AgencySubscription[];
  activeAgencySuspended?: boolean;
  initialTab?: AuthTab;
  initialInviteCode?: string;
  onLoginSuccess: (user: AgencyUser, remember: boolean, isDemo?: boolean) => void;
  onActivateAgency: (payload: RegisterAgencyPayload) => void;
  onActivateInvite: (params: {
    userId: string;
    passwordHash: string;
    remember: boolean;
  }) => void;
  onOpenOwnerConsole: () => void;
  onToast?: (msg: string) => void;
}

const COUNTRIES = [
  'Italia',
  'Francia',
  'Regno Unito',
  'Stati Uniti',
  'Germania',
  'Spagna',
  'Svizzera',
  'Paesi Bassi',
];

const CURRENCIES: Array<{ value: AgencyMeta['defaultCurrency']; label: string }> = [
  { value: 'EUR', label: 'EUR (€)' },
  { value: 'USD', label: 'USD ($)' },
  { value: 'GBP', label: 'GBP (£)' },
  { value: 'CHF', label: 'CHF (Fr.)' },
];

export default function AuthScreen({
  settings,
  users,
  roles,
  agencies,
  activeAgencySuspended = false,
  initialTab = 'login',
  initialInviteCode = '',
  onLoginSuccess,
  onActivateAgency,
  onActivateInvite,
  onOpenOwnerConsole,
  onToast,
}: Props) {
  const { t, lang, fmt } = useI18n();
  const [tab, setTab] = useState<AuthTab>(initialInviteCode ? 'invite' : initialTab);
  const [imgFailed, setImgFailed] = useState(false);

  // Sign In state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginBusy, setLoginBusy] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSent, setForgotSent] = useState(false);

  // Invite Activation state (handles BOTH AGENCY-XXXX and STAFF-XXXX)
  const [inviteCode, setInviteCode] = useState(initialInviteCode.toUpperCase());
  const [inviteEmail, setInviteEmail] = useState('');
  const [invitePassword, setInvitePassword] = useState('');
  const [inviteConfirm, setInviteConfirm] = useState('');
  const [showInvitePw, setShowInvitePw] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteBusy, setInviteBusy] = useState(false);

  // Extra fields when activating an AGENCY-XXXX invite
  const [vatNumber, setVatNumber] = useState('');
  const [country, setCountry] = useState('Italia');
  const [defaultCurrency, setDefaultCurrency] = useState<AgencyMeta['defaultCurrency']>('EUR');
  const [adminFirstName, setAdminFirstName] = useState('');
  const [adminLastName, setAdminLastName] = useState('');
  const [seedMode, setSeedMode] = useState<'empty' | 'demo'>('empty');

  useEffect(() => {
    if (initialInviteCode) {
      setInviteCode(initialInviteCode.toUpperCase());
      setTab('invite');
    }
  }, [initialInviteCode]);

  const demoUsers = useMemo(() => {
    const active = users.filter((u) => u.status !== 'suspended' && !u.invitePending);
    return active.slice(0, 6);
  }, [users]);

  const normalizedCode = inviteCode.trim().toUpperCase();

  const matchedAgencyInvite = useMemo(() => {
    if (normalizedCode.length < 4) return null;
    return (
      agencies.find((a) => a.inviteCode.trim().toUpperCase() === normalizedCode) ?? null
    );
  }, [agencies, normalizedCode]);

  const matchedStaffUser = useMemo(() => {
    if (matchedAgencyInvite || normalizedCode.length < 4) return null;
    return (
      users.find(
        (u) =>
          (u.inviteCode ?? '').trim().toUpperCase() === normalizedCode &&
          u.status !== 'suspended',
      ) ?? null
    );
  }, [users, normalizedCode, matchedAgencyInvite]);

  const matchedStaffRoleName = useMemo(() => {
    if (!matchedStaffUser) return '';
    return getEffectiveUserPermissions(matchedStaffUser, roles).roleName;
  }, [matchedStaffUser, roles]);

  useEffect(() => {
    if (matchedAgencyInvite && matchedAgencyInvite.invitePending && !inviteEmail) {
      setInviteEmail(matchedAgencyInvite.ownerEmail);
    }
  }, [matchedAgencyInvite, inviteEmail]);

  const handleSignIn = async (e: FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    if (activeAgencySuspended) {
      setLoginError(t.auth.errSuspended);
      return;
    }
    const emailClean = loginEmail.trim().toLowerCase();
    if (!emailClean || !loginPassword) {
      setLoginError(t.auth.errEmptyLogin);
      return;
    }
    const target = users.find((u) => u.email.trim().toLowerCase() === emailClean);
    if (!target) {
      setLoginError(t.auth.errNotFound);
      return;
    }
    if (target.status === 'suspended') {
      setLoginError(t.auth.errUserSuspended);
      return;
    }
    if (target.invitePending) {
      setLoginError(t.auth.errInvitePending);
      setInviteEmail(target.email);
      setInviteCode(target.inviteCode ?? '');
      return;
    }
    if (!target.passwordHash) {
      setLoginError(t.auth.errNoPassword);
      return;
    }

    setLoginBusy(true);
    try {
      const ok = await verifyPassword(loginPassword, target.passwordHash);
      if (!ok) {
        setLoginError(t.auth.errWrongPassword);
        return;
      }
      onLoginSuccess(target, remember, false);
    } finally {
      setLoginBusy(false);
    }
  };

  const handleForgotSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!forgotEmail.trim()) return;
    setForgotSent(true);
    onToast?.(t.auth.toastForgot);
  };

  const handleActivateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setInviteError(null);

    if (!normalizedCode) {
      setInviteError(t.auth.errInvalidCode);
      return;
    }

    // BRANCH A: Agency Admin activation via Platform Owner invite (AGENCY-XXXX)
    if (matchedAgencyInvite) {
      if (matchedAgencyInvite.status === 'suspended') {
        setInviteError(t.auth.errSuspended);
        return;
      }
      if (!matchedAgencyInvite.invitePending) {
        setInviteError(t.auth.errAlreadyUsed);
        return;
      }
      const cleanAdminName = `${adminFirstName.trim()} ${adminLastName.trim()}`.trim();
      if (!cleanAdminName) {
        setInviteError(t.auth.errAdminName);
        return;
      }
      const cleanEmail = inviteEmail.trim().toLowerCase();
      if (cleanEmail !== matchedAgencyInvite.ownerEmail.trim().toLowerCase()) {
        setInviteError(t.auth.errEmailMismatch);
        return;
      }
      if (invitePassword.length < 6) {
        setInviteError(t.auth.errShortPassword);
        return;
      }
      if (invitePassword !== inviteConfirm) {
        setInviteError(t.auth.errPwMismatch);
        return;
      }

      setInviteBusy(true);
      try {
        const passwordHash = await hashPassword(invitePassword);
        onActivateAgency({
          agencySubscriptionId: matchedAgencyInvite.id,
          meta: {
            agencyName: matchedAgencyInvite.agencyName,
            vatNumber: vatNumber.trim(),
            country,
            defaultCurrency,
            createdAt: new Date().toISOString(),
          },
          adminName: cleanAdminName,
          adminEmail: cleanEmail,
          passwordHash,
          seedMode,
          remember: true,
        });
      } finally {
        setInviteBusy(false);
      }
      return;
    }

    // BRANCH B: Employee invite activation (STAFF-XXXX / legacy MN-...)
    const target = users.find((u) => (u.inviteCode ?? '').trim().toUpperCase() === normalizedCode);
    if (!target) {
      setInviteError(t.auth.errInvalidCode);
      return;
    }
    if (activeAgencySuspended) {
      setInviteError(t.auth.errSuspended);
      return;
    }
    if (target.status === 'suspended') {
      setInviteError(t.auth.errUserSuspended);
      return;
    }
    const cleanEmail = inviteEmail.trim().toLowerCase();
    if (!cleanEmail || target.email.trim().toLowerCase() !== cleanEmail) {
      setInviteError(t.auth.errEmailMismatch);
      return;
    }
    if (invitePassword.length < 6) {
      setInviteError(t.auth.errShortPassword);
      return;
    }
    if (invitePassword !== inviteConfirm) {
      setInviteError(t.auth.errPwMismatch);
      return;
    }

    setInviteBusy(true);
    try {
      const passwordHash = await hashPassword(invitePassword);
      onActivateInvite({
        userId: target.id,
        passwordHash,
        remember: true,
      });
    } finally {
      setInviteBusy(false);
    }
  };

  const brandWordmark = settings.name || settings.logoText || 'Agenzia';

  return (
    <div className="min-h-screen bg-[#F7F6F3] text-[#111111] grid grid-cols-1 lg:grid-cols-12">
      {/* Left editorial photography panel */}
      <div className="relative hidden lg:flex lg:col-span-6 xl:col-span-6 overflow-hidden bg-[#E8E4DC]">
        {!imgFailed ? (
          <img
            src={editorialLoginImg}
            alt="Studio di un'agenzia di moda a Milano"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#2B2926] via-[#1C1B19] to-[#111111]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-black/10" />

        <div className="relative z-10 flex flex-col justify-between w-full p-12 xl:p-16 text-white">
          <div className="flex items-center gap-3">
            {settings.logoUrl && isSafeAvatarUrl(settings.logoUrl) ? (
              <div className="bg-white/95 rounded-xl px-3.5 py-2 shadow-sm inline-flex items-center">
                <img
                  src={settings.logoUrl}
                  alt={brandWordmark}
                  referrerPolicy="no-referrer"
                  className="h-7 max-w-[180px] object-contain"
                />
              </div>
            ) : (
              <span className="font-serif text-[22px] tracking-[0.14em] uppercase font-medium whitespace-nowrap">
                {brandWordmark}
              </span>
            )}
          </div>

          <div className="max-w-md space-y-4">
            <p className="text-[12px] tracking-[0.16em] text-white/80 font-medium">
              {settings.city || 'Milano'} · {t.auth.workspaceSubtitle}
            </p>
            <h1 className="font-serif text-[40px] xl:text-[46px] leading-[1.08] font-normal text-white [text-wrap:balance]">
              {t.auth.heroTitle}
            </h1>
            <p className="text-[14px] leading-[1.6] text-white/80">
              {t.auth.heroDesc}
            </p>
          </div>
        </div>
      </div>

      {/* Right minimalist editorial auth column */}
      <div className="lg:col-span-6 xl:col-span-6 flex flex-col justify-between px-5 py-6 sm:px-10 lg:px-14 bg-[#FAF9F7]">
        {/* Top bar with IT | EN Switcher */}
        <div className="flex items-center justify-between gap-3 pb-4">
          <div className="flex items-center gap-2 lg:hidden">
            {settings.logoUrl && isSafeAvatarUrl(settings.logoUrl) ? (
              <img
                src={settings.logoUrl}
                alt={brandWordmark}
                referrerPolicy="no-referrer"
                className="h-7 max-w-[150px] object-contain"
              />
            ) : (
              <span className="font-serif text-[19px] tracking-[0.12em] uppercase text-[#111111]">
                {brandWordmark}
              </span>
            )}
          </div>
          <div className="ml-auto">
            <LanguageSwitcher />
          </div>
        </div>

        <div className="flex-1 flex flex-col justify-center items-center">
          <div className="w-full max-w-[460px] space-y-6">
            {/* Suspension Alert */}
            {activeAgencySuspended && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-rose-900 text-[12.5px] space-y-0.5">
                <p className="font-semibold">{t.auth.suspendedTitle}</p>
                <p>{t.auth.suspendedDesc}</p>
              </div>
            )}

            {/* Heading */}
            <div className="space-y-1.5">
              <h2 className="font-serif text-[30px] leading-[1.15] text-[#111111] font-normal [text-wrap:balance]">
                {tab === 'login'
                  ? t.auth.welcomeTitle
                  : matchedAgencyInvite && matchedAgencyInvite.invitePending
                    ? fmt(t.auth.activateAgencyTitle, { agency: matchedAgencyInvite.agencyName })
                    : t.auth.activateTitle}
              </h2>
              <p className="text-[13.5px] text-[#6B6B6B]">
                {tab === 'login'
                  ? t.auth.welcomeSub
                  : matchedAgencyInvite && matchedAgencyInvite.invitePending
                    ? t.auth.activateAgencySub
                    : t.auth.activateInviteSub}
              </p>
            </div>

            {/* 2-Tab Segmented Navigation (Sign In + Activate Invite ONLY) */}
            <div
              role="tablist"
              aria-label={t.auth.tabSignIn}
              className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#EFECE7] border border-[#E4E0D8]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'login'}
                onClick={() => {
                  setTab('login');
                  setForgotOpen(false);
                }}
                className={`py-2 px-3 rounded-lg text-[12.5px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  tab === 'login'
                    ? 'bg-white text-[#111111] shadow-sm'
                    : 'text-[#6B6B6B] hover:text-[#111111]'
                }`}
              >
                {t.auth.tabSignIn}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'invite'}
                onClick={() => setTab('invite')}
                className={`py-2 px-3 rounded-lg text-[12.5px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  tab === 'invite'
                    ? 'bg-white text-[#111111] shadow-sm'
                    : 'text-[#6B6B6B] hover:text-[#111111]'
                }`}
              >
                {t.auth.tabInvite}
              </button>
            </div>

            {/* TAB 1: SIGN IN */}
            {tab === 'login' && (
              <div className="space-y-6">
                {!forgotOpen ? (
                  <form onSubmit={handleSignIn} className="space-y-4">
                    <div>
                      <label htmlFor="auth-login-email" className="block text-[12px] font-medium text-[#3F3F3D] mb-1.5">
                        {t.auth.emailLabel}
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-[#9A9A95] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="auth-login-email"
                          type="email"
                          autoComplete="email"
                          value={loginEmail}
                          onChange={(e) => setLoginEmail(e.target.value)}
                          placeholder={t.auth.emailPlaceholder}
                          className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-[#DCD8D0] bg-white text-[13.5px] text-[#111111] placeholder:text-[#A3A3A0] focus:outline-none focus:border-[#111111]"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="auth-login-password" className="block text-[12px] font-medium text-[#3F3F3D] mb-1.5">
                        {t.auth.passwordLabel}
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-[#9A9A95] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="auth-login-password"
                          type={showLoginPw ? 'text' : 'password'}
                          autoComplete="current-password"
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          placeholder={t.auth.passwordPlaceholder}
                          className="w-full pl-10 pr-10 py-2.5 rounded-lg border border-[#DCD8D0] bg-white text-[13.5px] text-[#111111] placeholder:text-[#A3A3A0] focus:outline-none focus:border-[#111111]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowLoginPw((v) => !v)}
                          aria-label={showLoginPw ? t.auth.hidePassword : t.auth.showPassword}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8A8A85] hover:text-[#111111] cursor-pointer"
                        >
                          {showLoginPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 text-[12.5px]">
                      <label className="inline-flex items-center gap-2 text-[#525250] cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={remember}
                          onChange={(e) => setRemember(e.target.checked)}
                          className="w-4 h-4 rounded border-[#CFCBC2] accent-[#111111]"
                        />
                        {t.auth.rememberMe}
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setForgotOpen(true);
                          setForgotEmail(loginEmail);
                          setForgotSent(false);
                        }}
                        className="text-[#525250] hover:text-[#111111] underline underline-offset-4 cursor-pointer"
                      >
                        {t.auth.forgotPassword}
                      </button>
                    </div>

                    {loginError && (
                      <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-[12.5px]">
                        {loginError}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={loginBusy || activeAgencySuspended}
                      className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#111111] text-white text-[13.5px] font-medium hover:bg-[#2A2A2A] transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      {loginBusy ? t.auth.verifying : t.auth.signInButton}
                      <ArrowRight className="w-4 h-4" />
                    </button>

                    {/* Commercial invite-only notice */}
                    <p className="text-[12px] leading-[1.55] text-[#737373] text-center pt-1">
                      {t.auth.commercialNotice}
                    </p>
                  </form>
                ) : (
                  <form onSubmit={handleForgotSubmit} className="space-y-4 rounded-xl border border-[#E5E2DA] bg-white p-5">
                    <div className="space-y-1">
                      <h3 className="text-[15px] font-semibold text-[#111111]">{t.auth.recoveryTitle}</h3>
                      <p className="text-[12.5px] text-[#6B6B6B]">
                        {t.auth.recoveryDesc}
                      </p>
                    </div>
                    <input
                      type="email"
                      required
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      placeholder={t.auth.emailPlaceholder}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#DCD8D0] bg-white text-[13.5px] text-[#111111] focus:outline-none focus:border-[#111111]"
                    />
                    {forgotSent && (
                      <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[12px]">
                        <Check className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{t.auth.recoverySent}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setForgotOpen(false)}
                        className="flex-1 py-2 px-3 rounded-lg border border-[#DCD8D0] text-[12.5px] font-medium text-[#111111] hover:bg-[#F7F6F3] cursor-pointer"
                      >
                        {t.auth.backToLogin}
                      </button>
                      <button
                        type="submit"
                        className="flex-1 py-2 px-3 rounded-lg bg-[#111111] text-white text-[12.5px] font-medium hover:bg-[#2A2A2A] cursor-pointer"
                      >
                        {t.auth.sendRequest}
                      </button>
                    </div>
                  </form>
                )}

                {/* Discreet 1-Click Demo Access panel */}
                {demoUsers.length > 0 && (
                  <div className="pt-5 border-t border-[#E4E0D8] space-y-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[12px] font-medium text-[#525250]">
                        {t.auth.demoAccess}
                      </span>
                      <span className="text-[11px] text-[#8A8A85]">{t.auth.teamProfiles}</span>
                    </div>
                    <div className="space-y-1.5">
                      {demoUsers.map((u) => {
                        const eff = getEffectiveUserPermissions(u, roles);
                        const hasSafeAvatar = isSafeAvatarUrl(u.avatarUrl);
                        return (
                          <button
                            key={u.id}
                            type="button"
                            disabled={activeAgencySuspended}
                            onClick={() => onLoginSuccess(u, remember, true)}
                            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg bg-white border border-[#E5E2DA] hover:border-[#111111] transition-colors text-left disabled:opacity-45 cursor-pointer"
                          >
                            {hasSafeAvatar ? (
                              <img
                                src={u.avatarUrl}
                                alt={u.name}
                                referrerPolicy="no-referrer"
                                className="w-8 h-8 rounded-full object-cover shrink-0 border border-[#E5E5E5]"
                              />
                            ) : (
                              <span
                                className="w-8 h-8 rounded-full text-white flex items-center justify-center text-[11px] font-semibold shrink-0"
                                style={{ backgroundColor: u.color || '#111111' }}
                              >
                                {getUserInitials(u.name)}
                              </span>
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="text-[13px] font-medium text-[#111111] whitespace-normal break-words leading-snug">{u.name}</div>
                              <div className="text-[11.5px] text-[#737373] break-all">
                                {eff.roleName} · {u.email}
                              </div>
                            </div>
                            <ArrowRight className="w-3.5 h-3.5 text-[#9A9A95] shrink-0" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: ACTIVATE ACCOUNT WITH INVITE (AGENCY-XXXX or STAFF-XXXX) */}
            {tab === 'invite' && (
              <form onSubmit={handleActivateSubmit} className="space-y-4">
                <div>
                  <label htmlFor="inv-code" className="block text-[12px] font-medium text-[#3F3F3D] mb-1.5">
                    {t.auth.inviteCodeLabel}
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-[#9A9A95] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="inv-code"
                      type="text"
                      value={inviteCode}
                      onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                      placeholder={t.auth.inviteCodePlaceholder}
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-[#DCD8D0] bg-white text-[13.5px] font-mono tracking-wider text-[#111111] placeholder:font-sans placeholder:tracking-normal placeholder:text-[#A3A3A0] focus:outline-none focus:border-[#111111]"
                    />
                  </div>
                </div>

                {/* Matched Agency Subscription Preview */}
                {matchedAgencyInvite && (
                  <div className="flex items-center gap-3 px-3.5 py-3 rounded-lg bg-white border border-[#DCD8D0]">
                    <span className="w-9 h-9 rounded-lg bg-[#111111] text-white flex items-center justify-center shrink-0">
                      <Building2 className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-[#111111] whitespace-normal break-words leading-snug">
                        {matchedAgencyInvite.agencyName}
                      </div>
                      <div className="text-[11.5px] text-[#6B6B6B] whitespace-normal break-words leading-snug">
                        {fmt(t.auth.planLabel, { plan: matchedAgencyInvite.plan, date: matchedAgencyInvite.expiresAt })}
                      </div>
                    </div>
                  </div>
                )}

                {/* Matched Employee Invite Preview */}
                {matchedStaffUser && (
                  <div className="flex items-center gap-3 px-3.5 py-3 rounded-lg bg-white border border-[#DCD8D0]">
                    <span
                      className="w-9 h-9 rounded-full text-white flex items-center justify-center text-[12px] font-semibold shrink-0"
                      style={{ backgroundColor: matchedStaffUser.color || '#111111' }}
                    >
                      {getUserInitials(matchedStaffUser.name)}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-[#111111] whitespace-normal break-words leading-snug">
                        {matchedStaffUser.name}
                      </div>
                      <div className="text-[11.5px] text-[#6B6B6B] whitespace-normal break-words leading-snug">
                        {fmt(t.auth.assignedRole, { role: matchedStaffRoleName })}
                      </div>
                    </div>
                  </div>
                )}

                {/* Extra Agency Admin setup fields (unlocked ONLY with valid AGENCY-XXXX code) */}
                {matchedAgencyInvite && matchedAgencyInvite.invitePending && matchedAgencyInvite.status === 'active' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-[12px] font-medium text-[#3F3F3D] mb-1">{t.auth.adminFirstName}</label>
                      <input
                        type="text"
                        value={adminFirstName}
                        onChange={(e) => setAdminFirstName(e.target.value)}
                        placeholder={t.auth.firstName}
                        className="w-full px-3 py-2 rounded-lg border border-[#DCD8D0] bg-white text-[13px] text-[#111111] focus:outline-none focus:border-[#111111]"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[#3F3F3D] mb-1">{t.auth.adminLastName}</label>
                      <input
                        type="text"
                        value={adminLastName}
                        onChange={(e) => setAdminLastName(e.target.value)}
                        placeholder={t.auth.lastName}
                        className="w-full px-3 py-2 rounded-lg border border-[#DCD8D0] bg-white text-[13px] text-[#111111] focus:outline-none focus:border-[#111111]"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[#3F3F3D] mb-1">{t.auth.vatNumber}</label>
                      <input
                        type="text"
                        value={vatNumber}
                        onChange={(e) => setVatNumber(e.target.value)}
                        placeholder="IT01234567890"
                        className="w-full px-3 py-2 rounded-lg border border-[#DCD8D0] bg-white text-[13px] text-[#111111] focus:outline-none focus:border-[#111111]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[12px] font-medium text-[#3F3F3D] mb-1">{t.auth.country}</label>
                        <select
                          value={country}
                          onChange={(e) => setCountry(e.target.value)}
                          className="w-full px-2 py-2 rounded-lg border border-[#DCD8D0] bg-white text-[12.5px] text-[#111111]"
                        >
                          {COUNTRIES.map((c) => (
                            <option key={c} value={c}>{translateCountry(c, lang)}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[12px] font-medium text-[#3F3F3D] mb-1">{t.auth.currency}</label>
                        <select
                          value={defaultCurrency}
                          onChange={(e) => setDefaultCurrency(e.target.value as AgencyMeta['defaultCurrency'])}
                          className="w-full px-2 py-2 rounded-lg border border-[#DCD8D0] bg-white text-[12.5px] text-[#111111]"
                        >
                          {CURRENCIES.map((c) => (
                            <option key={c.value} value={c.value}>{c.value}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="sm:col-span-2 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setSeedMode('empty')}
                        className={`p-2.5 rounded-lg border text-left cursor-pointer ${
                          seedMode === 'empty' ? 'border-[#111111] bg-white' : 'border-[#E4E0D8]'
                        }`}
                      >
                        <div className="text-[12px] font-semibold text-[#111111]">{t.auth.emptyDb}</div>
                        <div className="text-[10.5px] text-[#737373]">{t.auth.emptyDbSub}</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSeedMode('demo')}
                        className={`p-2.5 rounded-lg border text-left cursor-pointer ${
                          seedMode === 'demo' ? 'border-[#111111] bg-white' : 'border-[#E4E0D8]'
                        }`}
                      >
                        <div className="text-[12px] font-semibold text-[#111111]">{t.auth.demoDb}</div>
                        <div className="text-[10.5px] text-[#737373]">{t.auth.demoDbSub}</div>
                      </button>
                    </div>
                  </div>
                )}

                <div>
                  <label htmlFor="inv-email" className="block text-[12px] font-medium text-[#3F3F3D] mb-1.5">
                    {matchedAgencyInvite ? t.auth.ownerEmailLabel : t.auth.yourEmailLabel}
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#9A9A95] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="inv-email"
                      type="email"
                      autoComplete="email"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder={t.auth.emailPlaceholder}
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-[#DCD8D0] bg-white text-[13.5px] text-[#111111] focus:outline-none focus:border-[#111111]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="inv-pw" className="block text-[12px] font-medium text-[#3F3F3D] mb-1.5">
                      {t.auth.newPassword}
                    </label>
                    <div className="relative">
                      <input
                        id="inv-pw"
                        type={showInvitePw ? 'text' : 'password'}
                        value={invitePassword}
                        onChange={(e) => setInvitePassword(e.target.value)}
                        placeholder={t.auth.minChars}
                        className="w-full pl-3 pr-9 py-2.5 rounded-lg border border-[#DCD8D0] bg-white text-[13px] text-[#111111] focus:outline-none focus:border-[#111111]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowInvitePw((v) => !v)}
                        aria-label={showInvitePw ? t.auth.hidePassword : t.auth.showPassword}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8A8A85] hover:text-[#111111] cursor-pointer"
                      >
                        {showInvitePw ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="inv-confirm" className="block text-[12px] font-medium text-[#3F3F3D] mb-1.5">
                      {t.auth.confirmPassword}
                    </label>
                    <input
                      id="inv-confirm"
                      type={showInvitePw ? 'text' : 'password'}
                      value={inviteConfirm}
                      onChange={(e) => setInviteConfirm(e.target.value)}
                      placeholder={t.auth.repeatPassword}
                      className="w-full px-3 py-2.5 rounded-lg border border-[#DCD8D0] bg-white text-[13px] text-[#111111] focus:outline-none focus:border-[#111111]"
                    />
                  </div>
                </div>

                {inviteError && (
                  <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-[12.5px]">
                    {inviteError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={inviteBusy}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#111111] text-white text-[13.5px] font-medium hover:bg-[#2A2A2A] transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  {inviteBusy
                    ? t.auth.activating
                    : matchedAgencyInvite
                      ? t.auth.createWorkspaceBtn
                      : t.auth.activateAccountBtn}
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Discreet Platform Owner Console access link */}
        <div className="pt-8 flex items-center justify-center">
          <button
            type="button"
            onClick={onOpenOwnerConsole}
            className="inline-flex items-center gap-1.5 text-[11.5px] text-[#8A8A85] hover:text-[#111111] transition-colors cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Platform Owner Console
          </button>
        </div>
      </div>
    </div>
  );
}

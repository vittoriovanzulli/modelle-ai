import { useState } from 'react';
import {
  Search, Bell, Sparkle, ChevronDown, Settings, Globe, SlidersHorizontal, ShieldCheck, AlertTriangle, UserCog, Inbox, Command, Menu, Check, LogOut, User,
} from 'lucide-react';
import type { AgencySettings } from '../lib/types';
import type { AgencyUser, EffectiveUserPermissions, ManagementTab } from '../lib/managementTypes';
import { getUserInitials, isSafeAvatarUrl } from '../lib/authStore';
import { LanguageSwitcher, useI18n } from '../lib/i18n';

export type AppMode = 'booking' | 'accounting' | 'management';

interface Props {
  query: string;
  onQuery: (q: string) => void;
  placeholder: string;
  settings: AgencySettings;
  searchAction?: React.ReactNode;
  activeView?: string;
  onNavigate?: (view: string) => void;
  appMode?: AppMode;
  onSwitchMode?: (mode: AppMode) => void;
  onOpenManagementTab?: (tab: ManagementTab) => void;
  onOpenCompliance?: () => void;
  users?: AgencyUser[];
  activeUserId?: string;
  sessionUserId?: string;
  isRealAdmin?: boolean;
  onSelectSimulatedUser?: (userId: string) => void;
  onOpenProfile?: () => void;
  onLogout?: () => void;
  effectivePermissions?: EffectiveUserPermissions;
  conflictCount?: number;
  overdueCount?: number;
  complianceCount?: number;
  clientRequestsCount?: number;
  onOpenClientRequests?: () => void;
  onOpenCommandBar?: () => void;
  onOpenMobileMenu?: () => void;
}

export default function Topbar({
  query,
  onQuery,
  placeholder,
  settings,
  searchAction,
  activeView,
  onNavigate,
  appMode = 'booking',
  onSwitchMode,
  onOpenManagementTab,
  onOpenCompliance,
  users = [],
  activeUserId,
  sessionUserId,
  isRealAdmin = true,
  onSelectSimulatedUser,
  onOpenProfile,
  onLogout,
  effectivePermissions,
  conflictCount = 0,
  overdueCount = 0,
  complianceCount = 0,
  clientRequestsCount = 0,
  onOpenClientRequests,
  onOpenCommandBar,
  onOpenMobileMenu,
}: Props) {
  const [toolsOpen, setToolsOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const { t, tr } = useI18n();

  const canDashboard = effectivePermissions ? effectivePermissions.moduleAccess.dashboard : true;
  const canBookingMode = effectivePermissions
    ? effectivePermissions.moduleAccess.booking ||
      effectivePermissions.moduleAccess.models !== 'none' ||
      effectivePermissions.moduleAccess.packages ||
      effectivePermissions.moduleAccess.contacts
    : true;
  const canAccounting = effectivePermissions ? effectivePermissions.moduleAccess.accounting : true;
  const canManagement = effectivePermissions ? effectivePermissions.moduleAccess.management : true;
  const canSettings = effectivePermissions ? effectivePermissions.moduleAccess.settings : true;

  const activeUsers = users.filter((u) => u.status !== 'suspended');
  const activeUser = users.find((u) => u.id === activeUserId) ?? activeUsers[0] ?? users[0];
  const realUser = (sessionUserId ? users.find((u) => u.id === sessionUserId) : undefined) ?? activeUser;
  const isSimulating = Boolean(sessionUserId && activeUser && activeUser.id !== sessionUserId);
  const userInitials = activeUser
    ? getUserInitials(activeUser.name)
    : settings.logoText.slice(0, 2).toUpperCase();
  const activeAvatarSafe = isSafeAvatarUrl(activeUser?.avatarUrl);

  return (
    <header className="sticky top-0 z-50 border-b border-[#E5E5E5] bg-white/95 backdrop-blur">
      {/* Compact Mobile Header (< md) */}
      <div className="flex md:hidden items-center gap-2 h-14 px-3">
        <button
          onClick={() => onNavigate?.('dashboard')}
          aria-label="Dashboard"
          className="flex items-center gap-1.5 shrink-0 min-h-[40px]"
        >
          {settings.logoUrl ? (
            <span className="w-7 h-7 rounded-md border border-[#E5E5E5] bg-white flex items-center justify-center overflow-hidden p-0.5 shrink-0">
              <img src={settings.logoUrl} alt={settings.name} className="w-full h-full object-contain" />
            </span>
          ) : (
            <span
              className="w-7 h-7 rounded-md flex items-center justify-center shrink-0"
              style={{ backgroundColor: settings.accentColor || '#111111' }}
            >
              <Sparkle className="w-3.5 h-3.5 text-white" />
            </span>
          )}
          <span className="text-[12.5px] font-bold tracking-tight text-[#111111] hidden min-[400px]:inline whitespace-nowrap">
            {settings.name || settings.logoText}
          </span>
        </button>

        {onSwitchMode && (
          <div className="flex-1 flex justify-center min-w-0">
            <select
              value={activeView === 'dashboard' ? 'dashboard' : appMode}
              onChange={(e) => {
                const val = e.target.value;
                if (val === 'dashboard') {
                  onNavigate?.('dashboard');
                } else {
                  onSwitchMode(val as AppMode);
                }
              }}
              aria-label="Cambia modalità"
              className="px-2.5 min-h-[36px] w-auto min-w-fit rounded-lg bg-[#F8F8F7] border border-[#E5E5E5] text-[11px] font-bold uppercase tracking-wider text-[#111111] outline-none"
            >
              {canDashboard && <option value="dashboard">{t.nav.dashboard}</option>}
              {canBookingMode && <option value="booking">{t.nav.bookingMode}</option>}
              {canAccounting && <option value="accounting">{t.nav.accounting}</option>}
              {canManagement && <option value="management">{t.nav.management}</option>}
            </select>
          </div>
        )}

        <div className="flex items-center gap-1 shrink-0 ml-auto">
          <LanguageSwitcher compact />
          {onOpenCommandBar && (
            <button
              onClick={onOpenCommandBar}
              aria-label={tr('Ricerca e AI Command', 'Search and AI Command')}
              className="w-10 h-10 rounded-lg border border-[#E5E5E5] bg-white flex items-center justify-center text-[#111111]"
            >
              <Search className="w-4 h-4" />
            </button>
          )}
          {onOpenMobileMenu && (
            <button
              onClick={onOpenMobileMenu}
              aria-label={tr('Apri menu', 'Open menu')}
              className="w-10 h-10 rounded-lg bg-[#111111] text-white flex items-center justify-center"
            >
              <Menu className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Desktop Header (md+) */}
      <div className="hidden md:flex min-h-[64px] py-2 flex-wrap xl:flex-nowrap items-center gap-2 px-4 lg:px-5">
      {/* Brand Mark + Primary Mode Switcher */}
      {onSwitchMode && (
        <div className="flex items-center gap-2 shrink-0 pr-2 border-r border-[#E5E5E5]">
          <button
            type="button"
            onClick={() => onNavigate?.('dashboard')}
            title={`${settings.name || settings.logoText} — Dashboard`}
            className="flex items-center gap-2 shrink-0 hover:opacity-90 transition-opacity"
          >
            <span
              className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 overflow-hidden transition-colors ${
                settings.logoUrl
                  ? 'border border-[#E5E5E5] bg-white p-0.5'
                  : ''
              }`}
              style={settings.logoUrl ? undefined : { backgroundColor: settings.accentColor || '#111111' }}
            >
              {settings.logoUrl ? (
                <img src={settings.logoUrl} alt={settings.name} className="w-full h-full object-contain" />
              ) : (
                <Sparkle className="w-3.5 h-3.5 text-white" />
              )}
            </span>
            <span className="hidden 2xl:inline text-[12.5px] font-semibold tracking-tight text-[#111111] whitespace-nowrap">
              {settings.name || settings.logoText}
            </span>
          </button>
          <div className="flex flex-wrap items-center gap-0.5 rounded-lg bg-[#111111]/5 p-0.5 border border-[#E5E5E5]">
            {onNavigate && canDashboard && (
              <button
                type="button"
                onClick={() => {
                  setToolsOpen(false);
                  setUserMenuOpen(false);
                  onNavigate('dashboard');
                }}
                className={`px-2 py-1 rounded-md text-[10px] font-bold tracking-wider uppercase transition-colors whitespace-nowrap cursor-pointer ${
                  activeView === 'dashboard'
                    ? 'bg-[#111111] text-white shadow-sm'
                    : 'text-[#6B6B6B] hover:text-[#111111]'
                }`}
              >
                {t.nav.dashboard}
              </button>
            )}
            {canBookingMode && (
              <button
                type="button"
                onClick={() => {
                  setToolsOpen(false);
                  setUserMenuOpen(false);
                  onSwitchMode('booking');
                }}
                className={`flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-bold tracking-wider uppercase transition-colors whitespace-nowrap cursor-pointer ${
                  appMode === 'booking' &&
                  activeView !== 'dashboard' &&
                  activeView !== 'settings' &&
                  activeView !== 'accounting' &&
                  activeView !== 'management'
                    ? 'bg-[#111111] text-white shadow-sm'
                    : 'text-[#6B6B6B] hover:text-[#111111]'
                }`}
              >
                {t.nav.bookingMode}
                {conflictCount > 0 && (
                  <span className={`px-1 py-0.5 rounded-full text-[8px] leading-none ${
                    appMode === 'booking' &&
                    activeView !== 'dashboard' &&
                    activeView !== 'settings' &&
                    activeView !== 'accounting' &&
                    activeView !== 'management'
                      ? 'bg-amber-400 text-[#111111]'
                      : 'bg-amber-500 text-white'
                  }`}>
                    {conflictCount}
                  </span>
                )}
              </button>
            )}
            {canAccounting && (
              <button
                type="button"
                onClick={() => {
                  setToolsOpen(false);
                  setUserMenuOpen(false);
                  onSwitchMode('accounting');
                }}
                className={`flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-bold tracking-wider uppercase transition-colors whitespace-nowrap cursor-pointer ${
                  activeView === 'accounting'
                    ? 'bg-[#111111] text-white shadow-sm'
                    : 'text-[#6B6B6B] hover:text-[#111111]'
                }`}
              >
                {t.nav.accounting}
                {overdueCount > 0 && (
                  <span className={`px-1 py-0.5 rounded-full text-[8px] leading-none ${
                    activeView === 'accounting' ? 'bg-amber-400 text-[#111111]' : 'bg-red-500 text-white'
                  }`}>
                    {overdueCount}
                  </span>
                )}
              </button>
            )}
            {canManagement && (
              <button
                type="button"
                onClick={() => {
                  setToolsOpen(false);
                  setUserMenuOpen(false);
                  onSwitchMode('management');
                }}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-bold tracking-wider uppercase transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeView === 'management'
                    ? 'bg-[#111111] text-white shadow-sm'
                    : 'text-[#6B6B6B] hover:text-[#111111]'
                }`}
              >
                {t.nav.management}
                {complianceCount > 0 && (
                  <span className={`px-1 py-0.5 rounded-full text-[8px] leading-none shrink-0 ${
                    activeView === 'management' ? 'bg-red-400 text-[#111111]' : 'bg-red-600 text-white'
                  }`}>
                    {complianceCount}
                  </span>
                )}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Search + AI Command Bar Trigger */}
      <div className="flex items-center gap-2 flex-1 min-w-[160px] max-w-xl order-3 xl:order-none w-full xl:w-auto">
        <div className="relative flex-1 min-w-0">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#8A8A8A]" />
          <input
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder={placeholder}
            className="w-full pl-8 pr-3 py-1.5 text-[12.5px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#E5E5E5] transition-colors placeholder:text-[#B0B0B0]"
          />
        </div>
        {onOpenCommandBar && (
          <button
            onClick={onOpenCommandBar}
            title="Cerca o lancia un comando AI (Cmd+K / Ctrl+K)"
            className="shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11px] font-semibold text-[#525252] hover:border-[#111111] hover:text-[#111111] transition-colors whitespace-nowrap"
          >
            <Command className="w-3 h-3" />
            <span className="hidden 2xl:inline">{t.nav.aiCommand}</span>
            <kbd className="px-1 py-0.5 rounded bg-[#F8F8F7] border border-[#E5E5E5] text-[9.5px] font-bold text-[#8A8A8A]">
              ⌘K
            </kbd>
          </button>
        )}
        {searchAction && <div className="shrink-0">{searchAction}</div>}
      </div>

      {/* Right controls */}
      <div className="ml-auto flex items-center gap-1.5 sm:gap-2 shrink-0">
        {onOpenClientRequests && (
          <button
            onClick={onOpenClientRequests}
            title="Client Requests Inbox"
            className={`relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[10.5px] font-bold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 ${
              clientRequestsCount > 0
                ? 'bg-amber-50 border-amber-200 text-amber-900 hover:bg-amber-100'
                : 'bg-white border-[#E5E5E5] text-[#6B6B6B] hover:border-[#111111] hover:text-[#111111]'
            }`}
          >
            <Inbox className="w-3.5 h-3.5" />
            <span className="hidden 2xl:inline">Inbox</span>
            {clientRequestsCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-amber-600 text-white text-[9px] leading-none">
                {clientRequestsCount}
              </span>
            )}
          </button>
        )}

        {onOpenManagementTab && (canManagement || canSettings) && (
          <div className="relative shrink-0">
            <button
              onClick={() => setToolsOpen((o) => !o)}
              title="Settings & Tools"
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[10.5px] font-bold uppercase tracking-wider text-[#111111] hover:border-[#111111] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{t.nav.tools}</span>
              <ChevronDown className="w-3 h-3 text-[#8A8A8A]" />
            </button>
            {toolsOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setToolsOpen(false)} />
                <div className="absolute right-0 mt-1.5 w-64 rounded-xl bg-white border border-[#E5E5E5] shadow-xl py-1.5 z-50 text-[12px]">
                  {canManagement && (
                    <>
                      <button
                        onClick={() => {
                          setToolsOpen(false);
                          onOpenManagementTab('website');
                        }}
                        className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-[#F8F8F7] text-[#111111] text-left cursor-pointer"
                      >
                        <Globe className="w-3.5 h-3.5 text-[#8A8A8A]" /> {t.nav.websiteManagementCms}
                      </button>
                      <button
                        onClick={() => {
                          setToolsOpen(false);
                          onOpenManagementTab('config');
                        }}
                        className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-[#F8F8F7] text-[#111111] text-left cursor-pointer"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5 text-[#8A8A8A]" /> {t.nav.netwalkConfigurations}
                      </button>
                      <button
                        onClick={() => {
                          setToolsOpen(false);
                          onOpenManagementTab('rbac');
                        }}
                        className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-[#F8F8F7] text-[#111111] text-left cursor-pointer"
                      >
                        <ShieldCheck className="w-3.5 h-3.5 text-[#8A8A8A]" /> {t.management.rbac}
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => {
                      setToolsOpen(false);
                      onOpenCompliance?.();
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-[#F8F8F7] text-red-700 text-left font-medium"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" /> {t.nav.complianceSentinel}
                    {complianceCount > 0 && (
                      <span className="ml-auto px-1.5 py-0.5 rounded-full bg-red-600 text-white text-[9px] font-bold">
                        {complianceCount}
                      </span>
                    )}
                  </button>

                  {isRealAdmin && users.length > 0 && onSelectSimulatedUser && (
                    <div className="px-3.5 py-2 border-t border-[#EFEFED] mt-1">
                      <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#8A8A8A] mb-1">
                        <UserCog className="w-3 h-3" /> {t.nav.simulateRole}
                      </label>
                      <select
                        value={activeUserId}
                        onChange={(e) => {
                          onSelectSimulatedUser(e.target.value);
                          setToolsOpen(false);
                        }}
                        className="w-full px-2 py-1.5 rounded-lg bg-[#F8F8F7] border border-[#E5E5E5] text-[11.5px] font-semibold text-[#111111] outline-none cursor-pointer"
                      >
                        {activeUsers.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.role} ({u.name.split(' ')[0]})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {onNavigate && canSettings && (
                    <button
                      onClick={() => {
                        setToolsOpen(false);
                        onNavigate('settings');
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 border-t border-[#EFEFED] mt-1 pt-2 hover:bg-[#F8F8F7] text-[#6B6B6B] text-left cursor-pointer"
                    >
                      <Settings className="w-3.5 h-3.5" /> {t.nav.agencyBrandSettings}
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        <LanguageSwitcher />

        <button className="relative p-1.5 text-[#6B6B6B] hover:text-[#111111] transition-colors shrink-0 cursor-pointer" aria-label={t.nav.notifications}>
          <Bell className="w-[17px] h-[17px]" />
          {(overdueCount > 0 || conflictCount > 0 || complianceCount > 0) && (
            <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-red-500" />
          )}
        </button>

        {/* Logged-in User Profile Menu */}
        {activeUser ? (
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setUserMenuOpen((o) => !o)}
              aria-label="Menu profilo utente"
              className={`flex items-center gap-2 pl-1 pr-2 py-1 rounded-full border transition-colors cursor-pointer ${
                isSimulating
                  ? 'border-amber-400 bg-amber-50 hover:border-amber-500'
                  : 'border-[#E5E5E5] bg-white hover:border-[#111111]'
              }`}
            >
              {activeAvatarSafe ? (
                <img
                  src={activeUser.avatarUrl}
                  alt={activeUser.name}
                  referrerPolicy="no-referrer"
                  className="h-7 w-7 rounded-full object-cover shrink-0 border border-[#E5E5E5]"
                />
              ) : (
                <span
                  className="h-7 w-7 rounded-full text-white flex items-center justify-center text-[10.5px] font-bold tracking-wide shrink-0"
                  style={{ backgroundColor: activeUser?.color || '#111111' }}
                >
                  {userInitials}
                </span>
              )}
              <span className="hidden lg:flex flex-col items-start text-left leading-tight min-w-fit">
                <span className="text-[11.5px] font-semibold text-[#111111] whitespace-nowrap">
                  {activeUser.name}
                </span>
                <span className="text-[9.5px] font-medium text-[#737373] whitespace-nowrap">
                  {isSimulating
                    ? `Test: ${effectivePermissions?.roleName ?? activeUser.role}`
                    : (effectivePermissions?.roleName ?? activeUser.role)}
                </span>
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-[#8A8A8A] shrink-0" />
            </button>

            {userMenuOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setUserMenuOpen(false)} />
                <div className="absolute right-0 mt-1.5 min-w-[280px] max-w-[340px] rounded-2xl bg-white border border-[#E5E5E5] shadow-xl py-2 z-50">
                  {/* Profile header */}
                  <div className="px-3.5 pb-2.5 mb-1 border-b border-[#EFEFED]">
                    <p className="text-[13px] font-semibold text-[#111111] break-words">{realUser?.name ?? activeUser.name}</p>
                    <p className="text-[11px] text-[#737373] break-all">{realUser?.email ?? activeUser.email}</p>
                    {isSimulating && (
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-[11px]">
                        <span className="whitespace-normal break-words">{t.nav.testView} <strong>{activeUser.name}</strong></span>
                        {onSelectSimulatedUser && sessionUserId && (
                          <button
                            type="button"
                            onClick={() => {
                              onSelectSimulatedUser(sessionUserId);
                              setUserMenuOpen(false);
                            }}
                            className="font-semibold underline shrink-0 cursor-pointer whitespace-nowrap"
                          >
                            {t.nav.exitTest}
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Primary profile actions */}
                  <div className="px-1.5 space-y-0.5">
                    {onOpenProfile && (
                      <button
                        type="button"
                        onClick={() => {
                          setUserMenuOpen(false);
                          onOpenProfile();
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[12.5px] font-medium text-[#111111] hover:bg-[#F8F8F7] text-left cursor-pointer"
                      >
                        <User className="w-4 h-4 text-[#6B6B6B]" />
                        {t.common.myProfile}
                      </button>
                    )}

                    {onOpenManagementTab && canManagement && (
                      <button
                        type="button"
                        onClick={() => {
                          setUserMenuOpen(false);
                          onOpenManagementTab('rbac');
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[12.5px] font-medium text-[#111111] hover:bg-[#F8F8F7] text-left cursor-pointer"
                      >
                        <ShieldCheck className="w-4 h-4 text-[#6B6B6B]" />
                        {t.nav.manageTeamRoles}
                      </button>
                    )}
                  </div>

                  {/* Admin-only User Switcher */}
                  {isRealAdmin && onSelectSimulatedUser && activeUsers.length > 1 && (
                    <div className="mt-2 pt-2 border-t border-[#EFEFED]">
                      <div className="px-3.5 pb-1.5">
                        <p className="text-[10.5px] font-semibold text-[#737373] flex items-center gap-1.5">
                          <UserCog className="w-3.5 h-3.5" /> {t.nav.switchUserAdmin}
                        </p>
                      </div>
                      <div className="max-h-52 overflow-y-auto px-1.5 space-y-0.5">
                        {activeUsers.map((u) => {
                          const isCurrent = u.id === activeUser.id;
                          const initials = getUserInitials(u.name);
                          const hasAvatar = isSafeAvatarUrl(u.avatarUrl);
                          return (
                            <button
                              key={u.id}
                              type="button"
                              onClick={() => {
                                onSelectSimulatedUser(u.id);
                                setUserMenuOpen(false);
                              }}
                              className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-left transition-colors cursor-pointer ${
                                isCurrent ? 'bg-[#F4F4F2]' : 'hover:bg-[#FAFAF9]'
                              }`}
                            >
                              {hasAvatar ? (
                                <img
                                  src={u.avatarUrl}
                                  alt={u.name}
                                  referrerPolicy="no-referrer"
                                  className="w-7 h-7 rounded-full object-cover shrink-0 border border-[#E5E5E5]"
                                />
                              ) : (
                                <span
                                  className="w-7 h-7 rounded-full text-white flex items-center justify-center text-[10px] font-bold shrink-0"
                                  style={{ backgroundColor: u.color || '#111111' }}
                                >
                                  {initials}
                                </span>
                              )}
                              <div className="min-w-0 flex-1">
                                <p className="text-[12px] font-semibold text-[#111111] break-words leading-snug">{u.name}</p>
                                <p className="text-[10.5px] text-[#737373] break-words leading-snug">{u.role}</p>
                              </div>
                              {isCurrent && <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Logout */}
                  {onLogout && (
                    <div className="mt-2 pt-1.5 px-1.5 border-t border-[#EFEFED]">
                      <button
                        type="button"
                        onClick={() => {
                          setUserMenuOpen(false);
                          onLogout();
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[12.5px] font-semibold text-rose-700 hover:bg-rose-50 text-left cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        {t.common.logout}
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        ) : settings.logoUrl ? (
          <div className="h-8 w-8 rounded-full border border-[#E5E5E5] bg-white flex items-center justify-center overflow-hidden p-1 shrink-0">
            <img src={settings.logoUrl} alt={settings.name} className="w-full h-full object-contain" />
          </div>
        ) : (
          <div
            className="h-8 w-8 rounded-full text-white flex items-center justify-center text-[11px] font-semibold tracking-wide shrink-0"
            style={{ backgroundColor: settings.accentColor || '#111111' }}
          >
            {settings.logoText.slice(0, 2).toUpperCase()}
          </div>
        )}
      </div>
      </div>
    </header>
  );
}

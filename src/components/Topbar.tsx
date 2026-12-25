import { useState } from 'react';
import {
  Search, Bell, Sparkle, ChevronDown, Settings, Globe, SlidersHorizontal, ShieldCheck, AlertTriangle, UserCog, Inbox, Command, Menu,
} from 'lucide-react';
import type { AgencySettings } from '../lib/types';
import type { AgencyUser, ManagementTab } from '../lib/managementTypes';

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
  onSelectSimulatedUser?: (userId: string) => void;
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
  onSelectSimulatedUser,
  conflictCount = 0,
  overdueCount = 0,
  complianceCount = 0,
  clientRequestsCount = 0,
  onOpenClientRequests,
  onOpenCommandBar,
  onOpenMobileMenu,
}: Props) {
  const [toolsOpen, setToolsOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-[#E5E5E5] bg-white/95 backdrop-blur">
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
          <span className="text-[12.5px] font-bold tracking-tight text-[#111111] hidden min-[400px]:inline truncate max-w-[80px]">
            {settings.logoText}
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
              className="px-2.5 min-h-[36px] max-w-[140px] rounded-lg bg-[#F8F8F7] border border-[#E5E5E5] text-[11px] font-bold uppercase tracking-wider text-[#111111] outline-none truncate"
            >
              <option value="dashboard">Dashboard</option>
              <option value="booking">Booking</option>
              <option value="accounting">Accounting</option>
              <option value="management">Management</option>
            </select>
          </div>
        )}

        <div className="flex items-center gap-1 shrink-0 ml-auto">
          {onOpenCommandBar && (
            <button
              onClick={onOpenCommandBar}
              aria-label="Ricerca e AI Command"
              className="w-10 h-10 rounded-lg border border-[#E5E5E5] bg-white flex items-center justify-center text-[#111111]"
            >
              <Search className="w-4 h-4" />
            </button>
          )}
          {onOpenMobileMenu && (
            <button
              onClick={onOpenMobileMenu}
              aria-label="Apri menu"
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
            title="Vai alla Dashboard"
            className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 overflow-hidden transition-colors ${
              settings.logoUrl
                ? 'border border-[#E5E5E5] bg-white p-0.5 hover:border-[#111111]'
                : 'hover:opacity-90'
            }`}
            style={settings.logoUrl ? undefined : { backgroundColor: settings.accentColor || '#111111' }}
          >
            {settings.logoUrl ? (
              <img src={settings.logoUrl} alt={settings.name} className="w-full h-full object-contain" />
            ) : (
              <Sparkle className="w-3.5 h-3.5 text-white" />
            )}
          </button>
          <div className="flex items-center rounded-lg bg-[#111111]/5 p-0.5 border border-[#E5E5E5]">
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                className={`px-2 py-1 rounded-md text-[10px] font-bold tracking-wider uppercase transition-colors whitespace-nowrap ${
                  activeView === 'dashboard'
                    ? 'bg-[#111111] text-white shadow-sm'
                    : 'text-[#6B6B6B] hover:text-[#111111]'
                }`}
              >
                Dashboard
              </button>
            )}
            <button
              type="button"
              onClick={() => onSwitchMode('booking')}
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-bold tracking-wider uppercase transition-colors whitespace-nowrap ${
                appMode === 'booking' &&
                activeView !== 'dashboard' &&
                activeView !== 'settings' &&
                activeView !== 'accounting' &&
                activeView !== 'management'
                  ? 'bg-[#111111] text-white shadow-sm'
                  : 'text-[#6B6B6B] hover:text-[#111111]'
              }`}
            >
              Booking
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
            <button
              type="button"
              onClick={() => onSwitchMode('accounting')}
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-bold tracking-wider uppercase transition-colors whitespace-nowrap ${
                activeView === 'accounting'
                  ? 'bg-[#111111] text-white shadow-sm'
                  : 'text-[#6B6B6B] hover:text-[#111111]'
              }`}
            >
              Accounting
              {overdueCount > 0 && (
                <span className={`px-1 py-0.5 rounded-full text-[8px] leading-none ${
                  activeView === 'accounting' ? 'bg-amber-400 text-[#111111]' : 'bg-red-500 text-white'
                }`}>
                  {overdueCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => onSwitchMode('management')}
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-bold tracking-wider uppercase transition-colors whitespace-nowrap ${
                activeView === 'management'
                  ? 'bg-[#111111] text-white shadow-sm'
                  : 'text-[#6B6B6B] hover:text-[#111111]'
              }`}
            >
              Management
              {complianceCount > 0 && (
                <span className={`px-1 py-0.5 rounded-full text-[8px] leading-none ${
                  activeView === 'management' ? 'bg-red-400 text-[#111111]' : 'bg-red-600 text-white'
                }`}>
                  {complianceCount}
                </span>
              )}
            </button>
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
            <span className="hidden 2xl:inline">AI Command</span>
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

        {onOpenManagementTab && (
          <div className="relative shrink-0">
            <button
              onClick={() => setToolsOpen((o) => !o)}
              title="Settings & Tools"
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[10.5px] font-bold uppercase tracking-wider text-[#111111] hover:border-[#111111] transition-colors whitespace-nowrap"
            >
              <Settings className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Tools</span>
              <ChevronDown className="w-3 h-3 text-[#8A8A8A]" />
            </button>
            {toolsOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setToolsOpen(false)} />
                <div className="absolute right-0 mt-1.5 w-64 rounded-xl bg-white border border-[#E5E5E5] shadow-xl py-1.5 z-50 text-[12px]">
                  <button
                    onClick={() => {
                      setToolsOpen(false);
                      onOpenManagementTab('website');
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-[#F8F8F7] text-[#111111] text-left"
                  >
                    <Globe className="w-3.5 h-3.5 text-[#8A8A8A]" /> Website Management (CMS)
                  </button>
                  <button
                    onClick={() => {
                      setToolsOpen(false);
                      onOpenManagementTab('config');
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-[#F8F8F7] text-[#111111] text-left"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 text-[#8A8A8A]" /> Netwalk Configurations
                  </button>
                  <button
                    onClick={() => {
                      setToolsOpen(false);
                      onOpenManagementTab('rbac');
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-[#F8F8F7] text-[#111111] text-left"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-[#8A8A8A]" /> Users &amp; RBAC Matrix
                  </button>
                  <button
                    onClick={() => {
                      setToolsOpen(false);
                      onOpenCompliance?.();
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-[#F8F8F7] text-red-700 text-left font-medium"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" /> AI Compliance Sentinel
                    {complianceCount > 0 && (
                      <span className="ml-auto px-1.5 py-0.5 rounded-full bg-red-600 text-white text-[9px] font-bold">
                        {complianceCount}
                      </span>
                    )}
                  </button>

                  {users.length > 0 && onSelectSimulatedUser && (
                    <div className="px-3.5 py-2 border-t border-[#EFEFED] mt-1">
                      <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#8A8A8A] mb-1">
                        <UserCog className="w-3 h-3" /> Simula Ruolo
                      </label>
                      <select
                        value={activeUserId}
                        onChange={(e) => {
                          onSelectSimulatedUser(e.target.value);
                          setToolsOpen(false);
                        }}
                        className="w-full px-2 py-1.5 rounded-lg bg-[#F8F8F7] border border-[#E5E5E5] text-[11.5px] font-semibold text-[#111111] outline-none cursor-pointer"
                      >
                        {users.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.role} ({u.name.split(' ')[0]})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {onNavigate && (
                    <button
                      onClick={() => {
                        setToolsOpen(false);
                        onNavigate('settings');
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 border-t border-[#EFEFED] mt-1 pt-2 hover:bg-[#F8F8F7] text-[#6B6B6B] text-left"
                    >
                      <Settings className="w-3.5 h-3.5" /> Agency Brand Settings
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {/* Inline Role Simulator only on very wide screens (accessible via Tools menu everywhere else) */}
        {users.length > 0 && onSelectSimulatedUser && (
          <div className="hidden 2xl:flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#F8F8F7] border border-[#E5E5E5] shrink-0 max-w-[165px]">
            <UserCog className="w-3.5 h-3.5 text-[#8A8A8A] shrink-0" />
            <select
              value={activeUserId}
              onChange={(e) => onSelectSimulatedUser(e.target.value)}
              aria-label="Simula ruolo utente"
              className="text-[11px] font-semibold text-[#111111] bg-transparent outline-none cursor-pointer pr-1 truncate min-w-0"
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.role} ({u.name.split(' ')[0]})
                </option>
              ))}
            </select>
          </div>
        )}

        <button className="relative p-1.5 text-[#6B6B6B] hover:text-[#111111] transition-colors shrink-0" aria-label="Notifiche">
          <Bell className="w-[17px] h-[17px]" />
          {(overdueCount > 0 || conflictCount > 0 || complianceCount > 0) && (
            <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-red-500" />
          )}
        </button>
        {settings.logoUrl ? (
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

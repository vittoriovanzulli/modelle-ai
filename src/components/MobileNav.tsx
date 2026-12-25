import {
  AlertTriangle,
  BarChart3,
  Building2,
  CalendarDays,
  Command,
  FileText,
  Globe,
  Inbox,
  LayoutDashboard,
  LayoutGrid,
  Menu,
  Package as PackageIcon,
  Receipt,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkle,
  Sparkles,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import type { AgencySettings } from '../lib/types';
import type { AppMode } from './Topbar';
import type { AccountingTab } from '../lib/accountingTypes';
import type { AgencyUser, ManagementTab } from '../lib/managementTypes';

export interface MobileNavProps {
  activeView: string;
  appMode: AppMode;
  onNavigate: (view: string) => void;
  onSwitchMode: (mode: AppMode) => void;
  onOpenMore: () => void;
  conflictCount?: number;
}

export function MobileBottomNav({
  activeView,
  appMode,
  onNavigate,
  onSwitchMode,
  onOpenMore,
  conflictCount = 0,
}: MobileNavProps) {
  const items = [
    {
      id: 'dashboard',
      label: 'Home',
      icon: LayoutDashboard,
      active: activeView === 'dashboard',
      onClick: () => {
        onSwitchMode('booking');
        onNavigate('dashboard');
      },
    },
    {
      id: 'browser',
      label: 'Models',
      icon: LayoutGrid,
      active: activeView === 'browser',
      onClick: () => {
        onSwitchMode('booking');
        onNavigate('browser');
      },
    },
    {
      id: 'booking',
      label: 'Booking',
      icon: CalendarDays,
      badge: conflictCount,
      active: activeView === 'booking',
      onClick: () => {
        onSwitchMode('booking');
        onNavigate('booking');
      },
    },
    {
      id: 'packages',
      label: 'Packages',
      icon: PackageIcon,
      active: activeView === 'packages',
      onClick: () => {
        onSwitchMode('booking');
        onNavigate('packages');
      },
    },
    {
      id: 'more',
      label: 'More',
      icon: Menu,
      active:
        activeView === 'contacts' ||
        activeView === 'settings' ||
        appMode === 'accounting' ||
        appMode === 'management',
      onClick: onOpenMore,
    },
  ];

  return (
    <nav
      aria-label="Navigazione mobile"
      className="fixed bottom-0 inset-x-0 z-40 md:hidden bg-white/95 backdrop-blur border-t border-[#E5E5E5] pb-safe"
    >
      <div className="grid grid-cols-5 h-[56px]">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={item.onClick}
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors ${
                item.active ? 'text-[#111111]' : 'text-[#8A8A8A]'
              }`}
            >
              <span className="relative">
                <Icon className="w-[19px] h-[19px]" strokeWidth={item.active ? 2.4 : 1.8} />
                {item.badge && item.badge > 0 ? (
                  <span className="absolute -top-1 -right-2 min-w-[14px] h-[14px] px-1 rounded-full bg-amber-500 text-white text-[8.5px] font-bold flex items-center justify-center leading-none">
                    {item.badge}
                  </span>
                ) : null}
              </span>
              <span className={`text-[10px] leading-none ${item.active ? 'font-bold' : 'font-medium'}`}>
                {item.label}
              </span>
              {item.active && (
                <span className="absolute top-0 inset-x-5 h-[2px] rounded-full bg-[#111111]" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  settings: AgencySettings;
  activeView: string;
  appMode: AppMode;
  onNavigate: (view: string) => void;
  onSwitchMode: (mode: AppMode) => void;
  accountingTab: AccountingTab;
  onAccountingTab: (tab: AccountingTab) => void;
  managementTab: ManagementTab;
  onManagementTab: (tab: ManagementTab) => void;
  onOpenAi: () => void;
  onOpenCommandBar: () => void;
  onOpenClientRequests: () => void;
  onOpenCompliance: () => void;
  users: AgencyUser[];
  activeUserId?: string;
  onSelectSimulatedUser: (id: string) => void;
  conflictCount?: number;
  overdueCount?: number;
  complianceCount?: number;
  clientRequestsCount?: number;
}

export function MobileMenuDrawer({
  open,
  onClose,
  settings,
  activeView,
  appMode,
  onNavigate,
  onSwitchMode,
  accountingTab,
  onAccountingTab,
  managementTab,
  onManagementTab,
  onOpenAi,
  onOpenCommandBar,
  onOpenClientRequests,
  onOpenCompliance,
  users,
  activeUserId,
  onSelectSimulatedUser,
  conflictCount = 0,
  overdueCount = 0,
  complianceCount = 0,
  clientRequestsCount = 0,
}: DrawerProps) {
  if (!open) return null;

  const go = (fn: () => void) => {
    fn();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[70] md:hidden flex flex-col bg-white">
      {/* Header */}
      <div className="flex items-center justify-between px-4 h-16 border-b border-[#E5E5E5] shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          {settings.logoUrl ? (
            <div className="w-8 h-8 rounded-lg border border-[#E5E5E5] bg-white flex items-center justify-center overflow-hidden p-0.5 shrink-0">
              <img src={settings.logoUrl} alt={settings.name} className="w-full h-full object-contain" />
            </div>
          ) : (
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
              style={{ backgroundColor: settings.accentColor || '#111111' }}
            >
              <Sparkle className="w-4 h-4 text-white" />
            </div>
          )}
          <div className="min-w-0">
            <p className="text-[13.5px] font-semibold text-[#111111] truncate">{settings.logoText}</p>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A] truncate">
              {settings.city}
            </p>
          </div>
        </div>
        <button
          onClick={onClose}
          aria-label="Chiudi menu"
          className="w-11 h-11 rounded-xl flex items-center justify-center hover:bg-[#F8F8F7] text-[#111111]"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5 pb-safe">
        {/* Mode switcher */}
        <div>
          <p className="px-1 text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A] mb-2">
            Contesto Applicazione
          </p>
          <div className="grid grid-cols-3 gap-1.5 bg-[#F8F8F7] p-1 rounded-xl border border-[#E5E5E5]">
            {([
              ['booking', 'Booking', conflictCount],
              ['accounting', 'Accounting', overdueCount],
              ['management', 'Management', complianceCount],
            ] as const).map(([mode, label, count]) => (
              <button
                key={mode}
                onClick={() => go(() => onSwitchMode(mode))}
                className={`flex items-center justify-center gap-1 min-h-[40px] rounded-lg text-[11px] font-bold uppercase tracking-wider transition-colors ${
                  appMode === mode ? 'bg-[#111111] text-white shadow-sm' : 'text-[#6B6B6B]'
                }`}
              >
                <span>{label}</span>
                {count > 0 && (
                  <span
                    className={`px-1 py-0.5 rounded-full text-[8.5px] leading-none ${
                      appMode === mode ? 'bg-amber-400 text-[#111111]' : 'bg-red-500 text-white'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Primary Views */}
        <div>
          <p className="px-1 text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A] mb-1.5">
            Navigazione Booking
          </p>
          <div className="space-y-1">
            {([
              ['dashboard', 'Dashboard', LayoutDashboard],
              ['browser', 'Models Browser', LayoutGrid],
              ['contacts', 'Contacts CRM', Building2],
              ['packages', 'Smart Packages', PackageIcon],
              ['booking', 'Booking & Calendar', CalendarDays],
            ] as const).map(([id, label, Icon]) => (
              <button
                key={id}
                onClick={() =>
                  go(() => {
                    onSwitchMode('booking');
                    onNavigate(id);
                  })
                }
                className={`w-full flex items-center gap-3 px-3 min-h-[44px] rounded-xl text-[13.5px] font-medium transition-colors ${
                  activeView === id ? 'bg-[#111111] text-white' : 'text-[#111111] hover:bg-[#F8F8F7]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Accounting Tabs */}
        <div>
          <p className="px-1 text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A] mb-1.5">
            Accounting
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            {([
              ['billing', 'Billing', Receipt],
              ['invoices', 'Invoices', FileText],
              ['statements', 'Statements', Users],
              ['reports', 'Reports', BarChart3],
            ] as const).map(([id, label, Icon]) => (
              <button
                key={id}
                onClick={() =>
                  go(() => {
                    onSwitchMode('accounting');
                    onAccountingTab(id);
                    onNavigate('accounting');
                  })
                }
                className={`flex items-center gap-2 px-3 min-h-[42px] rounded-xl border text-[12.5px] font-medium ${
                  activeView === 'accounting' && accountingTab === id
                    ? 'bg-[#111111] text-white border-[#111111]'
                    : 'bg-white text-[#111111] border-[#E5E5E5]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Management Tabs */}
        <div>
          <p className="px-1 text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A] mb-1.5">
            Management &amp; CMS
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            {([
              ['roster', 'Roster Gov.', Users],
              ['website', 'Website CMS', Globe],
              ['config', 'Configurazioni', SlidersHorizontal],
              ['rbac', 'Users & RBAC', ShieldCheck],
            ] as const).map(([id, label, Icon]) => (
              <button
                key={id}
                onClick={() =>
                  go(() => {
                    onSwitchMode('management');
                    onManagementTab(id);
                    onNavigate('management');
                  })
                }
                className={`flex items-center gap-2 px-3 min-h-[42px] rounded-xl border text-[12.5px] font-medium ${
                  activeView === 'management' && managementTab === id
                    ? 'bg-[#111111] text-white border-[#111111]'
                    : 'bg-white text-[#111111] border-[#E5E5E5]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Quick AI & Tools */}
        <div>
          <p className="px-1 text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A] mb-1.5">
            Strumenti Rapidi
          </p>
          <div className="space-y-1.5">
            <button
              onClick={() => go(onOpenCommandBar)}
              className="w-full flex items-center gap-3 px-3 min-h-[44px] rounded-xl bg-[#111111] text-white text-[13px] font-semibold"
            >
              <Command className="w-4 h-4" /> AI Command Bar (⌘K)
            </button>
            <button
              onClick={() => go(onOpenAi)}
              className="w-full flex items-center gap-3 px-3 min-h-[44px] rounded-xl border border-[#E5E5E5] bg-white text-[#111111] text-[13px] font-medium"
            >
              <Sparkles className="w-4 h-4" /> AI Co-Pilot (WhatsApp → Filtri)
            </button>
            <button
              onClick={() => go(onOpenClientRequests)}
              className="w-full flex items-center justify-between px-3 min-h-[44px] rounded-xl border border-[#E5E5E5] bg-white text-[#111111] text-[13px] font-medium"
            >
              <span className="flex items-center gap-3">
                <Inbox className="w-4 h-4 text-[#6B6B6B]" /> Client Requests Inbox
              </span>
              {clientRequestsCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-amber-600 text-white text-[10px] font-bold">
                  {clientRequestsCount}
                </span>
              )}
            </button>
            <button
              onClick={() => go(onOpenCompliance)}
              className="w-full flex items-center justify-between px-3 min-h-[44px] rounded-xl border border-red-200 bg-red-50 text-red-800 text-[13px] font-medium"
            >
              <span className="flex items-center gap-3">
                <AlertTriangle className="w-4 h-4" /> AI Compliance Sentinel
              </span>
              {complianceCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-bold">
                  {complianceCount}
                </span>
              )}
            </button>
            <button
              onClick={() => go(() => onNavigate('settings'))}
              className={`w-full flex items-center gap-3 px-3 min-h-[44px] rounded-xl border text-[13px] font-medium ${
                activeView === 'settings'
                  ? 'bg-[#111111] text-white border-[#111111]'
                  : 'border-[#E5E5E5] bg-white text-[#111111]'
              }`}
            >
              <Settings className="w-4 h-4" /> Settings, Brand &amp; Backup
            </button>
          </div>
        </div>

        {/* Role Simulator */}
        {users.length > 0 && (
          <div className="pt-3 border-t border-[#E5E5E5]">
            <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#8A8A8A] mb-1.5">
              <UserCog className="w-3.5 h-3.5" /> Simula Ruolo Utente
            </label>
            <select
              value={activeUserId}
              onChange={(e) => {
                onSelectSimulatedUser(e.target.value);
                onClose();
              }}
              className="w-full px-3 min-h-[44px] rounded-xl bg-[#F8F8F7] border border-[#E5E5E5] text-[13px] font-semibold text-[#111111] outline-none"
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.role} — {u.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
    </div>
  );
}

import { useState } from 'react';
import {
  LayoutDashboard, LayoutGrid, Package as PackageIcon, CalendarDays, Sparkles, Settings, ChevronLeft,
  Sparkle, X, ExternalLink, CheckCircle2, Receipt, FileText, Users, BarChart3,
  Globe, SlidersHorizontal, ShieldCheck, Building2,
} from 'lucide-react';
import type { AgencySettings } from '../lib/types';
import type { AppMode } from './Topbar';
import type { AccountingTab } from '../lib/accountingTypes';
import type { ManagementTab } from '../lib/managementTypes';

interface Props {
  view: string;
  onNavigate: (v: string) => void;
  onOpenAi: () => void;
  settings: AgencySettings;
  appMode?: AppMode;
  accountingTab?: AccountingTab;
  onAccountingTab?: (tab: AccountingTab) => void;
  managementTab?: ManagementTab;
  onManagementTab?: (tab: ManagementTab) => void;
}

const BOOKING_NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'browser', label: 'Models Browser', icon: LayoutGrid },
  { id: 'contacts', label: 'Contacts CRM', icon: Building2 },
  { id: 'packages', label: 'Smart Packages', icon: PackageIcon },
  { id: 'booking', label: 'Booking & Calendar', icon: CalendarDays },
  { id: 'settings', label: 'Settings & Backup', icon: Settings },
];

const ACCOUNTING_NAV: Array<{ id: AccountingTab; label: string; icon: typeof Receipt }> = [
  { id: 'billing', label: 'Billing & To Bill', icon: Receipt },
  { id: 'invoices', label: 'Invoices & Incassi', icon: FileText },
  { id: 'statements', label: 'Model Statements', icon: Users },
  { id: 'reports', label: 'Financial Reports', icon: BarChart3 },
];

const MANAGEMENT_NAV: Array<{ id: ManagementTab; label: string; icon: typeof Users }> = [
  { id: 'roster', label: 'Roster Governance', icon: Users },
  { id: 'website', label: 'Website CMS', icon: Globe },
  { id: 'config', label: 'Configurations', icon: SlidersHorizontal },
  { id: 'rbac', label: 'Users & RBAC', icon: ShieldCheck },
];

export default function Sidebar({
  view,
  onNavigate,
  onOpenAi,
  settings,
  appMode = 'booking',
  accountingTab = 'billing',
  onAccountingTab,
  managementTab = 'roster',
  onManagementTab,
}: Props) {
  const [collapsed, setCollapsed] = useState(false);
  const [copied, setCopied] = useState(false);

  const sharePackage = () => {
    const url = `${window.location.origin}${window.location.pathname}#/casting/demo-link`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  return (
    <aside
      className={`h-screen flex flex-col bg-white border-r border-[#E5E5E5] transition-all duration-300 ${
        collapsed ? 'w-[76px]' : 'w-[252px]'
      }`}
    >
      <button
        onClick={() => onNavigate('dashboard')}
        title="Torna alla Dashboard"
        className="flex items-center gap-3 px-5 h-16 border-b border-[#E5E5E5] text-left hover:bg-[#FAFAF9] transition-colors shrink-0"
      >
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
        {!collapsed && (
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-[#111111] tracking-tight truncate">{settings.logoText}</p>
            <p className="text-[10.5px] font-medium text-[#8A8A8A] uppercase tracking-wider truncate">
              {appMode === 'accounting'
                ? 'Accounting Mode'
                : appMode === 'management'
                  ? 'Management Mode'
                  : settings.city}
            </p>
          </div>
        )}
      </button>

      <nav className="px-3 pt-4 space-y-0.5">
        {appMode === 'accounting' ? (
          <>
            {ACCOUNTING_NAV.map((n) => {
              const Icon = n.icon;
              const active = view === 'accounting' && accountingTab === n.id;
              return (
                <button
                  key={n.id}
                  onClick={() => {
                    onAccountingTab?.(n.id);
                    onNavigate('accounting');
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] font-medium transition-colors ${
                    active ? 'bg-[#F8F8F7] text-[#111111]' : 'text-[#6B6B6B] hover:bg-[#FAFAF9] hover:text-[#111111]'
                  }`}
                  title={n.label}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {!collapsed && <span className="truncate">{n.label}</span>}
                </button>
              );
            })}
            <button
              onClick={() => onNavigate('settings')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] font-medium transition-colors ${
                view === 'settings' ? 'bg-[#F8F8F7] text-[#111111]' : 'text-[#6B6B6B] hover:bg-[#FAFAF9] hover:text-[#111111]'
              }`}
              title="Settings & Agency Brand"
            >
              <Settings className="w-4 h-4 shrink-0" />
              {!collapsed && <span className="truncate">Settings &amp; Brand</span>}
            </button>
          </>
        ) : appMode === 'management' ? (
          <>
            {MANAGEMENT_NAV.map((n) => {
              const Icon = n.icon;
              const active = view === 'management' && managementTab === n.id;
              return (
                <button
                  key={n.id}
                  onClick={() => {
                    onManagementTab?.(n.id);
                    onNavigate('management');
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] font-medium transition-colors ${
                    active ? 'bg-[#F8F8F7] text-[#111111]' : 'text-[#6B6B6B] hover:bg-[#FAFAF9] hover:text-[#111111]'
                  }`}
                  title={n.label}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {!collapsed && <span className="truncate">{n.label}</span>}
                </button>
              );
            })}
            <button
              onClick={() => onNavigate('settings')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] font-medium transition-colors ${
                view === 'settings' ? 'bg-[#F8F8F7] text-[#111111]' : 'text-[#6B6B6B] hover:bg-[#FAFAF9] hover:text-[#111111]'
              }`}
              title="Settings & Agency Brand"
            >
              <Settings className="w-4 h-4 shrink-0" />
              {!collapsed && <span className="truncate">Settings &amp; Brand</span>}
            </button>
          </>
        ) : (
          BOOKING_NAV.map((n) => {
            const Icon = n.icon;
            const active = view === n.id;
            return (
              <button
                key={n.id}
                onClick={() => onNavigate(n.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] font-medium transition-colors ${
                  active ? 'bg-[#F8F8F7] text-[#111111]' : 'text-[#6B6B6B] hover:bg-[#FAFAF9] hover:text-[#111111]'
                }`}
                title={n.label}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!collapsed && <span className="truncate">{n.label}</span>}
              </button>
            );
          })
        )}
      </nav>

      {appMode === 'booking' && (
        <div className="px-3 mt-6">
          <button
            onClick={onOpenAi}
            className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg bg-[#111111] text-white text-[13px] font-medium hover:bg-[#2A2A2A] transition-colors ${
              collapsed ? 'justify-center' : ''
            }`}
            title="AI Co-Pilot"
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            {!collapsed && 'AI Co-Pilot'}
          </button>
          {!collapsed && (
            <p className="text-[11px] text-[#B0B0B0] mt-2 px-3 leading-relaxed">
              Incolla un messaggio WhatsApp e lascia che l&apos;AI filtri le modelle.
            </p>
          )}
        </div>
      )}

      <div className="mt-auto px-3 pb-4">
        {view === 'packages' && appMode === 'booking' && !collapsed && (
          <button
            onClick={sharePackage}
            className="w-full flex items-center gap-2 px-3 py-2 mb-2 rounded-lg border border-[#E5E5E5] text-[12px] text-[#111111] hover:bg-[#F8F8F7] transition-colors"
          >
            {copied ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <ExternalLink className="w-3.5 h-3.5" />}
            {copied ? 'Link copiato' : 'Copia link demo casting'}
          </button>
        )}
        <button
          onClick={() => setCollapsed((c) => !c)}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[12px] text-[#8A8A8A] hover:bg-[#F8F8F7] hover:text-[#111111] transition-colors"
        >
          <ChevronLeft className={`w-4 h-4 transition-transform ${collapsed ? 'rotate-180' : ''}`} />
          {!collapsed && 'Comprimi'}
        </button>
      </div>

      {collapsed && (
        <button
          onClick={() => setCollapsed(false)}
          className="hidden"
          aria-label="expand"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </aside>
  );
}

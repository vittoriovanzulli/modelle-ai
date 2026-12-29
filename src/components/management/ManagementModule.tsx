import { useMemo, useState } from 'react';
import {
  AlertTriangle, ArrowRight, Check, Copy, Globe, ShieldCheck, SlidersHorizontal, Sparkles, Users, X,
} from 'lucide-react';
import type { AgencySettings, Model } from '../../lib/types';
import type { AccountingState } from '../../lib/accountingTypes';
import type { BookingState } from '../../lib/bookingTypes';
import type {
  AgencyConfig,
  AgencyRoleDefinition,
  AgencyUser,
  ConfigSection,
  Department,
  ManagementState,
  ManagementTab,
  ModelGovernanceRecord,
  PermissionLevel,
  PermissionPolicyKey,
  WebsiteDivision,
} from '../../lib/managementTypes';
import {
  computeComplianceAlerts,
  computeRosterInsights,
  generateComplianceReminder,
  type ComplianceAlert,
} from '../../lib/managementAi';
import { useI18n } from '../../lib/i18n';

const DISMISSED_INSIGHTS_KEY = 'maison_nova_dismissed_roster_insights_v1';
const OPTIMIZER_COLLAPSED_KEY = 'maison_nova_optimizer_collapsed_v1';

function loadDismissedInsights(): string[] {
  try {
    const raw = localStorage.getItem(DISMISSED_INSIGHTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function loadOptimizerCollapsed(): boolean {
  try {
    return localStorage.getItem(OPTIMIZER_COLLAPSED_KEY) === 'true';
  } catch {
    return false;
  }
}
import RosterGovernanceView from './RosterGovernanceView';
import WebsiteManagementView from './WebsiteManagementView';
import ConfigurationsView from './ConfigurationsView';
import RbacView from './RbacView';

interface Props {
  management: ManagementState;
  models: Model[];
  accounting: AccountingState;
  booking: BookingState;
  settings: AgencySettings;
  activeTab: ManagementTab;
  configSection: ConfigSection;
  onTabChange: (tab: ManagementTab) => void;
  onConfigSectionChange: (s: ConfigSection) => void;
  searchQuery: string;
  complianceOpen: boolean;
  onComplianceOpenChange: (open: boolean) => void;
  onUpdateModelGovernance: (modelId: string, patch: Partial<ModelGovernanceRecord>) => void;
  onUpdateModelBoard?: (modelId: string, board: 'Women' | 'Men') => void;
  onCreateDepartment: (dept: Omit<Department, 'id'>) => string;
  onUpdateDivisions: (next: WebsiteDivision[]) => void;
  onUpdateConfig: (next: AgencyConfig) => void;
  onRenameConfigItem?: (
    field: import('../../lib/managementTypes').ManagedConfigListKey,
    oldValue: string,
    newValue: string,
  ) => void;
  onSelectSimulatedUser: (userId: string) => void;
  onUpdatePermission?: (userId: string, key: PermissionPolicyKey, level: PermissionLevel) => void;
  onToggleUserDepartment: (userId: string, deptId: string) => void;
  onUpsertUser?: (user: AgencyUser, isNew: boolean) => void;
  onDeleteUser?: (userId: string) => void;
  onToggleUserStatus?: (userId: string) => void;
  onUpsertRole?: (role: AgencyRoleDefinition, isNew: boolean) => void;
  onDeleteRole?: (roleId: string) => void;
  onOpenModelDocs?: (model: Model, highlightDocTypes?: string[]) => void;
  onOpenSubtypes?: () => void;
  onToast: (msg: string) => void;
}

export default function ManagementModule({
  management,
  models,
  accounting,
  booking,
  settings,
  activeTab,
  configSection,
  onTabChange,
  onConfigSectionChange,
  searchQuery,
  complianceOpen,
  onComplianceOpenChange,
  onUpdateModelGovernance,
  onUpdateModelBoard,
  onCreateDepartment,
  onUpdateDivisions,
  onUpdateConfig,
  onRenameConfigItem,
  onSelectSimulatedUser,
  onToggleUserDepartment,
  onUpsertUser,
  onDeleteUser,
  onToggleUserStatus,
  onUpsertRole,
  onDeleteRole,
  onOpenModelDocs,
  onOpenSubtypes,
  onToast,
}: Props) {
  const { tr } = useI18n();
  const [selectedAlert, setSelectedAlert] = useState<{
    alert: ComplianceAlert;
    recipient: 'model' | 'mother_agency';
  } | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [dismissedInsightIds, setDismissedInsightIds] = useState<string[]>(() => loadDismissedInsights());
  const [optimizerCollapsed, setOptimizerCollapsed] = useState<boolean>(() => loadOptimizerCollapsed());

  const activeUser =
    management.users.find((u) => u.id === management.activeUserId) ?? management.users[0];

  const allInsights = useMemo(
    () => computeRosterInsights(models, management, accounting),
    [models, management, accounting],
  );
  const insights = useMemo(
    () => allInsights.filter((ins) => !dismissedInsightIds.includes(ins.id)),
    [allInsights, dismissedInsightIds],
  );
  const dismissedActiveCount = allInsights.length - insights.length;

  const dismissInsight = (id: string) => {
    setDismissedInsightIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      try {
        localStorage.setItem(DISMISSED_INSIGHTS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
    onToast(tr('Suggerimento AI ignorato', 'AI suggestion dismissed'));
  };

  const restoreDismissedInsights = () => {
    setDismissedInsightIds([]);
    try {
      localStorage.removeItem(DISMISSED_INSIGHTS_KEY);
    } catch {
      // Ignore storage quota errors
    }
    onToast(tr('Suggerimenti AI ripristinati', 'AI suggestions restored'));
  };

  const setOptimizerHidden = (collapsed: boolean) => {
    setOptimizerCollapsed(collapsed);
    try {
      localStorage.setItem(OPTIMIZER_COLLAPSED_KEY, String(collapsed));
    } catch {
      // Ignore storage quota errors
    }
  };

  const complianceAlerts = useMemo(
    () => computeComplianceAlerts(models, management, booking),
    [models, management, booking],
  );
  const criticalCount = complianceAlerts.filter((a) => a.severity === 'critical').length;

  const applyInsight = (ins: (typeof insights)[number]) => {
    if (ins.kind === 'promotion' && ins.modelId && ins.targetDepartmentId) {
      onUpdateModelGovernance(ins.modelId, {
        departmentId: ins.targetDepartmentId,
        commissionPct: ins.targetCommissionPct ?? 20,
      });
      onToast(`${ins.title}: aggiornamento applicato`);
      return;
    }
    if (ins.kind === 'commission' && ins.modelId && ins.targetCommissionPct) {
      onUpdateModelGovernance(ins.modelId, { commissionPct: ins.targetCommissionPct });
      onToast(`Commissione aggiornata al ${ins.targetCommissionPct}%`);
      return;
    }
    if (ins.kind === 'workload' && ins.fromUserId && ins.toUserId) {
      const candidate = Object.values(management.modelGovernance).find(
        (g) => g.active && g.bookerIds.includes(ins.fromUserId!),
      );
      if (candidate) {
        const nextBookers = candidate.bookerIds
          .filter((id) => id !== ins.fromUserId)
          .concat(ins.toUserId);
        onUpdateModelGovernance(candidate.modelId, {
          bookerIds: Array.from(new Set(nextBookers)),
        });
        onToast('Carico booker riequilibrato: 1 talento riassegnato');
      }
    }
  };

  const reminderCopy = selectedAlert
    ? generateComplianceReminder(selectedAlert.alert, selectedAlert.recipient, settings)
    : null;

  return (
    <div className="flex flex-col h-full overflow-hidden bg-[#F8F8F7]">
      {/* Sub-header tabs */}
      <div className="px-4 lg:px-6 py-2.5 min-h-[56px] bg-white border-b border-[#E5E5E5] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        <div className="flex flex-wrap items-center gap-1.5">
          {([
            ['roster', tr('Roster Governance', 'Roster Governance'), Users],
            ['website', tr('Website CMS', 'Website CMS'), Globe],
            ['config', tr('Configurazioni', 'Configurations'), SlidersHorizontal],
            ['rbac', tr('Team, Ruoli & Permessi', 'Team, Roles & Permissions'), ShieldCheck],
          ] as Array<[ManagementTab, string, typeof Users]>).map(([id, label, Icon]) => (
            <button
              key={id}
              onClick={() => onTabChange(id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-colors whitespace-nowrap ${
                activeTab === id
                  ? 'bg-[#111111] text-white'
                  : 'text-[#6B6B6B] hover:bg-[#F8F8F7] hover:text-[#111111]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
          {activeTab === 'roster' && optimizerCollapsed && insights.length > 0 && (
            <button
              onClick={() => setOptimizerHidden(false)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11.5px] font-semibold border border-[#E5E5E5] bg-white text-[#111111] hover:border-[#111111] transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{tr(`Mostra AI Insights (${insights.length})`, `Show AI Insights (${insights.length})`)}</span>
              <span className="sm:hidden">AI ({insights.length})</span>
            </button>
          )}
          {activeTab === 'roster' && insights.length === 0 && dismissedActiveCount > 0 && (
            <button
              onClick={() => {
                restoreDismissedInsights();
                setOptimizerHidden(false);
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11.5px] font-medium border border-[#E5E5E5] bg-white text-[#6B6B6B] hover:border-[#111111] hover:text-[#111111] transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{tr(`Ripristina AI Insights (${dismissedActiveCount})`, `Restore AI Insights (${dismissedActiveCount})`)}</span>
              <span className="sm:hidden">AI ({dismissedActiveCount})</span>
            </button>
          )}

          <button
            onClick={() => onComplianceOpenChange(true)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold border transition-colors whitespace-nowrap shrink-0 ${
              criticalCount > 0
                ? 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
                : 'bg-white text-[#111111] border-[#E5E5E5] hover:border-[#111111]'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">AI Compliance Sentinel</span>
            <span className="sm:hidden">Compliance</span>
            {complianceAlerts.length > 0 && (
              <span className={`px-1.5 py-0.5 rounded-full text-[9.5px] font-bold leading-none ${
                criticalCount > 0 ? 'bg-red-600 text-white' : 'bg-amber-500 text-white'
              }`}>
                {complianceAlerts.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-3.5 sm:px-6 py-4 sm:py-5 pb-24 md:pb-5">
        <div className="max-w-[1400px] mx-auto space-y-5">
          {/* AI Roster & Commission Optimizer Strip */}
          {activeTab === 'roster' && !optimizerCollapsed && insights.length > 0 && (
            <div className="rounded-2xl border border-[#111111]/15 bg-white p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#111111]" />
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#8A8A8A]">
                    AI Roster &amp; Commission Optimizer ({insights.length})
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {dismissedActiveCount > 0 && (
                    <button
                      onClick={restoreDismissedInsights}
                      className="text-[11px] font-medium text-[#8A8A8A] hover:text-[#111111] transition-colors"
                    >
                      {tr(`Ripristina ignorati (${dismissedActiveCount})`, `Restore dismissed (${dismissedActiveCount})`)}
                    </button>
                  )}
                  <button
                    onClick={() => setOptimizerHidden(true)}
                    title={tr('Nascondi Optimizer', 'Hide Optimizer')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E5E5E5] bg-[#FAFAF9] text-[11px] font-semibold text-[#6B6B6B] hover:border-[#111111] hover:text-[#111111] transition-colors whitespace-nowrap"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>{tr('Nascondi Optimizer', 'Hide Optimizer')}</span>
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 sm:gap-3">
                {insights.map((ins) => (
                  <div
                    key={ins.id}
                    className="relative rounded-xl border border-[#E5E5E5] bg-[#FAFAF9] p-3.5 flex flex-col gap-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[12.5px] font-semibold text-[#111111] leading-snug">
                        {ins.title}
                      </p>
                      <button
                        onClick={() => dismissInsight(ins.id)}
                        title={tr('Ignora suggerimento', 'Dismiss suggestion')}
                        aria-label={tr(`Ignora ${ins.title}`, `Dismiss ${ins.title}`)}
                        className="shrink-0 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10.5px] font-medium text-[#8A8A8A] hover:text-red-600 hover:bg-red-50 transition-colors"
                      >
                        <X className="w-3 h-3" />
                        <span className="hidden lg:inline">{tr('Ignora', 'Dismiss')}</span>
                      </button>
                    </div>
                    <p className="text-[11.5px] text-[#6B6B6B] leading-relaxed flex-1">
                      {ins.description}
                    </p>
                    {ins.actionLabel && (
                      <button
                        onClick={() => applyInsight(ins)}
                        className="self-start px-3 py-1 rounded-lg bg-[#111111] text-white text-[11px] font-semibold hover:bg-[#2A2A2A]"
                      >
                        {ins.actionLabel}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'roster' && (
            <RosterGovernanceView
              models={models}
              management={management}
              accounting={accounting}
              searchQuery={searchQuery}
              commissionPermission={activeUser.permissions.ChangeModelCommission}
              deletePermission={activeUser.permissions.DeleteModels}
              onUpdateModelGovernance={onUpdateModelGovernance}
              onUpdateModelBoard={onUpdateModelBoard}
              onCreateDepartment={onCreateDepartment}
              onToast={onToast}
            />
          )}

          {activeTab === 'website' && (
            <WebsiteManagementView
              divisions={management.websiteDivisions}
              models={models}
              booking={booking}
              settings={settings}
              editPermission={activeUser.permissions.EditWebsite}
              onUpdateDivisions={onUpdateDivisions}
              onToast={onToast}
            />
          )}

          {activeTab === 'config' && (
            <ConfigurationsView
              config={management.config}
              section={configSection}
              onSectionChange={onConfigSectionChange}
              onUpdateConfig={onUpdateConfig}
              onRenameConfigItem={onRenameConfigItem}
              subtypes={booking.subtypes}
              onOpenSubtypes={onOpenSubtypes}
              onToast={onToast}
            />
          )}

          {activeTab === 'rbac' && (
            <RbacView
              users={management.users}
              roles={management.roles}
              departments={management.departments}
              activeUserId={management.activeUserId}
              onSelectSimulatedUser={onSelectSimulatedUser}
              onUpsertUser={onUpsertUser ?? (() => {})}
              onDeleteUser={onDeleteUser ?? (() => {})}
              onToggleUserStatus={onToggleUserStatus ?? (() => {})}
              onToggleUserDepartment={onToggleUserDepartment}
              onUpsertRole={onUpsertRole ?? (() => {})}
              onDeleteRole={onDeleteRole ?? (() => {})}
              onToast={onToast}
            />
          )}
        </div>
      </div>

      {/* AI Compliance & Contract Sentinel Modal */}
      {complianceOpen && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => onComplianceOpenChange(false)} />
          <div className="relative w-full max-w-4xl max-h-[88vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 h-14 border-b border-[#E5E5E5] shrink-0">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#111111]" />
                <div>
                  <h3 className="text-[14px] font-semibold text-[#111111]">AI Compliance &amp; Contract Sentinel</h3>
                  <p className="text-[11px] text-[#8A8A8A]">
                    {tr(
                      'Monitoraggio scadenze passaporti, visti, contratti e certificati medici incrociato con i booking confermati.',
                      'Monitoring expiring passports, visas, contracts, and medical certificates cross-checked with confirmed bookings.',
                    )}
                  </p>
                </div>
              </div>
              <button onClick={() => onComplianceOpenChange(false)} className="p-1.5 rounded-md hover:bg-[#F8F8F7]">
                <X className="w-4 h-4 text-[#6B6B6B]" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 bg-[#F8F8F7] grid md:grid-cols-[1.15fr_1fr] gap-5">
              <div className="space-y-2.5">
                {complianceAlerts.length === 0 ? (
                  <p className="text-[13px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-4">
                    {tr('Tutti i documenti obbligatori risultano in regola!', 'All required documents are up to date!')}
                  </p>
                ) : (
                  complianceAlerts.map((al) => {
                    const active = selectedAlert?.alert.model.id === al.model.id;
                    const flaggedDocTypes = Array.from(
                      new Set(
                        al.issues
                          .map((i) => i.docType)
                          .filter((t): t is NonNullable<typeof t> => Boolean(t)),
                      ),
                    );
                    const openModelDocs = () => {
                      onOpenModelDocs?.(al.model, flaggedDocTypes);
                    };
                    return (
                      <div
                        key={al.model.id}
                        role="button"
                        tabIndex={0}
                        onClick={openModelDocs}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            openModelDocs();
                          }
                        }}
                        className={`rounded-xl border p-4 bg-white space-y-2 transition-all cursor-pointer hover:border-[#111111] hover:shadow-sm ${
                          al.severity === 'critical'
                            ? 'border-red-300'
                            : 'border-amber-200'
                        } ${active ? 'ring-2 ring-[#111111]' : ''}`}
                      >
                        <div className="flex items-start gap-3">
                          <img src={al.model.cover} alt={al.model.name} className="w-10 h-13 rounded object-cover border border-[#E5E5E5] shrink-0" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="text-[13px] font-semibold text-[#111111]">{al.model.name}</p>
                              <span
                                className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase ${
                                  al.severity === 'critical' ? 'bg-red-600 text-white' : 'bg-amber-500 text-white'
                                }`}
                              >
                                {al.severity === 'critical' ? tr('Critico', 'Critical') : tr('Attenzione', 'Warning')}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#8A8A8A]">Mother Agency: {al.model.motherAgency}</p>
                            {al.upcomingConfirmedEventTitle && (
                              <p className="text-[11px] font-semibold text-red-700 mt-1">
                                ⚠ {tr('Impegno confermato:', 'Confirmed booking:')} {al.upcomingConfirmedEventTitle} ({al.upcomingDate})
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {al.issues.map((issue) => (
                            <span
                              key={issue.label}
                              className={`px-2 py-0.5 rounded border text-[10px] font-medium ${
                                issue.severity === 'critical'
                                  ? 'bg-red-50 border-red-200 text-red-700'
                                  : 'bg-amber-50 border-amber-200 text-amber-800'
                              }`}
                            >
                              {issue.label}
                            </span>
                          ))}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {onOpenModelDocs && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openModelDocs();
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#111111] text-white text-[11px] font-semibold hover:bg-[#2A2A2A] transition-colors"
                            >
                              {tr('Apri Scheda & Documenti', 'Open Profile & Docs')} <ArrowRight className="w-3 h-3" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedAlert({ alert: al, recipient: 'model' });
                            }}
                            className="px-2.5 py-1 rounded-lg border border-[#E5E5E5] bg-white text-[11px] font-semibold text-[#111111] hover:border-[#111111]"
                          >
                            {tr('Sollecito Modella', 'Remind Model')}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedAlert({ alert: al, recipient: 'mother_agency' });
                            }}
                            className="px-2.5 py-1 rounded-lg border border-[#E5E5E5] bg-white text-[11px] font-semibold text-[#111111] hover:border-[#111111]"
                          >
                            {tr('Sollecito Mother Agency', 'Remind Mother Agency')}
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="rounded-xl border border-[#E5E5E5] bg-white p-4 flex flex-col space-y-3 h-fit">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#8A8A8A]">
                  {tr('Generatore Email Sollecito', 'Reminder Email Generator')}
                </p>
                {!reminderCopy ? (
                  <p className="text-[12px] text-[#8A8A8A] py-8 text-center">
                    {tr('Seleziona un profilo a sinistra per generare subito la bozza di sollecito documenti.', 'Select a profile on the left to generate a document reminder draft.')}
                  </p>
                ) : (
                  <>
                    <input
                      readOnly
                      value={reminderCopy.subject}
                      className="w-full px-3 py-2 text-[12px] font-semibold bg-[#F8F8F7] rounded-lg border border-[#E5E5E5]"
                    />
                    <textarea
                      readOnly
                      rows={11}
                      value={reminderCopy.body}
                      className="w-full px-3 py-2 text-[11.5px] leading-relaxed bg-[#F8F8F7] rounded-lg border border-[#E5E5E5] resize-none"
                    />
                    <button
                      onClick={() => {
                        navigator.clipboard?.writeText(`${reminderCopy.subject}\n\n${reminderCopy.body}`).catch(() => {});
                        setCopiedEmail(true);
                        onToast(tr('Email di sollecito compliance copiata', 'Compliance reminder email copied'));
                        setTimeout(() => setCopiedEmail(false), 1800);
                      }}
                      className="flex items-center justify-center gap-1.5 w-full py-2 rounded-lg bg-[#111111] text-white text-[12px] font-semibold"
                    >
                      {copiedEmail ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedEmail ? tr('Copiato negli appunti', 'Copied to clipboard') : tr('Copia email pronta', 'Copy ready email')}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

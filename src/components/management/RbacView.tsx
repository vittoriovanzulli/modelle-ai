import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  KeyRound,
  Link2,
  Lock,
  Mail,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Shield,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import {
  buildInviteUrl,
  generateInviteCode,
  isSafeAvatarUrl,
} from '../../lib/authStore';
import {
  ACTION_PERMISSION_ITEMS,
  DEFAULT_ROLES,
  MODULE_ACCESS_ITEMS,
  cloneRolePermissions,
  getEffectiveUserPermissions,
  syncLegacyPermissionsFromGranular,
  type ActionPermissionsConfig,
  type AgencyRoleDefinition,
  type AgencyUser,
  type Department,
  type GranularPermissions,
  type ModelsAccessScope,
  type ModuleAccessConfig,
  type UserStatus,
} from '../../lib/managementTypes';
import { useI18n } from '../../lib/i18n';

interface Props {
  users: AgencyUser[];
  roles?: AgencyRoleDefinition[];
  departments: Department[];
  activeUserId: string;
  onSelectSimulatedUser: (userId: string) => void;
  onUpsertUser: (user: AgencyUser, isNew: boolean) => void;
  onDeleteUser: (userId: string) => void;
  onToggleUserStatus: (userId: string) => void;
  onToggleUserDepartment: (userId: string, deptId: string) => void;
  onUpsertRole: (role: AgencyRoleDefinition, isNew: boolean) => void;
  onDeleteRole: (roleId: string) => void;
  onToast?: (msg: string) => void;
}

const AVATAR_COLORS = [
  '#111111',
  '#1D4ED8',
  '#0369A1',
  '#059669',
  '#7C3AED',
  '#B45309',
  '#BE123C',
  '#475569',
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'TM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function splitName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return { firstName: parts[0] ?? '', lastName: '' };
  return { firstName: parts[0], lastName: parts.slice(1).join(' ') };
}

function SwitchToggle({
  checked,
  disabled,
  onChange,
  label,
}: {
  checked: boolean;
  disabled?: boolean;
  onChange: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
        checked ? 'bg-[#111111] border-[#111111]' : 'bg-[#E5E5E5] border-[#D4D4D4]'
      }`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition-transform ${
          checked ? 'translate-x-[18px]' : 'translate-x-[2px]'
        }`}
      />
    </button>
  );
}

const MODEL_SCOPE_OPTIONS: Array<{ value: ModelsAccessScope; label: string }> = [
  { value: 'all', label: 'Tutto' },
  { value: 'assigned', label: 'Solo assegnate' },
  { value: 'none', label: 'No' },
];

export default function RbacView({
  users,
  roles: incomingRoles,
  departments,
  activeUserId,
  onSelectSimulatedUser,
  onUpsertUser,
  onDeleteUser,
  onToggleUserStatus,
  onToggleUserDepartment,
  onUpsertRole,
  onDeleteRole,
  onToast,
}: Props) {
  const { tr } = useI18n();
  const roles = useMemo(
    () => (incomingRoles && incomingRoles.length > 0 ? incomingRoles : DEFAULT_ROLES),
    [incomingRoles],
  );

  const activeUser = useMemo(
    () => users.find((u) => u.id === activeUserId) ?? users[0],
    [users, activeUserId],
  );
  const activePerms = useMemo(
    () => getEffectiveUserPermissions(activeUser, roles),
    [activeUser, roles],
  );
  const canEdit = activePerms.isAdmin;

  const firstActiveAdmin = useMemo(
    () =>
      users.find((u) => {
        if (u.status === 'suspended') return false;
        return getEffectiveUserPermissions(u, roles).isAdmin;
      }) ?? users[0],
    [users, roles],
  );

  const [section, setSection] = useState<'team' | 'matrix'>('team');
  const [editingMember, setEditingMember] = useState<{
    isNew: boolean;
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    roleId: string;
    status: UserStatus;
    color: string;
    departmentIds: string[];
    useCustomPermissions: boolean;
    customPermissions: GranularPermissions;
  } | null>(null);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);

  const [newRoleModal, setNewRoleModal] = useState<{
    name: string;
    description: string;
    color: string;
    templateRoleId: string;
  } | null>(null);
  const [recentInvite, setRecentInvite] = useState<{ name: string; email: string; code: string } | null>(null);

  const handleCopyInviteLink = async (user: AgencyUser) => {
    const code = user.inviteCode;
    if (!code) return;
    const url = buildInviteUrl(code);
    try {
      await navigator.clipboard.writeText(url);
      onToast?.(`Link invito copiato per ${user.name} (${code})`);
    } catch {
      onToast?.(`Codice invito: ${code}`);
    }
  };

  const handleRegenerateInvite = (user: AgencyUser) => {
    const nextCode = generateInviteCode();
    onUpsertUser(
      {
        ...user,
        inviteCode: nextCode,
        invitePending: true,
      },
      false,
    );
    setRecentInvite({ name: user.name, email: user.email, code: nextCode });
    onToast?.(`Nuovo codice invito generato per ${user.name}: ${nextCode}`);
  };

  const roleMap = useMemo(() => new Map(roles.map((r) => [r.id, r])), [roles]);

  const activeAdminCount = useMemo(
    () =>
      users.filter(
        (u) => u.status !== 'suspended' && getEffectiveUserPermissions(u, roles).isAdmin,
      ).length,
    [users, roles],
  );

  const openNewMemberModal = () => {
    const defaultRole = roles.find((r) => r.id === 'role-booker') ?? roles[0];
    setEditingMember({
      isNew: true,
      id: `user-${Date.now()}`,
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      roleId: defaultRole.id,
      status: 'active',
      color: AVATAR_COLORS[users.length % AVATAR_COLORS.length],
      departmentIds: departments.map((d) => d.id),
      useCustomPermissions: false,
      customPermissions: cloneRolePermissions(defaultRole),
    });
  };

  const openEditMemberModal = (user: AgencyUser) => {
    const { firstName, lastName } = splitName(user.name);
    const eff = getEffectiveUserPermissions(user, roles);
    const matchedRole = roleMap.get(eff.roleId) ?? roles[0];
    setEditingMember({
      isNew: false,
      id: user.id,
      firstName,
      lastName,
      email: user.email,
      phone: user.phone ?? '',
      roleId: matchedRole.id,
      status: user.status === 'suspended' ? 'suspended' : 'active',
      color: user.color || matchedRole.color,
      departmentIds: [...(user.departmentIds ?? [])],
      useCustomPermissions: Boolean(user.customPermissions) && !matchedRole.isAdmin,
      customPermissions: user.customPermissions
        ? {
            moduleAccess: { ...user.customPermissions.moduleAccess },
            actions: { ...user.customPermissions.actions },
          }
        : cloneRolePermissions(matchedRole),
    });
  };

  const handleSaveMember = () => {
    if (!editingMember) return;
    const fullName = `${editingMember.firstName.trim()} ${editingMember.lastName.trim()}`.trim();
    if (!fullName) {
      onToast?.('Inserisci almeno il nome del membro del team');
      return;
    }
    const role = roleMap.get(editingMember.roleId) ?? roles[0];
    const effectiveGranular =
      editingMember.useCustomPermissions && !role.isAdmin
        ? editingMember.customPermissions
        : cloneRolePermissions(role);

    const existing = users.find((u) => u.id === editingMember.id);
    const inviteCode = editingMember.isNew
      ? generateInviteCode()
      : existing?.inviteCode;
    const saved: AgencyUser = {
      id: editingMember.id,
      name: fullName,
      email: editingMember.email.trim() || `${editingMember.firstName.toLowerCase().replace(/\s+/g, '.')}@maisonnova.it`,
      phone: editingMember.phone.trim() || undefined,
      avatarUrl: existing?.avatarUrl,
      role: role.name,
      roleId: role.id,
      status: editingMember.status,
      departmentIds:
        editingMember.departmentIds.length > 0
          ? editingMember.departmentIds
          : [departments[0]?.id ?? 'dept-main'],
      color: editingMember.color,
      maxCapacityModels: existing?.maxCapacityModels ?? 8,
      permissions: syncLegacyPermissionsFromGranular(effectiveGranular, Boolean(role.isAdmin)),
      customPermissions:
        editingMember.useCustomPermissions && !role.isAdmin
          ? {
              moduleAccess: { ...editingMember.customPermissions.moduleAccess },
              actions: { ...editingMember.customPermissions.actions },
            }
          : undefined,
      passwordHash: existing?.passwordHash,
      inviteCode,
      invitePending: editingMember.isNew ? true : existing?.invitePending,
      inviteActivatedAt: existing?.inviteActivatedAt,
      lastLoginAt: existing?.lastLoginAt,
    };

    onUpsertUser(saved, editingMember.isNew);
    if (editingMember.isNew && inviteCode) {
      setRecentInvite({ name: saved.name, email: saved.email, code: inviteCode });
    }
    setEditingMember(null);
    onToast?.(
      editingMember.isNew
        ? `${saved.name} aggiunto al team — codice invito: ${inviteCode}`
        : `Profilo di ${saved.name} aggiornato`,
    );
  };

  const handleUpdateRoleModule = (
    role: AgencyRoleDefinition,
    key: keyof ModuleAccessConfig,
    value: boolean | ModelsAccessScope,
  ) => {
    if (!canEdit || role.isAdmin) return;
    const nextRole: AgencyRoleDefinition = {
      ...role,
      moduleAccess: {
        ...role.moduleAccess,
        [key]: value,
      },
    };
    onUpsertRole(nextRole, false);
  };

  const handleUpdateRoleAction = (
    role: AgencyRoleDefinition,
    key: keyof ActionPermissionsConfig,
    value: boolean,
  ) => {
    if (!canEdit || role.isAdmin) return;
    const nextRole: AgencyRoleDefinition = {
      ...role,
      actions: {
        ...role.actions,
        [key]: value,
      },
    };
    onUpsertRole(nextRole, false);
  };

  const handleCreateCustomRole = () => {
    if (!newRoleModal) return;
    const name = newRoleModal.name.trim();
    if (!name) {
      onToast?.('Inserisci un nome per il nuovo ruolo');
      return;
    }
    const template = roleMap.get(newRoleModal.templateRoleId) ?? roles.find((r) => !r.isAdmin) ?? roles[0];
    const created: AgencyRoleDefinition = {
      id: `role-custom-${Date.now()}`,
      name,
      description: newRoleModal.description.trim() || `Ruolo personalizzato basato su ${template.name}.`,
      color: newRoleModal.color,
      isSystem: false,
      isAdmin: false,
      moduleAccess: { ...template.moduleAccess, settings: false },
      actions: { ...template.actions },
    };
    onUpsertRole(created, true);
    setNewRoleModal(null);
    onToast?.(`Nuovo ruolo "${created.name}" creato`);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[19px] font-semibold text-[#111111] tracking-tight flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#111111]" />
            {tr('Team, Ruoli & Permessi', 'Team, Roles & Permissions')}
          </h2>
          <p className="text-[12.5px] text-[#737373] mt-0.5">
            {tr(
              'Gestisci dipendenti, ruoli predefiniti o personalizzati e testa in tempo reale i permessi con lo User Switcher in alto a destra.',
              'Manage staff, predefined or custom roles, and test permissions live with the User Switcher at the top right.',
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-[#EFEFED] border border-[#E5E5E5]/70 p-1">
            <button
              type="button"
              onClick={() => setSection('team')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-all cursor-pointer ${
                section === 'team' ? 'bg-white text-[#111111] shadow-sm' : 'text-[#6B6B6B] hover:text-[#111111]'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              {tr(`Membri Team (${users.length})`, `Team Members (${users.length})`)}
            </button>
            <button
              type="button"
              onClick={() => setSection('matrix')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-all cursor-pointer ${
                section === 'matrix' ? 'bg-white text-[#111111] shadow-sm' : 'text-[#6B6B6B] hover:text-[#111111]'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              {tr(`Ruoli & Matrice (${roles.length})`, `Roles & Matrix (${roles.length})`)}
            </button>
          </div>

          {canEdit && section === 'team' && (
            <button
              type="button"
              onClick={openNewMemberModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A] transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> {tr('Aggiungi Membro Team', 'Add Team Member')}
            </button>
          )}
          {canEdit && section === 'matrix' && (
            <button
              type="button"
              onClick={() =>
                setNewRoleModal({
                  name: '',
                  description: '',
                  color: '#0369A1',
                  templateRoleId: 'role-booker',
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A] transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> {tr('Nuovo Ruolo Personalizzato', 'New Custom Role')}
            </button>
          )}
        </div>
      </div>

      {/* Non-Admin Notice */}
      {!canEdit && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[12px]">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 shrink-0" />
            <span>
              L&apos;utente attivo <strong>{activeUser?.name}</strong> ({activePerms.roleName}) è in modalità sola lettura. Solo un account <strong>Admin / Direzione</strong> può modificare team, ruoli e permessi.
            </span>
          </div>
          {firstActiveAdmin && firstActiveAdmin.id !== activeUser?.id && (
            <button
              type="button"
              onClick={() => onSelectSimulatedUser(firstActiveAdmin.id)}
              className="px-3 py-1.5 rounded-lg bg-amber-900 text-white text-[11.5px] font-semibold hover:bg-amber-800 whitespace-nowrap cursor-pointer"
            >
              Torna ad Admin ({firstActiveAdmin.name.split(' ')[0]})
            </button>
          )}
        </div>
      )}

      {/* TAB 1: MEMBRI TEAM */}
      {section === 'team' && (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {recentInvite && (
            <div className="col-span-full rounded-2xl border border-[#111111]/15 bg-white p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <p className="text-[13px] font-semibold text-[#111111] flex items-center gap-1.5">
                  <Link2 className="w-4 h-4 text-[#6B6B6B]" />
                  Invito pronto per {recentInvite.name} ({recentInvite.email})
                </p>
                <p className="text-[12px] text-[#6B6B6B] font-mono break-all">
                  {buildInviteUrl(recentInvite.code)}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(buildInviteUrl(recentInvite.code));
                      onToast?.(`Link invito copiato (${recentInvite.code})`);
                    } catch {
                      onToast?.(`Codice invito: ${recentInvite.code}`);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111111] text-white text-[12px] font-medium hover:bg-[#2A2A2A] cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" /> Copia Link Invito
                </button>
                <button
                  type="button"
                  onClick={() => setRecentInvite(null)}
                  className="p-1.5 rounded-lg text-[#737373] hover:text-[#111111] cursor-pointer"
                  aria-label="Chiudi avviso invito"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {users.map((u) => {
            const eff = getEffectiveUserPermissions(u, roles);
            const isSimulated = u.id === activeUserId;
            const isSuspended = u.status === 'suspended';
            const isOnlyAdmin = eff.isAdmin && !isSuspended && activeAdminCount <= 1;
            const hasSafeAvatar = isSafeAvatarUrl(u.avatarUrl);

            return (
              <div
                key={u.id}
                className={`rounded-2xl border bg-white p-4 flex flex-col gap-3.5 transition-all ${
                  isSimulated
                    ? 'border-[#111111] ring-1 ring-[#111111]/10 shadow-sm'
                    : isSuspended
                      ? 'border-[#E5E5E5] bg-[#FAFAF9] opacity-80'
                      : 'border-[#E5E5E5]'
                }`}
              >
                {/* Header */}
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    {hasSafeAvatar ? (
                      <img
                        src={u.avatarUrl}
                        alt={u.name}
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 rounded-full object-cover shrink-0 border border-[#E5E5E5]"
                      />
                    ) : (
                      <div
                        className="w-11 h-11 rounded-full text-white flex items-center justify-center text-[13px] font-bold shrink-0"
                        style={{ backgroundColor: isSuspended ? '#9CA3AF' : u.color || '#111111' }}
                      >
                        {getInitials(u.name)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold text-[#111111] whitespace-normal break-words leading-snug">{u.name}</p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                        <span className="text-[11px] font-semibold text-[#525252]">{eff.roleName}</span>
                        {eff.isCustomOverride && (
                          <span className="px-1.5 py-0.5 rounded bg-sky-50 border border-sky-200 text-sky-800 text-[9.5px] font-semibold">
                            Custom
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border shrink-0 ${
                      isSuspended
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : u.invitePending
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    }`}
                  >
                    {isSuspended ? tr('Sospeso', 'Suspended') : u.invitePending ? tr('Invitato', 'Invited') : tr('Attivo', 'Active')}
                  </span>
                </div>

                {/* Contact Info */}
                <div className="space-y-1 text-[11.5px] text-[#6B6B6B]">
                  <p className="flex items-start gap-1.5 break-all">
                    <Mail className="w-3.5 h-3.5 text-[#A3A3A3] shrink-0 mt-0.5" />
                    <span className="break-all">{u.email}</span>
                  </p>
                  {u.phone && (
                    <p className="flex items-center gap-1.5 whitespace-normal break-words">
                      <Phone className="w-3.5 h-3.5 text-[#A3A3A3] shrink-0" />
                      <span>{u.phone}</span>
                    </p>
                  )}
                </div>

                {/* Invite / First-Access Code block */}
                {canEdit && (u.invitePending || u.inviteCode) && (
                  <div className="rounded-xl border border-[#EAE8E3] bg-[#FAFAF9] px-3 py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[10px] font-medium text-[#737373]">
                        {u.invitePending ? 'In attesa primo accesso' : 'Codice invito / reset'}
                      </p>
                      <p className="text-[11.5px] font-mono font-semibold text-[#111111] break-all">
                        {u.inviteCode}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopyInviteLink(u)}
                        title="Copia Link Invito"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[#E5E5E5] bg-white text-[10.5px] font-semibold text-[#111111] hover:border-[#111111] cursor-pointer"
                      >
                        <Copy className="w-3 h-3" /> Copia Link
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRegenerateInvite(u)}
                        title="Rigenera Codice Invito"
                        className="p-1 rounded-md border border-[#E5E5E5] bg-white text-[#6B6B6B] hover:border-[#111111] hover:text-[#111111] cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                )}

                {canEdit && !u.inviteCode && !u.invitePending && (
                  <button
                    type="button"
                    onClick={() => handleRegenerateInvite(u)}
                    className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-dashed border-[#D4D4D4] text-[11px] font-medium text-[#6B6B6B] hover:border-[#111111] hover:text-[#111111] cursor-pointer"
                  >
                    <Link2 className="w-3 h-3" /> Genera Link Invito / Reset Password
                  </button>
                )}

                {/* Departments */}
                <div className="flex flex-wrap gap-1">
                  {departments.map((d) => {
                    const inc = (u.departmentIds ?? []).includes(d.id);
                    return (
                      <button
                        key={d.id}
                        type="button"
                        disabled={!canEdit}
                        onClick={() => onToggleUserDepartment(u.id, d.id)}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border transition-colors cursor-pointer disabled:cursor-default ${
                          inc ? 'text-white border-transparent' : 'bg-white text-[#8A8A8A] border-[#E5E5E5]'
                        }`}
                        style={inc ? { backgroundColor: d.color } : undefined}
                      >
                        {d.name}
                      </button>
                    );
                  })}
                </div>

                {/* Quick Permission Summary Chips */}
                <div className="flex flex-wrap gap-1 pt-2 border-t border-[#EFEFED] text-[10px]">
                  <span className={`px-1.5 py-0.5 rounded border ${eff.moduleAccess.accounting ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-[#F8F8F7] text-[#A3A3A3] border-[#E5E5E5] line-through'}`}>
                    Accounting
                  </span>
                  <span className={`px-1.5 py-0.5 rounded border ${eff.actions.viewModelBankDetails ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-[#F8F8F7] text-[#A3A3A3] border-[#E5E5E5] line-through'}`}>
                    IBAN
                  </span>
                  <span className={`px-1.5 py-0.5 rounded border ${eff.actions.deleteRecords ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-[#F8F8F7] text-[#A3A3A3] border-[#E5E5E5] line-through'}`}>
                    Elimina
                  </span>
                  <span className={`px-1.5 py-0.5 rounded border ${eff.actions.confirmJobsAndInvoice ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-[#F8F8F7] text-[#A3A3A3] border-[#E5E5E5] line-through'}`}>
                    Fatture
                  </span>
                  <span className={`px-1.5 py-0.5 rounded border ${eff.moduleAccess.models === 'all' ? 'bg-sky-50 text-sky-800 border-sky-200' : eff.moduleAccess.models === 'assigned' ? 'bg-amber-50 text-amber-800 border-amber-200' : 'bg-[#F8F8F7] text-[#A3A3A3] border-[#E5E5E5]'}`}>
                    Roster: {eff.moduleAccess.models === 'all' ? 'Tutto' : eff.moduleAccess.models === 'assigned' ? 'Assegnate' : 'No'}
                  </span>
                </div>

                {/* Actions */}
                <div className="mt-auto space-y-2 pt-1">
                  <button
                    type="button"
                    disabled={isSuspended}
                    onClick={() => onSelectSimulatedUser(u.id)}
                    className={`w-full py-2 rounded-xl text-[12px] font-semibold border transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      isSimulated
                        ? 'bg-[#111111] text-white border-[#111111]'
                        : 'bg-[#F8F8F7] text-[#111111] border-[#E5E5E5] hover:border-[#111111]'
                    }`}
                  >
                    {isSimulated ? tr('✓ Utente attualmente attivo', '✓ Currently active user') : tr(`Passa a ${u.name.split(' ')[0]}`, `Switch to ${u.name.split(' ')[0]}`)}
                  </button>

                  {canEdit && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditMemberModal(u)}
                        className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11px] font-semibold text-[#111111] hover:border-[#111111] cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" /> {tr('Modifica / Permessi', 'Edit / Permissions')}
                      </button>
                      <button
                        type="button"
                        disabled={isOnlyAdmin}
                        onClick={() => onToggleUserStatus(u.id)}
                        title={isSuspended ? 'Riattiva account' : 'Sospendi account'}
                        className="p-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[#525252] hover:border-[#111111] hover:text-[#111111] disabled:opacity-35 cursor-pointer"
                      >
                        {isSuspended ? <UserCheck className="w-3.5 h-3.5 text-emerald-700" /> : <UserMinus className="w-3.5 h-3.5 text-amber-700" />}
                      </button>
                      {!isOnlyAdmin && (
                        confirmDeleteUserId === u.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteUser(u.id);
                                setConfirmDeleteUserId(null);
                              }}
                              className="px-2 py-1 rounded-lg bg-red-600 text-white text-[10.5px] font-semibold cursor-pointer"
                            >
                              Conferma
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteUserId(null)}
                              className="px-2 py-1 rounded-lg border border-[#E5E5E5] bg-white text-[10.5px] cursor-pointer"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteUserId(u.id)}
                            title="Elimina membro"
                            className="p-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[#A3A3A3] hover:text-red-600 hover:border-red-200 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 2: MATRICE RUOLI & PERMESSI */}
      {section === 'matrix' && (
        <div className="rounded-2xl border border-[#E5E5E5] bg-white overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E5E5E5] bg-[#FAFAF9] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#111111]" />
              <p className="text-[11.5px] font-bold uppercase tracking-wider text-[#525252]">
                {tr('Matrice Permessi Granulari per Ruolo', 'Granular Permissions Matrix by Role')}
              </p>
            </div>
            <p className="text-[11px] text-[#8A8A8A]">
              {tr(
                'Le modifiche si applicano subito a tutti i membri del ruolo senza override personalizzati.',
                'Changes apply immediately to all role members without custom overrides.',
              )}
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[12px]">
              <thead>
                <tr className="border-b border-[#E5E5E5] bg-white">
                  <th className="px-5 py-3.5 min-w-[260px] text-[10.5px] font-bold uppercase tracking-wider text-[#8A8A8A] sticky left-0 bg-white z-10 border-r border-[#EFEFED]">
                    {tr('Area / Permesso', 'Area / Permission')}
                  </th>
                  {roles.map((r) => (
                    <th key={r.id} className="px-3 py-3 text-center min-w-[140px]">
                      <div className="flex flex-col items-center gap-1">
                        <span
                          className="inline-block w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: r.color }}
                        />
                        <span className="text-[11.5px] font-semibold text-[#111111] leading-tight">
                          {r.name}
                        </span>
                        {r.isAdmin && (
                          <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#111111] text-white">
                            Full Admin
                          </span>
                        )}
                        {!r.isSystem && canEdit && (
                          <button
                            type="button"
                            onClick={() => onDeleteRole(r.id)}
                            className="text-[10px] text-red-600 hover:underline mt-0.5 cursor-pointer"
                          >
                            Elimina ruolo
                          </button>
                        )}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-[#EFEFED]">
                {/* Section Header: Moduli Visibili */}
                <tr className="bg-[#FAFAF9]">
                  <td colSpan={roles.length + 1} className="px-5 py-2 text-[10.5px] font-bold uppercase tracking-wider text-[#6B6B6B]">
                    {tr('Moduli Visibili (Accesso Aree)', 'Visible Modules (Area Access)')}
                  </td>
                </tr>

                {/* Models Roster special 3-state row */}
                <tr className="hover:bg-[#FAFAF9]/60">
                  <td className="px-5 py-3 sticky left-0 bg-white z-10 border-r border-[#EFEFED]">
                    <p className="font-semibold text-[#111111]">Models Roster</p>
                    <p className="text-[11px] text-[#8A8A8A]">Vede tutto il roster oppure solo le proprie modelle assegnate</p>
                  </td>
                  {roles.map((r) => (
                    <td key={r.id} className="px-2.5 py-2.5 text-center">
                      <select
                        disabled={!canEdit || r.isAdmin}
                        value={r.isAdmin ? 'all' : r.moduleAccess.models}
                        onChange={(e) =>
                          handleUpdateRoleModule(r, 'models', e.target.value as ModelsAccessScope)
                        }
                        className="px-2 py-1 rounded-lg border border-[#E5E5E5] bg-[#F8F8F7] text-[11px] font-semibold text-[#111111] outline-none disabled:opacity-60 cursor-pointer"
                      >
                        {MODEL_SCOPE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                      </select>
                    </td>
                  ))}
                </tr>

                {MODULE_ACCESS_ITEMS.map((mod) => (
                  <tr key={mod.key} className="hover:bg-[#FAFAF9]/60">
                    <td className="px-5 py-3 sticky left-0 bg-white z-10 border-r border-[#EFEFED]">
                      <p className="font-semibold text-[#111111]">{mod.label}</p>
                      <p className="text-[11px] text-[#8A8A8A]">{mod.desc}</p>
                    </td>
                    {roles.map((r) => {
                      const val = r.isAdmin ? true : r.moduleAccess[mod.key];
                      const lockSettings = mod.key === 'settings' && !r.isAdmin;
                      return (
                        <td key={r.id} className="px-3 py-3 text-center">
                          <div className="flex justify-center">
                            <SwitchToggle
                              checked={val}
                              disabled={!canEdit || r.isAdmin || lockSettings}
                              label={`${mod.label} per ${r.name}`}
                              onChange={() => handleUpdateRoleModule(r, mod.key, !val)}
                            />
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}

                {/* Section Header: Permessi Operativi */}
                <tr className="bg-[#FAFAF9]">
                  <td colSpan={roles.length + 1} className="px-5 py-2 text-[10.5px] font-bold uppercase tracking-wider text-[#6B6B6B]">
                    {tr('Permessi Operativi Specifici (Azioni)', 'Operational Action Permissions')}
                  </td>
                </tr>

                {ACTION_PERMISSION_ITEMS.map((act) => (
                  <tr key={act.key} className="hover:bg-[#FAFAF9]/60">
                    <td className="px-5 py-3 sticky left-0 bg-white z-10 border-r border-[#EFEFED]">
                      <p className="font-semibold text-[#111111]">{act.label}</p>
                      <p className="text-[11px] text-[#8A8A8A]">{act.desc}</p>
                    </td>
                    {roles.map((r) => {
                      const val = r.isAdmin ? true : r.actions[act.key];
                      return (
                        <td key={r.id} className="px-3 py-3 text-center">
                          <div className="flex justify-center">
                            <SwitchToggle
                              checked={val}
                              disabled={!canEdit || r.isAdmin}
                              label={`${act.label} per ${r.name}`}
                              onChange={() => handleUpdateRoleAction(r, act.key, !val)}
                            />
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL: AGGIUNGI / MODIFICA MEMBRO TEAM + PERMESSI INDIVIDUALI */}
      {editingMember && (() => {
        const selectedRole = roleMap.get(editingMember.roleId) ?? roles[0];
        const previewFullName = `${editingMember.firstName} ${editingMember.lastName}`.trim() || 'Nuovo Membro';
        return (
          <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/50 backdrop-blur-[1px]" onClick={() => setEditingMember(null)} />
            <div className="relative w-full max-w-2xl max-h-[92vh] bg-white rounded-2xl shadow-2xl border border-[#E5E5E5] flex flex-col overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E5E5E5] flex items-center justify-between bg-[#FAFAF9] shrink-0">
                <div className="flex items-center gap-3">
                  <div
                    className="w-10 h-10 rounded-full text-white flex items-center justify-center text-[12.5px] font-bold shrink-0"
                    style={{ backgroundColor: editingMember.color }}
                  >
                    {getInitials(previewFullName)}
                  </div>
                  <div>
                    <h3 className="text-[15px] font-semibold text-[#111111]">
                      {editingMember.isNew ? tr('Aggiungi Membro Team', 'Add Team Member') : `${tr('Modifica', 'Edit')} — ${previewFullName}`}
                    </h3>
                    <p className="text-[11px] text-[#8A8A8A]">
                      {tr(
                        'Assegna ruolo, stato account ed eventuali permessi personalizzati.',
                        'Assign role, account status, and optional custom permissions.',
                      )}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingMember(null)}
                  className="p-1.5 rounded-lg hover:bg-[#E5E5E5]/60 text-[#6B6B6B] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
                <div className="grid sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="text-[11px] font-semibold text-[#525252] block mb-1">Nome *</label>
                    <input
                      value={editingMember.firstName}
                      onChange={(e) => setEditingMember({ ...editingMember, firstName: e.target.value })}
                      placeholder="Es. Laura"
                      className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#111111]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-[#525252] block mb-1">Cognome</label>
                    <input
                      value={editingMember.lastName}
                      onChange={(e) => setEditingMember({ ...editingMember, lastName: e.target.value })}
                      placeholder="Es. Rossi"
                      className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#111111]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-[#525252] block mb-1">Email aziendale</label>
                    <input
                      type="email"
                      value={editingMember.email}
                      onChange={(e) => setEditingMember({ ...editingMember, email: e.target.value })}
                      placeholder="laura.rossi@maisonnova.it"
                      className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#111111]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-[#525252] block mb-1">Telefono</label>
                    <input
                      value={editingMember.phone}
                      onChange={(e) => setEditingMember({ ...editingMember, phone: e.target.value })}
                      placeholder="+39 02 ..."
                      className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#111111]"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="text-[11px] font-semibold text-[#525252] block mb-1">Ruolo assegnato</label>
                    <select
                      value={editingMember.roleId}
                      onChange={(e) => {
                        const nextRole = roleMap.get(e.target.value) ?? roles[0];
                        setEditingMember({
                          ...editingMember,
                          roleId: nextRole.id,
                          useCustomPermissions: nextRole.isAdmin ? false : editingMember.useCustomPermissions,
                          customPermissions: editingMember.useCustomPermissions
                            ? editingMember.customPermissions
                            : cloneRolePermissions(nextRole),
                        });
                      }}
                      className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#111111]"
                    >
                      {roles.map((r) => (
                        <option key={r.id} value={r.id}>{r.name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-[#525252] block mb-1">Stato Account</label>
                    <div className="grid grid-cols-2 gap-2">
                      {([
                        ['active', 'Attivo'],
                        ['suspended', 'Sospeso'],
                      ] as const).map(([st, lbl]) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setEditingMember({ ...editingMember, status: st })}
                          className={`py-2 rounded-lg border text-[12px] font-semibold transition-colors cursor-pointer ${
                            editingMember.status === st
                              ? st === 'active'
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : 'bg-rose-600 text-white border-rose-600'
                              : 'bg-white text-[#6B6B6B] border-[#E5E5E5]'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Color Picker & Departments */}
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-[11px] font-semibold text-[#525252] block mb-1.5">Colore avatar</label>
                    <div className="flex flex-wrap gap-2">
                      {AVATAR_COLORS.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => setEditingMember({ ...editingMember, color: hex })}
                          className={`w-7 h-7 rounded-full flex items-center justify-center transition-transform cursor-pointer ${
                            editingMember.color === hex ? 'ring-2 ring-offset-2 ring-[#111111] scale-105' : ''
                          }`}
                          style={{ backgroundColor: hex }}
                        >
                          {editingMember.color === hex && <Check className="w-3.5 h-3.5 text-white" />}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-[#525252] block mb-1.5">Dipartimenti assegnati</label>
                    <div className="flex flex-wrap gap-1.5">
                      {departments.map((d) => {
                        const inc = editingMember.departmentIds.includes(d.id);
                        return (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() =>
                              setEditingMember({
                                ...editingMember,
                                departmentIds: inc
                                  ? editingMember.departmentIds.filter((id) => id !== d.id)
                                  : [...editingMember.departmentIds, d.id],
                              })
                            }
                            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer ${
                              inc ? 'text-white border-transparent' : 'bg-white text-[#6B6B6B] border-[#E5E5E5]'
                            }`}
                            style={inc ? { backgroundColor: d.color } : undefined}
                          >
                            {d.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Personal Override Permissions */}
                {!selectedRole.isAdmin && (
                  <div className="rounded-xl border border-[#E5E5E5] bg-[#FAFAF9] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[12.5px] font-semibold text-[#111111]">
                          Personalizza permessi per questo dipendente
                        </p>
                        <p className="text-[11px] text-[#8A8A8A]">
                          Sovrascrive le regole predefinite del ruolo {selectedRole.name}.
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {editingMember.useCustomPermissions && (
                          <button
                            type="button"
                            onClick={() =>
                              setEditingMember({
                                ...editingMember,
                                useCustomPermissions: false,
                                customPermissions: cloneRolePermissions(selectedRole),
                              })
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#6B6B6B] hover:text-[#111111] cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" /> Default ruolo
                          </button>
                        )}
                        <SwitchToggle
                          checked={editingMember.useCustomPermissions}
                          label="Abilita override permessi"
                          onChange={() =>
                            setEditingMember({
                              ...editingMember,
                              useCustomPermissions: !editingMember.useCustomPermissions,
                              customPermissions: editingMember.useCustomPermissions
                                ? editingMember.customPermissions
                                : cloneRolePermissions(selectedRole),
                            })
                          }
                        />
                      </div>
                    </div>

                    {editingMember.useCustomPermissions && (
                      <div className="space-y-3 pt-2 border-t border-[#E5E5E5]">
                        <div className="flex items-center justify-between gap-3 py-1">
                          <span className="text-[12px] font-medium text-[#111111]">Models Roster</span>
                          <select
                            value={editingMember.customPermissions.moduleAccess.models}
                            onChange={(e) =>
                              setEditingMember({
                                ...editingMember,
                                customPermissions: {
                                  ...editingMember.customPermissions,
                                  moduleAccess: {
                                    ...editingMember.customPermissions.moduleAccess,
                                    models: e.target.value as ModelsAccessScope,
                                  },
                                },
                              })
                            }
                            className="px-2.5 py-1 rounded-lg bg-white border border-[#E5E5E5] text-[11.5px] font-semibold"
                          >
                            {MODEL_SCOPE_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>{opt.label}</option>
                            ))}
                          </select>
                        </div>

                        <div className="grid sm:grid-cols-2 gap-2">
                          {MODULE_ACCESS_ITEMS.map((mod) => {
                            const checked = editingMember.customPermissions.moduleAccess[mod.key];
                            return (
                              <label
                                key={mod.key}
                                className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white border border-[#E5E5E5] text-[11.5px] cursor-pointer"
                              >
                                <span className="font-medium text-[#111111] whitespace-normal break-words leading-snug">{mod.label}</span>
                                <SwitchToggle
                                  checked={checked}
                                  disabled={mod.key === 'settings'}
                                  label={mod.label}
                                  onChange={() =>
                                    setEditingMember({
                                      ...editingMember,
                                      customPermissions: {
                                        ...editingMember.customPermissions,
                                        moduleAccess: {
                                          ...editingMember.customPermissions.moduleAccess,
                                          [mod.key]: !checked,
                                        },
                                      },
                                    })
                                  }
                                />
                              </label>
                            );
                          })}
                        </div>

                        <div className="grid sm:grid-cols-2 gap-2 pt-2 border-t border-[#E5E5E5]">
                          {ACTION_PERMISSION_ITEMS.map((act) => {
                            const checked = editingMember.customPermissions.actions[act.key];
                            return (
                              <label
                                key={act.key}
                                className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white border border-[#E5E5E5] text-[11.5px] cursor-pointer"
                              >
                                <span className="font-medium text-[#111111] leading-snug">{act.label}</span>
                                <SwitchToggle
                                  checked={checked}
                                  label={act.label}
                                  onChange={() =>
                                    setEditingMember({
                                      ...editingMember,
                                      customPermissions: {
                                        ...editingMember.customPermissions,
                                        actions: {
                                          ...editingMember.customPermissions.actions,
                                          [act.key]: !checked,
                                        },
                                      },
                                    })
                                  }
                                />
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="px-6 py-4 border-t border-[#E5E5E5] bg-[#FAFAF9] flex items-center justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setEditingMember(null)}
                  className="px-4 py-2 rounded-xl border border-[#E5E5E5] bg-white text-[12.5px] font-medium text-[#6B6B6B] hover:text-[#111111] cursor-pointer"
                >
                  {tr('Annulla', 'Cancel')}
                </button>
                <button
                  type="button"
                  onClick={handleSaveMember}
                  className="px-5 py-2 rounded-xl bg-[#111111] text-white text-[12.5px] font-semibold hover:bg-[#2A2A2A] cursor-pointer"
                >
                  {editingMember.isNew ? tr('Aggiungi al Team', 'Add to Team') : tr('Salva Modifiche', 'Save Changes')}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MODAL: NUOVO RUOLO PERSONALIZZATO */}
      {newRoleModal && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-[1px]" onClick={() => setNewRoleModal(null)} />
          <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-[#E5E5E5] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E5E5E5] flex items-center justify-between bg-[#FAFAF9]">
              <h3 className="text-[15px] font-semibold text-[#111111]">{tr('Nuovo Ruolo Personalizzato', 'New Custom Role')}</h3>
              <button
                type="button"
                onClick={() => setNewRoleModal(null)}
                className="p-1.5 rounded-lg hover:bg-[#E5E5E5]/60 text-[#6B6B6B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="text-[11px] font-semibold text-[#525252] block mb-1">{tr('Nome ruolo *', 'Role name *')}</label>
                <input
                  value={newRoleModal.name}
                  onChange={(e) => setNewRoleModal({ ...newRoleModal, name: e.target.value })}
                  placeholder={tr('Es. Producer / Production Coordinator', 'e.g. Producer / Production Coordinator')}
                  className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#111111]"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#525252] block mb-1">{tr('Descrizione', 'Description')}</label>
                <input
                  value={newRoleModal.description}
                  onChange={(e) => setNewRoleModal({ ...newRoleModal, description: e.target.value })}
                  placeholder={tr('Breve descrizione responsabilità…', 'Brief description of responsibilities…')}
                  className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#111111]"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#525252] block mb-1">{tr('Parti dai permessi di', 'Start from permissions of')}</label>
                <select
                  value={newRoleModal.templateRoleId}
                  onChange={(e) => setNewRoleModal({ ...newRoleModal, templateRoleId: e.target.value })}
                  className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none"
                >
                  {roles.filter((r) => !r.isAdmin).map((r) => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#525252] block mb-1.5">{tr('Colore', 'Color')}</label>
                <div className="flex flex-wrap gap-2">
                  {AVATAR_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setNewRoleModal({ ...newRoleModal, color: hex })}
                      className={`w-7 h-7 rounded-full flex items-center justify-center cursor-pointer ${
                        newRoleModal.color === hex ? 'ring-2 ring-offset-2 ring-[#111111]' : ''
                      }`}
                      style={{ backgroundColor: hex }}
                    >
                      {newRoleModal.color === hex && <Check className="w-3.5 h-3.5 text-white" />}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="px-6 py-4 border-t border-[#E5E5E5] bg-[#FAFAF9] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewRoleModal(null)}
                className="px-4 py-2 rounded-xl border border-[#E5E5E5] bg-white text-[12.5px] font-medium text-[#6B6B6B] cursor-pointer"
              >
                {tr('Annulla', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={handleCreateCustomRole}
                className="px-4 py-2 rounded-xl bg-[#111111] text-white text-[12.5px] font-semibold hover:bg-[#2A2A2A] cursor-pointer"
              >
                {tr('Crea Ruolo', 'Create Role')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

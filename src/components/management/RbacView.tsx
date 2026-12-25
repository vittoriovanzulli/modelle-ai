import { Shield, Lock } from 'lucide-react';
import {
  ALL_PERMISSION_KEYS,
  PERMISSION_LABELS,
  type AgencyUser,
  type Department,
  type PermissionLevel,
  type PermissionPolicyKey,
} from '../../lib/managementTypes';

interface Props {
  users: AgencyUser[];
  departments: Department[];
  activeUserId: string;
  manageUsersPermission: PermissionLevel;
  onSelectSimulatedUser: (userId: string) => void;
  onUpdatePermission: (userId: string, key: PermissionPolicyKey, level: PermissionLevel) => void;
  onToggleUserDepartment: (userId: string, deptId: string) => void;
}

const LEVELS: Array<{ id: PermissionLevel; label: string; style: string }> = [
  { id: 'ALL', label: 'ALL', style: 'bg-[#111111] text-white' },
  { id: 'PERSONAL', label: 'PERSONAL', style: 'bg-amber-500 text-white' },
  { id: 'NO_ACCESS', label: 'NO ACCESS', style: 'bg-red-600 text-white' },
];

export default function RbacView({
  users,
  departments,
  activeUserId,
  manageUsersPermission,
  onSelectSimulatedUser,
  onUpdatePermission,
  onToggleUserDepartment,
}: Props) {
  const canEdit = manageUsersPermission !== 'NO_ACCESS';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[18px] font-semibold text-[#111111]">User Management &amp; RBAC</h2>
          <p className="text-[12.5px] text-[#8A8A8A]">
            Gestisci il team, assegna i dipartimenti e testa i permessi con il simulatore di ruolo nella topbar.
          </p>
        </div>
      </div>

      {!canEdit && (
        <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[12px]">
          <Lock className="w-3.5 h-3.5" /> Il ruolo simulato attualmente non dispone del permesso ManageUsers. Torna ad Agency Manager per modificare le policy.
        </div>
      )}

      {/* Team Cards */}
      <div className="grid md:grid-cols-3 gap-4">
        {users.map((u) => {
          const simulated = u.id === activeUserId;
          return (
            <div
              key={u.id}
              className={`rounded-xl border p-4 bg-white space-y-3 ${
                simulated ? 'border-[#111111] ring-1 ring-[#111111]/10' : 'border-[#E5E5E5]'
              }`}
            >
              <div className="flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-full text-white flex items-center justify-center text-[12px] font-bold shrink-0"
                  style={{ backgroundColor: u.color }}
                >
                  {u.name.split(' ').map((p) => p[0]).join('').slice(0, 2)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-semibold text-[#111111] truncate">{u.name}</p>
                  <p className="text-[11px] text-[#8A8A8A]">{u.role}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-1">
                {departments.map((d) => {
                  const inc = u.departmentIds.includes(d.id);
                  return (
                    <button
                      key={d.id}
                      disabled={!canEdit}
                      onClick={() => onToggleUserDepartment(u.id, d.id)}
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border transition-colors ${
                        inc ? 'text-white border-transparent' : 'bg-white text-[#8A8A8A] border-[#E5E5E5]'
                      }`}
                      style={inc ? { backgroundColor: d.color } : undefined}
                    >
                      {d.name}
                    </button>
                  );
                })}
              </div>
              <button
                onClick={() => onSelectSimulatedUser(u.id)}
                className={`w-full py-1.5 rounded-lg text-[11.5px] font-semibold border transition-colors ${
                  simulated
                    ? 'bg-[#111111] text-white border-[#111111]'
                    : 'bg-[#F8F8F7] text-[#111111] border-[#E5E5E5] hover:border-[#111111]'
                }`}
              >
                {simulated ? '✓ Ruolo attualmente simulato' : `Simula come ${u.role}`}
              </button>
            </div>
          );
        })}
      </div>

      {/* Granular 3-State Permission Matrix */}
      <div className="rounded-xl border border-[#E5E5E5] bg-white overflow-x-auto">
        <div className="px-5 py-3 border-b border-[#E5E5E5] bg-[#FAFAF9] flex items-center gap-2">
          <Shield className="w-4 h-4 text-[#111111]" />
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#8A8A8A]">
            Matrice Permessi Granulari (ALL / PERSONAL / NO ACCESS)
          </p>
        </div>
        <table className="w-full text-left border-collapse text-[12px]">
          <thead>
            <tr className="border-b border-[#E5E5E5] text-[10px] font-bold uppercase tracking-wider text-[#8A8A8A]">
              <th className="px-5 py-3 min-w-[240px]">Policy</th>
              {users.map((u) => (
                <th key={u.id} className="px-3 py-3 text-center min-w-[210px]">
                  <span className="text-[#111111]">{u.name}</span>
                  <div className="text-[9.5px] font-normal text-[#8A8A8A]">{u.role}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFEFED]">
            {ALL_PERMISSION_KEYS.map((key) => (
              <tr key={key} className="hover:bg-[#FAFAF9]">
                <td className="px-5 py-3.5">
                  <p className="font-semibold text-[#111111] font-mono text-[11.5px]">{PERMISSION_LABELS[key].title}</p>
                  <p className="text-[11px] text-[#8A8A8A]">{PERMISSION_LABELS[key].desc}</p>
                </td>
                {users.map((u) => {
                  const cur = u.permissions[key];
                  return (
                    <td key={u.id} className="px-3 py-3 text-center">
                      <div className="inline-flex rounded-lg border border-[#E5E5E5] bg-[#F8F8F7] p-0.5 gap-0.5">
                        {LEVELS.map((lvl) => (
                          <button
                            key={lvl.id}
                            disabled={!canEdit}
                            onClick={() => onUpdatePermission(u.id, key, lvl.id)}
                            className={`px-2 py-1 rounded-md text-[9.5px] font-bold transition-colors disabled:opacity-50 ${
                              cur === lvl.id ? lvl.style : 'text-[#8A8A8A] hover:text-[#111111]'
                            }`}
                          >
                            {lvl.label}
                          </button>
                        ))}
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
  );
}

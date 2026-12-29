import { useMemo, useState } from 'react';
import { Check, Lock, X } from 'lucide-react';
import {
  BOARDS,
  formatBoardDepartmentBadge,
  type Board,
  type Model,
} from '../../lib/types';
import type { AccountingState } from '../../lib/accountingTypes';
import {
  computeChecklistProgress,
  type Department,
  type ManagementState,
  type ModelGovernanceRecord,
  type PermissionLevel,
} from '../../lib/managementTypes';

interface Props {
  models: Model[];
  management: ManagementState;
  accounting: AccountingState;
  searchQuery: string;
  commissionPermission: PermissionLevel;
  deletePermission: PermissionLevel;
  onUpdateModelGovernance: (modelId: string, patch: Partial<ModelGovernanceRecord>) => void;
  onUpdateModelBoard?: (modelId: string, board: Board) => void;
  onCreateDepartment?: (dept: Omit<Department, 'id'>) => string;
  onToast: (msg: string) => void;
}

export default function RosterGovernanceView({
  models,
  management,
  accounting,
  searchQuery,
  commissionPermission,
  deletePermission,
  onUpdateModelGovernance,
  onUpdateModelBoard,
  onToast,
}: Props) {
  const [filterBoard, setFilterBoard] = useState<'ALL' | Board>('ALL');
  const [filterBooker, setFilterBooker] = useState('ALL');
  const [filterDept, setFilterDept] = useState('ALL');
  const [filterAgency, setFilterAgency] = useState('ALL');
  const [filterActive, setFilterActive] = useState<'all' | 'active' | 'inactive'>('all');
  const [editingModelId, setEditingModelId] = useState<string | null>(null);

  const revenueByModel = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of accounting.transactions) {
      if (tx.category === 'agency_fee') continue;
      map.set(tx.modelId, (map.get(tx.modelId) ?? 0) + tx.amount);
    }
    return map;
  }, [accounting.transactions]);

  const agencies = useMemo(
    () => Array.from(new Set(models.map((m) => m.motherAgency).filter(Boolean))).sort(),
    [models],
  );

  const getGovDeptIds = (gov: ModelGovernanceRecord | undefined): string[] => {
    if (!gov) return [];
    if (Array.isArray(gov.departmentIds) && gov.departmentIds.length > 0) return gov.departmentIds;
    return gov.departmentId ? [gov.departmentId] : [];
  };

  const rows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return models.filter((m) => {
      const gov = management.modelGovernance[m.id];
      const deptIds = getGovDeptIds(gov);
      if (filterBoard !== 'ALL' && m.division !== filterBoard) return false;
      if (filterDept !== 'ALL' && !deptIds.includes(filterDept)) return false;
      if (filterAgency !== 'ALL' && m.motherAgency !== filterAgency) return false;
      if (filterBooker !== 'ALL' && !(gov?.bookerIds ?? []).includes(filterBooker)) return false;
      if (filterActive === 'active' && gov && !gov.active) return false;
      if (filterActive === 'inactive' && (!gov || gov.active)) return false;
      if (
        q &&
        !m.name.toLowerCase().includes(q) &&
        !m.motherAgency.toLowerCase().includes(q) &&
        !m.division.toLowerCase().includes(q) &&
        !(m.departments ?? []).some((d) => d.toLowerCase().includes(q))
      ) {
        return false;
      }
      return true;
    });
  }, [models, management.modelGovernance, filterBoard, filterDept, filterAgency, filterBooker, filterActive, searchQuery]);

  const editingModel = editingModelId ? models.find((m) => m.id === editingModelId) : undefined;
  const editingGov = editingModelId ? management.modelGovernance[editingModelId] : undefined;

  const canChangeCommission = commissionPermission !== 'NO_ACCESS';
  const canToggleActive = deletePermission !== 'NO_ACCESS';

  const toggleDepartment = (modelId: string, deptId: string) => {
    const current = getGovDeptIds(management.modelGovernance[modelId]);
    const exists = current.includes(deptId);
    const next = exists ? current.filter((id) => id !== deptId) : [...current, deptId];
    if (next.length === 0) {
      onToast('Seleziona almeno un dipartimento');
      return;
    }
    const ordered = management.departments.map((d) => d.id).filter((id) => next.includes(id));
    onUpdateModelGovernance(modelId, {
      departmentId: ordered[0],
      departmentIds: ordered,
    });
  };

  const toggleBooker = (modelId: string, userId: string) => {
    const cur = management.modelGovernance[modelId]?.bookerIds ?? [];
    const next = cur.includes(userId) ? cur.filter((x) => x !== userId) : [...cur, userId];
    onUpdateModelGovernance(modelId, { bookerIds: next });
  };

  const toggleChecklist = (modelId: string, itemId: string) => {
    const cur = management.modelGovernance[modelId]?.checklist ?? {};
    onUpdateModelGovernance(modelId, { checklist: { ...cur, [itemId]: !cur[itemId] } });
  };

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 bg-white border border-[#E5E5E5] rounded-xl p-3">
        <div className="flex rounded-lg bg-[#F8F8F7] p-0.5 border border-[#E5E5E5]">
          {(['ALL', ...BOARDS] as const).map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setFilterBoard(b)}
              className={`px-2.5 py-1 rounded-md text-[11.5px] font-semibold transition-colors ${
                filterBoard === b
                  ? 'bg-[#111111] text-white'
                  : 'text-[#6B6B6B] hover:text-[#111111]'
              }`}
            >
              {b === 'ALL' ? 'All Boards' : b}
            </button>
          ))}
        </div>

        <select
          value={filterDept}
          onChange={(e) => setFilterDept(e.target.value)}
          className="px-2.5 py-1.5 text-[12px] bg-[#F8F8F7] rounded-lg outline-none"
        >
          <option value="ALL">Tutti i dipartimenti</option>
          {management.departments.map((d) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>

        <select
          value={filterBooker}
          onChange={(e) => setFilterBooker(e.target.value)}
          className="px-2.5 py-1.5 text-[12px] bg-[#F8F8F7] rounded-lg outline-none"
        >
          <option value="ALL">Tutti i booker</option>
          {management.users.map((u) => (
            <option key={u.id} value={u.id}>{u.name}</option>
          ))}
        </select>

        <select
          value={filterAgency}
          onChange={(e) => setFilterAgency(e.target.value)}
          className="px-2.5 py-1.5 text-[12px] bg-[#F8F8F7] rounded-lg outline-none"
        >
          <option value="ALL">Tutte le Mother Agency</option>
          {agencies.map((a) => (
            <option key={a} value={a}>{a}</option>
          ))}
        </select>

        <select
          value={filterActive}
          onChange={(e) => setFilterActive(e.target.value as typeof filterActive)}
          className="px-2.5 py-1.5 text-[12px] bg-[#F8F8F7] rounded-lg outline-none"
        >
          <option value="all">Stato: Tutti</option>
          <option value="active">Solo Active</option>
          <option value="inactive">Solo Inactive</option>
        </select>

        <span className="ml-auto text-[11px] font-bold uppercase tracking-wider text-[#8A8A8A]">
          {rows.length} profili
        </span>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-[#E5E5E5] bg-white overflow-x-auto">
        <table className="w-full text-left border-collapse text-[12.5px]">
          <thead>
            <tr className="bg-[#FAFAF9] border-b border-[#E5E5E5] text-[10px] font-bold uppercase tracking-wider text-[#8A8A8A]">
              <th className="px-5 py-3">Modella</th>
              <th className="px-3 py-3">Board / Department</th>
              <th className="px-3 py-3 text-center">Comm. %</th>
              <th className="px-3 py-3">Booker &amp; Scouter</th>
              <th className="px-3 py-3">Documenti</th>
              <th className="px-3 py-3 text-right">Fatturato</th>
              <th className="px-4 py-3 text-center">Stato</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFEFED]">
            {rows.map((m) => {
              const gov = management.modelGovernance[m.id];
              const deptIds = getGovDeptIds(gov);
              const assignedDepts = management.departments.filter((d) => deptIds.includes(d.id));
              const chk = computeChecklistProgress(gov, management.config.checklistItems);
              const rev = revenueByModel.get(m.id) ?? 0;
              return (
                <tr
                  key={m.id}
                  onClick={() => setEditingModelId(m.id)}
                  className="hover:bg-[#FAFAF9] cursor-pointer transition-colors"
                >
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <img src={m.cover} alt={m.name} className="w-9 h-12 rounded-md object-cover border border-[#E5E5E5] shrink-0" />
                      <div>
                        <p className="font-semibold text-[#111111]">{m.name}</p>
                        <p className="text-[11px] text-[#8A8A8A]">
                          {m.motherAgency ? `Mother Agency: ${m.motherAgency}` : 'Mother Agency non indicata'}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex flex-col items-start gap-1">
                      <span className="inline-flex items-center px-2 py-0.5 rounded bg-[#F5F5F4] border border-[#E5E5E5] text-[10px] font-bold uppercase tracking-wider text-[#111111]">
                        {formatBoardDepartmentBadge(m)}
                      </span>
                      {assignedDepts.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {assignedDepts.map((dept) => (
                            <span
                              key={dept.id}
                              className="inline-flex items-center px-2 py-0.5 rounded-full text-[9.5px] font-semibold text-white"
                              style={{ backgroundColor: dept.color }}
                            >
                              {dept.name}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-center">
                    <span className="px-2 py-0.5 rounded bg-[#F8F8F7] border border-[#E5E5E5] font-semibold text-[#111111] tabular-nums">
                      {gov?.commissionPct ?? 20}%
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex flex-wrap gap-1">
                      {(gov?.bookerIds ?? []).map((uid) => {
                        const u = management.users.find((x) => x.id === uid);
                        if (!u) return null;
                        return (
                          <span
                            key={uid}
                            className="px-2 py-0.5 rounded-full text-[10px] font-semibold text-white"
                            style={{ backgroundColor: u.color }}
                          >
                            {u.name}
                          </span>
                        );
                      })}
                      {gov?.scouterName && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#F8F8F7] border border-[#E5E5E5] text-[#6B6B6B]">
                          Scouter: {gov.scouterName}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-3 w-36">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 rounded-full bg-[#EFEFED] overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            chk.pct === 100 ? 'bg-emerald-500' : chk.pct >= 66 ? 'bg-amber-500' : 'bg-red-500'
                          }`}
                          style={{ width: `${chk.pct}%` }}
                        />
                      </div>
                      <span className="text-[10.5px] font-semibold text-[#6B6B6B] tabular-nums">{chk.done}/{chk.total}</span>
                    </div>
                  </td>
                  <td className="px-3 py-3 text-right font-semibold text-[#111111] tabular-nums">
                    €{rev.toLocaleString('it-IT')}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                        gov?.active !== false
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-neutral-100 text-neutral-500 border-neutral-200'
                      }`}
                    >
                      {gov?.active !== false ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Quick Edit Drawer */}
      {editingModel && editingGov && (
        <div className="fixed inset-0 z-[70] flex">
          <div className="absolute inset-0 bg-black/40" onClick={() => setEditingModelId(null)} />
          <div className="relative ml-auto w-full max-w-[440px] h-full bg-white border-l border-[#E5E5E5] shadow-2xl flex flex-col">
            <div className="flex items-center gap-3 px-6 h-16 border-b border-[#E5E5E5] shrink-0">
              <img src={editingModel.cover} alt={editingModel.name} className="w-9 h-12 rounded-md object-cover border border-[#E5E5E5]" />
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-semibold text-[#111111] whitespace-normal break-words leading-snug">{editingModel.name}</p>
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#8A8A8A]">
                  {formatBoardDepartmentBadge(editingModel)}
                </p>
              </div>
              <button onClick={() => setEditingModelId(null)} className="p-1.5 rounded-md hover:bg-[#F8F8F7]">
                <X className="w-4 h-4 text-[#6B6B6B]" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Board */}
              <div>
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#8A8A8A] mb-2">1. Board</p>
                <div className="grid grid-cols-2 gap-2">
                  {BOARDS.map((b) => {
                    const active = editingModel.division === b;
                    return (
                      <button
                        key={b}
                        type="button"
                        onClick={() => {
                          onUpdateModelBoard?.(editingModel.id, b);
                          onToast(`${editingModel.name} spostata nel board ${b}`);
                        }}
                        className={`px-3 py-2 rounded-lg text-[12.5px] font-semibold border transition-colors ${
                          active
                            ? 'bg-[#111111] text-white border-[#111111]'
                            : 'bg-white text-[#6B6B6B] border-[#E5E5E5] hover:border-[#111111]'
                        }`}
                      >
                        {b}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Departments (multi-select) */}
              <div>
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#8A8A8A] mb-2">
                  2. Department (selezione singola o multipla)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {management.departments.map((d) => {
                    const active = getGovDeptIds(editingGov).includes(d.id);
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => toggleDepartment(editingModel.id, d.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold border transition-colors ${
                          active ? 'text-white border-transparent' : 'bg-white text-[#6B6B6B] border-[#E5E5E5] hover:border-[#111111]'
                        }`}
                        style={active ? { backgroundColor: d.color } : undefined}
                      >
                        {active && <Check className="w-3 h-3" />}
                        {d.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Commission % */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#8A8A8A]">
                    Commissione Agenzia %
                  </p>
                  {canChangeCommission ? (
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={0.5}
                        value={editingGov.commissionPct}
                        onChange={(e) => {
                          const raw = Number(e.target.value);
                          const clamped = Number.isFinite(raw) ? Math.max(0, Math.min(100, raw)) : 0;
                          onUpdateModelGovernance(editingModel.id, { commissionPct: clamped });
                        }}
                        className="w-20 px-2 py-1 text-right text-[13px] font-semibold text-[#111111] tabular-nums bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none focus:bg-white focus:border-[#111111]"
                      />
                      <span className="text-[13px] font-semibold text-[#6B6B6B]">%</span>
                    </div>
                  ) : (
                    <span className="text-[13px] font-semibold text-[#111111] tabular-nums">
                      {editingGov.commissionPct}%
                    </span>
                  )}
                </div>
                {canChangeCommission ? (
                  <>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={0.5}
                      value={editingGov.commissionPct}
                      onChange={(e) =>
                        onUpdateModelGovernance(editingModel.id, { commissionPct: Number(e.target.value) })
                      }
                      className="w-full accent-[#111111]"
                    />
                    <div className="flex justify-between text-[10.5px] text-[#8A8A8A] mt-1">
                      <span>0%</span>
                      <span>Sincronizzato con Accounting</span>
                      <span>100%</span>
                    </div>
                  </>
                ) : (
                  <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#F8F8F7] border border-[#E5E5E5] text-[12px] text-[#8A8A8A]">
                    <Lock className="w-3.5 h-3.5" /> Il ruolo simulato non dispone del permesso ChangeModelCommission.
                  </div>
                )}
              </div>

              {/* Bookers */}
              <div>
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#8A8A8A] mb-2">Booker Assegnati</p>
                <div className="flex flex-wrap gap-1.5">
                  {management.users.map((u) => {
                    const assigned = editingGov.bookerIds.includes(u.id);
                    return (
                      <button
                        key={u.id}
                        onClick={() => toggleBooker(editingModel.id, u.id)}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11.5px] font-semibold border transition-colors ${
                          assigned ? 'text-white border-transparent' : 'bg-white text-[#6B6B6B] border-[#E5E5E5] hover:border-[#111111]'
                        }`}
                        style={assigned ? { backgroundColor: u.color } : undefined}
                      >
                        {assigned && <Check className="w-3 h-3" />}
                        {u.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Scouter */}
              <div>
                <label className="text-[10.5px] font-bold uppercase tracking-wider text-[#8A8A8A] block mb-1.5">
                  Scouter
                </label>
                <input
                  value={editingGov.scouterName}
                  onChange={(e) => onUpdateModelGovernance(editingModel.id, { scouterName: e.target.value })}
                  className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg border border-transparent outline-none focus:bg-white focus:border-[#E5E5E5]"
                />
              </div>

              {/* Document Checklist */}
              <div>
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#8A8A8A] mb-2">
                  Checklist Documenti
                </p>
                <div className="space-y-2">
                  {management.config.checklistItems.map((item) => {
                    const done = Boolean(editingGov.checklist[item.id]);
                    return (
                      <label
                        key={item.id}
                        className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border cursor-pointer text-[12px] transition-colors ${
                          done
                            ? 'bg-emerald-50/70 border-emerald-200 hover:bg-emerald-50'
                            : 'border-[#E5E5E5] hover:bg-[#FAFAF9]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={done}
                          onChange={() => toggleChecklist(editingModel.id, item.id)}
                          className={done ? 'accent-emerald-600' : 'accent-[#111111]'}
                        />
                        <span className={`flex-1 font-medium ${done ? 'text-emerald-950' : 'text-[#111111]'}`}>
                          {item.label}
                        </span>
                        {done ? (
                          <span
                            title="Completata"
                            className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 border border-emerald-200 shrink-0"
                          >
                            <Check className="w-2.5 h-2.5 stroke-[2.75]" />
                          </span>
                        ) : item.required ? (
                          <span className="text-[9.5px] uppercase font-bold text-[#8A8A8A]">Obbl.</span>
                        ) : null}
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Active / Inactive */}
              <div className="pt-4 border-t border-[#E5E5E5] flex items-center justify-between">
                <div>
                  <p className="text-[12.5px] font-semibold text-[#111111]">Stato Profilo</p>
                  <p className="text-[11px] text-[#8A8A8A]">Attiva o sospendi temporaneamente dal roster.</p>
                </div>
                <button
                  disabled={!canToggleActive}
                  onClick={() =>
                    onUpdateModelGovernance(editingModel.id, { active: !editingGov.active })
                  }
                  className={`px-3.5 py-1.5 rounded-lg text-[12px] font-semibold border disabled:opacity-40 ${
                    editingGov.active
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-neutral-300 bg-neutral-100 text-neutral-700'
                  }`}
                >
                  {editingGov.active ? 'Active' : 'Inactive'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

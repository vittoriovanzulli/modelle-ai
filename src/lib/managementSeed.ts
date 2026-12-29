import { SEED_MODELS } from './seedData';
import {
  DEFAULT_CLIENT_TYPES,
  DEFAULT_EXCLUSIVITY_SECTORS,
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_PAYMENT_TERMS,
  DEFAULT_PROJECT_CATEGORIES,
  DEFAULT_ROLES,
  DEFAULT_USAGE_TYPES,
  cloneRolePermissions,
  resolveLegacyRoleId,
  syncLegacyPermissionsFromGranular,
  type Department,
  type ManagementState,
  type ModelGovernanceRecord,
  type WebsiteDivision,
} from './managementTypes';
import {
  rosterDepartmentIdToName,
  rosterDepartmentNameToId,
  type RosterDepartment,
} from './types';
import { isSeedDisabled } from './seedControl';

export const MANAGEMENT_STORAGE_KEY = 'maison_nova_management_v1';

export const DEFAULT_DEPARTMENTS: Department[] = [
  {
    id: 'dept-image',
    name: 'Image',
    color: '#111111',
    description: 'Top editorial, campagne internazionali e posizionamento high-fashion.',
  },
  {
    id: 'dept-main',
    name: 'Main',
    color: '#334155',
    description: 'Board principale per sfilate, campagne, lookbook e booking diretti.',
  },
  {
    id: 'dept-newfaces',
    name: 'New Faces',
    color: '#0284C7',
    description: 'Talenti emergenti in sviluppo, scouting ed editoriali di lancio.',
  },
];

export function createDefaultWebsiteDivisions(withSeedModels: boolean): WebsiteDivision[] {
  const bySlot = (board: 'Women' | 'Men', dept: RosterDepartment): string[] => {
    if (!withSeedModels) return [];
    return SEED_MODELS.filter(
      (m) => m.division === board && m.departments.includes(dept),
    ).map((m) => m.id);
  };

  return [
    {
      id: 'web-women-image',
      name: 'Image',
      slug: 'women/image',
      board: 'Women',
      department: 'Image',
      published: true,
      modelIds: bySlot('Women', 'Image'),
      coverBook: 'portfolio',
      tagline: 'Editorial icons and international campaign leads.',
    },
    {
      id: 'web-women-main',
      name: 'Main',
      slug: 'women/main',
      board: 'Women',
      department: 'Main',
      published: true,
      modelIds: bySlot('Women', 'Main'),
      coverBook: 'portfolio',
      tagline: 'Runway, lookbooks and direct bookings worldwide.',
    },
    {
      id: 'web-women-newfaces',
      name: 'New Faces',
      slug: 'women/new-faces',
      board: 'Women',
      department: 'New Faces',
      published: true,
      modelIds: bySlot('Women', 'New Faces'),
      coverBook: 'digitals',
      tagline: 'Curated emerging women talent in development.',
    },
    {
      id: 'web-men-image',
      name: 'Image',
      slug: 'men/image',
      board: 'Men',
      department: 'Image',
      published: true,
      modelIds: bySlot('Men', 'Image'),
      coverBook: 'portfolio',
      tagline: 'Signature menswear editorial and luxury campaign talent.',
    },
    {
      id: 'web-men-main',
      name: 'Main',
      slug: 'men/main',
      board: 'Men',
      department: 'Main',
      published: true,
      modelIds: bySlot('Men', 'Main'),
      coverBook: 'portfolio',
      tagline: 'Contemporary tailoring, shows and commercial bookings.',
    },
    {
      id: 'web-men-newfaces',
      name: 'New Faces',
      slug: 'men/new-faces',
      board: 'Men',
      department: 'New Faces',
      published: true,
      modelIds: bySlot('Men', 'New Faces'),
      coverBook: 'digitals',
      tagline: 'Next-generation men talent across Milan and Paris.',
    },
  ];
}

export function createInitialManagementState(): ManagementState {
  const departments: Department[] = DEFAULT_DEPARTMENTS.map((d) => ({ ...d }));

  const roles = DEFAULT_ROLES.map((r) => ({
    ...r,
    moduleAccess: { ...r.moduleAccess },
    actions: { ...r.actions },
  }));
  const adminRole = roles.find((r) => r.id === 'role-admin')!;
  const bookerRole = roles.find((r) => r.id === 'role-booker')!;
  const accountingRole = roles.find((r) => r.id === 'role-accounting')!;

  const users = [
    {
      id: 'user-marco',
      name: 'Marco Bianchi',
      email: 'marco.bianchi@maisonnova.it',
      phone: '+39 02 4567 1001',
      role: adminRole.name,
      roleId: adminRole.id,
      status: 'active' as const,
      departmentIds: ['dept-image', 'dept-main', 'dept-newfaces'],
      color: '#111111',
      maxCapacityModels: 10,
      permissions: syncLegacyPermissionsFromGranular(cloneRolePermissions(adminRole), true),
    },
    {
      id: 'user-giulia',
      name: 'Giulia Sartori',
      email: 'giulia@maisonnova.it',
      phone: '+39 02 4567 1002',
      role: bookerRole.name,
      roleId: bookerRole.id,
      status: 'active' as const,
      departmentIds: ['dept-image', 'dept-main'],
      color: '#0369A1',
      maxCapacityModels: 8,
      permissions: syncLegacyPermissionsFromGranular(cloneRolePermissions(bookerRole), false),
    },
    {
      id: 'user-elena',
      name: 'Elena Conti',
      email: 'elena.conti@maisonnova.it',
      phone: '+39 02 4567 1003',
      role: accountingRole.name,
      roleId: accountingRole.id,
      status: 'active' as const,
      departmentIds: ['dept-image', 'dept-main', 'dept-newfaces'],
      color: '#7C3AED',
      maxCapacityModels: 0,
      permissions: syncLegacyPermissionsFromGranular(cloneRolePermissions(accountingRole), false),
    },
  ];

  const scouters = ['Matteo Greco', 'Claire Moreau', 'Lorenzo Ferri', 'Sora Takahashi'];
  const modelGovernance: Record<string, ModelGovernanceRecord> = {};

  SEED_MODELS.forEach((m, idx) => {
    const modelId = `seed-${m.slug}`;
    const deptIds = m.departments.map((d) => rosterDepartmentNameToId(d));
    const primaryDeptId = deptIds[0] ?? 'dept-main';
    const bookerIds =
      idx < 5
        ? ['user-marco']
        : idx < 9
          ? ['user-giulia']
          : ['user-alice'];
    const hasContractIssue = modelId === 'seed-adama-diallo' || modelId === 'seed-camila-reyes';
    const hasMedicalMissing = modelId === 'seed-sofia-lindqvist' || modelId === 'seed-yuki-tanaka';
    const contractExpiry =
      modelId === 'seed-adama-diallo'
        ? '2026-12-30'
        : modelId === 'seed-camila-reyes'
          ? '2026-12-20'
          : '2027-08-31';
    const medicalExpiry =
      modelId === 'seed-sofia-lindqvist'
        ? '2026-12-29'
        : modelId === 'seed-yuki-tanaka'
          ? '2026-12-18'
          : '2027-09-15';

    modelGovernance[modelId] = {
      modelId,
      departmentId: primaryDeptId,
      departmentIds: deptIds,
      commissionPct: modelId === 'seed-yuki-tanaka' ? 18 : modelId === 'seed-alessia-moretti' ? 22 : 20,
      bookerIds,
      scouterName: scouters[idx % scouters.length],
      active: true,
      checklist: {
        'chk-contract': !hasContractIssue,
        'chk-passport': Boolean(m.passport_expiry),
        'chk-medical': !hasMedicalMissing,
        'chk-release': idx % 5 !== 0,
      },
      docExpiries: {
        contract: contractExpiry,
        medical: medicalExpiry,
      },
    };
  });

  return {
    departments,
    users,
    roles,
    activeUserId: 'user-marco',
    modelGovernance,
    websiteDivisions: createDefaultWebsiteDivisions(true),
    config: {
      tags: ['Runway', 'Editorial', 'Commercial', 'Beauty', 'Swimwear', 'Luxury', 'Digital'],
      checklistItems: [
        { id: 'chk-contract', label: 'Contratto Agenzia', required: true },
        { id: 'chk-passport', label: 'Passaporto / ID Valido', required: true },
        { id: 'chk-medical', label: 'Certificato Medico', required: true },
        { id: 'chk-release', label: 'Liberatoria Immagine', required: false },
      ],
      projectCategories: [...DEFAULT_PROJECT_CATEGORIES],
      expenseCategories: [...DEFAULT_EXPENSE_CATEGORIES],
      usageTypes: [...DEFAULT_USAGE_TYPES],
      paymentTerms: [...DEFAULT_PAYMENT_TERMS],
      exclusivitySectors: [...DEFAULT_EXCLUSIVITY_SECTORS],
      clientTypes: [...DEFAULT_CLIENT_TYPES],
      callsheetRoles: ['Model', 'Lead Talent', 'Fitting Model', 'Photographer', 'Stylist', 'Hair & Make-up', 'Producer'],
      featureSets: {
        models: ['heightCm', 'bust', 'waist', 'hips', 'shoe', 'eyes', 'hair', 'hairstyle', 'ethnicity', 'cup', 'sizes'],
        talent: ['heightCm', 'eyes', 'hair', 'hairstyle', 'ethnicity', 'sizes', 'instagram', 'tiktok'],
      },
    },
  };
}

export function createEmptyManagementState(): ManagementState {
  const initial = createInitialManagementState();
  return {
    ...initial,
    modelGovernance: {},
    websiteDivisions: createDefaultWebsiteDivisions(false),
  };
}

const VALID_DEPT_ID_SET = new Set(DEFAULT_DEPARTMENTS.map((d) => d.id));
const EXPECTED_WEBSITE_IDS = new Set([
  'web-women-image',
  'web-women-main',
  'web-women-newfaces',
  'web-men-image',
  'web-men-main',
  'web-men-newfaces',
]);
const SEED_BY_ID = new Map(SEED_MODELS.map((m) => [m.id, m]));

export function loadManagementState(): ManagementState {
  try {
    const raw = localStorage.getItem(MANAGEMENT_STORAGE_KEY);
    if (!raw) return isSeedDisabled() ? createEmptyManagementState() : createInitialManagementState();
    const parsed = JSON.parse(raw) as ManagementState;
    if (
      parsed &&
      Array.isArray(parsed.departments) &&
      Array.isArray(parsed.users) &&
      Array.isArray(parsed.websiteDivisions) &&
      parsed.modelGovernance &&
      parsed.config
    ) {
      let changed = false;

      // 1. Enforce exact 3 departments: Image, Main, New Faces
      const parsedDeptIds = parsed.departments.map((d) => d.id);
      const exactDeptsMatch =
        parsedDeptIds.length === DEFAULT_DEPARTMENTS.length &&
        DEFAULT_DEPARTMENTS.every((def) => parsedDeptIds.includes(def.id));
      const nextDepartments = exactDeptsMatch
        ? parsed.departments
        : DEFAULT_DEPARTMENTS.map((d) => ({ ...d }));
      if (!exactDeptsMatch) changed = true;

      // 2. Ensure RBAC roles catalog exists
      const nextRoles =
        Array.isArray(parsed.roles) && parsed.roles.length > 0
          ? parsed.roles
          : DEFAULT_ROLES.map((r) => ({
              ...r,
              moduleAccess: { ...r.moduleAccess },
              actions: { ...r.actions },
            }));
      if (!Array.isArray(parsed.roles) || parsed.roles.length === 0) changed = true;

      // 3. Migrate users' departmentIds, roleId, and status cleanly
      const nextUsers = parsed.users.map((u) => {
        const cleaned = (u.departmentIds ?? []).filter((id) => VALID_DEPT_ID_SET.has(id));
        const finalIds = cleaned.length > 0 ? cleaned : ['dept-main'];
        const resolvedRoleId = u.roleId && nextRoles.some((r) => r.id === u.roleId)
          ? u.roleId
          : resolveLegacyRoleId(u.role, nextRoles);
        const resolvedStatus = u.status === 'suspended' ? 'suspended' as const : 'active' as const;
        if (
          finalIds.length !== (u.departmentIds ?? []).length ||
          finalIds.some((id, i) => id !== u.departmentIds?.[i]) ||
          resolvedRoleId !== u.roleId ||
          resolvedStatus !== u.status
        ) {
          changed = true;
          return { ...u, departmentIds: finalIds, roleId: resolvedRoleId, status: resolvedStatus };
        }
        return u;
      });

      // 3. Clean checklist duplicates/renames
      const isRepContract = (label: string) =>
        /contratto\s+(?:di\s+)?rappresentanza/i.test(label.trim());
      const items = Array.isArray(parsed.config.checklistItems) ? parsed.config.checklistItems : [];
      const removedIds: string[] = [];

      const hasAgencyContract = items.some(
        (c) => c.id === 'chk-contract' || /^contratto(?:\s+(?:agenzia|firmato))?$/i.test(c.label.trim()),
      );

      const cleanedItems = items.reduce<typeof items>((acc, item) => {
        if (isRepContract(item.label)) {
          if (hasAgencyContract || acc.some((x) => x.id === 'chk-contract' || x.label === 'Contratto Agenzia')) {
            removedIds.push(item.id);
            changed = true;
            return acc;
          }
          changed = true;
          acc.push({ ...item, label: 'Contratto Agenzia' });
          return acc;
        }
        if (item.id === 'chk-contract' && item.label !== 'Contratto Agenzia') {
          changed = true;
          acc.push({ ...item, label: 'Contratto Agenzia' });
          return acc;
        }
        if (/^contratto\s+firmato$/i.test(item.label.trim())) {
          changed = true;
          acc.push({ ...item, label: 'Contratto Agenzia' });
          return acc;
        }
        acc.push(item);
        return acc;
      }, []);

      // 4. Clean legacy tags ('New Faces' moved to department)
      const cleanedTags = Array.isArray(parsed.config.tags)
        ? parsed.config.tags.filter((t) => t !== 'New Faces')
        : [];
      if (cleanedTags.length !== (parsed.config.tags?.length ?? 0)) changed = true;

      // 5. Migrate modelGovernance departmentIds & checklist
      const contractItemId =
        cleanedItems.find((c) => c.id === 'chk-contract' || c.label === 'Contratto Agenzia')?.id ?? 'chk-contract';
      const nextGovernance: Record<string, ModelGovernanceRecord> = {};
      for (const [modelId, rec] of Object.entries(parsed.modelGovernance)) {
        const nextChecklist = { ...(rec.checklist ?? {}) };
        for (const remId of removedIds) {
          if (nextChecklist[remId]) {
            nextChecklist[contractItemId] = true;
          }
          delete nextChecklist[remId];
        }

        const rawIds = Array.isArray(rec.departmentIds) && rec.departmentIds.length > 0
          ? rec.departmentIds
          : rec.departmentId
            ? [rec.departmentId]
            : [];
        let validIds = rawIds.filter((id) => VALID_DEPT_ID_SET.has(id));
        if (validIds.length === 0) {
          const seed = SEED_BY_ID.get(modelId);
          validIds = seed
            ? seed.departments.map((d) => rosterDepartmentNameToId(d))
            : ['dept-main'];
          changed = true;
        }
        const primaryId = validIds[0] ?? 'dept-main';
        if (
          primaryId !== rec.departmentId ||
          !Array.isArray(rec.departmentIds) ||
          rec.departmentIds.length !== validIds.length ||
          rec.departmentIds.some((id, idx) => id !== validIds[idx])
        ) {
          changed = true;
        }

        nextGovernance[modelId] = {
          ...rec,
          departmentId: primaryId,
          departmentIds: validIds,
          checklist: nextChecklist,
        };
      }

      // 6. Migrate legacy websiteDivisions to exact 2x3 Board -> Department tree
      const hasExactWebsite =
        parsed.websiteDivisions.length === EXPECTED_WEBSITE_IDS.size &&
        parsed.websiteDivisions.every(
          (w) => EXPECTED_WEBSITE_IDS.has(w.id) && w.board && w.department,
        );
      let nextWebsiteDivisions = parsed.websiteDivisions;
      if (!hasExactWebsite) {
        changed = true;
        const baseDivs = createDefaultWebsiteDivisions(!isSeedDisabled());
        const existingModelPool = new Set<string>();
        for (const div of parsed.websiteDivisions) {
          for (const mid of div.modelIds ?? []) existingModelPool.add(mid);
        }
        if (existingModelPool.size > 0 && isSeedDisabled()) {
          nextWebsiteDivisions = baseDivs.map((d) => {
            const deptId = d.department ? rosterDepartmentNameToId(d.department) : '';
            const matching = Array.from(existingModelPool).filter((mid) => {
              const gov = nextGovernance[mid];
              const deptName = gov ? rosterDepartmentIdToName(gov.departmentId) : null;
              return deptName === d.department || (gov?.departmentIds ?? []).includes(deptId);
            });
            return { ...d, modelIds: matching };
          });
        } else {
          nextWebsiteDivisions = baseDivs;
        }
      }

      // 7. Ensure all 5 centralized dynamic config lists exist
      const nextProjectCategories =
        Array.isArray(parsed.config.projectCategories) && parsed.config.projectCategories.length > 0
          ? parsed.config.projectCategories
          : [...DEFAULT_PROJECT_CATEGORIES];
      if (!Array.isArray(parsed.config.projectCategories) || parsed.config.projectCategories.length === 0) changed = true;

      const nextExpenseCategories =
        Array.isArray(parsed.config.expenseCategories) && parsed.config.expenseCategories.length > 0
          ? parsed.config.expenseCategories
          : [...DEFAULT_EXPENSE_CATEGORIES];
      if (!Array.isArray(parsed.config.expenseCategories) || parsed.config.expenseCategories.length === 0) changed = true;

      const nextUsageTypes =
        Array.isArray(parsed.config.usageTypes) && parsed.config.usageTypes.length > 0
          ? parsed.config.usageTypes
          : [...DEFAULT_USAGE_TYPES];
      if (!Array.isArray(parsed.config.usageTypes) || parsed.config.usageTypes.length === 0) changed = true;

      const nextPaymentTerms =
        Array.isArray(parsed.config.paymentTerms) && parsed.config.paymentTerms.length > 0
          ? parsed.config.paymentTerms
          : [...DEFAULT_PAYMENT_TERMS];
      if (!Array.isArray(parsed.config.paymentTerms) || parsed.config.paymentTerms.length === 0) changed = true;

      const nextExclusivitySectors =
        Array.isArray(parsed.config.exclusivitySectors) && parsed.config.exclusivitySectors.length > 0
          ? parsed.config.exclusivitySectors
          : [...DEFAULT_EXCLUSIVITY_SECTORS];
      if (!Array.isArray(parsed.config.exclusivitySectors) || parsed.config.exclusivitySectors.length === 0) changed = true;

      const nextClientTypes =
        Array.isArray(parsed.config.clientTypes) && parsed.config.clientTypes.length > 0
          ? parsed.config.clientTypes
          : [...DEFAULT_CLIENT_TYPES];
      if (!Array.isArray(parsed.config.clientTypes) || parsed.config.clientTypes.length === 0) changed = true;

      const migrated: ManagementState = changed
        ? {
            ...parsed,
            departments: nextDepartments,
            users: nextUsers,
            roles: nextRoles,
            modelGovernance: nextGovernance,
            websiteDivisions: nextWebsiteDivisions,
            config: {
              ...parsed.config,
              tags: cleanedTags,
              checklistItems: cleanedItems,
              projectCategories: nextProjectCategories,
              expenseCategories: nextExpenseCategories,
              usageTypes: nextUsageTypes,
              paymentTerms: nextPaymentTerms,
              exclusivitySectors: nextExclusivitySectors,
              clientTypes: nextClientTypes,
            },
          }
        : parsed;

      if (changed) {
        saveManagementState(migrated);
      }
      return migrated;
    }
  } catch {
    // Fallback to initial seed
  }
  return isSeedDisabled() ? createEmptyManagementState() : createInitialManagementState();
}

export function saveManagementState(state: ManagementState): void {
  try {
    localStorage.setItem(MANAGEMENT_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

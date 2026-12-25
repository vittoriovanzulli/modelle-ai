import { SEED_MODELS } from './seedData';
import type { ManagementState, ModelGovernanceRecord } from './managementTypes';

export const MANAGEMENT_STORAGE_KEY = 'maison_nova_management_v1';

export function createInitialManagementState(): ManagementState {
  const departments = [
    {
      id: 'dept-main',
      name: 'Main',
      color: '#111111',
      description: 'Board principale per sfilate, campagne internazionali e direct booking.',
    },
    {
      id: 'dept-newfaces',
      name: 'New Faces',
      color: '#0284C7',
      description: 'Talenti emergenti in sviluppo, scouting ed editoriali di lancio.',
    },
  ];

  const users = [
    {
      id: 'user-giulia',
      name: 'Giulia Sartori',
      email: 'giulia@maisonnova.it',
      role: 'Agency Manager' as const,
      departmentIds: ['dept-main', 'dept-newfaces'],
      color: '#111111',
      maxCapacityModels: 8,
      permissions: {
        AccessAccounting: 'ALL' as const,
        ChangeModelCommission: 'ALL' as const,
        CreateInvoices: 'ALL' as const,
        DeleteModels: 'ALL' as const,
        EditWebsite: 'ALL' as const,
        ManageUsers: 'ALL' as const,
      },
    },
    {
      id: 'user-marco',
      name: 'Marco Bellini',
      email: 'marco@maisonnova.it',
      role: 'Senior Booker' as const,
      departmentIds: ['dept-main'],
      color: '#0369A1',
      maxCapacityModels: 5,
      permissions: {
        AccessAccounting: 'PERSONAL' as const,
        ChangeModelCommission: 'PERSONAL' as const,
        CreateInvoices: 'PERSONAL' as const,
        DeleteModels: 'NO_ACCESS' as const,
        EditWebsite: 'ALL' as const,
        ManageUsers: 'NO_ACCESS' as const,
      },
    },
    {
      id: 'user-alice',
      name: 'Alice Conti',
      email: 'alice@maisonnova.it',
      role: 'Junior Booker' as const,
      departmentIds: ['dept-newfaces'],
      color: '#059669',
      maxCapacityModels: 4,
      permissions: {
        AccessAccounting: 'NO_ACCESS' as const,
        ChangeModelCommission: 'NO_ACCESS' as const,
        CreateInvoices: 'NO_ACCESS' as const,
        DeleteModels: 'NO_ACCESS' as const,
        EditWebsite: 'PERSONAL' as const,
        ManageUsers: 'NO_ACCESS' as const,
      },
    },
  ];

  const scouters = ['Matteo Greco', 'Claire Moreau', 'Lorenzo Ferri', 'Sora Takahashi'];
  const modelGovernance: Record<string, ModelGovernanceRecord> = {};

  SEED_MODELS.forEach((m, idx) => {
    const modelId = `seed-${m.slug}`;
    const isNewFace = m.division === 'New Faces' || m.tags.includes('New Faces');
    const deptId = isNewFace ? 'dept-newfaces' : 'dept-main';
    // Assign realistic workloads (Marco slightly high so AI Optimizer suggests rebalancing!)
    const bookerIds =
      idx < 5
        ? ['user-marco']
        : idx < 9
          ? ['user-giulia']
          : ['user-alice'];
    // Deliberate realistic compliance gaps & expiring docs for AI Sentinel
    const hasContractIssue = modelId === 'seed-adama-diallo' || modelId === 'seed-camila-reyes';
    const hasMedicalMissing = modelId === 'seed-sofia-lindqvist' || modelId === 'seed-yuki-tanaka';
    const contractExpiry =
      modelId === 'seed-adama-diallo'
        ? '2026-12-30'
        : modelId === 'seed-camila-reyes'
          ? '2026-12-20' // expired!
          : '2027-08-31';
    const medicalExpiry =
      modelId === 'seed-sofia-lindqvist'
        ? '2026-12-29'
        : modelId === 'seed-yuki-tanaka'
          ? '2026-12-18' // expired!
          : '2027-09-15';

    modelGovernance[modelId] = {
      modelId,
      departmentId: deptId,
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

  const websiteDivisions = [
    {
      id: 'web-women',
      name: 'Women',
      slug: 'women',
      published: true,
      modelIds: [
        'seed-alessia-moretti',
        'seed-sofia-lindqvist',
        'seed-camila-reyes',
        'seed-lena-kowalski',
        'seed-zoe-laurent',
        'seed-ines-fernandez',
        'seed-adama-diallo',
      ],
      coverBook: 'portfolio' as const,
      tagline: 'Runway, campaigns and editorial leads represented worldwide.',
    },
    {
      id: 'web-men',
      name: 'Men',
      slug: 'men',
      published: true,
      modelIds: ['seed-nikolai-petrov', 'seed-luca-bianchi', 'seed-theo-marchand'],
      coverBook: 'portfolio' as const,
      tagline: 'Contemporary menswear, tailoring and digital campaigns.',
    },
    {
      id: 'web-newfaces',
      name: 'New Faces',
      slug: 'new-faces',
      published: true,
      modelIds: ['seed-yuki-tanaka', 'seed-maja-novak'],
      coverBook: 'digitals' as const,
      tagline: 'Curated emerging talent in development across Milan and Paris.',
    },
    {
      id: 'web-celebrities',
      name: 'Celebrities',
      slug: 'celebrities',
      published: false,
      modelIds: ['seed-alessia-moretti', 'seed-camila-reyes'],
      coverBook: 'portfolio' as const,
      tagline: 'VIP bookings, ambassadorships and press appearances.',
    },
  ];

  return {
    departments,
    users,
    activeUserId: 'user-giulia',
    modelGovernance,
    websiteDivisions,
    config: {
      tags: ['Runway', 'Editorial', 'Commercial', 'Beauty', 'Swimwear', 'New Faces', 'Luxury', 'Digital'],
      checklistItems: [
        { id: 'chk-contract', label: 'Contratto Firmato', required: true },
        { id: 'chk-passport', label: 'Passaporto / ID Valido', required: true },
        { id: 'chk-medical', label: 'Certificato Medico', required: true },
        { id: 'chk-release', label: 'Liberatoria Immagine', required: false },
      ],
      projectCategories: ['Shows', 'Campaign', 'Editorial Shoot', 'Showroom', 'Lookbook', 'Paid Test', 'E-Commerce'],
      usageTypes: ['Magazine', 'TV', 'Social', 'Billboard', 'Digital EU', 'Worldwide 12m', 'Showroom Only'],
      callsheetRoles: ['Model', 'Lead Talent', 'Fitting Model', 'Photographer', 'Stylist', 'Hair & Make-up', 'Producer'],
      featureSets: {
        models: ['heightCm', 'bust', 'waist', 'hips', 'shoe', 'eyes', 'hair', 'ethnicity', 'cup', 'sizes'],
        talent: ['heightCm', 'eyes', 'hair', 'ethnicity', 'sizes', 'instagram', 'tiktok'],
      },
    },
  };
}

export function loadManagementState(): ManagementState {
  try {
    const raw = localStorage.getItem(MANAGEMENT_STORAGE_KEY);
    if (!raw) return createInitialManagementState();
    const parsed = JSON.parse(raw) as ManagementState;
    if (
      parsed &&
      Array.isArray(parsed.departments) &&
      Array.isArray(parsed.users) &&
      Array.isArray(parsed.websiteDivisions) &&
      parsed.modelGovernance &&
      parsed.config
    ) {
      return parsed;
    }
  } catch {
    // Fallback to initial seed
  }
  return createInitialManagementState();
}

export function saveManagementState(state: ManagementState): void {
  try {
    localStorage.setItem(MANAGEMENT_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

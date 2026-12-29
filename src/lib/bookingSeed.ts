import {
  DEFAULT_SUBTYPES,
  getTodayIso,
  normalizeProjectStatus,
  reconcileAllProjectsWithDeadlines,
  type BookingProject,
  type BookingState,
} from './bookingTypes';
import { isSeedDisabled } from './seedControl';

export const BOOKING_STORAGE_KEY = 'maison_nova_booking_v1';
export const DEFAULT_ANCHOR_DATE = getTodayIso();

export function createInitialBookingState(): BookingState {
  return {
    subtypes: DEFAULT_SUBTYPES.map((s) => ({ ...s })),
    projects: [
      {
        id: 'proj-prada',
        client: 'Prada',
        title: 'Sfilata & Fitting FW27',
        category: 'Shows',
        department: 'Women',
        booker: 'Giulia Sartori',
        commissionPct: 20,
        expenses: [
          { id: 'exp-1', label: 'Car service fitting & show', amount: 1400, category: 'Travel' },
          { id: 'exp-2', label: 'Hotel Excelsior Gallia (3 notti)', amount: 2650, category: 'Accommodation' },
          { id: 'exp-3', label: 'Catering backstage', amount: 780, category: 'Catering' },
        ],
        recipients: ['casting@prada.com', 'show.production@prada.com'],
        packageIds: [],
        notes: 'Richiesta presenza puntuale 30 min prima del call time. Portare tacchi nude e biancheria seamless.',
        createdAt: '2026-12-18T10:00:00Z',
      },
      {
        id: 'proj-dior',
        client: 'Dior',
        title: 'Campagna Croisière',
        category: 'Campaign',
        department: 'Women',
        booker: 'Marco Bellini',
        commissionPct: 20,
        expenses: [
          { id: 'exp-4', label: 'Voli A/R Parigi', amount: 1180, category: 'Travel' },
          { id: 'exp-5', label: 'Transfer aeroportuali', amount: 340, category: 'Travel' },
        ],
        recipients: ['talent@dior.com', 'artbuying@dior.com'],
        packageIds: [],
        notes: 'Shooting in studio con luce naturale. Rights 12 mesi stampa + digital EU.',
        createdAt: '2026-12-19T14:30:00Z',
      },
      {
        id: 'proj-vogue',
        client: 'Vogue Italia',
        title: 'Editoriale Inverno',
        category: 'Editorial Shoot',
        department: 'Women',
        booker: 'Giulia Sartori',
        commissionPct: 20,
        expenses: [
          { id: 'exp-6', label: 'Styling kit & steamer', amount: 420, category: 'Styling' },
        ],
        recipients: ['casting@vogue.it'],
        packageIds: [],
        notes: 'Mood androgino e minimalista, cappotti oversize sartoriali.',
        createdAt: '2026-12-20T09:15:00Z',
      },
      {
        id: 'proj-maxmara',
        client: 'Max Mara',
        title: 'Showroom Press Days',
        category: 'Showroom',
        department: 'Women',
        booker: 'Elena Vitale',
        commissionPct: 20,
        expenses: [
          { id: 'exp-7', label: 'Pranzi team showroom', amount: 560, category: 'Catering' },
        ],
        recipients: ['showroom@maxmara.it', 'press@maxmara.it'],
        packageIds: [],
        notes: 'Presentazione collezione Resort a stampa e buyer internazionali.',
        createdAt: '2026-12-21T11:45:00Z',
      },
      {
        id: 'proj-ferragamo',
        client: 'Ferragamo',
        title: 'Paid Test & Lookbook',
        category: 'Paid Test',
        department: 'Men',
        booker: 'Tommaso Riva',
        commissionPct: 20,
        expenses: [],
        recipients: ['lookbook@ferragamo.com'],
        packageIds: [],
        notes: 'Sessione digital polaroid + test e-commerce collezione uomo e donna.',
        createdAt: '2026-12-22T08:00:00Z',
      },
    ],
    events: [
      // PRADA
      {
        id: 'evt-prada-cast',
        projectId: 'proj-prada',
        title: 'Casting Finale',
        type: 'casting',
        subtypeId: 'st-shows',
        startDate: '2026-12-22',
        endDate: '2026-12-22',
        startTime: '10:00',
        endTime: '13:00',
        location: 'Via Fogazzaro 36, Milano',
        notes: 'Casting director: Lucia Ferri. No make-up, capelli puliti.',
        stylingNotes: 'Total black aderente + tacchi 10cm.',
        assignments: [
          { modelId: 'seed-alessia-moretti', dayStatuses: { '2026-12-22': 'casting' } },
          { modelId: 'seed-sofia-lindqvist', dayStatuses: { '2026-12-22': 'casting' } },
          { modelId: 'seed-lena-kowalski', dayStatuses: { '2026-12-22': 'casting' } },
          { modelId: 'seed-adama-diallo', dayStatuses: { '2026-12-22': 'casting' } },
        ],
      },
      {
        id: 'evt-prada-job',
        projectId: 'proj-prada',
        title: 'Job Fitting & Show',
        type: 'job',
        subtypeId: 'st-shows',
        startDate: '2026-12-24',
        endDate: '2026-12-25',
        startTime: '08:30',
        endTime: '19:00',
        location: 'Fondazione Prada, Largo Isarco 2, Milano',
        notes: 'Check-in desk ingresso sud. Call time tassativo.',
        stylingNotes: 'Capelli naturali, unghie corte neutre.',
        assignments: [
          {
            modelId: 'seed-alessia-moretti',
            dayStatuses: { '2026-12-24': 'confirmed', '2026-12-25': 'confirmed' },
          },
          {
            modelId: 'seed-adama-diallo',
            dayStatuses: { '2026-12-24': 'confirmed', '2026-12-25': 'confirmed' },
          },
        ],
      },
      {
        id: 'evt-prada-opt',
        projectId: 'proj-prada',
        title: 'Opzione Backstage Video',
        type: 'option',
        subtypeId: 'st-shows',
        startDate: '2026-12-24',
        endDate: '2026-12-26',
        startTime: '09:30',
        endTime: '18:00',
        location: 'Fondazione Prada, Studio B',
        notes: 'Richiesta conferma entro le 17:00 del giorno precedente.',
        stylingNotes: 'Look backstage minimale.',
        assignments: [
          {
            modelId: 'seed-sofia-lindqvist',
            dayStatuses: { '2026-12-24': 'option-1', '2026-12-25': 'option-1', '2026-12-26': 'option-1' },
          },
          {
            modelId: 'seed-zoe-laurent',
            dayStatuses: { '2026-12-25': 'option-2', '2026-12-26': 'option-2' },
          },
        ],
      },
      // DIOR (deliberately overlaps Sofia Lindqvist & Alessia Moretti for AI Conflict Resolver!)
      {
        id: 'evt-dior-opt',
        projectId: 'proj-dior',
        title: 'Campagna Day 1–2',
        type: 'option',
        subtypeId: 'st-campaign',
        startDate: '2026-12-24',
        endDate: '2026-12-25',
        startTime: '09:00',
        endTime: '18:30',
        location: 'Studio 12, Via Tortona 27, Milano',
        notes: 'Cliente vorrebbe promuovere la 2ª opzione in conferma diretta.',
        stylingNotes: 'Pelle luminosa effetto dewy, palette avorio e cipria.',
        assignments: [
          {
            modelId: 'seed-sofia-lindqvist',
            dayStatuses: { '2026-12-24': 'option-2', '2026-12-25': 'option-2' },
          },
          {
            modelId: 'seed-alessia-moretti',
            dayStatuses: { '2026-12-25': 'option-2' },
          },
          {
            modelId: 'seed-camila-reyes',
            dayStatuses: { '2026-12-24': 'option-1', '2026-12-25': 'option-1' },
          },
        ],
      },
      {
        id: 'evt-dior-travel',
        projectId: 'proj-dior',
        title: 'Volo Milano → Parigi',
        type: 'travel',
        subtypeId: 'st-campaign',
        startDate: '2026-12-23',
        endDate: '2026-12-23',
        startTime: '16:15',
        endTime: '18:00',
        location: 'LIN → CDG (AF1131)',
        notes: 'PNR: DVR48K. Bagaglio a mano incluso.',
        stylingNotes: 'Viaggio comodo, portare book e passaporto.',
        assignments: [
          { modelId: 'seed-camila-reyes', dayStatuses: { '2026-12-23': 'travel' } },
        ],
      },
      {
        id: 'evt-dior-hotel',
        projectId: 'proj-dior',
        title: 'Hotel Le Meurice',
        type: 'accommodation',
        subtypeId: 'st-campaign',
        startDate: '2026-12-23',
        endDate: '2026-12-25',
        startTime: '14:00',
        endTime: '12:00',
        location: '228 Rue de Rivoli, Parigi',
        notes: 'Prenotazione camera singola colazione inclusa.',
        stylingNotes: '',
        assignments: [
          {
            modelId: 'seed-camila-reyes',
            dayStatuses: { '2026-12-23': 'accommodation', '2026-12-24': 'accommodation', '2026-12-25': 'accommodation' },
          },
        ],
      },
      // VOGUE ITALIA
      {
        id: 'evt-vogue-job',
        projectId: 'proj-vogue',
        title: 'Shooting Editoriale',
        type: 'job',
        subtypeId: 'st-editorial',
        startDate: '2026-12-23',
        endDate: '2026-12-24',
        startTime: '09:00',
        endTime: '17:30',
        location: 'Superstudio Più, Via Tortona 27, Milano',
        notes: 'Fotografo: Lorenzo Ferretti. Team hair/make-up interno.',
        stylingNotes: 'Sartoria maschile oversize, toni grafite e cammello.',
        assignments: [
          { modelId: 'seed-theo-marchand', dayStatuses: { '2026-12-23': 'confirmed', '2026-12-24': 'confirmed' } },
          { modelId: 'seed-yuki-tanaka', dayStatuses: { '2026-12-23': 'confirmed', '2026-12-24': 'confirmed' } },
        ],
      },
      {
        id: 'evt-vogue-ext',
        projectId: 'proj-vogue',
        title: 'Direct Job — Tokyo',
        type: 'external',
        subtypeId: 'st-editorial',
        startDate: '2026-12-28',
        endDate: '2026-12-29',
        startTime: '10:00',
        endTime: '18:00',
        location: 'Seed Tokyo Studio, Shibuya',
        notes: 'Gestito in collaborazione con agenzia madre Seed Tokyo.',
        stylingNotes: 'Minimal beauty editorial.',
        assignments: [
          { modelId: 'seed-yuki-tanaka', dayStatuses: { '2026-12-28': 'external', '2026-12-29': 'external' } },
        ],
      },
      // MAX MARA
      {
        id: 'evt-mm-opt',
        projectId: 'proj-maxmara',
        title: 'Showroom Fitting & Press',
        type: 'option',
        subtypeId: 'st-showroom',
        startDate: '2026-12-24',
        endDate: '2026-12-26',
        startTime: '09:30',
        endTime: '18:00',
        location: 'Corso Vittorio Emanuele 1, Milano',
        notes: 'Richieste taglie IT 38–40 per campionari.',
        stylingNotes: 'Décolleté nero classic, hair sleek.',
        assignments: [
          { modelId: 'seed-lena-kowalski', dayStatuses: { '2026-12-24': 'option-1', '2026-12-25': 'option-1', '2026-12-26': 'option-2' } },
          { modelId: 'seed-maja-novak', dayStatuses: { '2026-12-24': 'option-2', '2026-12-25': 'option-3', '2026-12-26': 'option-3' } },
          { modelId: 'seed-zoe-laurent', dayStatuses: { '2026-12-24': 'option-3', '2026-12-25': 'option-3' } },
        ],
      },
      {
        id: 'evt-mm-canceled',
        projectId: 'proj-maxmara',
        title: 'Preview Buyer (Annullata)',
        type: 'casting',
        subtypeId: 'st-showroom',
        startDate: '2026-12-23',
        endDate: '2026-12-23',
        startTime: '14:00',
        endTime: '16:00',
        location: 'Corso Vittorio Emanuele 1, Milano',
        notes: 'Rimandato per aggiornamento calendario buyer.',
        stylingNotes: '',
        canceled: true,
        assignments: [
          { modelId: 'seed-ines-fernandez', dayStatuses: { '2026-12-23': 'canceled' } },
        ],
      },
      // FERRAGAMO
      {
        id: 'evt-ferragamo-direct',
        projectId: 'proj-ferragamo',
        title: 'Direct Booking Lookbook',
        type: 'job',
        subtypeId: 'st-direct',
        startDate: '2026-12-26',
        endDate: '2026-12-27',
        startTime: '09:00',
        endTime: '17:00',
        location: 'Palazzo Spini Feroni, Firenze',
        notes: 'Conferma diretta senza casting.',
        stylingNotes: 'Calzature e pelle FW27, trucco leggero.',
        assignments: [
          { modelId: 'seed-nikolai-petrov', dayStatuses: { '2026-12-26': 'confirmed', '2026-12-27': 'confirmed' } },
          { modelId: 'seed-luca-bianchi', dayStatuses: { '2026-12-26': 'confirmed', '2026-12-27': 'confirmed' } },
        ],
      },
      {
        id: 'evt-ferragamo-opt',
        projectId: 'proj-ferragamo',
        title: 'Opzione E-Commerce',
        type: 'option',
        subtypeId: 'st-paid-test',
        startDate: '2026-12-26',
        endDate: '2026-12-26',
        startTime: '10:00',
        endTime: '16:00',
        location: 'Via Montenapoleone 3, Milano',
        notes: 'Scegliere 1 volto commerciale tra le opzioni 1ª/2ª.',
        stylingNotes: 'Casual luxury neutro.',
        assignments: [
          { modelId: 'seed-ines-fernandez', dayStatuses: { '2026-12-26': 'option-1' } },
          { modelId: 'seed-zoe-laurent', dayStatuses: { '2026-12-26': 'option-4' } },
        ],
      },
    ],
  };
}

export function createEmptyBookingState(): BookingState {
  return {
    subtypes: DEFAULT_SUBTYPES.map((s) => ({ ...s })),
    projects: [],
    events: [],
  };
}

export function loadBookingState(): BookingState {
  try {
    const raw = localStorage.getItem(BOOKING_STORAGE_KEY);
    if (!raw) {
      return isSeedDisabled()
        ? createEmptyBookingState()
        : reconcileAllProjectsWithDeadlines(createInitialBookingState());
    }
    const parsed = JSON.parse(raw) as BookingState;
    if (parsed && Array.isArray(parsed.projects) && Array.isArray(parsed.events) && Array.isArray(parsed.subtypes)) {
      const normalized: BookingState = {
        ...parsed,
        projects: parsed.projects.map((p) => {
          const { estimatedFee: _legacy, ...rest } = p as BookingProject & { estimatedFee?: number };
          void _legacy;
          return {
            ...rest,
            status: normalizeProjectStatus(rest.status),
            billingClient:
              typeof rest.billingClient === 'string'
                ? rest.billingClient.trim()
                : rest.client,
          };
        }),
      };
      return reconcileAllProjectsWithDeadlines(normalized);
    }
  } catch {
    // Fallback to initial seed or clean state
  }
  return isSeedDisabled()
    ? createEmptyBookingState()
    : reconcileAllProjectsWithDeadlines(createInitialBookingState());
}

export function saveBookingState(state: BookingState): void {
  try {
    localStorage.setItem(BOOKING_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

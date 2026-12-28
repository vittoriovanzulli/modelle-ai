import { SEED_MODELS } from './seedData';
import type { CuratedPackage } from './packageTypes';
import { isSeedDisabled } from './seedControl';

export const PACKAGES_STORAGE_KEY = 'maison_nova_packages_v2';

function photosFor(slug: string, limit = 3): string[] {
  const m = SEED_MODELS.find((r) => r.slug === slug);
  if (!m) return [];
  return m.photos.slice(0, limit);
}

export function createInitialPackages(): CuratedPackage[] {
  return [
    {
      id: 'pkg-prada-fw27',
      title: 'Prada — Casting Sfilata & Backstage FW27',
      client: 'Prada',
      projectId: 'proj-prada',
      status: 'active',
      expiresAt: '2027-01-12',
      booker: 'Giulia Sartori',
      emailSubject: 'MAISON NOVA — Selezione Talenti per Prada FW27',
      emailBody:
        'Gentile Lucia,\n\nin allegato trovi la nostra selezione editoriale curata per la sfilata e il backstage video Prada FW27. Tutte le modelle sono confermabili su Milano nelle date richieste; puoi segnare le tue preferenze direttamente dal link riservato.\n\nRestiamo a disposizione per opzioni immediate.',
      items: [
        {
          modelId: 'seed-alessia-moretti',
          role: 'MODELS',
          books: { portfolio: true, digitals: true, video: true },
          selectedPhotos: photosFor('alessia-moretti', 4),
          note: 'In town a Milano dal 22 Dicembre — confermabile subito.',
          aiMicroNote: 'Linea pulita e presenza runway coerente con l’estetica Prada.',
        },
        {
          modelId: 'seed-sofia-lindqvist',
          role: 'MODELS',
          books: { portfolio: true, digitals: true, video: true },
          selectedPhotos: photosFor('sofia-lindqvist', 3),
          note: 'Opzione 1ª su backstage, verificabile su entrambe le giornate.',
          aiMicroNote: 'Viso nordico luminoso ideale per primi piani e close-up backstage.',
        },
        {
          modelId: 'seed-adama-diallo',
          role: 'MODELS',
          books: { portfolio: true, digitals: true, video: false },
          selectedPhotos: photosFor('adama-diallo', 3),
          note: 'Disponibile per fitting pomeridiano.',
          aiMicroNote: 'Presenza scenica forte, ottima per uscita di chiusura black-tie.',
        },
        {
          modelId: 'seed-yuki-tanaka',
          role: 'NEW FACES',
          books: { portfolio: true, digitals: true, video: true },
          selectedPhotos: photosFor('yuki-tanaka', 3),
          note: 'Nuovo volto esclusivo — prima stagione Milano.',
          aiMicroNote: 'Profilo contemporaneo androgino ad alto impatto editoriale.',
        },
        {
          modelId: 'seed-maja-novak',
          role: 'NEW FACES',
          books: { portfolio: true, digitals: true, video: false },
          selectedPhotos: photosFor('maja-novak', 3),
          note: 'Available only on Sunday for callback.',
          aiMicroNote: '181 cm con postura da passerella pura e proporzioni sartoriali.',
        },
      ],
      recipients: [
        {
          id: 'rec-prada-1',
          name: 'Lucia Ferri',
          email: 'casting@prada.com',
          company: 'Prada',
          token: 'trk_prada_lf01',
          status: 'visited',
          lastVisitedAt: '2026-12-24T08:42:00Z',
          openCount: 5,
          modelViews: {
            'seed-alessia-moretti': { portfolioOpens: 4, digitalsOpens: 3, videoOpens: 2 },
            'seed-sofia-lindqvist': { portfolioOpens: 3, digitalsOpens: 2, videoOpens: 1 },
            'seed-adama-diallo': { portfolioOpens: 2, digitalsOpens: 1, videoOpens: 0 },
            'seed-yuki-tanaka': { portfolioOpens: 1, digitalsOpens: 1, videoOpens: 0 },
          },
        },
        {
          id: 'rec-prada-2',
          name: 'Marco De Luca',
          email: 'show.production@prada.com',
          company: 'Prada',
          token: 'trk_prada_md02',
          status: 'visited',
          lastVisitedAt: '2026-12-23T17:15:00Z',
          openCount: 2,
          modelViews: {
            'seed-alessia-moretti': { portfolioOpens: 2, digitalsOpens: 1, videoOpens: 1 },
            'seed-adama-diallo': { portfolioOpens: 2, digitalsOpens: 0, videoOpens: 0 },
          },
        },
        {
          id: 'rec-prada-3',
          name: 'Direzione Creativa',
          email: 'creative@prada.com',
          company: 'Prada',
          token: 'trk_prada_dc03',
          status: 'not_visited',
          lastVisitedAt: null,
          openCount: 0,
          modelViews: {},
        },
      ],
      feedbacks: [
        {
          recipientId: 'rec-prada-1',
          modelId: 'seed-alessia-moretti',
          state: 'request_option',
          comment: 'Perfetta per l’apertura fitting, blocchiamo 1ª opzione anche sul video.',
          updatedAt: '2026-12-24T08:44:00Z',
        },
        {
          recipientId: 'rec-prada-1',
          modelId: 'seed-sofia-lindqvist',
          state: 'shortlist',
          comment: 'Bellissimi digitals, la teniamo in cima per il casting finale.',
          updatedAt: '2026-12-24T08:45:00Z',
        },
        {
          recipientId: 'rec-prada-2',
          modelId: 'seed-adama-diallo',
          state: 'shortlist',
          comment: 'Ottima silhouette per il look finale.',
          updatedAt: '2026-12-23T17:20:00Z',
        },
      ],
      createdAt: '2026-12-21T10:00:00Z',
      updatedAt: '2026-12-24T08:45:00Z',
    },
    {
      id: 'pkg-dior-eyewear',
      title: 'Dior — Campagna Croisière Eyewear',
      client: 'Dior',
      projectId: 'proj-dior',
      status: 'sent',
      expiresAt: '2027-01-05',
      booker: 'Marco Bellini',
      emailSubject: 'MAISON NOVA × Dior — Proposta Volti Campagna Eyewear',
      emailBody:
        'Ciao Claire,\n\necco una selezione mirata per la campagna Croisière Eyewear. Abbiamo incluso sia volti editoriali classici sia profili influencer/commercial con forte presenza social.\n\nFammi sapere se vuoi bloccare un call back.',
      items: [
        {
          modelId: 'seed-camila-reyes',
          role: 'INFLUENCERS',
          books: { portfolio: true, digitals: true, video: true },
          selectedPhotos: photosFor('camila-reyes', 3),
          note: 'Forte engagement beauty & eyewear su Instagram.',
          aiMicroNote: 'Luce mediterranea e sorriso naturale perfetti per campagna outdoor.',
        },
        {
          modelId: 'seed-lena-kowalski',
          role: 'MODELS',
          books: { portfolio: true, digitals: true, video: false },
          selectedPhotos: photosFor('lena-kowalski', 3),
          note: 'In town a Milano fino a metà gennaio.',
          aiMicroNote: 'Lineamenti puliti ed eleganza slava adatti al segmento luxury eyewear.',
        },
        {
          modelId: 'seed-zoe-laurent',
          role: 'ACTRESS',
          books: { portfolio: true, digitals: true, video: true },
          selectedPhotos: photosFor('zoe-laurent', 3),
          note: 'Booking diretto, disponibile anche per spot video.',
          aiMicroNote: 'Volto espressivo e pelle di porcellana ideale per macro prodotto.',
        },
        {
          modelId: 'seed-ines-fernandez',
          role: 'INFLUENCERS',
          books: { portfolio: true, digitals: false, video: true },
          selectedPhotos: photosFor('ines-fernandez', 3),
          note: 'Rientra da New York il 28 Dicembre.',
          aiMicroNote: 'Energia calda e trasversale per digital campaign e social reels.',
        },
      ],
      recipients: [
        {
          id: 'rec-dior-1',
          name: 'Claire Beaumont',
          email: 'talent@dior.com',
          company: 'Dior',
          token: 'trk_dior_cb01',
          status: 'visited',
          lastVisitedAt: '2026-12-23T19:08:00Z',
          openCount: 3,
          modelViews: {
            'seed-camila-reyes': { portfolioOpens: 3, digitalsOpens: 2, videoOpens: 2 },
            'seed-zoe-laurent': { portfolioOpens: 2, digitalsOpens: 1, videoOpens: 1 },
          },
        },
        {
          id: 'rec-dior-2',
          name: 'Antoine Girard',
          email: 'artbuying@dior.com',
          company: 'Dior',
          token: 'trk_dior_ag02',
          status: 'not_visited',
          lastVisitedAt: null,
          openCount: 0,
          modelViews: {},
        },
      ],
      feedbacks: [
        {
          recipientId: 'rec-dior-1',
          modelId: 'seed-camila-reyes',
          state: 'shortlist',
          comment: 'Ci piace molto per la luce calda, verifichiamo i diritti digital.',
          updatedAt: '2026-12-23T19:12:00Z',
        },
      ],
      createdAt: '2026-12-20T15:30:00Z',
      updatedAt: '2026-12-23T19:12:00Z',
    },
    {
      id: 'pkg-vogue-winter',
      title: 'Vogue Italia — Winter Editorial Issue',
      client: 'Vogue Italia',
      projectId: 'proj-vogue',
      status: 'draft',
      expiresAt: '2027-01-20',
      booker: 'Giulia Sartori',
      emailSubject: 'Vogue Italia — Winter Editorial Casting Proposal',
      emailBody:
        'Ciao Chiara,\n\ncondividiamo una prima curatela editoriale con profili androgini e tagli puliti pensati per il numero invernale.',
      items: [
        {
          modelId: 'seed-theo-marchand',
          role: 'MODELS',
          books: { portfolio: true, digitals: true, video: true },
          selectedPhotos: photosFor('theo-marchand', 3),
          note: 'Booking diretto Maison Nova.',
          aiMicroNote: 'Taglio netto e forte carattere editoriale per sartoria oversize.',
        },
        {
          modelId: 'seed-yuki-tanaka',
          role: 'MODELS',
          books: { portfolio: true, digitals: true, video: true },
          selectedPhotos: photosFor('yuki-tanaka', 3),
          note: 'In town fino al 27 Dicembre prima della partenza per Tokyo.',
          aiMicroNote: 'Sguardo intenso e estetica contemporanea in linea con il brief.',
        },
        {
          modelId: 'seed-nikolai-petrov',
          role: 'ACTRESS',
          books: { portfolio: true, digitals: true, video: false },
          selectedPhotos: photosFor('nikolai-petrov', 2),
          note: 'Disponibile per fitting martedì.',
          aiMicroNote: 'Spalle strutturate perfette per cappotti doppiopetto.',
        },
      ],
      recipients: [
        {
          id: 'rec-vogue-1',
          name: 'Chiara Morelli',
          email: 'casting@vogue.it',
          company: 'Vogue Italia',
          token: 'trk_vogue_cm01',
          status: 'not_visited',
          lastVisitedAt: null,
          openCount: 0,
          modelViews: {},
        },
      ],
      feedbacks: [],
      createdAt: '2026-12-22T11:00:00Z',
      updatedAt: '2026-12-22T11:00:00Z',
    },
  ];
}

export function loadPackagesState(): CuratedPackage[] {
  try {
    const raw = localStorage.getItem(PACKAGES_STORAGE_KEY);
    if (!raw) return isSeedDisabled() ? [] : createInitialPackages();
    const parsed = JSON.parse(raw) as CuratedPackage[];
    if (Array.isArray(parsed)) return parsed;
  } catch {
    // Fallback to initial seed or clean state
  }
  return isSeedDisabled() ? [] : createInitialPackages();
}

export function savePackagesState(packages: CuratedPackage[]): void {
  try {
    localStorage.setItem(PACKAGES_STORAGE_KEY, JSON.stringify(packages));
  } catch {
    // Ignore storage quota errors
  }
}

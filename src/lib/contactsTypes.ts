import type { PaymentTerms } from './accountingTypes';
import type { ProductCategory } from './usageRightsTypes';
import { isSeedDisabled } from './seedControl';

export const CONTACTS_STORAGE_KEY = 'maison_nova_contacts_v1';

export type ContactRole =
  | 'Casting Director'
  | 'Art Director'
  | 'Producer'
  | 'Amministrazione'
  | 'PR / Brand Manager'
  | 'Altro';

export const ALL_CONTACT_ROLES: ContactRole[] = [
  'Casting Director',
  'Art Director',
  'Producer',
  'Amministrazione',
  'PR / Brand Manager',
  'Altro',
];

export interface ClientBrand {
  id: string;
  name: string;
  legalName?: string;
  clientType: string;
  vatNumber: string;
  sdiOrPec?: string;
  billingAddress: string;
  city?: string;
  country?: string;
  defaultPaymentTerms: PaymentTerms;
  currency?: 'EUR' | 'USD' | 'GBP';
  bankName?: string;
  iban?: string;
  email: string;
  phone: string;
  website?: string;
  notes?: string;
  createdAt: string;
}

export interface ContactPerson {
  id: string;
  clientId?: string;
  name: string;
  role: ContactRole;
  email: string;
  phone: string;
  whatsapp?: string;
  isPrimary?: boolean;
  notes?: string;
  createdAt: string;
}

export interface MotherAgency {
  id: string;
  name: string;
  city: string;
  country: string;
  contactName: string;
  email: string;
  phone: string;
  defaultSplitPct: number;
  notes?: string;
  createdAt: string;
}

export interface ContactsState {
  clients: ClientBrand[];
  contacts: ContactPerson[];
  motherAgencies: MotherAgency[];
}

export function createInitialContactsState(): ContactsState {
  const now = '2026-12-20T09:00:00.000Z';
  return {
    clients: [
      {
        id: 'cli-prada',
        name: 'Prada',
        clientType: 'Brand',
        vatNumber: 'IT10115350158',
        billingAddress: 'Via Antonio Fogazzaro 28, 20135 Milano MI',
        defaultPaymentTerms: 'NET 30',
        email: 'billing@prada.com',
        phone: '+39 02 550281',
        website: 'https://www.prada.com',
        notes: 'Cliente tier-1. Richiede fattura elettronica con codice progetto PO.',
        createdAt: now,
      },
      {
        id: 'cli-dior',
        name: 'Dior',
        clientType: 'Brand',
        vatNumber: 'FR12552016552',
        billingAddress: '30 Avenue Montaigne, 75008 Paris, France',
        defaultPaymentTerms: 'NET 30',
        email: 'ap@christiandior.com',
        phone: '+33 1 40 73 73 73',
        website: 'https://www.dior.com',
        notes: 'Cliente UE esente IVA (Reverse Charge).',
        createdAt: now,
      },
      {
        id: 'cli-apria',
        name: 'Apria Healthcare',
        clientType: 'Brand',
        vatNumber: 'IT09812340961',
        billingAddress: 'Corso Buenos Aires 54, 20124 Milano MI',
        defaultPaymentTerms: 'NET 60',
        email: 'fatture@apriahealthcare.it',
        phone: '+39 02 8812 4400',
        website: '',
        notes: 'Esclusiva attiva su campagne skincare/cosmetica.',
        createdAt: now,
      },
      {
        id: 'cli-gap',
        name: 'Gap Multimedia',
        clientType: 'Casa di produzione',
        vatNumber: 'IT07245610964',
        billingAddress: 'Via Tortona 37, 20144 Milano MI',
        defaultPaymentTerms: 'NET 30',
        email: 'admin@gapmultimedia.it',
        phone: '+39 02 4590 1122',
        notes: 'Alta frequenza di campagne Eyewear digital & OOH.',
        createdAt: now,
      },
    ],
    contacts: [
      {
        id: 'cnt-prada-1',
        clientId: 'cli-prada',
        name: 'Elena Ferretti',
        role: 'Casting Director',
        email: 'e.ferretti@prada.com',
        phone: '+39 02 55028 412',
        whatsapp: '+39 335 771 2201',
        notes: 'Preferisce ricevere Smart Packages con Polaroids incluse.',
        createdAt: now,
      },
      {
        id: 'cnt-dior-1',
        clientId: 'cli-dior',
        name: 'Marc Beaumont',
        role: 'Producer',
        email: 'm.beaumont@christiandior.com',
        phone: '+33 1 40 73 74 10',
        whatsapp: '+33 6 12 44 88 90',
        notes: 'Referente principale per call sheet Parigi e Milano.',
        createdAt: now,
      },
      {
        id: 'cnt-apria-1',
        clientId: 'cli-apria',
        name: 'Chiara Baldi',
        role: 'Art Director',
        email: 'chiara.baldi@apriahealthcare.it',
        phone: '+39 02 8812 4421',
        whatsapp: '+39 340 998 1120',
        notes: 'Molto attenta ai termini di esclusiva merceologica.',
        createdAt: now,
      },
      {
        id: 'cnt-gap-1',
        clientId: 'cli-gap',
        name: 'Luca Serra',
        role: 'Amministrazione',
        email: 'l.serra@gapmultimedia.it',
        phone: '+39 02 4590 1190',
        notes: 'Contattare per solleciti fatture e rinnovi diritti.',
        createdAt: now,
      },
    ],
    motherAgencies: [
      {
        id: 'ma-stockholm',
        name: 'Stockholm Elite Mgmt',
        city: 'Stockholm',
        country: 'Svezia',
        contactName: 'Astrid Lind',
        email: 'bookings@stockholmelite.se',
        phone: '+46 8 505 22 10',
        defaultSplitPct: 10,
        notes: 'Mother agency storica per talenti Nord Europe.',
        createdAt: now,
      },
      {
        id: 'ma-paris',
        name: 'Atelier Talent Paris',
        city: 'Paris',
        country: 'Francia',
        contactName: 'Julien Moreau',
        email: 'desk@ateliertalent.fr',
        phone: '+33 1 42 77 18 90',
        defaultSplitPct: 10,
        notes: 'Ottimo roster runway e beauty.',
        createdAt: now,
      },
      {
        id: 'ma-spain',
        name: 'Madrid Model Bureau',
        city: 'Madrid',
        country: 'Spagna',
        contactName: 'Carmen Ruiz',
        email: 'international@madridbureau.es',
        phone: '+34 91 555 43 21',
        defaultSplitPct: 10,
        notes: 'Disponibilità rapida su voli diretti Milano.',
        createdAt: now,
      },
    ],
  };
}

export function createEmptyContactsState(): ContactsState {
  return {
    clients: [],
    contacts: [],
    motherAgencies: [],
  };
}

export function loadContactsState(): ContactsState {
  try {
    const raw = localStorage.getItem(CONTACTS_STORAGE_KEY);
    if (!raw) return isSeedDisabled() ? createEmptyContactsState() : createInitialContactsState();
    const parsed = JSON.parse(raw) as Partial<ContactsState>;
    return {
      clients: Array.isArray(parsed.clients) ? parsed.clients : [],
      contacts: Array.isArray(parsed.contacts) ? parsed.contacts : [],
      motherAgencies: Array.isArray(parsed.motherAgencies) ? parsed.motherAgencies : [],
    };
  } catch {
    return isSeedDisabled() ? createEmptyContactsState() : createInitialContactsState();
  }
}

export function saveContactsState(state: ContactsState): void {
  try {
    localStorage.setItem(CONTACTS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

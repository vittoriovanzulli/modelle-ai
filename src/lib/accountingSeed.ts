import { isSeedDisabled } from './seedControl';
import {
  type AccountingState,
  type AccountingTransaction,
  type ExpensePaidBy,
  type Invoice,
  type TransactionCategory,
} from './accountingTypes';
import { getTodayIso } from './bookingTypes';
import { CLIENT_BILLING_DIRECTORY, computeTransactionAmounts, computeTransactionBreakdown, getInvoiceLineSection, isExpenseCategory } from './accountingTypes';

export const ACCOUNTING_STORAGE_KEY = 'maison_nova_accounting_v1';
export const ACCOUNTING_SCHEMA_VERSION = 2;
export const ACCOUNTING_TODAY = getTodayIso();

function makeTx(params: {
  id: string;
  projectId: string;
  client: string;
  modelId: string;
  booker: string;
  date: string;
  category: TransactionCategory;
  description: string;
  amount: number;
  commissionPct?: number;
  clientAgencyFeePct?: number;
  paidBy?: ExpensePaidBy;
  billable: boolean;
  invoiced: boolean;
  invoiceId?: string;
  clientPaid: boolean;
  modelPaid: boolean;
  modelPaymentId?: string;
  notes?: string;
  receiptName?: string;
}): AccountingTransaction {
  const isExp = isExpenseCategory(params.category);
  const clientFeePct =
    params.clientAgencyFeePct ?? (isExp || params.category === 'agency_fee' ? 0 : 20);
  const paidBy: ExpensePaidBy = params.paidBy ?? 'agency';
  const calc = computeTransactionAmounts(
    params.amount,
    params.category,
    params.commissionPct ?? 20,
    clientFeePct,
    params.billable,
    paidBy,
  );
  return {
    id: params.id,
    projectId: params.projectId,
    client: params.client,
    modelId: params.modelId,
    booker: params.booker,
    date: params.date,
    category: params.category,
    description: params.description,
    amount: params.amount,
    ...calc,
    billable: params.billable,
    invoiced: params.invoiced,
    invoiceId: params.invoiceId,
    clientPaid: params.clientPaid,
    modelPaid: params.modelPaid,
    modelPaymentId: params.modelPaymentId,
    notes: params.notes,
    receiptName: params.receiptName,
    createdAt: `${params.date}T10:00:00Z`,
  };
}

export function createInitialAccountingState(): AccountingState {
  const transactions: AccountingTransaction[] = [
    // PRADA (proj-prada) — Partially invoiced & paid + new billable/non-billable entries
    makeTx({
      id: 'tx-prada-1',
      projectId: 'proj-prada',
      client: 'Prada',
      modelId: 'seed-alessia-moretti',
      booker: 'Giulia Sartori',
      date: '2026-11-18',
      category: 'work_day',
      description: 'Show & Fitting FW27 — Pre-collection Day',
      amount: 4500,
      commissionPct: 20,
      clientAgencyFeePct: 20,
      billable: true,
      invoiced: true,
      invoiceId: 'inv-2026-041',
      clientPaid: true,
      modelPaid: true,
      modelPaymentId: 'mp-2026-011',
      notes: 'Call sheet firmato da Lucia Ferri.',
    }),
    makeTx({
      id: 'tx-prada-3',
      projectId: 'proj-prada',
      client: 'Prada',
      modelId: 'seed-alessia-moretti',
      booker: 'Giulia Sartori',
      date: '2026-11-18',
      category: 'Travel',
      description: 'Car service NCC fitting & backstage',
      amount: 240,
      paidBy: 'model',
      billable: true,
      invoiced: true,
      invoiceId: 'inv-2026-041',
      clientPaid: true,
      modelPaid: true,
      modelPaymentId: 'mp-2026-011',
      receiptName: 'ncc-prada-nov.pdf',
    }),
    makeTx({
      id: 'tx-prada-4',
      projectId: 'proj-prada',
      client: 'Prada',
      modelId: 'seed-adama-diallo',
      booker: 'Giulia Sartori',
      date: '2026-12-24',
      category: 'work_day',
      description: 'Job Fitting & Show — Fondazione Prada',
      amount: 5200,
      commissionPct: 20,
      clientAgencyFeePct: 20,
      billable: true,
      invoiced: false,
      clientPaid: false,
      modelPaid: false,
      notes: 'Pronto da fatturare post sfilata.',
    }),
    makeTx({
      id: 'tx-prada-5',
      projectId: 'proj-prada',
      client: 'Prada',
      modelId: 'seed-alessia-moretti',
      booker: 'Giulia Sartori',
      date: '2026-12-24',
      category: 'Others',
      description: 'Preparazione capelli & skin prep extra backstage',
      amount: 320,
      paidBy: 'agency',
      billable: false,
      invoiced: false,
      clientPaid: false,
      modelPaid: false,
      notes: 'In attesa di conferma billable con produzione.',
    }),
    makeTx({
      id: 'tx-prada-6',
      projectId: 'proj-prada',
      client: 'Prada',
      modelId: 'seed-adama-diallo',
      booker: 'Giulia Sartori',
      date: '2026-12-24',
      category: 'Lunch',
      description: 'Lunch team produzione & talenti',
      amount: 85,
      paidBy: 'agency',
      billable: false,
      invoiced: false,
      clientPaid: false,
      modelPaid: false,
    }),

    // DIOR (proj-dior) — Linked to overdue issued invoice inv-2026-038 (> 15gg scaduta!)
    makeTx({
      id: 'tx-dior-1',
      projectId: 'proj-dior',
      client: 'Dior',
      modelId: 'seed-camila-reyes',
      booker: 'Marco Bellini',
      date: '2026-11-05',
      category: 'work_day',
      description: 'Campagna Croisière — Day 1 & Day 2 Paris',
      amount: 8400,
      commissionPct: 20,
      clientAgencyFeePct: 20,
      billable: true,
      invoiced: true,
      invoiceId: 'inv-2026-038',
      clientPaid: false,
      modelPaid: false,
      notes: 'Rights 12 mesi stampa + digital EU. Agency Fee cliente 20% (€1.680) integrata.',
    }),
    makeTx({
      id: 'tx-dior-3',
      projectId: 'proj-dior',
      client: 'Dior',
      modelId: 'seed-camila-reyes',
      booker: 'Marco Bellini',
      date: '2026-11-05',
      category: 'Travel',
      description: 'Volo A/R Air France LIN–CDG + Transfer',
      amount: 720,
      paidBy: 'agency',
      billable: true,
      invoiced: true,
      invoiceId: 'inv-2026-038',
      clientPaid: false,
      modelPaid: false,
      receiptName: 'af1131-dior.pdf',
    }),
    makeTx({
      id: 'tx-dior-4',
      projectId: 'proj-dior',
      client: 'Dior',
      modelId: 'seed-sofia-lindqvist',
      booker: 'Marco Bellini',
      date: '2026-12-23',
      category: 'Others',
      description: 'Touch-up make-up dewy studio Parigi',
      amount: 450,
      paidBy: 'agency',
      billable: true,
      invoiced: false,
      clientPaid: false,
      modelPaid: false,
    }),

    // VOGUE ITALIA (proj-vogue) — Ready to bill
    makeTx({
      id: 'tx-vogue-1',
      projectId: 'proj-vogue',
      client: 'Vogue Italia',
      modelId: 'seed-theo-marchand',
      booker: 'Giulia Sartori',
      date: '2026-12-23',
      category: 'work_day',
      description: 'Shooting Editoriale Inverno — Day 1',
      amount: 3200,
      commissionPct: 20,
      clientAgencyFeePct: 20,
      billable: true,
      invoiced: false,
      clientPaid: false,
      modelPaid: false,
    }),
    makeTx({
      id: 'tx-vogue-2',
      projectId: 'proj-vogue',
      client: 'Vogue Italia',
      modelId: 'seed-yuki-tanaka',
      booker: 'Giulia Sartori',
      date: '2026-12-24',
      category: 'work_day',
      description: 'Shooting Editoriale Inverno — Day 2',
      amount: 3600,
      commissionPct: 20,
      clientAgencyFeePct: 20,
      billable: true,
      invoiced: false,
      clientPaid: false,
      modelPaid: false,
    }),
    makeTx({
      id: 'tx-vogue-3',
      projectId: 'proj-vogue',
      client: 'Vogue Italia',
      modelId: 'seed-yuki-tanaka',
      booker: 'Giulia Sartori',
      date: '2026-12-24',
      category: 'Lunch',
      description: 'Catering studio Superstudio Più',
      amount: 110,
      paidBy: 'agency',
      billable: false,
      invoiced: false,
      clientPaid: false,
      modelPaid: false,
    }),

    // MAX MARA (proj-maxmara) — Client paid (available balance for Lena: €2.320 + €64 = €2.384!)
    makeTx({
      id: 'tx-mm-1',
      projectId: 'proj-maxmara',
      client: 'Max Mara',
      modelId: 'seed-lena-kowalski',
      booker: 'Elena Vitale',
      date: '2026-12-10',
      category: 'work_day',
      description: 'Showroom Press Days — Fitting & Preview',
      amount: 2900,
      commissionPct: 20,
      clientAgencyFeePct: 20,
      billable: true,
      invoiced: true,
      invoiceId: 'inv-2026-040',
      clientPaid: true,
      modelPaid: false,
      notes: 'Cliente ha saldato; pronto per bonifico alla modella.',
    }),
    makeTx({
      id: 'tx-mm-2',
      projectId: 'proj-maxmara',
      client: 'Max Mara',
      modelId: 'seed-lena-kowalski',
      booker: 'Elena Vitale',
      date: '2026-12-10',
      category: 'Taxi',
      description: 'Taxi transfer stazione centrale – showroom',
      amount: 64,
      paidBy: 'model',
      billable: true,
      invoiced: false,
      clientPaid: true,
      modelPaid: false,
      receiptName: 'taxi-milano-1210.jpg',
    }),

    // FERRAGAMO (proj-ferragamo) — Billable upcoming
    makeTx({
      id: 'tx-ferr-1',
      projectId: 'proj-ferragamo',
      client: 'Ferragamo',
      modelId: 'seed-nikolai-petrov',
      booker: 'Tommaso Riva',
      date: '2026-12-22',
      category: 'work_day',
      description: 'Direct Booking Lookbook — Firenze',
      amount: 2600,
      commissionPct: 20,
      clientAgencyFeePct: 20,
      billable: true,
      invoiced: false,
      clientPaid: false,
      modelPaid: false,
    }),
    makeTx({
      id: 'tx-ferr-2',
      projectId: 'proj-ferragamo',
      client: 'Ferragamo',
      modelId: 'seed-luca-bianchi',
      booker: 'Tommaso Riva',
      date: '2026-12-22',
      category: 'work_day',
      description: 'Direct Booking Lookbook — Firenze',
      amount: 2400,
      commissionPct: 20,
      clientAgencyFeePct: 20,
      billable: true,
      invoiced: false,
      clientPaid: false,
      modelPaid: false,
    }),
  ];

  // 3 seeded invoices with exact 4-pillar balance: 2 Paid (Prada, Max Mara), 1 Issued Overdue (Dior)
  const invoices: Invoice[] = [
    {
      id: 'inv-2026-041',
      invoiceNumber: 'MN-2026-041',
      issueDate: '2026-11-20',
      dueDate: '2026-12-20',
      client: 'Prada',
      clientVat: CLIENT_BILLING_DIRECTORY.Prada.vat,
      clientAddress: CLIENT_BILLING_DIRECTORY.Prada.address,
      projectIds: ['proj-prada'],
      transactionIds: ['tx-prada-1', 'tx-prada-3'],
      currency: 'EUR',
      paymentTerms: 'NET 30',
      bankAccountId: 'bank-intesa',
      groupAgencyFees: false,
      status: 'paid',
      paidDate: '2026-12-12',
      lines: [
        {
          id: 'il-1',
          description: 'Alessia Moretti — Show & Fitting FW27 (Pre-collection Day)',
          modelId: 'seed-alessia-moretti',
          category: 'work_day',
          amount: 4500,
          section: 'honorarium',
        },
        {
          id: 'il-2',
          description: 'Agency Service Fee 20% — Alessia Moretti (Show & Fitting FW27)',
          modelId: 'seed-alessia-moretti',
          category: 'agency_fee',
          amount: 900,
          isAgencyFee: true,
          section: 'agency_fee',
        },
        {
          id: 'il-3',
          description: 'Car service NCC fitting & backstage (anticipo modella)',
          modelId: 'seed-alessia-moretti',
          category: 'Travel',
          amount: 240,
          section: 'expense',
        },
      ],
      subtotal: 5640,
      vatPct: 22,
      vatAmount: 1240.8,
      total: 6880.8,
      notes: 'Saldo ricevuto via bonifico SEPA.',
    },
    {
      id: 'inv-2026-040',
      invoiceNumber: 'MN-2026-040',
      issueDate: '2026-12-10',
      dueDate: '2027-01-09',
      client: 'Max Mara',
      clientVat: CLIENT_BILLING_DIRECTORY['Max Mara'].vat,
      clientAddress: CLIENT_BILLING_DIRECTORY['Max Mara'].address,
      projectIds: ['proj-maxmara'],
      transactionIds: ['tx-mm-1'],
      currency: 'EUR',
      paymentTerms: 'NET 30',
      bankAccountId: 'bank-intesa',
      groupAgencyFees: false,
      status: 'paid',
      paidDate: '2026-12-18',
      lines: [
        {
          id: 'il-mm-1',
          description: 'Lena Kowalski — Showroom Press Days (Fitting & Preview)',
          modelId: 'seed-lena-kowalski',
          category: 'work_day',
          amount: 2900,
          section: 'honorarium',
        },
        {
          id: 'il-mm-2',
          description: 'Agency Service Fee 20% — Lena Kowalski (Showroom Press Days)',
          modelId: 'seed-lena-kowalski',
          category: 'agency_fee',
          amount: 580,
          isAgencyFee: true,
          section: 'agency_fee',
        },
      ],
      subtotal: 3480,
      vatPct: 22,
      vatAmount: 765.6,
      total: 4245.6,
      notes: 'Saldo ricevuto via bonifico SEPA; taxi in fattura separata.',
    },
    {
      id: 'inv-2026-038',
      invoiceNumber: 'MN-2026-038',
      issueDate: '2026-11-05',
      dueDate: '2026-12-05', // 19 days overdue relative to 2026-12-24
      client: 'Dior',
      clientVat: CLIENT_BILLING_DIRECTORY.Dior.vat,
      clientAddress: CLIENT_BILLING_DIRECTORY.Dior.address,
      projectIds: ['proj-dior'],
      transactionIds: ['tx-dior-1', 'tx-dior-3'],
      currency: 'EUR',
      paymentTerms: 'NET 30',
      bankAccountId: 'bank-intesa',
      groupAgencyFees: true,
      status: 'issued',
      lines: [
        {
          id: 'il-4',
          description: 'Camila Reyes — Campagna Croisière (Day 1 & Day 2 Paris)',
          modelId: 'seed-camila-reyes',
          category: 'work_day',
          amount: 8400,
          section: 'honorarium',
        },
        {
          id: 'il-5',
          description: 'Agency Service Fees (raggruppate 20%)',
          category: 'grouped_agency_fee',
          amount: 1680,
          isAgencyFee: true,
          section: 'agency_fee',
        },
        {
          id: 'il-6',
          description: 'Volo A/R Air France LIN–CDG + Transfer',
          modelId: 'seed-camila-reyes',
          category: 'Travel',
          amount: 720,
          section: 'expense',
        },
      ],
      subtotal: 10800,
      vatPct: 0, // Reverse charge UE
      vatAmount: 0,
      total: 10800,
      notes: 'Operazione non soggetta ad IVA — Reverse Charge Art. 7-ter DPR 633/72.',
    },
  ];

  return {
    schemaVersion: ACCOUNTING_SCHEMA_VERSION,
    transactions,
    invoices,
    modelPayments: [
      {
        id: 'mp-2026-011',
        modelId: 'seed-alessia-moretti',
        date: '2026-12-16',
        amount: 3840, // 3600 net work day + 240 travel reimbursement
        method: 'SEPA',
        reference: 'SEPA-MN-2026-011',
        transactionIds: ['tx-prada-1', 'tx-prada-3'],
        notes: 'Saldo competenze Prada FW27 Pre-collection.',
      },
    ],
    bankAccounts: [
      {
        id: 'bank-intesa',
        label: 'Intesa Sanpaolo — Conto Principale EUR',
        bankName: 'Intesa Sanpaolo S.p.A.',
        iban: 'IT60 X030 6909 6061 0000 0123 456',
        bic: 'BCITITMM',
      },
      {
        id: 'bank-fineco',
        label: 'Fineco — Multi-Currency (EUR / USD / GBP)',
        bankName: 'FinecoBank S.p.A.',
        iban: 'IT12 Y030 1503 2000 0000 3498 712',
        bic: 'FEBIITM2',
      },
    ],
  };
}

function migrateAccountingState(parsed: AccountingState): AccountingState {
  const seed = createInitialAccountingState();
  const hasDiorWork = parsed.transactions.some((t) => t.id === 'tx-dior-1');

  // Remove legacy duplicate standalone Dior agency_fee row when tx-dior-1 already carries clientAgencyFeePct
  const cleanedTxs: AccountingTransaction[] = parsed.transactions
    .filter((tx) => !(hasDiorWork && tx.id === 'tx-dior-2' && tx.category === 'agency_fee'))
    .map((tx) => {
      const isExp = isExpenseCategory(tx.category);
      let paidBy: ExpensePaidBy | undefined = tx.paidBy;
      if (isExp && !paidBy) {
        if (tx.id === 'tx-prada-3' || tx.id === 'tx-mm-2') paidBy = 'model';
        else paidBy = 'agency';
      }
      const clientAgencyFeePct =
        typeof tx.clientAgencyFeePct === 'number'
          ? tx.clientAgencyFeePct
          : isExp || tx.category === 'agency_fee'
            ? 0
            : 20;
      const breakdown = computeTransactionBreakdown({
        amount: tx.amount,
        category: tx.category,
        modelCommissionPct: tx.agencyCommissionPct,
        clientAgencyFeePct,
        billable: tx.billable,
        paidBy,
        expensePaidBy: tx.expensePaidBy,
        expenseChargedTo: tx.expenseChargedTo,
      });
      const invoiceId =
        tx.id === 'tx-mm-1' && tx.invoiceId === 'inv-2026-041' ? 'inv-2026-040' : tx.invoiceId;
      return {
        ...tx,
        ...breakdown,
        invoiceId,
      };
    });

  const migratedInvoices: Invoice[] = parsed.invoices.map((inv) => {
    const transactionIds = inv.transactionIds.filter((id) => {
      if (inv.id === 'inv-2026-041' && id === 'tx-prada-2') return false;
      if (inv.id === 'inv-2026-038' && id === 'tx-dior-2' && hasDiorWork) return false;
      return true;
    });
    return {
      ...inv,
      transactionIds,
      lines: inv.lines.map((line) => ({
        ...line,
        section: line.section ?? getInvoiceLineSection(line),
      })),
    };
  });

  // Ensure Max Mara's paid invoice exists if tx-mm-1 was reassigned from inv-2026-041
  const needsMmInvoice =
    cleanedTxs.some((t) => t.id === 'tx-mm-1' && t.invoiceId === 'inv-2026-040') &&
    !migratedInvoices.some((i) => i.id === 'inv-2026-040');
  if (needsMmInvoice) {
    const seedMmInv = seed.invoices.find((i) => i.id === 'inv-2026-040');
    if (seedMmInv) migratedInvoices.push(seedMmInv);
  }

  return {
    ...parsed,
    schemaVersion: ACCOUNTING_SCHEMA_VERSION,
    transactions: cleanedTxs,
    invoices: migratedInvoices,
  };
}

export function createEmptyAccountingState(): AccountingState {
  return {
    schemaVersion: ACCOUNTING_SCHEMA_VERSION,
    transactions: [],
    invoices: [],
    modelPayments: [],
    bankAccounts: [],
  };
}

export function loadAccountingState(): AccountingState {
  try {
    const raw = localStorage.getItem(ACCOUNTING_STORAGE_KEY);
    if (!raw) return isSeedDisabled() ? createEmptyAccountingState() : createInitialAccountingState();
    const parsed = JSON.parse(raw) as AccountingState;
    if (
      parsed &&
      Array.isArray(parsed.transactions) &&
      Array.isArray(parsed.invoices) &&
      Array.isArray(parsed.modelPayments) &&
      Array.isArray(parsed.bankAccounts)
    ) {
      if ((parsed.schemaVersion ?? 1) >= ACCOUNTING_SCHEMA_VERSION) {
        return parsed;
      }
      const migrated = migrateAccountingState(parsed);
      saveAccountingState(migrated);
      return migrated;
    }
  } catch {
    // Fallback to initial seed or clean state
  }
  return isSeedDisabled() ? createEmptyAccountingState() : createInitialAccountingState();
}

export function saveAccountingState(state: AccountingState): void {
  try {
    localStorage.setItem(
      ACCOUNTING_STORAGE_KEY,
      JSON.stringify({ ...state, schemaVersion: ACCOUNTING_SCHEMA_VERSION }),
    );
  } catch {
    // Ignore storage quota errors
  }
}

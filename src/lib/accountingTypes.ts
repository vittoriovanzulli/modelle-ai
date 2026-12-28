export type Currency = 'EUR' | 'USD' | 'GBP';
export type PaymentTerms = string;
export const DEFAULT_PAYMENT_TERMS_OPTIONS: string[] = [
  'Rimessa Diretta / Immediate',
  'NET 15',
  'NET 30',
  'NET 60',
  '50% Anticipo + 50% Consegna',
];
export type AccountingTab = 'billing' | 'invoices' | 'statements' | 'reports';

export type TransactionCategory =
  | 'work_day'
  | 'work_day_usages'
  | 'agency_fee'
  | 'buyout'
  | 'Travel'
  | 'Taxi'
  | 'Manicure'
  | 'Lunch'
  | 'Hotel'
  | 'Others'
  | 'travel'
  | 'hair_makeup'
  | 'lunch'
  | 'expense'
  | (string & {});

export const TRANSACTION_CATEGORY_LABELS: Record<string, string> = {
  work_day: 'Work Day',
  work_day_usages: 'Work Day + Usages',
  agency_fee: 'Agency Fee %',
  buyout: 'Usage / Buyout',
  Travel: 'Travel',
  Taxi: 'Taxi',
  Manicure: 'Manicure',
  Lunch: 'Lunch',
  Hotel: 'Hotel',
  Others: 'Others',
  // Legacy keys kept readable for existing saved transactions
  travel: 'Travel',
  taxi: 'Taxi',
  manicure: 'Manicure',
  lunch: 'Lunch',
  hotel: 'Hotel',
  others: 'Others',
  hair_makeup: 'Others (Hair & Make up)',
  expense: 'Others',
};

const DEFAULT_EXPENSE_BADGE = 'bg-sky-50 text-sky-800 border-sky-200';

export const TRANSACTION_CATEGORY_BADGES: Record<string, string> = {
  work_day: 'bg-[#111111] text-white border-[#111111]',
  work_day_usages: 'bg-indigo-50 text-indigo-800 border-indigo-200 uppercase tracking-wide',
  agency_fee: 'bg-neutral-100 text-neutral-800 border-neutral-300',
  buyout: 'bg-violet-50 text-violet-800 border-violet-200',
  Travel: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Taxi: 'bg-teal-50 text-teal-800 border-teal-200',
  Manicure: 'bg-pink-50 text-pink-700 border-pink-200',
  Lunch: 'bg-amber-50 text-amber-800 border-amber-200',
  Hotel: 'bg-blue-50 text-blue-800 border-blue-200',
  Others: 'bg-neutral-100 text-neutral-700 border-neutral-200',
  // Legacy keys
  travel: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  taxi: 'bg-teal-50 text-teal-800 border-teal-200',
  manicure: 'bg-pink-50 text-pink-700 border-pink-200',
  lunch: 'bg-amber-50 text-amber-800 border-amber-200',
  hotel: 'bg-blue-50 text-blue-800 border-blue-200',
  others: 'bg-neutral-100 text-neutral-700 border-neutral-200',
  hair_makeup: 'bg-pink-50 text-pink-700 border-pink-200',
  expense: DEFAULT_EXPENSE_BADGE,
};

export function getTransactionCategoryLabel(category: string): string {
  return TRANSACTION_CATEGORY_LABELS[category] ?? TRANSACTION_CATEGORY_LABELS[category.toLowerCase()] ?? category;
}

export function getTransactionCategoryBadge(category: string): string {
  return TRANSACTION_CATEGORY_BADGES[category] ?? TRANSACTION_CATEGORY_BADGES[category.toLowerCase()] ?? DEFAULT_EXPENSE_BADGE;
}

export type ExpensePaidBy = 'agency' | 'model' | 'client';

export const EXPENSE_PAID_BY_LABELS: Record<ExpensePaidBy, string> = {
  agency: 'Agenzia',
  model: 'Modella',
  client: 'Cliente diretto',
};

export const EXPENSE_PAID_BY_BADGES: Record<ExpensePaidBy, string> = {
  agency: 'bg-neutral-100 text-neutral-700 border-neutral-200',
  model: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  client: 'bg-sky-50 text-sky-700 border-sky-200',
};

export const EXPENSE_CATEGORIES: string[] = [
  'Travel',
  'Taxi',
  'Manicure',
  'Lunch',
  'Hotel',
  'Others',
];

export const WORK_CATEGORIES: TransactionCategory[] = ['work_day', 'work_day_usages', 'buyout'];

export function isExpenseCategory(category: TransactionCategory): boolean {
  return !WORK_CATEGORIES.includes(category) && category !== 'agency_fee';
}

export const CURRENCY_SYMBOLS: Record<Currency, string> = {
  EUR: '€',
  USD: '$',
  GBP: '£',
};

// Conversion multipliers from EUR base
export const CURRENCY_RATES: Record<Currency, number> = {
  EUR: 1,
  USD: 1.08,
  GBP: 0.85,
};

export interface AccountingTransaction {
  id: string;
  projectId: string;
  client: string;
  modelId: string;
  booker: string;
  date: string; // YYYY-MM-DD
  category: TransactionCategory;
  description: string;
  amount: number; // Base EUR gross amount (Work Gross Fee for Tipo A; Expense cost for Tipo B)
  // Pillar math: Model side
  agencyCommissionPct: number; // Trattenuta agenzia sulla modella (%)
  agencyCommissionAmount: number; // Trattenuta agenzia sulla modella (€)
  netModelAmount: number; // Netto modella (€): Gross - Trattenuta (Tipo A) OR Expense if paidBy==='model' (Tipo B)
  // Pillar math: Client & Agency side
  clientAgencyFeePct?: number; // Agency Fee % addebitata al cliente sopra il lordo (Tipo A)
  clientAgencyFeeAmount?: number; // Agency Fee € addebitata al cliente (Tipo A)
  clientBilledAmount?: number; // Totale fatturabile al cliente per questa voce
  agencyNetProfit?: number; // Guadagno reale agenzia = clientAgencyFeeAmount + agencyCommissionAmount (0 per spese!)
  paidBy?: ExpensePaidBy; // Chi ha sostenuto/anticipato la spesa (solo Tipo B)
  billable: boolean;
  invoiced: boolean;
  invoiceId?: string;
  clientPaid: boolean;
  modelPaid: boolean;
  modelPaymentId?: string;
  notes?: string;
  usageDetails?: string;
  receiptName?: string;
  createdAt: string;
}

export type InvoiceLineSection = 'honorarium' | 'agency_fee' | 'expense';

export interface InvoiceLine {
  id: string;
  description: string;
  modelId?: string;
  category: TransactionCategory | 'grouped_agency_fee';
  amount: number; // in invoice currency
  isAgencyFee?: boolean;
  section?: InvoiceLineSection;
}

export type InvoiceStatus = 'draft' | 'issued' | 'paid';

export interface Invoice {
  id: string;
  invoiceNumber: string;
  issueDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  client: string;
  /** Brand / Referente del progetto di riferimento quando diverso dal soggetto fiscale */
  brandClient?: string;
  clientVat: string;
  clientAddress: string;
  projectIds: string[];
  transactionIds: string[];
  currency: Currency;
  paymentTerms: PaymentTerms;
  bankAccountId: string;
  groupAgencyFees: boolean;
  status: InvoiceStatus;
  paidDate?: string;
  lines: InvoiceLine[];
  subtotal: number;
  vatPct: number;
  vatAmount: number;
  total: number;
  notes?: string;
}

export interface ModelPayment {
  id: string;
  modelId: string;
  date: string;
  amount: number;
  method: 'SEPA' | 'Bank Transfer' | 'Wire';
  reference: string;
  transactionIds: string[];
  notes?: string;
}

export interface BankAccount {
  id: string;
  label: string;
  bankName: string;
  iban: string;
  bic: string;
}

export interface ClientBillingProfile {
  client: string;
  vat: string;
  address: string;
  adminEmail: string;
}

export const CLIENT_BILLING_DIRECTORY: Record<string, ClientBillingProfile> = {
  Prada: {
    client: 'Prada',
    vat: 'IT 10115350158',
    address: 'Via Antonio Fogazzaro 28, 20135 Milano MI',
    adminEmail: 'ap@prada.com',
  },
  Dior: {
    client: 'Dior',
    vat: 'FR 41 612 035 832',
    address: '30 Avenue Montaigne, 75008 Paris',
    adminEmail: 'finance@dior.com',
  },
  'Vogue Italia': {
    client: 'Vogue Italia',
    vat: 'IT 00834980153',
    address: 'Piazzale Cadorna 5, 20123 Milano MI',
    adminEmail: 'accounting@condenast.it',
  },
  'Max Mara': {
    client: 'Max Mara',
    vat: 'IT 01397620350',
    address: 'Via Giulia Maramotti 4, 42124 Reggio Emilia RE',
    adminEmail: 'amministrazione@maxmara.it',
  },
  Ferragamo: {
    client: 'Ferragamo',
    vat: 'IT 02175200480',
    address: 'Via Tornabuoni 2, 50123 Firenze FI',
    adminEmail: 'invoices@ferragamo.com',
  },
};

export interface AccountingState {
  schemaVersion?: number;
  transactions: AccountingTransaction[];
  invoices: Invoice[];
  modelPayments: ModelPayment[];
  bankAccounts: BankAccount[];
}

export interface TransactionBreakdown {
  agencyCommissionPct: number;
  agencyCommissionAmount: number;
  netModelAmount: number;
  clientAgencyFeePct: number;
  clientAgencyFeeAmount: number;
  clientBilledAmount: number;
  agencyNetProfit: number;
  paidBy?: ExpensePaidBy;
}

export function computeTransactionBreakdown(params: {
  amount: number;
  category: TransactionCategory;
  modelCommissionPct?: number;
  clientAgencyFeePct?: number;
  billable?: boolean;
  paidBy?: ExpensePaidBy;
}): TransactionBreakdown {
  const safeAmount = round2(Math.max(0, Number(params.amount) || 0));
  const billable = params.billable ?? true;

  // Legacy standalone agency fee line (e.g. from v1 records)
  if (params.category === 'agency_fee') {
    return {
      agencyCommissionPct: 0,
      agencyCommissionAmount: 0,
      netModelAmount: 0,
      clientAgencyFeePct: 100,
      clientAgencyFeeAmount: safeAmount,
      clientBilledAmount: billable ? safeAmount : 0,
      agencyNetProfit: safeAmount,
    };
  }

  // Tipo B — Pass-through expense (never counts as agency profit)
  if (isExpenseCategory(params.category)) {
    const paidBy: ExpensePaidBy = params.paidBy ?? 'agency';
    return {
      agencyCommissionPct: 0,
      agencyCommissionAmount: 0,
      netModelAmount: paidBy === 'model' ? safeAmount : 0,
      clientAgencyFeePct: 0,
      clientAgencyFeeAmount: 0,
      clientBilledAmount: billable ? safeAmount : 0,
      agencyNetProfit: 0,
      paidBy,
    };
  }

  // Tipo A — Work Day / Usage Buyout
  const modelPct = Math.max(0, Math.min(100, Number(params.modelCommissionPct ?? 20)));
  const clientPct = Math.max(0, Math.min(100, Number(params.clientAgencyFeePct ?? 0)));
  const modelComm = round2((safeAmount * modelPct) / 100);
  const clientFee = round2((safeAmount * clientPct) / 100);
  const grossPlusClientFee = round2(safeAmount + clientFee);

  return {
    agencyCommissionPct: modelPct,
    agencyCommissionAmount: modelComm,
    netModelAmount: round2(safeAmount - modelComm),
    clientAgencyFeePct: clientPct,
    clientAgencyFeeAmount: clientFee,
    clientBilledAmount: billable ? grossPlusClientFee : 0,
    agencyNetProfit: round2(clientFee + modelComm),
  };
}

export function computeTransactionAmounts(
  amount: number,
  category: TransactionCategory,
  commissionPct: number,
  clientAgencyFeePct = 0,
  billable = true,
  paidBy: ExpensePaidBy = 'agency',
): TransactionBreakdown {
  return computeTransactionBreakdown({
    amount,
    category,
    modelCommissionPct: commissionPct,
    clientAgencyFeePct,
    billable,
    paidBy,
  });
}

export function getTransactionClientAgencyFee(tx: AccountingTransaction): number {
  if (tx.category === 'agency_fee') return round2(tx.amount);
  if (isExpenseCategory(tx.category)) return 0;
  if (typeof tx.clientAgencyFeeAmount === 'number') return round2(tx.clientAgencyFeeAmount);
  if (typeof tx.clientAgencyFeePct === 'number') {
    return round2((tx.amount * tx.clientAgencyFeePct) / 100);
  }
  return 0;
}

export function getTransactionClientBilled(tx: AccountingTransaction, respectBillable = true): number {
  if (respectBillable && !tx.billable) return 0;
  if (tx.category === 'agency_fee') return round2(tx.amount);
  if (isExpenseCategory(tx.category)) return round2(tx.amount);
  return round2(tx.amount + getTransactionClientAgencyFee(tx));
}

export function getTransactionModelNet(tx: AccountingTransaction): number {
  if (tx.category === 'agency_fee') return 0;
  if (isExpenseCategory(tx.category)) {
    const paidBy = tx.paidBy ?? 'agency';
    return paidBy === 'model' ? round2(tx.amount) : 0;
  }
  return round2(tx.netModelAmount);
}

export function getTransactionAgencyProfit(tx: AccountingTransaction): number {
  if (isExpenseCategory(tx.category)) return 0;
  if (tx.category === 'agency_fee') return round2(tx.amount);
  if (typeof tx.agencyNetProfit === 'number') return round2(tx.agencyNetProfit);
  return round2(getTransactionClientAgencyFee(tx) + tx.agencyCommissionAmount);
}

export interface FourPillarsSummary {
  clientTotalBilled: number; // Compenso Lordo + Agency Fee Cliente + Spese Accessorie Fatturabili
  clientTotalPotential: number; // Incluso spese non fatturabili (solo per confronto interno)
  modelGrossFees: number; // Somma compensi lordi (work_day + work_day_usages + buyout)
  clientAgencyFees: number; // Somma agency fee addebitate al cliente (inline + legacy)
  modelCommissions: number; // Somma trattenute agenzia alla modella
  modelReimbursements: number; // Somma spese anticipate dalla modella (paidBy === 'model')
  modelNetPayout: number; // (modelGrossFees - modelCommissions) + modelReimbursements
  passThroughExpenses: number; // Totale spese accessorie (treni, taxi, voli, hotel, H&M, lunch)
  billableExpenses: number; // Spese accessorie fatturabili al cliente
  nonBillableExpenses: number; // Spese accessorie non fatturabili (a carico agenzia/modella)
  agencyPaidExpenses: number; // Spese anticipate dall'agenzia
  agencyNetProfit: number; // EXCLUSIVELY clientAgencyFees + modelCommissions (0 dalle spese!)
  agencyMarginPct: number; // agencyNetProfit / clientTotalBilled * 100
}

export function computeFourPillarsSummary(txs: AccountingTransaction[]): FourPillarsSummary {
  let modelGrossFees = 0;
  let clientAgencyFees = 0;
  let modelCommissions = 0;
  let modelReimbursements = 0;
  let billableExpenses = 0;
  let nonBillableExpenses = 0;
  let agencyPaidExpenses = 0;
  let clientTotalBilled = 0;
  let clientTotalPotential = 0;

  for (const tx of txs) {
    if (tx.category === 'agency_fee') {
      clientAgencyFees += tx.amount;
      clientTotalPotential += tx.amount;
      if (tx.billable) clientTotalBilled += tx.amount;
      continue;
    }

    if (isExpenseCategory(tx.category)) {
      const paidBy = tx.paidBy ?? 'agency';
      if (tx.billable) {
        billableExpenses += tx.amount;
        clientTotalBilled += tx.amount;
      } else {
        nonBillableExpenses += tx.amount;
      }
      clientTotalPotential += tx.amount;
      if (paidBy === 'model') modelReimbursements += tx.amount;
      if (paidBy === 'agency') agencyPaidExpenses += tx.amount;
      continue;
    }

    // Tipo A: work_day / work_day_usages / buyout
    const fee = getTransactionClientAgencyFee(tx);
    modelGrossFees += tx.amount;
    clientAgencyFees += fee;
    modelCommissions += tx.agencyCommissionAmount;
    const billed = tx.amount + fee;
    clientTotalPotential += billed;
    if (tx.billable) clientTotalBilled += billed;
  }

  const rClientBilled = round2(clientTotalBilled);
  const rModelGross = round2(modelGrossFees);
  const rClientFees = round2(clientAgencyFees);
  const rModelComm = round2(modelCommissions);
  const rModelReimb = round2(modelReimbursements);
  const rModelNet = round2(rModelGross - rModelComm + rModelReimb);
  const rBillableExp = round2(billableExpenses);
  const rNonBillableExp = round2(nonBillableExpenses);
  const rPassThrough = round2(rBillableExp + rNonBillableExp);
  const rAgencyProfit = round2(rClientFees + rModelComm);
  const agencyMarginPct = rClientBilled > 0 ? round2((rAgencyProfit / rClientBilled) * 100) : 0;

  return {
    clientTotalBilled: rClientBilled,
    clientTotalPotential: round2(clientTotalPotential),
    modelGrossFees: rModelGross,
    clientAgencyFees: rClientFees,
    modelCommissions: rModelComm,
    modelReimbursements: rModelReimb,
    modelNetPayout: rModelNet,
    passThroughExpenses: rPassThrough,
    billableExpenses: rBillableExp,
    nonBillableExpenses: rNonBillableExp,
    agencyPaidExpenses: round2(agencyPaidExpenses),
    agencyNetProfit: rAgencyProfit,
    agencyMarginPct,
  };
}

export function getInvoiceLineSection(line: InvoiceLine): InvoiceLineSection {
  if (line.section) return line.section;
  if (line.isAgencyFee || line.category === 'agency_fee' || line.category === 'grouped_agency_fee') {
    return 'agency_fee';
  }
  if (line.category !== 'work_day' && line.category !== 'work_day_usages' && line.category !== 'buyout') {
    return 'expense';
  }
  return 'honorarium';
}

export function getInvoiceSectionTotals(invoice: Invoice): {
  honorariums: number;
  agencyFees: number;
  feesTotal: number;
  expenses: number;
} {
  let honorariums = 0;
  let agencyFees = 0;
  let expenses = 0;
  for (const line of invoice.lines) {
    const sec = getInvoiceLineSection(line);
    if (sec === 'honorarium') honorariums += line.amount;
    else if (sec === 'agency_fee') agencyFees += line.amount;
    else expenses += line.amount;
  }
  return {
    honorariums: round2(honorariums),
    agencyFees: round2(agencyFees),
    feesTotal: round2(honorariums + agencyFees),
    expenses: round2(expenses),
  };
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function formatMoney(amount: number, currency: Currency = 'EUR'): string {
  const sym = CURRENCY_SYMBOLS[currency];
  return `${sym}${round2(amount).toLocaleString('it-IT', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatMoneyShort(amount: number, currency: Currency = 'EUR'): string {
  const sym = CURRENCY_SYMBOLS[currency];
  return `${sym}${Math.round(amount).toLocaleString('it-IT')}`;
}

export function computeDueDate(issueDate: string, terms: PaymentTerms): string {
  const [y, m, d] = issueDate.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const netMatch = /net\s*(\d+)/i.exec(terms ?? '');
  if (netMatch) {
    dt.setDate(dt.getDate() + Number(netMatch[1]));
  }
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function daysBetweenIso(fromIso: string, toIso: string): number {
  const [fy, fm, fd] = fromIso.split('-').map(Number);
  const [ty, tm, td] = toIso.split('-').map(Number);
  const a = new Date(fy, (fm || 1) - 1, fd || 1).getTime();
  const b = new Date(ty, (tm || 1) - 1, td || 1).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

export function isInvoiceOverdue(inv: Invoice, refIso = '2026-12-24'): boolean {
  if (inv.status !== 'issued') return false;
  return daysBetweenIso(inv.dueDate, refIso) > 0;
}

export function getInvoiceDaysOverdue(inv: Invoice, refIso = '2026-12-24'): number {
  if (inv.status !== 'issued') return 0;
  return Math.max(0, daysBetweenIso(inv.dueDate, refIso));
}

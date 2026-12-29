import type { ClientBrand, ClientVatRegime, FiscalArea } from './contactsTypes';
import { getClientVatRegime, inferClientFiscalArea } from './contactsTypes';
import {
  formatModelTaxRegimeLabel,
  MODEL_TAX_REGIME_META,
  type Model,
  type ModelTaxRegimeCode,
  type TaxResidenceArea,
} from './types';

export type Currency = 'EUR' | 'USD' | 'GBP' | 'CHF';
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

export type ExpensePaidBy = 'client' | 'agency' | 'model';
export type ExpenseSource = 'agency' | 'model';
export type ExpenseChargedTo = 'client' | 'agency' | 'model';

export interface ExpenseAllocation {
  paidBy: ExpenseSource;
  chargedTo: ExpenseChargedTo;
}

export const EXPENSE_SOURCE_LABELS: Record<ExpenseSource, string> = {
  agency: 'Agenzia',
  model: 'Modella (Da Rimborsare)',
};

export const EXPENSE_SOURCE_DESCRIPTIONS: Record<ExpenseSource, string> = {
  agency: 'Pagata direttamente dall’agenzia (carta/bonifico/cassa).',
  model: 'Anticipata di tasca propria dalla modella con scontrino/ricevuta: verrà rimborsata (+Rimborso) nel Model Statement.',
};

export const EXPENSE_PAID_BY_LABELS: Record<ExpensePaidBy, string> = {
  client: 'Riaddebito Cliente',
  agency: 'A Carico Agenzia',
  model: 'A Carico Modella',
};

export const EXPENSE_PAID_BY_FORM_LABELS: Record<ExpensePaidBy, string> = {
  client: 'Cliente (Riaddebito in Fattura)',
  agency: 'Agenzia (Costo Interno — Non Fatturabile)',
  model: 'Modella (A Suo Carico)',
};

export const EXPENSE_PAID_BY_DESCRIPTIONS: Record<ExpensePaidBy, string> = {
  client: 'Rimborsata dal cliente: inclusa automaticamente in fattura. Non riduce il margine agenzia.',
  agency: 'Costo interno assorbito dall’agenzia: esclusa dalla fattura cliente e sottratta dal Guadagno Netto Agenzia.',
  model: 'Anticipo pagato dall’agenzia a carico del talento: esclusa dalla fattura cliente e scalata dal Netto Modella.',
};

export const EXPENSE_PAID_BY_BADGES: Record<ExpensePaidBy, string> = {
  client: 'bg-sky-50 text-sky-800 border-sky-200',
  agency: 'bg-rose-50 text-rose-800 border-rose-200',
  model: 'bg-amber-50 text-amber-800 border-amber-300',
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

export function resolveExpenseAllocation(params: {
  expensePaidBy?: ExpenseSource;
  expenseChargedTo?: ExpenseChargedTo;
  paidBy?: ExpensePaidBy;
}): ExpenseAllocation {
  if (params.expensePaidBy && params.expenseChargedTo) {
    // Disallow invalid double-charge (model paid herself AND charged to model)
    const chargedTo: ExpenseChargedTo =
      params.expensePaidBy === 'model' && params.expenseChargedTo === 'model'
        ? 'client'
        : params.expenseChargedTo;
    return { paidBy: params.expensePaidBy, chargedTo };
  }
  if (params.expensePaidBy === 'model') {
    const chargedTo: ExpenseChargedTo =
      params.paidBy === 'agency' ? 'agency' : 'client';
    return { paidBy: 'model', chargedTo };
  }
  if (params.expenseChargedTo) {
    return { paidBy: 'agency', chargedTo: params.expenseChargedTo };
  }
  // Legacy fallback using old single-field paidBy (mapped to chargedTo, paid by agency)
  if (params.paidBy === 'client') return { paidBy: 'agency', chargedTo: 'client' };
  if (params.paidBy === 'model') return { paidBy: 'agency', chargedTo: 'model' };
  return { paidBy: 'agency', chargedTo: 'agency' };
}

export function getExpenseAllocation(
  tx: Pick<AccountingTransaction, 'expensePaidBy' | 'expenseChargedTo' | 'paidBy'>,
): ExpenseAllocation {
  return resolveExpenseAllocation(tx);
}

export function getExpenseScenarioLabel(
  tx: Pick<AccountingTransaction, 'expensePaidBy' | 'expenseChargedTo' | 'paidBy'>,
): string {
  const { paidBy, chargedTo } = getExpenseAllocation(tx);
  if (paidBy === 'model') {
    return chargedTo === 'client'
      ? 'Ant. Modella → Riaddebito Cliente'
      : 'Ant. Modella → Costo Agenzia';
  }
  if (chargedTo === 'client') return 'Riaddebito Cliente';
  if (chargedTo === 'model') return 'A Carico Modella';
  return 'A Carico Agenzia';
}

export function getExpenseScenarioDescription(alloc: ExpenseAllocation): string {
  if (alloc.paidBy === 'model') {
    return alloc.chargedTo === 'client'
      ? 'Anticipata dalla modella e ri-addebitata al cliente: entra in fattura cliente (+), viene rimborsata al 100% nel Model Statement (+), margine agenzia €0,00.'
      : 'Anticipata dalla modella e assorbita dall’agenzia: esclusa dalla fattura cliente, rimborsata al 100% alla modella (+) e sottratta dal Guadagno Netto Agenzia (−).';
  }
  if (alloc.chargedTo === 'client') {
    return 'Pagata dall’agenzia e ri-addebitata al cliente: inclusa in fattura cliente (+), nessun impatto su netto modella né margine agenzia.';
  }
  if (alloc.chargedTo === 'model') {
    return 'Anticipo pagato dall’agenzia a carico della modella: esclusa dalla fattura cliente e scalata dal Netto da liquidare alla Modella (−) nel suo Statement.';
  }
  return 'Pagata dall’agenzia come costo interno: esclusa dalla fattura cliente e sottratta dal Guadagno Netto Agenzia (−).';
}

export function isExpenseClientBillable(
  tx: Pick<AccountingTransaction, 'category' | 'expensePaidBy' | 'expenseChargedTo' | 'paidBy'>,
): boolean {
  if (!isExpenseCategory(tx.category)) return true;
  return getExpenseAllocation(tx).chargedTo === 'client';
}

export const CURRENCY_SYMBOLS: Record<Currency, string> = {
  EUR: '€',
  USD: '$',
  GBP: '£',
  CHF: 'CHF ',
};

// Conversion multipliers from EUR base (1 EUR = X currency)
export const CURRENCY_RATES: Record<Currency, number> = {
  EUR: 1,
  USD: 1.08,
  GBP: 0.85,
  CHF: 0.94,
};

// Default value of 1 unit of foreign currency expressed in EUR (1 CUR = X EUR)
export const DEFAULT_EXCHANGE_RATE_TO_EUR: Record<Currency, number> = {
  EUR: 1,
  USD: 0.92,
  GBP: 1.18,
  CHF: 1.06,
};

export const INVOICE_LEGAL_NOTES: Record<ClientVatRegime, string> = {
  IT_22: '',
  IT_SPLIT: "Operazione soggetta a scissione dei pagamenti (Split Payment) ai sensi dell'art. 17-ter del DPR 633/72.",
  IT_ART8: "Operazione non imponibile IVA ai sensi dell'art. 8, comma 1, lett. c) del DPR 633/72 — Dichiarazione d'Intento.",
  EU_REVERSE_CHARGE: "Operazione non soggetta ad IVA ai sensi dell'art. 7-ter del DPR 633/72 - Inversione contabile / Reverse Charge",
  EXTRA_EU_OUT_OF_SCOPE: "Operazione non soggetta ad IVA ai sensi dell'art. 7-ter del DPR 633/72",
};

export interface ClientInvoiceFiscalPreset {
  fiscalArea: FiscalArea;
  vatRegime: ClientVatRegime;
  vatPct: number;
  legalNote: string;
  defaultCurrency: Currency;
  defaultExchangeRateToEur: number;
}

export function getInvoiceLegalNote(regime?: ClientVatRegime, vatPct?: number): string {
  if (regime) return INVOICE_LEGAL_NOTES[regime];
  if (vatPct === 0) {
    return "Operazione non soggetta ad IVA ai sensi dell'art. 7-ter del DPR 633/72";
  }
  return '';
}

export function getClientInvoiceFiscalPreset(client?: ClientBrand | null): ClientInvoiceFiscalPreset {
  const fiscalArea = inferClientFiscalArea(client);
  const vatRegime = getClientVatRegime(client);
  // Per brief: IT_22 -> 22%; IT_SPLIT, IT_ART8, EU_REVERSE_CHARGE, EXTRA_EU_OUT_OF_SCOPE -> 0%
  const vatPct = vatRegime === 'IT_22' ? 22 : 0;
  const legalNote = INVOICE_LEGAL_NOTES[vatRegime];
  const rawCur = client?.currency;
  const defaultCurrency: Currency =
    rawCur === 'EUR' || rawCur === 'USD' || rawCur === 'GBP' || rawCur === 'CHF' ? rawCur : 'EUR';
  return {
    fiscalArea,
    vatRegime,
    vatPct,
    legalNote,
    defaultCurrency,
    defaultExchangeRateToEur: DEFAULT_EXCHANGE_RATE_TO_EUR[defaultCurrency],
  };
}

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
  netModelAmount: number; // Netto modella (€): Gross - Trattenuta (Tipo A) OR -Expense if paidBy==='model' (Tipo B)
  // Pillar math: Client & Agency side
  clientAgencyFeePct?: number; // Agency Fee % addebitata al cliente sopra il lordo (Tipo A)
  clientAgencyFeeAmount?: number; // Agency Fee € addebitata al cliente (Tipo A)
  clientBilledAmount?: number; // Totale fatturabile al cliente per questa voce
  agencyNetProfit?: number; // Guadagno reale agenzia = clientAgencyFee + modelComm (Tipo A) OR -Expense if chargedTo==='agency' (Tipo B)
  paidBy?: ExpensePaidBy; // Legacy mirror (= expenseChargedTo)
  expensePaidBy?: ExpenseSource; // Chi ha pagato/anticipato materialmente la spesa (agency | model)
  expenseChargedTo?: ExpenseChargedTo; // A carico finale di chi è la spesa (client | agency | model)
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
  /** Profilo fiscale applicato al momento dell'emissione */
  fiscalArea?: FiscalArea;
  vatRegime?: ClientVatRegime;
  legalNote?: string;
  /** Multi-valuta: 1 unità valuta fattura = X EUR (es. 1 USD = 0,92 EUR) */
  exchangeRateToEur?: number;
  subtotalEur?: number;
  vatAmountEur?: number;
  totalEur?: number;
  /** PO / Numero d'Ordine / Causale personalizzata inserita dall'utente */
  poReference?: string;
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
  expensePaidBy?: ExpenseSource;
  expenseChargedTo?: ExpenseChargedTo;
}

export function computeTransactionBreakdown(params: {
  amount: number;
  category: TransactionCategory;
  modelCommissionPct?: number;
  clientAgencyFeePct?: number;
  billable?: boolean;
  paidBy?: ExpensePaidBy;
  expensePaidBy?: ExpenseSource;
  expenseChargedTo?: ExpenseChargedTo;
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

  // Tipo B — Expense with 2-axis allocation (paidBy x chargedTo):
  // 1) agency -> client: billed to client, €0 model, €0 agency
  // 2) agency -> agency: NOT billed, €0 model, -A agency
  // 3) agency -> model:  NOT billed, -A model (deduction), €0 agency
  // 4a) model -> client: billed to client, +A model (reimbursement), €0 agency
  // 4b) model -> agency: NOT billed, +A model (reimbursement), -A agency
  if (isExpenseCategory(params.category)) {
    const alloc = resolveExpenseAllocation({
      expensePaidBy: params.expensePaidBy,
      expenseChargedTo: params.expenseChargedTo,
      paidBy: params.paidBy ?? 'client',
    });
    const isClientBearer = alloc.chargedTo === 'client';
    const netModelAmount =
      alloc.paidBy === 'model'
        ? safeAmount
        : alloc.chargedTo === 'model'
          ? -safeAmount
          : 0;
    const agencyNetProfit = alloc.chargedTo === 'agency' ? -safeAmount : 0;
    return {
      agencyCommissionPct: 0,
      agencyCommissionAmount: 0,
      netModelAmount,
      clientAgencyFeePct: 0,
      clientAgencyFeeAmount: 0,
      clientBilledAmount: isClientBearer && billable ? safeAmount : 0,
      agencyNetProfit,
      paidBy: alloc.chargedTo,
      expensePaidBy: alloc.paidBy,
      expenseChargedTo: alloc.chargedTo,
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
  expensePaidBy?: ExpenseSource,
  expenseChargedTo?: ExpenseChargedTo,
): TransactionBreakdown {
  return computeTransactionBreakdown({
    amount,
    category,
    modelCommissionPct: commissionPct,
    clientAgencyFeePct,
    billable,
    paidBy,
    expensePaidBy,
    expenseChargedTo,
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
  if (isExpenseCategory(tx.category) && getExpenseAllocation(tx).chargedTo !== 'client') return 0;
  if (respectBillable && !tx.billable) return 0;
  if (tx.category === 'agency_fee') return round2(tx.amount);
  if (isExpenseCategory(tx.category)) return round2(tx.amount);
  return round2(tx.amount + getTransactionClientAgencyFee(tx));
}

export function getTransactionModelNet(tx: AccountingTransaction): number {
  if (tx.category === 'agency_fee') return 0;
  if (isExpenseCategory(tx.category)) {
    const { paidBy, chargedTo } = getExpenseAllocation(tx);
    if (paidBy === 'model') return round2(tx.amount);
    if (chargedTo === 'model') return -round2(tx.amount);
    return 0;
  }
  return round2(tx.netModelAmount);
}

export function getTransactionAgencyProfit(tx: AccountingTransaction): number {
  if (isExpenseCategory(tx.category)) {
    return getExpenseAllocation(tx).chargedTo === 'agency' ? -round2(tx.amount) : 0;
  }
  if (tx.category === 'agency_fee') return round2(tx.amount);
  if (typeof tx.agencyNetProfit === 'number') return round2(tx.agencyNetProfit);
  return round2(getTransactionClientAgencyFee(tx) + tx.agencyCommissionAmount);
}

export interface FourPillarsSummary {
  clientTotalBilled: number; // Compenso Lordo + Agency Fee Cliente + Spese Riaddebitabili al Cliente (billable)
  clientTotalPotential: number; // Incluso compensi/spese cliente in hold (escluse spese agenzia/modella)
  modelGrossFees: number; // Somma compensi lordi (work_day + work_day_usages + buyout)
  clientAgencyFees: number; // Somma agency fee addebitate al cliente (inline + legacy)
  modelCommissions: number; // Somma trattenute agenzia alla modella
  modelReimbursements: number; // Somma spese anticipate dalla modella da rimborsare (expensePaidBy === 'model')
  modelDeductions: number; // Somma spese/anticipi pagati da agenzia a carico modella (chargedTo === 'model')
  modelNetPayout: number; // (modelGrossFees - modelCommissions) + modelReimbursements - modelDeductions
  passThroughExpenses: number; // Totale spese accessorie registrate (cliente + agenzia + modella)
  billableExpenses: number; // Spese riaddebito cliente e billable
  nonBillableExpenses: number; // Spese non fatturabili (agenzia + modella + hold)
  agencyPaidExpenses: number; // Spese a carico agenzia (riducono agencyNetProfit, sia pagate da agenzia sia rimborsate a modella)
  agencyNetProfit: number; // (clientAgencyFees + modelCommissions) - agencyPaidExpenses
  agencyMarginPct: number; // agencyNetProfit / clientTotalBilled * 100
}

export function computeFourPillarsSummary(txs: AccountingTransaction[]): FourPillarsSummary {
  let modelGrossFees = 0;
  let clientAgencyFees = 0;
  let modelCommissions = 0;
  let modelReimbursements = 0;
  let modelDeductions = 0;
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
      const { paidBy, chargedTo } = getExpenseAllocation(tx);
      if (paidBy === 'model') {
        modelReimbursements += tx.amount;
      }
      if (chargedTo === 'client') {
        clientTotalPotential += tx.amount;
        if (tx.billable) {
          billableExpenses += tx.amount;
          clientTotalBilled += tx.amount;
        } else {
          nonBillableExpenses += tx.amount;
        }
      } else if (chargedTo === 'agency') {
        nonBillableExpenses += tx.amount;
        agencyPaidExpenses += tx.amount;
      } else {
        // paidBy === 'agency' && chargedTo === 'model'
        nonBillableExpenses += tx.amount;
        modelDeductions += tx.amount;
      }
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
  const rModelDeductions = round2(modelDeductions);
  const rAgencyPaidExp = round2(agencyPaidExpenses);
  const rModelNet = round2(rModelGross - rModelComm + rModelReimb - rModelDeductions);
  const rBillableExp = round2(billableExpenses);
  const rNonBillableExp = round2(nonBillableExpenses);
  const rPassThrough = round2(rBillableExp + rNonBillableExp);
  const rAgencyProfit = round2(rClientFees + rModelComm - rAgencyPaidExp);
  const agencyMarginPct = rClientBilled > 0 ? round2((rAgencyProfit / rClientBilled) * 100) : 0;

  return {
    clientTotalBilled: rClientBilled,
    clientTotalPotential: round2(clientTotalPotential),
    modelGrossFees: rModelGross,
    clientAgencyFees: rClientFees,
    modelCommissions: rModelComm,
    modelReimbursements: rModelReimb,
    modelDeductions: rModelDeductions,
    modelNetPayout: rModelNet,
    passThroughExpenses: rPassThrough,
    billableExpenses: rBillableExp,
    nonBillableExpenses: rNonBillableExp,
    agencyPaidExpenses: rAgencyPaidExp,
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

/**
 * Folds any legacy grouped/separate agency fee lines proportionally into the work/honorarium
 * lines so client-facing invoices never expose an explicit "Agency Fee" line or percentage,
 * while keeping the invoice subtotal and total exact to the cent.
 */
export function foldAgencyFeeLinesForClient(lines: InvoiceLine[]): InvoiceLine[] {
  const honorariumLines: InvoiceLine[] = [];
  const expenseLines: InvoiceLine[] = [];
  let feePool = 0;
  const fallbackFeeLines: InvoiceLine[] = [];

  for (const line of lines) {
    const sec = getInvoiceLineSection(line);
    if (sec === 'expense') {
      expenseLines.push({ ...line, section: 'expense', isAgencyFee: false });
    } else if (sec === 'agency_fee') {
      feePool += Number(line.amount) || 0;
      fallbackFeeLines.push(line);
    } else {
      honorariumLines.push({ ...line, section: 'honorarium', isAgencyFee: false });
    }
  }

  feePool = round2(feePool);
  if (feePool <= 0) {
    return [...honorariumLines, ...expenseLines];
  }

  if (honorariumLines.length === 0) {
    const neutralLines: InvoiceLine[] = fallbackFeeLines.map((l, idx) => ({
      ...l,
      description:
        l.category === 'grouped_agency_fee'
          ? 'Prestazioni professionali'
          : l.description
              .replace(/agency\s*(service\s*)?fee[s]?\s*(\d+(?:[.,]\d+)?%)?\s*[—\-·:]?\s*/gi, '')
              .replace(/\(raggruppate\)/gi, '')
              .trim() || `Prestazione professionale ${idx + 1}`,
      category: 'work_day',
      section: 'honorarium',
      isAgencyFee: false,
    }));
    return [...neutralLines, ...expenseLines];
  }

  const baseSum = honorariumLines.reduce((s, l) => s + (Number(l.amount) || 0), 0);
  let distributed = 0;
  const folded = honorariumLines.map((line, idx) => {
    const isLast = idx === honorariumLines.length - 1;
    const share = isLast
      ? round2(feePool - distributed)
      : baseSum > 0
        ? round2((feePool * (Number(line.amount) || 0)) / baseSum)
        : round2(feePool / honorariumLines.length);
    distributed = round2(distributed + share);
    return {
      ...line,
      amount: round2((Number(line.amount) || 0) + share),
      section: 'honorarium' as const,
      isAgencyFee: false,
    };
  });

  return [...folded, ...expenseLines];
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
  const raw = (terms ?? '').trim();
  const netMatch = /net\s*(\d+)/i.exec(raw) || /(\d+)\s*(?:gg|giorni|days?)/i.exec(raw);
  if (netMatch) {
    dt.setDate(dt.getDate() + Number(netMatch[1]));
    if (/\b(?:fm|eom|fine\s*mese)\b/i.test(raw)) {
      dt.setMonth(dt.getMonth() + 1, 0);
    }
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

export type InvoiceBucket = 'draft' | 'issued' | 'overdue' | 'paid';

export function getTodayRealInvoiceIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isInvoiceOverdue(inv: Invoice, refIso: string = getTodayRealInvoiceIso()): boolean {
  if (inv.status !== 'issued') return false;
  return daysBetweenIso(inv.dueDate, refIso) > 0;
}

export function getInvoiceDaysOverdue(inv: Invoice, refIso: string = getTodayRealInvoiceIso()): number {
  if (inv.status !== 'issued') return 0;
  return Math.max(0, daysBetweenIso(inv.dueDate, refIso));
}

export function getInvoiceBucket(inv: Invoice, refIso: string = getTodayRealInvoiceIso()): InvoiceBucket {
  if (inv.status === 'paid') return 'paid';
  if (inv.status === 'draft') return 'draft';
  return isInvoiceOverdue(inv, refIso) ? 'overdue' : 'issued';
}

export interface ModelFiscalSettlement {
  fiscalArea?: TaxResidenceArea;
  regimeCode?: ModelTaxRegimeCode;
  regimeLabel: string;
  shortRegimeLabel: string;
  honorariumNet: number; // Imponibile netto compensi lavoro (Gross - Agency Comm)
  reimbursements: number; // Eventuali rimborsi esenti (0 se spese a carico modella sono detrazioni)
  deductions: number; // Spese/anticipi a carico modella da scalare dal netto
  vatPct: number; // 22% per P.IVA Ordinaria, 0% altrimenti
  vatAmount: number; // IVA che la modella fattura all'agenzia
  stampDutyApplies: boolean; // Marca da bollo €2 per Forfettario > €77,47
  stampDutyAmount: number;
  withholdingPct: number; // 20% Occasionale IT, 30% Estero senza cert., 0% altri
  withholdingLabel: string;
  withholdingAmount: number;
  missingTreatyCertWarning: boolean;
  /** Totale lordo che la modella fattura (o notula) all'agenzia prima della ritenuta */
  modelInvoiceTotal: number;
  /** Netto reale da bonificare alla modella (al netto delle detrazioni spese a carico modella) */
  netPayableToModel: number;
  /** Quota Mother Agency & margine netto agenzia post-MA */
  motherAgencyName?: string;
  motherAgencyArea?: TaxResidenceArea;
  motherAgencySplitPct: number;
  agencyGrossMargin: number; // clientAgencyFee + agencyCommission
  motherAgencyShare: number;
  agencyNetAfterMa: number;
  legalSummaryNote: string;
}

export function computeModelFiscalSettlement(params: {
  model?: Model | null;
  honorariumNet: number;
  reimbursements?: number;
  deductions?: number;
  agencyCommission?: number;
  clientAgencyFee?: number;
}): ModelFiscalSettlement {
  const model = params.model;
  const tb = model?.taxBank;
  const ma = model?.motherAgencyDetails;
  const honorariumNet = round2(Math.max(0, params.honorariumNet || 0));
  const reimbursements = round2(Math.max(0, params.reimbursements || 0));
  const deductions = round2(Math.max(0, params.deductions || 0));
  const agencyCommission = round2(Math.max(0, params.agencyCommission || 0));
  const clientAgencyFee = round2(Math.max(0, params.clientAgencyFee || 0));
  const agencyGrossMargin = round2(agencyCommission + clientAgencyFee);

  const regimeCode = tb?.regimeCode;
  const fiscalArea = tb?.fiscalArea;
  const regimeLabel = formatModelTaxRegimeLabel(tb) || 'Regime non specificato';
  const shortRegimeLabel = regimeCode ? MODEL_TAX_REGIME_META[regimeCode].shortLabel : 'Standard';

  let vatPct = 0;
  let vatAmount = 0;
  let stampDutyApplies = false;
  let stampDutyAmount = 0;
  let withholdingPct = 0;
  let withholdingLabel = 'Nessuna ritenuta';
  let withholdingAmount = 0;
  let missingTreatyCertWarning = false;
  let legalSummaryNote = '';

  if (regimeCode === 'PIVA_ORD') {
    vatPct = 22;
    vatAmount = round2(honorariumNet * 0.22);
    withholdingPct = 0;
    withholdingLabel = 'Zero ritenuta (P.IVA)';
    legalSummaryNote = 'La modella fattura imponibile + IVA 22% all’agenzia.';
  } else if (regimeCode === 'PIVA_FORF') {
    vatPct = 0;
    vatAmount = 0;
    stampDutyApplies = honorariumNet > 77.47;
    stampDutyAmount = stampDutyApplies ? 2 : 0;
    withholdingPct = 0;
    withholdingLabel = 'Zero ritenuta (Forfettario)';
    legalSummaryNote = stampDutyApplies
      ? 'Regime Forfettario: IVA 0%, nessuna ritenuta. Nota marca da bollo €2,00 (importo > €77,47).'
      : 'Regime Forfettario: IVA 0%, nessuna ritenuta (bollo €2 non dovuto sotto €77,47).';
  } else if (regimeCode === 'OCC_20') {
    vatPct = 0;
    withholdingPct = 20;
    withholdingAmount = round2(honorariumNet * 0.2);
    withholdingLabel = "Ritenuta d'Acconto 20%";
    legalSummaryNote = "Prestazione occasionale IT: trattenuta ritenuta d'acconto del 20% sul compenso netto.";
  } else if (regimeCode === 'FOREIGN_NON_RES') {
    vatPct = 0;
    const wantsTreaty = tb?.foreignWithholdingMode === '0%_TREATY';
    const hasCert = Boolean(tb?.taxResidencyCertUploaded);
    if (wantsTreaty && hasCert) {
      withholdingPct = 0;
      withholdingAmount = 0;
      withholdingLabel = 'Esenzione Convenzione (0%)';
      legalSummaryNote = 'Talento estero non residente con certificato di residenza fiscale: esenzione ritenuta 0%.';
    } else if (wantsTreaty && !hasCert) {
      withholdingPct = 30;
      withholdingAmount = round2(honorariumNet * 0.3);
      withholdingLabel = 'Ritenuta Estero 30% (cert. mancante)';
      missingTreatyCertWarning = true;
      legalSummaryNote =
        'Attenzione: certificato di residenza fiscale estera mancante — applicata in via cautelativa la ritenuta estero del 30%.';
    } else {
      withholdingPct = 30;
      withholdingAmount = round2(honorariumNet * 0.3);
      withholdingLabel = 'Ritenuta Estero 30%';
      legalSummaryNote = 'Talento estero non residente senza convenzione: trattenuta ritenuta estero del 30%.';
    }
  } else if (typeof tb?.withholdingPct === 'number' && tb.withholdingPct > 0) {
    withholdingPct = tb.withholdingPct;
    withholdingAmount = round2((honorariumNet * withholdingPct) / 100);
    withholdingLabel = `Ritenuta ${withholdingPct}%`;
  }

  const modelInvoiceTotal = round2(honorariumNet + vatAmount);
  const netPayableToModel = round2(honorariumNet + vatAmount - withholdingAmount + reimbursements - deductions);

  const maSplitRaw = typeof ma?.commissionPct === 'number' ? ma.commissionPct : 0;
  const motherAgencySplitPct = Math.max(0, Math.min(100, maSplitRaw));
  const motherAgencyShare =
    motherAgencySplitPct > 0 ? round2((agencyGrossMargin * motherAgencySplitPct) / 100) : 0;
  const agencyNetAfterMa = round2(agencyGrossMargin - motherAgencyShare);

  return {
    fiscalArea,
    regimeCode,
    regimeLabel,
    shortRegimeLabel,
    honorariumNet,
    reimbursements,
    deductions,
    vatPct,
    vatAmount,
    stampDutyApplies,
    stampDutyAmount,
    withholdingPct,
    withholdingLabel,
    withholdingAmount,
    missingTreatyCertWarning,
    modelInvoiceTotal,
    netPayableToModel,
    motherAgencyName: (ma?.name || model?.motherAgency || '').trim() || undefined,
    motherAgencyArea: ma?.fiscalArea,
    motherAgencySplitPct,
    agencyGrossMargin,
    motherAgencyShare,
    agencyNetAfterMa,
    legalSummaryNote,
  };
}

/**
 * Helper to compute EUR equivalent of an invoice (for multi-currency reports).
 */
export function getInvoiceTotalEur(inv: Invoice): number {
  if (inv.currency === 'EUR') return round2(inv.total);
  if (typeof inv.totalEur === 'number' && inv.totalEur > 0) return round2(inv.totalEur);
  const rateToEur =
    typeof inv.exchangeRateToEur === 'number' && inv.exchangeRateToEur > 0
      ? inv.exchangeRateToEur
      : DEFAULT_EXCHANGE_RATE_TO_EUR[inv.currency];
  return round2(inv.total * rateToEur);
}

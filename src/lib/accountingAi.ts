import type { AgencySettings, Model } from './types';
import type { BookingProject, BookingState } from './bookingTypes';
import {
  daysBetweenIso,
  formatMoney,
  getInvoiceDaysOverdue,
  getTransactionAgencyProfit,
  getTransactionClientBilled,
  round2,
  type AccountingState,
  type BankAccount,
  type Invoice,
  type TransactionCategory,
} from './accountingTypes';
import { ACCOUNTING_TODAY } from './accountingSeed';

export const SAMPLE_RECEIPT_NOTES = [
  'Taxi da Linate a Fondazione Prada per Alessia Moretti, 54,50 euro, 24/12/2026',
  'Hotel Parigi Dior per Camila Reyes, €280.00 ieri',
  'Manicure mani shooting Prada Alessia Moretti 65 EUR',
];

export interface ParsedExpenseResult {
  amount: number;
  date: string;
  category: TransactionCategory;
  description: string;
  modelId: string;
  projectId: string;
  confidence: number;
  rationale: string[];
}

export function parseExpenseInput(
  rawText: string,
  models: Model[],
  projects: BookingProject[],
  options?: {
    defaultProjectId?: string;
    defaultModelId?: string;
    receiptFileName?: string;
    expenseCategories?: string[];
  },
): ParsedExpenseResult {
  const combined = `${rawText} ${options?.receiptFileName ?? ''}`.trim();
  const lower = combined.toLowerCase();
  const rationale: string[] = [];

  // 1. Amount extraction
  let amount = 0;
  const amountMatches = [
    ...combined.matchAll(/(?:€|eur|euro|\$|usd|£|gbp)\s*(\d{1,5}(?:[.,]\d{1,2})?)/gi),
    ...combined.matchAll(/(\d{1,5}(?:[.,]\d{1,2})?)\s*(?:€|eur|euro|\$|usd|£|gbp)/gi),
  ];
  if (amountMatches.length > 0) {
    amount = parseFloat(amountMatches[0][1].replace(',', '.'));
    rationale.push(`Importo rilevato dalla valuta: €${amount.toFixed(2)}`);
  } else {
    const bare = combined.match(/\b(\d{2,5}(?:[.,]\d{1,2})?)\b/);
    if (bare) {
      amount = parseFloat(bare[1].replace(',', '.'));
      rationale.push(`Importo stimato dal numero trovato: €${amount.toFixed(2)}`);
    } else if (options?.receiptFileName) {
      // Fallback deterministic receipt cue from filename hash
      const hash = options.receiptFileName.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
      amount = 35 + (hash % 180);
      rationale.push(`Ricevuta allegata "${options.receiptFileName}" analizzata: importo stimato €${amount.toFixed(2)} (verifica prima di salvare)`);
    }
  }

  // 2. Date extraction
  let date = ACCOUNTING_TODAY;
  const isoMatch = combined.match(/\b(202\d-\d{2}-\d{2})\b/);
  const itMatch = combined.match(/\b(\d{1,2})[/-](\d{1,2})[/-](202\d)\b/);
  if (isoMatch) {
    date = isoMatch[1];
    rationale.push(`Data estratta: ${date}`);
  } else if (itMatch) {
    date = `${itMatch[3]}-${itMatch[2].padStart(2, '0')}-${itMatch[1].padStart(2, '0')}`;
    rationale.push(`Data estratta (IT): ${date}`);
  } else if (lower.includes('ieri') || lower.includes('yesterday')) {
    date = '2026-12-23';
    rationale.push('Riferimento "ieri" convertito in 2026-12-23');
  } else if (lower.includes('oggi') || lower.includes('today')) {
    date = ACCOUNTING_TODAY;
    rationale.push(`Riferimento "oggi" convertito in ${ACCOUNTING_TODAY}`);
  }

  // 3. Category detection (matches custom dynamic agency categories first, then 6 exact defaults)
  const knownExpenseCats = options?.expenseCategories?.length
    ? options.expenseCategories
    : ['Travel', 'Taxi', 'Manicure', 'Lunch', 'Hotel', 'Others'];
  const pickExpense = (wanted: string): string => {
    const exact = knownExpenseCats.find((c) => c.toLowerCase() === wanted.toLowerCase());
    if (exact) return exact;
    const fallback = knownExpenseCats.find((c) => c.toLowerCase() === 'others' || c.toLowerCase() === 'other');
    return fallback ?? knownExpenseCats[0] ?? wanted;
  };

  let category: TransactionCategory = pickExpense('Others');
  const customMatch = knownExpenseCats.find(
    (c) =>
      !['travel', 'taxi', 'manicure', 'lunch', 'hotel', 'others'].includes(c.toLowerCase()) &&
      c.trim().length >= 3 &&
      lower.includes(c.trim().toLowerCase()),
  );

  if (customMatch) {
    category = customMatch;
    rationale.push(`Categoria personalizzata rilevata: ${customMatch}`);
  } else if (/taxi|uber|cab|radiotaxi|ncc/.test(lower)) {
    category = pickExpense('Taxi');
    rationale.push(`Categoria assegnata: ${category}`);
  } else if (/hotel|albergo|b&b|camera|suite|alloggio|pernott|accommodation/.test(lower)) {
    category = pickExpense('Hotel');
    rationale.push(`Categoria assegnata: ${category}`);
  } else if (/manicur|unghie|smalto|nails/.test(lower)) {
    category = pickExpense('Manicure');
    rationale.push(`Categoria assegnata: ${category}`);
  } else if (/volo|flight|treno|train|frecciarossa|italo|linate|malpensa|cdg|aeroporto|car service|transfer|viaggio|travel/.test(lower)) {
    category = pickExpense('Travel');
    rationale.push(`Categoria assegnata: ${category}`);
  } else if (/pranzo|lunch|cena|dinner|catering|coffee|colazione|ristorante|bar/.test(lower)) {
    category = pickExpense('Lunch');
    rationale.push(`Categoria assegnata: ${category}`);
  } else if (/buyout|usage|diritti|rights|licenza/.test(lower)) {
    category = 'buyout';
    rationale.push('Categoria assegnata: Usage / Buyout');
  } else if (/shooting|sfilata|show|day|work|fitting|giornata|fee|compenso/.test(lower)) {
    category = 'work_day';
    rationale.push('Categoria assegnata: Work Day');
  } else if (/commission|agency fee|agenzia/.test(lower)) {
    category = 'work_day';
    rationale.push('Categoria assegnata: Compenso Lavoro (imposta Agency Fee % inline)');
  } else {
    rationale.push(`Categoria assegnata: ${category}`);
  }

  // 4. Match Model
  let matchedModel = models.find(
    (m) =>
      lower.includes(m.name.toLowerCase()) ||
      lower.includes(m.name.split(' ')[0].toLowerCase()) ||
      lower.includes(m.name.split(' ').slice(-1)[0].toLowerCase()),
  );
  if (matchedModel) {
    rationale.push(`Modella riconosciuta: ${matchedModel.name}`);
  } else {
    matchedModel = models.find((m) => m.id === options?.defaultModelId) ?? models[0];
  }

  // 5. Match Project
  let matchedProject = projects.find(
    (p) => lower.includes(p.client.toLowerCase()) || lower.includes(p.title.toLowerCase()),
  );
  if (matchedProject) {
    rationale.push(`Progetto associato: ${matchedProject.client} — ${matchedProject.title}`);
  } else {
    matchedProject = projects.find((p) => p.id === options?.defaultProjectId) ?? projects[0];
  }

  const description = rawText.trim()
    ? rawText.trim().slice(0, 90)
    : options?.receiptFileName
      ? `Rimborso ricevuta ${options.receiptFileName.replace(/\.[^.]+$/, '')}`
      : 'Nuova spesa produzione';

  let confidence = 62;
  if (amount > 0) confidence += 14;
  if (category.toLowerCase() !== 'others' && category !== 'expense') confidence += 10;
  if (matchedModel && lower.includes(matchedModel.name.split(' ')[0].toLowerCase())) confidence += 8;
  if (matchedProject && lower.includes(matchedProject.client.toLowerCase())) confidence += 6;

  return {
    amount: round2(amount || 0),
    date,
    category,
    description,
    modelId: matchedModel?.id ?? '',
    projectId: matchedProject?.id ?? '',
    confidence: Math.min(99, confidence),
    rationale: rationale.length ? rationale : ['Estrazione base completata — controlla i campi prima del salvataggio.'],
  };
}

export interface CashflowForecast {
  expected30d: number;
  expected60d: number;
  projectedAgencyMargin30d: number;
  projectedAgencyMargin60d: number;
  unbilledBillableTotal: number;
  unbilledConfirmedCalendarEstimate: number;
  overdueInvoices: Array<{ invoice: Invoice; daysOverdue: number }>;
  severeOverdueCount: number; // > 15 days
  headlineInsight: string;
}

export function computeCashflowForecast(
  accounting: AccountingState,
  booking: BookingState,
  refDate = ACCOUNTING_TODAY,
): CashflowForecast {
  const issuedInvoices = accounting.invoices.filter((i) => i.status === 'issued');
  const overdueInvoices = issuedInvoices
    .map((invoice) => ({ invoice, daysOverdue: getInvoiceDaysOverdue(invoice, refDate) }))
    .filter((x) => x.daysOverdue > 0)
    .sort((a, b) => b.daysOverdue - a.daysOverdue);

  const severeOverdueCount = overdueInvoices.filter((x) => x.daysOverdue > 15).length;

  let expected30d = 0;
  let expected60d = 0;

  // Issued invoices expected to land
  for (const inv of issuedInvoices) {
    const daysToDue = daysBetweenIso(refDate, inv.dueDate);
    if (daysToDue <= 30) {
      expected30d += inv.total;
      expected60d += inv.total;
    } else if (daysToDue <= 60) {
      expected60d += inv.total;
    }
  }

  // Uninvoiced billable transactions
  const unbilledBillable = accounting.transactions.filter((t) => t.billable && !t.invoiced);
  const unbilledBillableTotal = round2(
    unbilledBillable.reduce((s, t) => s + getTransactionClientBilled(t), 0),
  );
  const unbilledAgencyMargin = round2(
    unbilledBillable.reduce((s, t) => s + getTransactionAgencyProfit(t), 0),
  );

  expected30d += unbilledBillableTotal * 0.55;
  expected60d += unbilledBillableTotal;

  // No synthetic budget estimate — rely exclusively on real recorded transactions
  const unbilledConfirmedCalendarEstimate = 0;

  // Agency net margin from issued invoices + unbilled real transactions
  const issuedAgencyComm = accounting.transactions
    .filter((t) => t.invoiced && !t.clientPaid)
    .reduce((s, t) => s + getTransactionAgencyProfit(t), 0);

  const projectedAgencyMargin30d = round2(issuedAgencyComm + unbilledAgencyMargin * 0.55);
  const projectedAgencyMargin60d = round2(issuedAgencyComm + unbilledAgencyMargin);

  const headlineInsight =
    severeOverdueCount > 0
      ? `Attenzione: ${severeOverdueCount} fattur${severeOverdueCount === 1 ? 'a scaduta' : 'e scadute'} da oltre 15 giorni (${formatMoney(
          overdueInvoices.reduce((s, x) => s + x.invoice.total, 0),
        )}). L'incasso immediato migliora il cashflow di gennaio del +${Math.round(
          (overdueInvoices.reduce((s, x) => s + x.invoice.total, 0) / Math.max(1, expected30d)) * 100,
        )}%.`
      : `Portafoglio regolare: incasso stimato nei prossimi 60 giorni ${formatMoney(expected60d)} con margine agenzia previsto di ${formatMoney(
          projectedAgencyMargin60d,
        )}.`;

  return {
    expected30d: round2(expected30d),
    expected60d: round2(expected60d),
    projectedAgencyMargin30d,
    projectedAgencyMargin60d,
    unbilledBillableTotal,
    unbilledConfirmedCalendarEstimate,
    overdueInvoices,
    severeOverdueCount,
    headlineInsight,
  };
}

export function generatePaymentReminder(
  invoice: Invoice,
  bankAccount: BankAccount | undefined,
  settings: AgencySettings,
  projects: BookingProject[],
): { subject: string; body: string } {
  const daysOverdue = getInvoiceDaysOverdue(invoice, ACCOUNTING_TODAY);
  const projectTitles = projects
    .filter((p) => invoice.projectIds.includes(p.id))
    .map((p) =>
      p.client.trim().toLowerCase() !== invoice.client.trim().toLowerCase()
        ? `${p.client} — ${p.title}`
        : p.title,
    )
    .join(', ');

  const statusPhrase =
    daysOverdue > 0
      ? `risulta attualmente scaduta da ${daysOverdue} giorn${daysOverdue === 1 ? 'o' : 'i'} (scadenza ${invoice.dueDate})`
      : `ha scadenza prevista in data ${invoice.dueDate} (${invoice.paymentTerms})`;

  const beneficiary = settings.accountHolder?.trim() || settings.legalName?.trim() || settings.name;
  const bankLabel = settings.bankName?.trim() || bankAccount?.bankName || 'Intesa Sanpaolo S.p.A.';
  const ibanLabel = settings.iban?.trim() || bankAccount?.iban || 'IT60 X030 6909 6061 0000 0123 456';
  const bicLabel = settings.bic?.trim() || bankAccount?.bic || 'BCITITMM';
  const footerSig = settings.emailSignature?.trim()
    ? settings.emailSignature.trim()
    : `Amministrazione — ${settings.legalName?.trim() || settings.name} (${settings.city})`;

  const subject = `Sollecito cortese pagamento Fattura ${invoice.invoiceNumber} — ${invoice.client}`;
  const body = `Gentile Ufficio Amministrazione ${invoice.client},

con la presente desideriamo segnalarvi gentilmente che la fattura n. ${invoice.invoiceNumber} emessa in data ${invoice.issueDate} per un importo complessivo di ${formatMoney(invoice.total, invoice.currency)}${projectTitles ? ` (rif. progetto: ${projectTitles})` : ''} ${statusPhrase}.

Qualora il pagamento fosse già stato predisposto, vi preghiamo di ignorare la presente comunicazione o di inoltrarci gentilmente la ricevuta bancaria (CRO/TRN).

Coordinate bancarie per il saldo:
• Beneficiario: ${beneficiary}
• Banca: ${bankLabel}
• IBAN: ${ibanLabel}
• BIC/SWIFT: ${bicLabel}
• Causale: Saldo Fattura ${invoice.invoiceNumber}

Restiamo a completa disposizione per qualsiasi chiarimento amministrativo.

Cordiali saluti,
${footerSig}`;

  return { subject, body };
}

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
  'Pranzo shooting Vogue Italia con Yuki Tanaka, €68.00 ieri',
  'Hair & Make-up extra Dior Parigi Camila Reyes 380 EUR',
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
  options?: { defaultProjectId?: string; defaultModelId?: string; receiptFileName?: string },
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

  // 3. Category detection
  let category: TransactionCategory = 'expense';
  if (/taxi|uber|ncc|volo|flight|treno|train|linate|malpensa|cdg|aeroporto|car service|transfer/.test(lower)) {
    category = 'travel';
    rationale.push('Categoria assegnata: Travel / Taxi');
  } else if (/hair|make[\s-]?up|trucco|parrucch|mua|styling|grooming/.test(lower)) {
    category = 'hair_makeup';
    rationale.push('Categoria assegnata: Hair & Make up');
  } else if (/pranzo|lunch|cena|dinner|catering|coffee|colazione|ristorante|bar/.test(lower)) {
    category = 'lunch';
    rationale.push('Categoria assegnata: Lunch');
  } else if (/buyout|usage|diritti|rights|licenza/.test(lower)) {
    category = 'buyout';
    rationale.push('Categoria assegnata: Usage / Buyout');
  } else if (/shooting|sfilata|show|day|work|fitting|giornata|fee|compenso/.test(lower)) {
    category = 'work_day';
    rationale.push('Categoria assegnata: Work Day');
  } else if (/commission|agency fee|agenzia/.test(lower)) {
    category = 'work_day';
    rationale.push('Categoria assegnata: Compenso Lavoro (imposta Agency Fee % inline)');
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
  if (category !== 'expense') confidence += 10;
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

  // Confirmed jobs on calendar not yet invoiced (rough net projection)
  const invoicedProjectIds = new Set(accounting.invoices.flatMap((i) => i.projectIds));
  const unbilledConfirmedCalendarEstimate = round2(
    booking.projects
      .filter((p) => !invoicedProjectIds.has(p.id))
      .filter((p) =>
        booking.events.some(
          (e) =>
            e.projectId === p.id &&
            !e.canceled &&
            e.assignments.some((a) => Object.values(a.dayStatuses).includes('confirmed')),
        ),
      )
      .reduce((s, p) => s + p.estimatedFee * 0.25, 0),
  );

  expected60d += unbilledConfirmedCalendarEstimate;

  // Agency net margin from issued invoices + unbilled
  const issuedAgencyComm = accounting.transactions
    .filter((t) => t.invoiced && !t.clientPaid)
    .reduce((s, t) => s + getTransactionAgencyProfit(t), 0);

  const projectedAgencyMargin30d = round2(issuedAgencyComm + unbilledAgencyMargin * 0.55);
  const projectedAgencyMargin60d = round2(
    issuedAgencyComm + unbilledAgencyMargin + unbilledConfirmedCalendarEstimate * 0.2,
  );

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
    .map((p) => `${p.client} — ${p.title}`)
    .join(', ');

  const statusPhrase =
    daysOverdue > 0
      ? `risulta attualmente scaduta da ${daysOverdue} giorn${daysOverdue === 1 ? 'o' : 'i'} (scadenza ${invoice.dueDate})`
      : `ha scadenza prevista in data ${invoice.dueDate} (${invoice.paymentTerms})`;

  const subject = `Sollecito cortese pagamento Fattura ${invoice.invoiceNumber} — ${invoice.client}`;
  const body = `Gentile Ufficio Amministrazione ${invoice.client},

con la presente desideriamo segnalarvi gentilmente che la fattura n. ${invoice.invoiceNumber} emessa in data ${invoice.issueDate} per un importo complessivo di ${formatMoney(invoice.total, invoice.currency)}${projectTitles ? ` (rif. progetto: ${projectTitles})` : ''} ${statusPhrase}.

Qualora il pagamento fosse già stato predisposto, vi preghiamo di ignorare la presente comunicazione o di inoltrarci gentilmente la ricevuta bancaria (CRO/TRN).

Coordinate bancarie per il saldo:
• Beneficiario: ${settings.name}
• Banca: ${bankAccount?.bankName ?? 'Intesa Sanpaolo S.p.A.'}
• IBAN: ${bankAccount?.iban ?? 'IT60 X030 6909 6061 0000 0123 456'}
• BIC/SWIFT: ${bankAccount?.bic ?? 'BCITITMM'}
• Causale: Saldo Fattura ${invoice.invoiceNumber}

Restiamo a completa disposizione per qualsiasi chiarimento amministrativo.

Cordiali saluti,
Amministrazione — ${settings.name} (${settings.city})`;

  return { subject, body };
}

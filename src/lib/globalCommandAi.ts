import type {
  AccountingTransaction,
  Invoice,
} from './accountingTypes';
import {
  formatMoney,
  getInvoiceDaysOverdue,
  getTransactionAgencyProfit,
  getTransactionClientBilled,
  getTransactionModelNet,
  isExpenseCategory,
  isInvoiceOverdue,
} from './accountingTypes';
import {
  addDays,
  getDateRange,
  getWeekStart,
  type BookingEvent,
  type BookingProject,
} from './bookingTypes';
import type { ClientBrand, ContactPerson, MotherAgency } from './contactsTypes';
import type { CuratedPackage } from './packageTypes';
import type { Model } from './types';
import {
  getContractStatus,
  getDaysUntilExpiration,
  type UsageRightsContract,
} from './usageRightsTypes';

export type CommandAiActionType =
  | 'open_models_browser'
  | 'create_package_from_models'
  | 'open_model'
  | 'open_project'
  | 'open_booking_date'
  | 'create_option'
  | 'confirm_option'
  | 'open_client'
  | 'open_invoice'
  | 'open_package'
  | 'open_accounting_tab'
  | 'open_compliance'
  | 'open_usage_radar'
  | 'open_client_requests'
  | 'open_ai_package_builder'
  | 'navigate';

export interface CommandAiAction {
  type: CommandAiActionType;
  label: string;
  description?: string;
  modelIds?: string[];
  modelId?: string;
  projectId?: string;
  eventId?: string;
  clientId?: string;
  clientName?: string;
  invoiceId?: string;
  packageId?: string;
  date?: string;
  tab?: 'billing' | 'invoices' | 'statements' | 'reports';
  view?: 'dashboard' | 'browser' | 'booking' | 'packages' | 'contacts' | 'accounting' | 'management' | 'settings';
  brief?: string;
}

export interface CommandDatabaseSummary {
  models: Array<{
    id: string;
    name: string;
    division: string;
    status: string;
    city: string;
    heightCm: number;
    eyes: string;
    hair: string;
    hairstyle: string;
    ethnicity?: string;
    tags: string[];
    motherAgency: string;
    booker: string;
    passportExpiry: string | null;
    visaExpiry: string | null;
    notes?: string;
    traits: string[];
    busyDates: string[];
    weekBusyDates: string[];
  }>;
  projects: Array<{
    id: string;
    title: string;
    client: string;
    category: string;
    booker: string;
    department?: string;
    notes?: string;
  }>;
  events: Array<{
    id: string;
    projectId: string;
    title: string;
    client?: string;
    type: string;
    startDate: string;
    endDate: string;
    location: string;
    canceled?: boolean;
    modelIds: string[];
    statuses: string[];
  }>;
  clients: Array<{
    id: string;
    name: string;
    clientType: string;
    email: string;
    city?: string;
    vatNumber?: string;
  }>;
  contacts: Array<{
    id: string;
    name: string;
    role: string;
    email: string;
    clientId?: string;
    clientName?: string;
  }>;
  packages: Array<{
    id: string;
    title: string;
    client: string;
    status: string;
    modelCount: number;
    booker: string;
  }>;
  invoices: Array<{
    id: string;
    invoiceNumber: string;
    client: string;
    status: string;
    currency: string;
    total: number;
    issueDate: string;
    dueDate: string;
    daysOverdue: number;
  }>;
  clientBillingSummary: Array<{
    client: string;
    clientBilledEur: number;
    modelNetEur: number;
    expensesEur: number;
    agencyProfitEur: number;
    unpaidEur: number;
  }>;
  usageRights: Array<{
    id: string;
    modelId: string;
    modelName: string;
    client: string;
    campaignTitle: string;
    expirationDate: string | null;
    daysRemaining: number | null;
    exclusivityCategory?: string;
    status: string;
  }>;
}

export interface GlobalCommandAiResponse {
  answer: string;
  matchedModelIds: string[];
  matchedProjectIds: string[];
  matchedEventIds: string[];
  matchedClientIds: string[];
  matchedInvoiceIds: string[];
  matchedPackageIds: string[];
  actions: CommandAiAction[];
  source: 'gemini' | 'local';
  modelUsed?: string;
  notice?: string;
}

function daysBetween(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso}T00:00:00`).getTime();
  const b = new Date(`${toIso}T00:00:00`).getTime();
  return Math.round((b - a) / 86400000);
}

export function buildCommandDatabaseSummary(params: {
  models: Model[];
  projects: BookingProject[];
  events: BookingEvent[];
  clients: ClientBrand[];
  contacts: ContactPerson[];
  motherAgencies?: MotherAgency[];
  packages: CuratedPackage[];
  invoices: Invoice[];
  transactions: AccountingTransaction[];
  usageRights: UsageRightsContract[];
  today: string;
}): CommandDatabaseSummary {
  const {
    models,
    projects,
    events,
    clients,
    contacts,
    packages,
    invoices,
    transactions,
    usageRights,
    today,
  } = params;

  const weekStart = getWeekStart(today);
  const weekDates = new Set(Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)));
  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const clientMap = new Map(clients.map((c) => [c.id, c]));
  const modelNameMap = new Map(models.map((m) => [m.id, m.name]));

  const busyDatesByModel = new Map<string, Set<string>>();
  for (const ev of events) {
    if (ev.canceled) continue;
    const range = getDateRange(ev.startDate, ev.endDate);
    for (const a of ev.assignments) {
      let set = busyDatesByModel.get(a.modelId);
      if (!set) {
        set = new Set();
        busyDatesByModel.set(a.modelId, set);
      }
      for (const d of range) {
        const st = a.dayStatuses[d];
        if (!st || st !== 'canceled') {
          set.add(d);
        }
      }
    }
  }

  const billingMap = new Map<
    string,
    { client: string; clientBilledEur: number; modelNetEur: number; expensesEur: number; agencyProfitEur: number; unpaidEur: number }
  >();
  for (const tx of transactions) {
    const key = tx.client.trim().toLowerCase();
    const cur = billingMap.get(key) ?? {
      client: tx.client,
      clientBilledEur: 0,
      modelNetEur: 0,
      expensesEur: 0,
      agencyProfitEur: 0,
      unpaidEur: 0,
    };
    const billed = getTransactionClientBilled(tx);
    cur.clientBilledEur += billed;
    cur.modelNetEur += getTransactionModelNet(tx);
    if (isExpenseCategory(tx.category)) cur.expensesEur += tx.amount;
    cur.agencyProfitEur += getTransactionAgencyProfit(tx);
    if (!tx.clientPaid) cur.unpaidEur += billed;
    billingMap.set(key, cur);
  }

  return {
    models: models.map((m) => {
      const busy = Array.from(busyDatesByModel.get(m.id) ?? []).sort();
      const traits: string[] = [];
      if (m.traits.freckles) traits.push('lentiggini');
      if (m.traits.tattoos) traits.push('tatuaggi');
      if (m.traits.piercings) traits.push('piercing');
      if (m.traits.scars) traits.push('cicatrici');
      if (m.traits.sport) traits.push('sportiva');
      return {
        id: m.id,
        name: m.name,
        division: m.division,
        departments: m.departments ?? [],
        status: m.status,
        city: m.city,
        heightCm: m.heightCm,
        eyes: m.eyes,
        hair: m.hair,
        hairstyle: m.hairstyle,
        ethnicity: m.ethnicity,
        tags: m.tags,
        motherAgency: m.motherAgency,
        booker: m.booker,
        passportExpiry: m.passportExpiry,
        visaExpiry: m.visaExpiry,
        notes: (m.notes || m.description || '').slice(0, 140),
        traits,
        busyDates: busy.slice(0, 24),
        weekBusyDates: busy.filter((d) => weekDates.has(d)),
      };
    }),
    projects: projects.map((p) => ({
      id: p.id,
      title: p.title,
      client: p.client,
      category: p.category,
      booker: p.booker,
      department: p.department,
      notes: (p.notes || '').slice(0, 100),
    })),
    events: events.map((e) => {
      const statuses = Array.from(
        new Set(e.assignments.flatMap((a) => Object.values(a.dayStatuses))),
      );
      return {
        id: e.id,
        projectId: e.projectId,
        title: e.title,
        client: projectMap.get(e.projectId)?.client,
        type: e.type,
        startDate: e.startDate,
        endDate: e.endDate,
        location: e.location,
        canceled: e.canceled,
        modelIds: e.assignments.map((a) => a.modelId),
        statuses,
      };
    }),
    clients: clients.map((c) => ({
      id: c.id,
      name: c.name,
      clientType: c.clientType,
      email: c.email,
      city: c.city,
      vatNumber: c.vatNumber,
    })),
    contacts: contacts.map((ct) => ({
      id: ct.id,
      name: ct.name,
      role: ct.role,
      email: ct.email,
      clientId: ct.clientId,
      clientName: ct.clientId ? clientMap.get(ct.clientId)?.name : undefined,
    })),
    packages: packages.map((pkg) => ({
      id: pkg.id,
      title: pkg.title,
      client: pkg.client,
      status: pkg.status,
      modelCount: pkg.items.length,
      booker: pkg.booker,
    })),
    invoices: invoices.map((inv) => ({
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      client: inv.client,
      status: inv.status,
      currency: inv.currency,
      total: inv.total,
      issueDate: inv.issueDate,
      dueDate: inv.dueDate,
      daysOverdue: isInvoiceOverdue(inv, today) ? getInvoiceDaysOverdue(inv, today) : 0,
    })),
    clientBillingSummary: Array.from(billingMap.values()).sort((a, b) => b.clientBilledEur - a.clientBilledEur),
    usageRights: usageRights.map((ur) => ({
      id: ur.id,
      modelId: ur.modelId,
      modelName: modelNameMap.get(ur.modelId) ?? ur.modelId,
      client: ur.client,
      campaignTitle: ur.campaignTitle,
      expirationDate: ur.expirationDate,
      daysRemaining: getDaysUntilExpiration(ur, today),
      exclusivityCategory: ur.exclusivityEnabled ? ur.exclusivityCategory : undefined,
      status: getContractStatus(ur, today),
    })),
  };
}

function nextWeekdayIso(today: string, targetDay: number): string {
  const dt = new Date(`${today}T00:00:00`);
  const diff = (targetDay - dt.getDay() + 7) % 7 || 7;
  return addDays(today, diff);
}

function resolveDateHint(lower: string, today: string): { date: string; label: string } | null {
  if (lower.includes('dopodomani')) return { date: addDays(today, 2), label: `dopodomani (${addDays(today, 2)})` };
  if (lower.includes('domani')) return { date: addDays(today, 1), label: `domani (${addDays(today, 1)})` };
  if (lower.includes('oggi')) return { date: today, label: `oggi (${today})` };
  const weekdays: Array<[string, number, string]> = [
    ['lunedì', 1, 'lunedì'],
    ['lunedi', 1, 'lunedì'],
    ['martedì', 2, 'martedì'],
    ['martedi', 2, 'martedì'],
    ['mercoledì', 3, 'mercoledì'],
    ['mercoledi', 3, 'mercoledì'],
    ['giovedì', 4, 'giovedì'],
    ['giovedi', 4, 'giovedì'],
    ['venerdì', 5, 'venerdì'],
    ['venerdi', 5, 'venerdì'],
    ['sabato', 6, 'sabato'],
    ['domenica', 0, 'domenica'],
  ];
  for (const [token, dow, label] of weekdays) {
    if (lower.includes(token)) {
      const iso = nextWeekdayIso(today, dow);
      return { date: iso, label: `${label} (${iso})` };
    }
  }
  const isoMatch = lower.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (isoMatch) return { date: isoMatch[1], label: isoMatch[1] };
  return null;
}

function matchModelByText(text: string, models: CommandDatabaseSummary['models']) {
  const lower = text.toLowerCase();
  const normalized = lower.replace(/\./g, ' ');
  return (
    models.find((m) => lower.includes(m.name.toLowerCase())) ||
    models.find((m) => {
      const parts = m.name.toLowerCase().split(/\s+/);
      const first = parts[0];
      const lastInitial = parts[1]?.[0];
      if (!first || first.length < 3) return false;
      if (lastInitial && normalized.includes(`${first} ${lastInitial}`)) return true;
      return false;
    }) ||
    models.find((m) => {
      const first = m.name.toLowerCase().split(/\s+/)[0];
      return Boolean(first && first.length >= 4 && new RegExp(`\\b${first}\\b`).test(normalized));
    })
  );
}

export function interpretCommandLocally(
  query: string,
  summary: CommandDatabaseSummary,
  today: string,
  notice?: string,
): GlobalCommandAiResponse {
  const raw = query.trim();
  const lower = raw.toLowerCase();

  // 1. CREATE OPTION intent ("crea un'opzione per Anna S. lunedì prossimo ...")
  if (
    lower.includes('crea') &&
    (lower.includes('opzione') || lower.includes('option') || lower.includes('booking') || lower.includes('hold'))
  ) {
    const matchedModel = matchModelByText(raw, summary.models);
    const dateHint = resolveDateHint(lower, today) ?? { date: addDays(today, 2), label: addDays(today, 2) };
    const matchedClient = summary.clients.find((c) => lower.includes(c.name.toLowerCase()));
    const explicitClientMatch = raw.match(/\b(?:cliente|con|da)\s+([A-ZÀ-Ü][A-Za-zÀ-ü0-9&'. -]{1,26})/);
    const rawCandidate = explicitClientMatch ? explicitClientMatch[1].replace(/\b(lunedì|lunedi|martedì|martedi|mercoledì|mercoledi|giovedì|giovedi|venerdì|venerdi|sabato|domenica|domani|oggi|prossimo|prossima)\b.*$/i, '').trim() : '';
    const candidateIsModel =
      Boolean(matchedModel) &&
      Boolean(rawCandidate) &&
      matchedModel!.name.toLowerCase().includes(rawCandidate.toLowerCase().replace(/\./g, ''));
    const clientName = matchedClient?.name || (candidateIsModel ? '' : rawCandidate);

    return {
      answer: matchedModel
        ? `Pronto a creare un'opzione per ${matchedModel.name}${clientName ? ` con ${clientName}` : ''} il ${dateHint.label}. Conferma i dettagli nel modulo rapido.`
        : `Ho preparato una bozza di opzione per il ${dateHint.label}. Seleziona la modella e completa il cliente nel modulo rapido.`,
      matchedModelIds: matchedModel ? [matchedModel.id] : [],
      matchedProjectIds: [],
      matchedEventIds: [],
      matchedClientIds: matchedClient ? [matchedClient.id] : [],
      matchedInvoiceIds: [],
      matchedPackageIds: [],
      actions: [
        {
          type: 'create_option',
          label: matchedModel
            ? `Crea opzione per ${matchedModel.name} (${dateHint.date})`
            : `Apri creazione opzione (${dateHint.date})`,
          modelId: matchedModel?.id,
          clientName: clientName || undefined,
          date: dateHint.date,
        },
        {
          type: 'open_booking_date',
          label: `Apri calendario sul ${dateHint.date}`,
          date: dateHint.date,
        },
      ],
      source: 'local',
      notice,
    };
  }

  // 2. CONFIRM OPTION intent
  if (lower.includes('conferma') && lower.includes('opzion')) {
    const matchedModel = matchModelByText(raw, summary.models);
    const ev = summary.events.find(
      (e) =>
        !e.canceled &&
        e.type === 'option' &&
        (matchedModel ? e.modelIds.includes(matchedModel.id) : true),
    );
    if (ev) {
      return {
        answer: `Ho trovato l'opzione "${ev.title}" (${ev.startDate})${ev.client ? ` per ${ev.client}` : ''}. Puoi confermarla subito o aprire il calendario.`,
        matchedModelIds: ev.modelIds,
        matchedProjectIds: [ev.projectId],
        matchedEventIds: [ev.id],
        matchedClientIds: [],
        matchedInvoiceIds: [],
        matchedPackageIds: [],
        actions: [
          {
            type: 'confirm_option',
            label: `Conferma "${ev.title}"`,
            eventId: ev.id,
          },
          {
            type: 'open_booking_date',
            label: `Apri in calendario (${ev.startDate})`,
            eventId: ev.id,
            date: ev.startDate,
          },
        ],
        source: 'local',
        notice,
      };
    }
  }

  // 3. BILLING / REVENUE / INVOICES questions
  const isBillingQuery =
    lower.includes('fatturat') ||
    lower.includes('fattur') ||
    lower.includes('quanto') ||
    lower.includes('insolut') ||
    lower.includes('scadut') ||
    lower.includes('pagat') ||
    lower.includes('guadagn') ||
    lower.includes('revenue') ||
    lower.includes('incass');

  if (isBillingQuery) {
    const matchedBilling = summary.clientBillingSummary.find((b) =>
      lower.includes(b.client.toLowerCase()),
    );
    const matchedClient = summary.clients.find((c) => lower.includes(c.name.toLowerCase()));
    if (matchedBilling || matchedClient) {
      const targetName = matchedBilling?.client ?? matchedClient?.name ?? '';
      const clientInvoices = summary.invoices.filter(
        (i) => i.client.toLowerCase() === targetName.toLowerCase(),
      );
      const billed = matchedBilling?.clientBilledEur ?? 0;
      const net = matchedBilling?.modelNetEur ?? 0;
      const expenses = matchedBilling?.expensesEur ?? 0;
      const profit = matchedBilling?.agencyProfitEur ?? 0;
      const unpaid = matchedBilling?.unpaidEur ?? 0;
      const actions: CommandAiAction[] = [];
      if (clientInvoices[0]) {
        actions.push({
          type: 'open_invoice',
          label: `Apri fattura ${clientInvoices[0].invoiceNumber}`,
          invoiceId: clientInvoices[0].id,
        });
      }
      if (matchedClient) {
        actions.push({
          type: 'open_client',
          label: `Apri scheda ${matchedClient.name}`,
          clientId: matchedClient.id,
          clientName: matchedClient.name,
        });
      }
      actions.push({
        type: 'open_accounting_tab',
        label: 'Apri Billing in Accounting',
        tab: 'billing',
      });
      return {
        answer: matchedBilling
          ? `Per ${targetName}: totale fatturato/lavorato ${formatMoney(billed, 'EUR')} (Netto modella ${formatMoney(net, 'EUR')}, Spese pass-through ${formatMoney(expenses, 'EUR')}, Guadagno Reale Agenzia ${formatMoney(profit, 'EUR')}). Residuo non pagato: ${formatMoney(unpaid, 'EUR')}.`
          : `${targetName} è presente in rubrica ma non ha ancora transazioni o fatture registrate in Accounting.`,
        matchedModelIds: [],
        matchedProjectIds: [],
        matchedEventIds: [],
        matchedClientIds: matchedClient ? [matchedClient.id] : [],
        matchedInvoiceIds: clientInvoices.map((i) => i.id),
        matchedPackageIds: [],
        actions,
        source: 'local',
        notice,
      };
    }

    if (lower.includes('insolut') || lower.includes('non pagat') || lower.includes('scadut') || lower.includes('fattur')) {
      const targetInvoices = summary.invoices.filter((i) =>
        lower.includes('scadut') ? i.daysOverdue > 0 : lower.includes('pagat') && !lower.includes('non pagat') ? i.status === 'paid' : i.status !== 'paid',
      );
      const totalAmt = targetInvoices.reduce((s, i) => s + i.total, 0);
      const actions: CommandAiAction[] = targetInvoices.slice(0, 2).map((inv) => ({
        type: 'open_invoice',
        label: `Apri ${inv.invoiceNumber} — ${inv.client}`,
        invoiceId: inv.id,
      }));
      actions.push({
        type: 'open_accounting_tab',
        label: 'Apri tutte le Fatture',
        tab: 'invoices',
      });
      return {
        answer:
          targetInvoices.length > 0
            ? `Ho trovato ${targetInvoices.length} fattur${targetInvoices.length === 1 ? 'a corrispondente' : 'e corrispondenti'} per un totale nominale di ${formatMoney(totalAmt, 'EUR')}: ${targetInvoices.map((i) => `${i.invoiceNumber} (${i.client})`).join(', ')}.`
            : 'Nessuna fattura trovata con i criteri richiesti.',
        matchedModelIds: [],
        matchedProjectIds: [],
        matchedEventIds: [],
        matchedClientIds: [],
        matchedInvoiceIds: targetInvoices.map((i) => i.id),
        matchedPackageIds: [],
        actions,
        source: 'local',
        notice,
      };
    }
  }

  // 4. PASSPORT / VISA / COMPLIANCE
  if (lower.includes('passaport') || lower.includes('vist') || lower.includes('compliance') || lower.includes('document')) {
    const expiring = summary.models.filter((m) => {
      const passDays = m.passportExpiry ? daysBetween(today, m.passportExpiry) : null;
      const visaDays = m.visaExpiry ? daysBetween(today, m.visaExpiry) : null;
      return (
        (passDays !== null && passDays <= 90) ||
        (visaDays !== null && visaDays <= 90) ||
        !m.passportExpiry
      );
    });
    return {
      answer:
        expiring.length > 0
          ? `${expiring.length} modell${expiring.length === 1 ? 'a ha' : 'e hanno'} documenti mancanti o in scadenza entro 90 giorni: ${expiring.slice(0, 5).map((m) => m.name).join(', ')}${expiring.length > 5 ? '…' : ''}.`
          : 'Tutti i passaporti e visti registrati risultano validi oltre i 90 giorni.',
      matchedModelIds: expiring.map((m) => m.id),
      matchedProjectIds: [],
      matchedEventIds: [],
      matchedClientIds: [],
      matchedInvoiceIds: [],
      matchedPackageIds: [],
      actions: [
        {
          type: 'open_compliance',
          label: 'Apri Compliance Center',
        },
        ...(expiring.length > 0
          ? [
              {
                type: 'open_models_browser' as const,
                label: `Mostra queste ${expiring.length} modelle nel Browser`,
                modelIds: expiring.map((m) => m.id),
              },
            ]
          : []),
      ],
      source: 'local',
      notice,
    };
  }

  // 5. USAGE RIGHTS / EXCLUSIVITY RADAR
  if (lower.includes('diritt') || lower.includes('esclusiv') || lower.includes('usage') || lower.includes('buyout') || lower.includes('rinnov')) {
    const expiring = summary.usageRights.filter((ur) => ur.status === 'expiring' || ur.status === 'expired');
    return {
      answer:
        expiring.length > 0
          ? `Ci sono ${expiring.length} contratti diritti/esclusive scaduti o in scadenza: ${expiring.slice(0, 4).map((u) => `${u.modelName} (${u.client})`).join(', ')}.`
          : `Monitorati ${summary.usageRights.length} contratti diritti: nessuno in scadenza critica al momento.`,
      matchedModelIds: expiring.map((u) => u.modelId),
      matchedProjectIds: [],
      matchedEventIds: [],
      matchedClientIds: [],
      matchedInvoiceIds: [],
      matchedPackageIds: [],
      actions: [{ type: 'open_usage_radar', label: 'Apri Usage & Exclusivity Radar' }],
      source: 'local',
      notice,
    };
  }

  // 6. SMART PACKAGE BUILDER
  if (lower.includes('package') || lower.includes('pacchetto') || lower.includes('casting room')) {
    return {
      answer: `Posso costruire uno Smart Package automatico partendo dal tuo brief: "${raw}".`,
      matchedModelIds: [],
      matchedProjectIds: [],
      matchedEventIds: [],
      matchedClientIds: [],
      matchedInvoiceIds: [],
      matchedPackageIds: [],
      actions: [
        {
          type: 'open_ai_package_builder',
          label: 'Apri AI Smart Package Builder',
          brief: raw,
        },
        {
          type: 'navigate',
          label: 'Vai a Packages',
          view: 'packages',
        },
      ],
      source: 'local',
      notice,
    };
  }

  // 7. TRAIT + AVAILABILITY MODEL QUERY ("Chi ha i capelli biondi ed è libera questa settimana?")
  const eyesRules: Array<[string[], string]> = [
    [['blu/verdi', 'blu-verdi', 'verdi/blu', 'verdi-blu', 'blue/green', 'blue-green', 'green/blue'], 'Blu/Verdi'],
    [['occhi verdi', 'verde', 'verdi', 'green'], 'Verdi'],
    [['occhi azzurri', 'azzurr', 'blu', 'blue'], 'Azzurri'],
    [['occhi marroni', 'marron', 'scuri', 'brown'], 'Marroni'],
    [['occhi hazel', 'occhi nocciola', 'nocciola', 'hazel'], 'Hazel'],
    [['occhi grigi', 'grigi', 'grey'], 'Grigi'],
    [['occhi neri', 'black eyes'], 'Neri'],
  ];
  const hairRules: Array<[string[], string]> = [
    [['platino', 'platinum'], 'Platino'],
    [['cenere', 'ash'], 'Cenere'],
    [['biondo scuro', 'dark blonde'], 'Biondo scuro'],
    [['biond', 'blonde', 'blond'], 'Biondo'],
    [['castano scuro', 'dark brown'], 'Castano scuro'],
    [['castano chiaro', 'light brown'], 'Castano chiaro'],
    [['castan', 'brunette', 'brown hair'], 'Castano'],
    [['neri', 'nero', 'mora', 'black hair'], 'Neri'],
  ];
  const wantEyes = eyesRules.find(([toks]) => toks.some((t) => lower.includes(t)))?.[1];
  const wantHair = hairRules.find(([toks]) => toks.some((t) => lower.includes(t)))?.[1];
  const wantHairstyle = (
    [
      [['rasat', 'buzz'], 'Rasati'],
      [['treccin', 'braid'], 'Treccine'],
      [['afro'], 'Afro'],
      [['capelli corti', 'corti'], 'Corti'],
      [['capelli medi', 'medi'], 'Medi'],
      [['capelli lunghi', 'lunghi'], 'Lunghi'],
    ] as Array<[string[], string]>
  ).find(([toks]) => toks.some((t) => lower.includes(t)))?.[1];
  const wantFreeWeek = lower.includes('questa settimana') || lower.includes('settimana');
  const wantFree = lower.includes('liber') || lower.includes('disponibil') || lower.includes('free');
  const dateHint = resolveDateHint(lower, today);
  const heightMatch = lower.match(/(?:più alta di|oltre|sopra|>=|>|almeno)\s*(1[6-9]\d|20\d)/);
  const heightMin = heightMatch ? Number(heightMatch[1]) : null;
  const wantInTown = lower.includes('in town') || lower.includes('in città');
  const wantCity = ['milano', 'parigi', 'londra', 'new york', 'roma'].find((c) => lower.includes(c));
  const wantDiv = (
    [
      ['men', 'Men'],
      ['uomo', 'Men'],
      ['uomini', 'Men'],
      ['women', 'Women'],
      ['donna', 'Women'],
      ['donne', 'Women'],
    ] as Array<[string, string]>
  ).find(([k]) => lower.includes(k))?.[1];
  const wantDept = (
    [
      ['new face', 'New Faces'],
      ['image', 'Image'],
      ['main', 'Main'],
    ] as Array<[string, string]>
  ).find(([k]) => lower.includes(k))?.[1];
  const wantTags = ['editorial', 'runway', 'beauty', 'commercial', 'luxury', 'swimwear', 'lingerie', 'street', 'fitness', 'bridal'].filter((t) =>
    lower.includes(t),
  );
  const wantTraits = [
    ['lentiggini', 'lentiggini'],
    ['tatuag', 'tatuaggi'],
    ['piercing', 'piercing'],
    ['sportiv', 'sportiva'],
  ].filter(([k]) => lower.includes(k)).map(([, v]) => v);

  const ethnicityRules: Array<[RegExp, string]> = [
    [/\b(european|white|europe[aoei]|caucasic(?:h[ei]|[aoei])?)\b/i, 'European / White'],
    [/\b(black|african|ner[ae]|african[aoei])\b/i, 'Black / African Descent'],
    [/\b(southeast asian|sud-?est asiatic(?:h[ei]|[aoei])?)\b/i, 'Southeast Asian'],
    [/\b(south asian|sud asiatic(?:h[ei]|[aoei])?|indian[aoei]?)\b/i, 'South Asian'],
    [/\b(east asian|asiatic(?:h[ei]|[aoei])?|asian|giappones[ei]|cines[ei]|corean[aoei])\b/i, 'East Asian'],
    [/\b(middle eastern|north african|medioriental[ei]|nordafrican[aoei]|arab[aoei])\b/i, 'Middle Eastern / North African'],
    [/\b(hispanic|latin[aoei]|ispanic(?:h[ei]|[aoei])?)\b/i, 'Hispanic / Latina'],
    [/\b(indigenous|native|indigen[aoei]|nativ[aoei])\b/i, 'Indigenous / Native'],
    [/\b(pacific islander|polinesian[aoei]|pacifico)\b/i, 'Pacific Islander'],
    [/\b(mixed|multiracial|mist[ae]|meticc[ia]?|mulatt[aoei])\b/i, 'Mixed / Multiracial'],
  ];
  const wantEthnicity = ethnicityRules.find(([rx]) => rx.test(lower))?.[1];
  const hasModelConstraint = Boolean(
    wantEyes || wantHair || wantHairstyle || wantEthnicity || wantFree || wantFreeWeek || dateHint || heightMin || wantInTown || wantCity || wantDiv || wantDept || wantTags.length || wantTraits.length,
  );

  if (hasModelConstraint) {
    const matchedModels = summary.models.filter((m) => {
      if (wantEyes && !m.eyes.toLowerCase().includes(wantEyes.toLowerCase())) return false;
      if (wantHair && !m.hair.toLowerCase().includes(wantHair.toLowerCase())) return false;
      if (wantHairstyle && m.hairstyle !== wantHairstyle) return false;
      if (wantEthnicity && (m.ethnicity ?? '').toLowerCase() !== wantEthnicity.toLowerCase()) return false;
      if (heightMin && m.heightCm < heightMin) return false;
      if (wantInTown && m.status !== 'in-town') return false;
      if (wantCity && !m.city.toLowerCase().includes(wantCity)) return false;
      if (wantDiv && m.division !== wantDiv) return false;
      if (wantDept && !((m as { departments?: string[] }).departments ?? []).includes(wantDept)) return false;
      if (wantTags.length && !wantTags.some((t) => m.tags.some((mt) => mt.toLowerCase().includes(t)))) return false;
      if (wantTraits.length && !wantTraits.every((tr) => m.traits.includes(tr))) return false;
      if (wantFree && dateHint && m.busyDates.includes(dateHint.date)) return false;
      if ((wantFreeWeek || (wantFree && !dateHint)) && m.weekBusyDates.length > 0) return false;
      return true;
    });

    const ids = matchedModels.map((m) => m.id);
    const names = matchedModels.slice(0, 6).map((m) => m.name).join(', ');
    const availabilityText = dateHint
      ? ` ${ids.length === 1 ? 'libera' : 'libere'} il ${dateHint.label}`
      : wantFreeWeek || wantFree
      ? ` ${ids.length === 1 ? 'libera' : 'libere'} questa settimana`
      : '';

    const actions: CommandAiAction[] = [];
    if (ids.length > 0) {
      actions.push({
        type: 'open_models_browser',
        label: ids.length === 1 ? 'Apri questa modella nel Browser' : `Apri queste ${ids.length} modelle nel Browser`,
        modelIds: ids,
      });
      actions.push({
        type: 'create_package_from_models',
        label: ids.length === 1 ? 'Crea Package con questa modella' : `Crea Package con queste ${ids.length} modelle`,
        modelIds: ids,
      });
    } else {
      actions.push({
        type: 'navigate',
        label: 'Apri Models Browser',
        view: 'browser',
      });
    }

    return {
      answer:
        ids.length > 0
          ? `Ho trovato ${ids.length} modell${ids.length === 1 ? 'a corrispondente' : 'e corrispondenti'}${availabilityText}: ${names}${ids.length > 6 ? '…' : ''}.`
          : `Nessuna modella soddisfa tutti i criteri richiesti${availabilityText}. Prova a rimuovere un vincolo.`,
      matchedModelIds: ids,
      matchedProjectIds: [],
      matchedEventIds: [],
      matchedClientIds: [],
      matchedInvoiceIds: [],
      matchedPackageIds: [],
      actions,
      source: 'local',
      notice,
    };
  }

  // 8. GENERAL FULL-DATABASE KEYWORD FALLBACK
  const tokens = lower.split(/\s+/).filter((t) => t.length >= 3);
  const mHits = summary.models.filter((m) => {
    const blob = `${m.name} ${m.city} ${m.motherAgency} ${m.eyes} ${m.hair} ${m.hairstyle} ${m.ethnicity ?? ''} ${m.tags.join(' ')} ${m.notes ?? ''}`.toLowerCase();
    return tokens.some((t) => blob.includes(t));
  });
  const pHits = summary.projects.filter((p) => {
    const blob = `${p.title} ${p.client} ${p.booker} ${p.notes ?? ''}`.toLowerCase();
    return tokens.some((t) => blob.includes(t));
  });
  const cHits = summary.clients.filter((c) => {
    const blob = `${c.name} ${c.clientType} ${c.email} ${c.city ?? ''}`.toLowerCase();
    return tokens.some((t) => blob.includes(t));
  });
  const iHits = summary.invoices.filter((i) => {
    const blob = `${i.invoiceNumber} ${i.client} ${i.status}`.toLowerCase();
    return tokens.some((t) => blob.includes(t));
  });
  const pkgHits = summary.packages.filter((p) => {
    const blob = `${p.title} ${p.client} ${p.booker}`.toLowerCase();
    return tokens.some((t) => blob.includes(t));
  });

  const parts: string[] = [];
  if (mHits.length) parts.push(`${mHits.length} modell${mHits.length === 1 ? 'a' : 'e'}`);
  if (pHits.length) parts.push(`${pHits.length} progett${pHits.length === 1 ? 'o' : 'i'}`);
  if (cHits.length) parts.push(`${cHits.length} client${cHits.length === 1 ? 'e' : 'i'}`);
  if (iHits.length) parts.push(`${iHits.length} fattur${iHits.length === 1 ? 'a' : 'e'}`);
  if (pkgHits.length) parts.push(`${pkgHits.length} package`);

  const actions: CommandAiAction[] = [];
  if (mHits.length > 0) {
    actions.push({
      type: 'open_models_browser',
      label: `Apri ${mHits.length} modelle nel Browser`,
      modelIds: mHits.map((m) => m.id),
    });
  }
  if (pHits[0]) {
    actions.push({
      type: 'open_project',
      label: `Apri progetto "${pHits[0].title}"`,
      projectId: pHits[0].id,
    });
  }
  if (cHits[0]) {
    actions.push({
      type: 'open_client',
      label: `Apri cliente ${cHits[0].name}`,
      clientId: cHits[0].id,
      clientName: cHits[0].name,
    });
  }
  if (iHits[0]) {
    actions.push({
      type: 'open_invoice',
      label: `Apri fattura ${iHits[0].invoiceNumber}`,
      invoiceId: iHits[0].id,
    });
  }
  if (pkgHits[0]) {
    actions.push({
      type: 'open_package',
      label: `Apri package "${pkgHits[0].title}"`,
      packageId: pkgHits[0].id,
    });
  }

  return {
    answer:
      parts.length > 0
        ? `Per "${raw}" ho trovato nel gestionale: ${parts.join(', ')}. Scegli un'azione qui sotto per aprirli subito.`
        : `Nessuna corrispondenza diretta per "${raw}". Prova a chiedere per colore occhi/capelli, disponibilità, nome cliente, fatturato o scadenze documenti.`,
    matchedModelIds: mHits.map((m) => m.id),
    matchedProjectIds: pHits.map((p) => p.id),
    matchedEventIds: [],
    matchedClientIds: cHits.map((c) => c.id),
    matchedInvoiceIds: iHits.map((i) => i.id),
    matchedPackageIds: pkgHits.map((p) => p.id),
    actions,
    source: 'local',
    notice,
  };
}

export async function runGlobalCommandAi(
  query: string,
  summary: CommandDatabaseSummary,
  today: string,
  lang: 'it' | 'en' = 'it',
): Promise<GlobalCommandAiResponse> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 18000);

  try {
    const res = await fetch('/api/gemini/command', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, context: summary, today, lang }),
      signal: controller.signal,
    });

    if (!res.ok) {
      let errMsg = '';
      try {
        const errJson = (await res.json()) as { error?: string };
        errMsg = errJson.error || '';
      } catch {
        errMsg = '';
      }
      const fallbackResult = interpretCommandLocally(
        query,
        summary,
        today,
        errMsg ||
          (lang === 'en'
            ? 'Gemini service temporarily unavailable — using local engine.'
            : 'Servizio Gemini momentaneamente non disponibile — usato interprete locale.'),
      );
      if (lang === 'en') {
        const enParts: string[] = [];
        if (fallbackResult.matchedModelIds.length) enParts.push(`${fallbackResult.matchedModelIds.length} model(s)`);
        if (fallbackResult.matchedClientIds.length) enParts.push(`${fallbackResult.matchedClientIds.length} client(s)`);
        if (fallbackResult.matchedProjectIds.length) enParts.push(`${fallbackResult.matchedProjectIds.length} project(s)`);
        if (fallbackResult.matchedInvoiceIds.length) enParts.push(`${fallbackResult.matchedInvoiceIds.length} invoice(s)`);
        if (fallbackResult.matchedPackageIds.length) enParts.push(`${fallbackResult.matchedPackageIds.length} package(s)`);
        fallbackResult.answer = enParts.length
          ? `Found for "${query}": ${enParts.join(', ')}. Choose an action below to open immediately.`
          : `No direct match for "${query}". Try asking about eye/hair color, availability, client name, revenue, or expiring documents.`;
      }
      return fallbackResult;
    }

    const data = (await res.json()) as {
      source: 'gemini';
      modelUsed: string;
      result: {
        answer: string;
        matchedModelIds: string[];
        matchedProjectIds: string[];
        matchedEventIds: string[];
        matchedClientIds: string[];
        matchedInvoiceIds: string[];
        matchedPackageIds: string[];
        actions: CommandAiAction[];
      };
    };

    return {
      ...data.result,
      source: 'gemini',
      modelUsed: data.modelUsed,
    };
  } catch {
    const fallbackResult = interpretCommandLocally(
      query,
      summary,
      today,
      lang === 'en'
        ? 'Gemini connection unreachable — using local engine.'
        : 'Connessione Gemini non raggiungibile — usato interprete locale.',
    );
    if (lang === 'en') {
      const enParts: string[] = [];
      if (fallbackResult.matchedModelIds.length) enParts.push(`${fallbackResult.matchedModelIds.length} model(s)`);
      if (fallbackResult.matchedClientIds.length) enParts.push(`${fallbackResult.matchedClientIds.length} client(s)`);
      if (fallbackResult.matchedProjectIds.length) enParts.push(`${fallbackResult.matchedProjectIds.length} project(s)`);
      if (fallbackResult.matchedInvoiceIds.length) enParts.push(`${fallbackResult.matchedInvoiceIds.length} invoice(s)`);
      if (fallbackResult.matchedPackageIds.length) enParts.push(`${fallbackResult.matchedPackageIds.length} package(s)`);
      fallbackResult.answer = enParts.length
        ? `Found for "${query}": ${enParts.join(', ')}. Choose an action below to open immediately.`
        : `No direct match for "${query}". Try asking about eye/hair color, availability, client name, revenue, or expiring documents.`;
    }
    return fallbackResult;
  } finally {
    clearTimeout(timeout);
  }
}

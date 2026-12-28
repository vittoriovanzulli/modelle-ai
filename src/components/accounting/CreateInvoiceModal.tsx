import { useMemo, useState } from 'react';
import { Check, FileText, X } from 'lucide-react';
import type { Model } from '../../lib/types';
import { getProjectBillingClient, type BookingProject } from '../../lib/bookingTypes';
import type { ClientBrand } from '../../lib/contactsTypes';
import {
  CLIENT_BILLING_DIRECTORY,
  computeDueDate,
  CURRENCY_RATES,
  DEFAULT_PAYMENT_TERMS_OPTIONS,
  formatMoney,
  getInvoiceLineSection,
  getTransactionCategoryBadge,
  getTransactionCategoryLabel,
  getTransactionClientAgencyFee,
  getTransactionClientBilled,
  isExpenseCategory,
  round2,
  type AccountingTransaction,
  type BankAccount,
  type Currency,
  type Invoice,
  type InvoiceLine,
  type PaymentTerms,
} from '../../lib/accountingTypes';
import { ACCOUNTING_TODAY } from '../../lib/accountingSeed';

interface Props {
  transactions: AccountingTransaction[];
  models: Model[];
  projects: BookingProject[];
  bankAccounts: BankAccount[];
  contactsClients?: ClientBrand[];
  existingInvoicesCount: number;
  initialClient?: string;
  initialProjectIds?: string[];
  initialSelectedIds?: string[];
  paymentTermsOptions?: string[];
  onCreate: (invoice: Invoice, txIds: string[]) => void;
  onClose: () => void;
}

const UNASSIGNED_PROJECT_KEY = '__unassigned__';

function getTxProjectKey(tx: AccountingTransaction): string {
  return tx.projectId || UNASSIGNED_PROJECT_KEY;
}

export default function CreateInvoiceModal({
  transactions,
  models,
  projects,
  bankAccounts,
  contactsClients = [],
  existingInvoicesCount,
  initialClient,
  initialProjectIds,
  initialSelectedIds,
  paymentTermsOptions = [],
  onCreate,
  onClose,
}: Props) {
  const availablePaymentTerms = useMemo(
    () => (paymentTermsOptions.length > 0 ? paymentTermsOptions : DEFAULT_PAYMENT_TERMS_OPTIONS),
    [paymentTermsOptions],
  );
  const billableUninvoiced = useMemo(
    () => transactions.filter((t) => t.billable && !t.invoiced),
    [transactions],
  );

  const projectMap = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects],
  );

  const getTxBillingClient = (tx: AccountingTransaction): string => {
    const proj = tx.projectId ? projectMap.get(tx.projectId) : undefined;
    return proj ? getProjectBillingClient(proj) : tx.client;
  };

  const resolveClientFiscal = (billingName: string): { vat: string; address: string; isItalianVat: boolean } => {
    const key = billingName.trim().toLowerCase();
    const fromContacts = contactsClients.find(
      (c) =>
        (c.legalName?.trim().toLowerCase() === key && key.length > 0) ||
        c.name.trim().toLowerCase() === key,
    );
    if (fromContacts) {
      const vat = fromContacts.vatNumber?.trim() || 'Da completare';
      const address = fromContacts.billingAddress?.trim() || 'Indirizzo cliente';
      const isItalianVat =
        vat.toUpperCase().startsWith('IT') ||
        (fromContacts.country?.trim().toLowerCase() === 'italia' || !fromContacts.country);
      return { vat, address, isItalianVat };
    }
    const dirMatch =
      CLIENT_BILLING_DIRECTORY[billingName] ??
      Object.values(CLIENT_BILLING_DIRECTORY).find((d) => d.client.toLowerCase() === key);
    if (dirMatch) {
      return {
        vat: dirMatch.vat,
        address: dirMatch.address,
        isItalianVat: dirMatch.vat.toUpperCase().startsWith('IT'),
      };
    }
    return {
      vat: 'Da completare',
      address: 'Indirizzo cliente',
      isItalianVat: billingName !== 'Dior',
    };
  };

  const clients = useMemo(
    () => Array.from(new Set(billableUninvoiced.map((t) => getTxBillingClient(t)))).sort(),
    [billableUninvoiced, projectMap],
  );

  const initialResolvedClient = (() => {
    if (initialClient && clients.includes(initialClient)) return initialClient;
    if (initialProjectIds?.length) {
      const proj = projectMap.get(initialProjectIds[0]);
      const bc = getProjectBillingClient(proj);
      if (bc && clients.includes(bc)) return bc;
    }
    return initialClient || clients[0] || '';
  })();

  const [client, setClient] = useState<string>(initialResolvedClient);
  const [selectedProjectIds, setSelectedProjectIds] = useState<string[]>(() => {
    const forClient = billableUninvoiced.filter((t) => getTxBillingClient(t) === initialResolvedClient);
    const availableKeys = Array.from(new Set(forClient.map(getTxProjectKey)));
    if (initialProjectIds?.length) {
      const matched = initialProjectIds.filter((pid) => availableKeys.includes(pid));
      if (matched.length > 0) return matched;
    }
    if (initialSelectedIds?.length) {
      const inferred = Array.from(
        new Set(
          forClient
            .filter((t) => initialSelectedIds.includes(t.id))
            .map(getTxProjectKey),
        ),
      );
      if (inferred.length > 0) return inferred;
    }
    return availableKeys;
  });
  const [selectedIds, setSelectedIds] = useState<string[]>(() => {
    const forClient = billableUninvoiced.filter((t) => getTxBillingClient(t) === initialResolvedClient);
    if (initialSelectedIds?.length) {
      return forClient.filter((t) => initialSelectedIds.includes(t.id)).map((t) => t.id);
    }
    if (initialProjectIds?.length) {
      return forClient.filter((t) => initialProjectIds.includes(getTxProjectKey(t))).map((t) => t.id);
    }
    return forClient.map((t) => t.id);
  });
  const [currency, setCurrency] = useState<Currency>('EUR');
  const [paymentTerms, setPaymentTerms] = useState<PaymentTerms>(
    () => availablePaymentTerms.find((t) => t.toUpperCase() === 'NET 30') ?? availablePaymentTerms[0] ?? 'NET 30',
  );
  const [bankAccountId, setBankAccountId] = useState(bankAccounts[0]?.id ?? '');
  const [groupAgencyFees, setGroupAgencyFees] = useState(true);
  const [issueDate, setIssueDate] = useState(ACCOUNTING_TODAY);
  const [vatPct, setVatPct] = useState(
    resolveClientFiscal(initialResolvedClient).isItalianVat ? 22 : 0,
  );
  const [invoiceNumber, setInvoiceNumber] = useState(
    `MN-2026-${String(42 + existingInvoicesCount).padStart(3, '0')}`,
  );
  const [notes, setNotes] = useState('');

  const modelMap = useMemo(() => new Map(models.map((m) => [m.id, m])), [models]);
  const clientTxs = useMemo(
    () => billableUninvoiced.filter((t) => getTxBillingClient(t) === client),
    [billableUninvoiced, client, projectMap],
  );

  // All projects belonging to the selected billing client with ready-to-bill items
  const clientProjects = useMemo(() => {
    const grouped = new Map<string, { key: string; title: string; brand: string; count: number; totalEur: number }>();
    for (const tx of clientTxs) {
      const key = getTxProjectKey(tx);
      const proj = tx.projectId ? projectMap.get(tx.projectId) : undefined;
      const title =
        key === UNASSIGNED_PROJECT_KEY
          ? 'Voci senza progetto collegato'
          : proj?.title || `Progetto ${key}`;
      const brand = proj?.client || tx.client;
      const existing = grouped.get(key);
      const billed = getTransactionClientBilled(tx);
      if (existing) {
        existing.count += 1;
        existing.totalEur = round2(existing.totalEur + billed);
      } else {
        grouped.set(key, { key, title, brand, count: 1, totalEur: round2(billed) });
      }
    }
    return Array.from(grouped.values()).sort((a, b) => a.title.localeCompare(b.title));
  }, [clientTxs, projectMap]);

  // Transactions strictly matching the checked project(s)
  const visibleTxs = useMemo(
    () => clientTxs.filter((t) => selectedProjectIds.includes(getTxProjectKey(t))),
    [clientTxs, selectedProjectIds],
  );

  const handleClientChange = (nextClient: string) => {
    setClient(nextClient);
    const forClient = billableUninvoiced.filter((t) => getTxBillingClient(t) === nextClient);
    setSelectedProjectIds(Array.from(new Set(forClient.map(getTxProjectKey))));
    setSelectedIds(forClient.map((t) => t.id));
    setVatPct(resolveClientFiscal(nextClient).isItalianVat ? 22 : 0);
  };

  const toggleProject = (projKey: string) => {
    const isChecked = selectedProjectIds.includes(projKey);
    const projTxIds = clientTxs.filter((t) => getTxProjectKey(t) === projKey).map((t) => t.id);
    if (isChecked) {
      setSelectedProjectIds((prev) => prev.filter((k) => k !== projKey));
      setSelectedIds((prev) => prev.filter((id) => !projTxIds.includes(id)));
    } else {
      setSelectedProjectIds((prev) => [...prev, projKey]);
      setSelectedIds((prev) => Array.from(new Set([...prev, ...projTxIds])));
    }
  };

  const selectOnlyProject = (projKey: string) => {
    setSelectedProjectIds([projKey]);
    setSelectedIds(clientTxs.filter((t) => getTxProjectKey(t) === projKey).map((t) => t.id));
  };

  const selectAllProjects = () => {
    setSelectedProjectIds(clientProjects.map((p) => p.key));
    setSelectedIds(clientTxs.map((t) => t.id));
  };

  const clearAllProjects = () => {
    setSelectedProjectIds([]);
    setSelectedIds([]);
  };

  const toggleId = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const rate = CURRENCY_RATES[currency];
  const selectedTxs = visibleTxs.filter((t) => selectedIds.includes(t.id));
  const includedProjectTitles = useMemo(() => {
    const ids = Array.from(new Set(selectedTxs.map((t) => t.projectId).filter(Boolean)));
    return ids.map((id) => projectMap.get(id)?.title || id);
  }, [selectedTxs, projectMap]);
  const includedBrandNames = useMemo(() => {
    const ids = Array.from(new Set(selectedTxs.map((t) => t.projectId).filter(Boolean)));
    const brands = ids
      .map((id) => projectMap.get(id)?.client?.trim())
      .filter((b): b is string => Boolean(b));
    return Array.from(new Set(brands));
  }, [selectedTxs, projectMap]);

  const lines = useMemo<InvoiceLine[]>(() => {
    const honorariumLines: InvoiceLine[] = [];
    const agencyFeeLines: InvoiceLine[] = [];
    const expenseLines: InvoiceLine[] = [];
    let groupedFee = 0;

    for (const tx of selectedTxs) {
      const m = modelMap.get(tx.modelId);
      const convertedAmount = round2(tx.amount * rate);

      if (tx.category === 'agency_fee') {
        if (groupAgencyFees) {
          groupedFee += convertedAmount;
        } else {
          agencyFeeLines.push({
            id: `il-fee-${tx.id}`,
            description: `${m ? `${m.name} — ` : ''}${tx.description}`,
            modelId: tx.modelId,
            category: 'agency_fee',
            amount: convertedAmount,
            isAgencyFee: true,
            section: 'agency_fee',
          });
        }
        continue;
      }

      if (isExpenseCategory(tx.category)) {
        expenseLines.push({
          id: `il-exp-${tx.id}`,
          description: `${m ? `${m.name} — ` : ''}${tx.description}`,
          modelId: tx.modelId,
          category: tx.category,
          amount: convertedAmount,
          section: 'expense',
        });
        continue;
      }

      // Tipo A: Work Day / Work Day + Usages / Buyout — emit Honorarium + inline Client Agency Fee
      const usageSuffix = tx.usageDetails ? ` (${tx.usageDetails})` : '';
      const lineDesc = `${m ? `${m.name} — ` : ''}${tx.description}${usageSuffix}`;
      honorariumLines.push({
        id: `il-${tx.id}`,
        description: lineDesc,
        modelId: tx.modelId,
        category: tx.category,
        amount: convertedAmount,
        section: 'honorarium',
      });

      const inlineFeeEur = getTransactionClientAgencyFee(tx);
      if (inlineFeeEur > 0) {
        const convertedFee = round2(inlineFeeEur * rate);
        if (groupAgencyFees) {
          groupedFee += convertedFee;
        } else {
          const pctLabel = typeof tx.clientAgencyFeePct === 'number' ? ` ${tx.clientAgencyFeePct}%` : '';
          agencyFeeLines.push({
            id: `il-fee-${tx.id}`,
            description: `Agency Service Fee${pctLabel} — ${m ? `${m.name} · ` : ''}${tx.description}${usageSuffix}`,
            modelId: tx.modelId,
            category: 'agency_fee',
            amount: convertedFee,
            isAgencyFee: true,
            section: 'agency_fee',
          });
        }
      }
    }

    if (groupAgencyFees && groupedFee > 0) {
      agencyFeeLines.push({
        id: 'il-grouped-fee',
        description: 'Agency Service Fees (raggruppate)',
        category: 'grouped_agency_fee',
        amount: round2(groupedFee),
        isAgencyFee: true,
        section: 'agency_fee',
      });
    }

    return [...honorariumLines, ...agencyFeeLines, ...expenseLines];
  }, [selectedTxs, modelMap, rate, groupAgencyFees]);

  const sectionTotals = useMemo(() => {
    let honorariums = 0;
    let agencyFees = 0;
    let expenses = 0;
    for (const l of lines) {
      const sec = getInvoiceLineSection(l);
      if (sec === 'honorarium') honorariums += l.amount;
      else if (sec === 'agency_fee') agencyFees += l.amount;
      else expenses += l.amount;
    }
    return {
      honorariums: round2(honorariums),
      agencyFees: round2(agencyFees),
      feesTotal: round2(honorariums + agencyFees),
      expenses: round2(expenses),
    };
  }, [lines]);

  const subtotal = round2(lines.reduce((s, l) => s + l.amount, 0));
  const vatAmount = round2((subtotal * vatPct) / 100);
  const total = round2(subtotal + vatAmount);
  const dueDate = computeDueDate(issueDate, paymentTerms);

  const handleSubmit = () => {
    if (!client || selectedTxs.length === 0) return;
    const billing = resolveClientFiscal(client);
    const brandSummary = includedBrandNames.join(', ');
    const invoice: Invoice = {
      id: `inv-${Date.now()}`,
      invoiceNumber: invoiceNumber.trim() || `MN-2026-${Date.now().toString().slice(-3)}`,
      issueDate,
      dueDate,
      client,
      brandClient: brandSummary || undefined,
      clientVat: billing.vat,
      clientAddress: billing.address,
      projectIds: Array.from(new Set(selectedTxs.map((t) => t.projectId).filter(Boolean))),
      transactionIds: selectedTxs.map((t) => t.id),
      currency,
      paymentTerms,
      bankAccountId,
      groupAgencyFees,
      status: 'draft',
      lines,
      subtotal,
      vatPct,
      vatAmount,
      total,
      notes:
        notes.trim() ||
        (vatPct === 0 ? 'Operazione non soggetta ad IVA — Reverse Charge UE.' : undefined),
    };
    onCreate(invoice, selectedTxs.map((t) => t.id));
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full max-w-3xl max-h-[90vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 h-14 border-b border-[#E5E5E5] shrink-0">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#111111]" />
            <div>
              <h3 className="text-[14.5px] font-semibold text-[#111111]">Create Invoice</h3>
              <p className="text-[11px] text-[#8A8A8A]">Seleziona le voci fatturabili e configura valuta, termini e banca.</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-md hover:bg-[#F8F8F7]" aria-label="Chiudi">
            <X className="w-4 h-4 text-[#6B6B6B]" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {clients.length === 0 ? (
            <div className="py-12 text-center text-[13px] text-[#8A8A8A]">
              Non ci sono voci marcate come <strong>Billable</strong> in attesa di fatturazione.
            </div>
          ) : (
            <>
              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-1">
                    Intestatario Fattura (Billing Client)
                  </label>
                  <select
                    value={client}
                    onChange={(e) => handleClientChange(e.target.value)}
                    className="w-full px-3 py-2 text-[12.5px] font-medium bg-[#F8F8F7] rounded-lg outline-none border border-transparent focus:bg-white focus:border-[#E5E5E5]"
                  >
                    {clients.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-1">
                    Numero Fattura (Bozza)
                  </label>
                  <input
                    value={invoiceNumber}
                    onChange={(e) => setInvoiceNumber(e.target.value)}
                    className="w-full px-3 py-2 text-[12.5px] font-medium bg-[#F8F8F7] rounded-lg outline-none border border-transparent focus:bg-white focus:border-[#E5E5E5]"
                  />
                </div>
                <div>
                  <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-1">
                    Data Emissione
                  </label>
                  <input
                    type="date"
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                    className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none border border-transparent focus:bg-white focus:border-[#E5E5E5]"
                  />
                </div>
                <div>
                  <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-1">
                    Valuta
                  </label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as Currency)}
                    className="w-full px-3 py-2 text-[12.5px] font-medium bg-[#F8F8F7] rounded-lg outline-none"
                  >
                    <option value="EUR">EUR (€)</option>
                    <option value="USD">USD ($ — 1.08)</option>
                    <option value="GBP">GBP (£ — 0.85)</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-1">
                    Termini di Pagamento
                  </label>
                  <select
                    value={paymentTerms}
                    onChange={(e) => setPaymentTerms(e.target.value as PaymentTerms)}
                    className="w-full px-3 py-2 text-[12.5px] font-medium bg-[#F8F8F7] rounded-lg outline-none"
                  >
                    {availablePaymentTerms.map((term) => {
                      const netMatch = /net\s*(\d+)/i.exec(term);
                      const label = netMatch
                        ? `${term} (scad. ${computeDueDate(issueDate, term)})`
                        : term;
                      return (
                        <option key={term} value={term}>
                          {label}
                        </option>
                      );
                    })}
                  </select>
                </div>
                <div>
                  <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-1">
                    Aliquota IVA (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    value={vatPct}
                    onChange={(e) => setVatPct(Math.max(0, Math.min(30, Number(e.target.value) || 0)))}
                    className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-1">
                    Conto Bancario
                  </label>
                  <select
                    value={bankAccountId}
                    onChange={(e) => setBankAccountId(e.target.value)}
                    className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none"
                  >
                    {bankAccounts.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.label} — {b.iban}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-end">
                  <label className="w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-[#E5E5E5] bg-[#FAFAF9] cursor-pointer text-[11.5px] font-medium text-[#111111]">
                    <input
                      type="checkbox"
                      checked={groupAgencyFees}
                      onChange={(e) => setGroupAgencyFees(e.target.checked)}
                      className="accent-[#111111]"
                    />
                    Group agency fees in a single line
                  </label>
                </div>
              </div>

              {/* Project / Campaign Selector linked to Client */}
              <div className="rounded-xl border border-[#E5E5E5] bg-[#FAFAF9] p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#111111]">
                      Progetto / Campagna associata ({selectedProjectIds.length}/{clientProjects.length})
                    </p>
                    <p className="text-[11px] text-[#8A8A8A]">
                      Seleziona un singolo progetto o spuntane più d&apos;uno di {client} per una fattura cumulativa.
                    </p>
                  </div>
                  {clientProjects.length > 1 && (
                    <div className="flex items-center gap-2 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={selectAllProjects}
                        className="text-[#111111] hover:underline cursor-pointer"
                      >
                        Tutti
                      </button>
                      <span className="text-[#D4D4D4]">·</span>
                      <button
                        type="button"
                        onClick={clearAllProjects}
                        className="text-[#8A8A8A] hover:text-[#111111] cursor-pointer"
                      >
                        Nessuno
                      </button>
                    </div>
                  )}
                </div>

                <div className="grid sm:grid-cols-2 gap-2">
                  {clientProjects.map((proj) => {
                    const checked = selectedProjectIds.includes(proj.key);
                    return (
                      <div
                        key={proj.key}
                        className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border transition-colors ${
                          checked
                            ? 'bg-white border-[#111111]'
                            : 'bg-white/70 border-[#E5E5E5] hover:border-[#C8C8C8]'
                        }`}
                      >
                        <label className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleProject(proj.key)}
                            className="accent-[#111111] shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-[12.5px] font-semibold text-[#111111] truncate">
                              {proj.title}
                            </p>
                            <p className="text-[10.5px] text-[#8A8A8A] tabular-nums truncate">
                              {proj.brand && proj.brand.toLowerCase() !== client.toLowerCase() ? `Brand: ${proj.brand} · ` : ''}
                              {proj.count} {proj.count === 1 ? 'voce' : 'voci'} · {formatMoney(proj.totalEur * rate, currency)}
                            </p>
                          </div>
                        </label>
                        {clientProjects.length > 1 && (
                          <button
                            type="button"
                            onClick={() => selectOnlyProject(proj.key)}
                            className="px-2 py-0.5 rounded-md border border-[#E5E5E5] bg-[#F8F8F7] text-[10px] font-semibold text-[#525252] hover:border-[#111111] hover:text-[#111111] shrink-0 cursor-pointer"
                          >
                            Solo
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Selectable transactions */}
              <div>
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A] mb-2">
                  Transazioni pronte da fatturare ({selectedTxs.length}/{visibleTxs.length})
                </p>
                {visibleTxs.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#D4D4D4] bg-white py-8 text-center text-[12px] text-[#8A8A8A]">
                    Seleziona almeno un progetto sopra per visualizzare le voci fatturabili.
                  </div>
                ) : (
                  <div className="rounded-xl border border-[#E5E5E5] divide-y divide-[#E5E5E5] overflow-hidden">
                    {visibleTxs.map((tx) => {
                      const checked = selectedIds.includes(tx.id);
                      const m = modelMap.get(tx.modelId);
                      const txProjTitle = tx.projectId ? projectMap.get(tx.projectId)?.title : undefined;
                      return (
                        <label
                          key={tx.id}
                          className={`flex items-center gap-3 px-4 py-2.5 text-[12px] cursor-pointer transition-colors ${
                            checked ? 'bg-[#FAFAF9]' : 'bg-white hover:bg-[#FAFAF9]'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleId(tx.id)}
                            className="accent-[#111111]"
                          />
                          <span className="text-[11px] text-[#8A8A8A] w-20 shrink-0 tabular-nums">{tx.date}</span>
                          <span className={`px-2 py-0.5 rounded border text-[9.5px] font-semibold shrink-0 ${getTransactionCategoryBadge(tx.category)}`}>
                            {getTransactionCategoryLabel(tx.category)}
                          </span>
                          <span className="flex-1 min-w-0 text-[#111111] font-medium">
                            <span className="block truncate">
                              {m ? `${m.name} · ` : ''}{tx.description}
                              {selectedProjectIds.length > 1 && txProjTitle && (
                                <span className="ml-1.5 text-[10px] font-normal text-[#8A8A8A]">
                                  [{txProjTitle}]
                                </span>
                              )}
                              {!isExpenseCategory(tx.category) && getTransactionClientAgencyFee(tx) > 0 && (
                                <span className="ml-1.5 text-[10px] font-normal text-[#8A8A8A]">
                                  (+{formatMoney(getTransactionClientAgencyFee(tx) * rate, currency)} Agency Fee)
                                </span>
                              )}
                            </span>
                            {tx.usageDetails && (
                              <span className="block text-[10px] font-normal text-indigo-700 truncate">
                                {tx.usageDetails}
                              </span>
                            )}
                          </span>
                          <span className="font-semibold text-[#111111] tabular-nums">
                            {formatMoney(getTransactionClientBilled(tx) * rate, currency)}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Summary */}
              <div className="rounded-xl border border-[#E5E5E5] bg-[#FAFAF9] p-4 flex flex-wrap items-end justify-between gap-4">
                <div className="flex-1 min-w-[220px] space-y-2">
                  {(includedBrandNames.length > 0 || includedProjectTitles.length > 0) && (
                    <div className="text-[11px] text-[#525252] space-y-0.5">
                      {includedBrandNames.length > 0 && includedBrandNames.some((b) => b.toLowerCase() !== client.toLowerCase()) && (
                        <p>
                          <strong className="text-[#111111]">Rif. Brand / Referente:</strong>{' '}
                          {includedBrandNames.join(', ')}
                        </p>
                      )}
                      {includedProjectTitles.length > 0 && (
                        <p>
                          <strong className="text-[#111111]">
                            {includedProjectTitles.length === 1 ? 'Rif. Progetto:' : 'Rif. Progetti:'}
                          </strong>{' '}
                          {includedProjectTitles.join(', ')}
                        </p>
                      )}
                    </div>
                  )}
                  <div>
                    <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-1">
                      Note in fattura
                    </label>
                    <input
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Es. Riferimento PO cliente, Reverse Charge…"
                      className="w-full px-3 py-1.5 text-[12px] bg-white border border-[#E5E5E5] rounded-lg outline-none"
                    />
                  </div>
                </div>
                <div className="text-right space-y-0.5 text-[12px] min-w-[230px]">
                  <p className="text-[#6B6B6B] flex justify-between gap-4">
                    <span>Onorari &amp; Agency Fee:</span>
                    <span className="font-semibold text-[#111111] tabular-nums">{formatMoney(sectionTotals.feesTotal, currency)}</span>
                  </p>
                  <p className="text-[#6B6B6B] flex justify-between gap-4 text-[11px]">
                    <span>(Onorari {formatMoney(sectionTotals.honorariums, currency)} + Fee {formatMoney(sectionTotals.agencyFees, currency)})</span>
                    <span />
                  </p>
                  <p className="text-[#6B6B6B] flex justify-between gap-4">
                    <span>Rimborsi Spese Documentate:</span>
                    <span className="font-semibold text-[#111111] tabular-nums">{formatMoney(sectionTotals.expenses, currency)}</span>
                  </p>
                  <p className="text-[#6B6B6B] flex justify-between gap-4 pt-1 border-t border-[#E5E5E5]">
                    <span>Imponibile:</span>
                    <span className="font-semibold text-[#111111] tabular-nums">{formatMoney(subtotal, currency)}</span>
                  </p>
                  <p className="text-[#6B6B6B] flex justify-between gap-4">
                    <span>IVA ({vatPct}%):</span>
                    <span className="font-semibold text-[#111111] tabular-nums">{formatMoney(vatAmount, currency)}</span>
                  </p>
                  <p className="text-[16px] font-semibold text-[#111111] pt-1 flex justify-between gap-4 border-t border-[#111111]/20">
                    <span>Totale:</span>
                    <span className="tabular-nums">{formatMoney(total, currency)}</span>
                  </p>
                  <p className="text-[10.5px] text-[#8A8A8A]">Scadenza: {dueDate}</p>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="px-6 py-4 border-t border-[#E5E5E5] flex items-center justify-end gap-2 shrink-0 bg-white">
          <button onClick={onClose} className="px-4 py-2 text-[12.5px] text-[#6B6B6B] hover:text-[#111111]">
            Annulla
          </button>
          <button
            onClick={handleSubmit}
            disabled={selectedTxs.length === 0}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111111] text-white text-[12.5px] font-semibold hover:bg-[#2A2A2A] disabled:opacity-40"
          >
            <Check className="w-3.5 h-3.5" /> Crea Bozza Fattura
          </button>
        </div>
      </div>
    </div>
  );
}

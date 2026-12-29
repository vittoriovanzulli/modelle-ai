import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  FileText,
  Link2,
  Lock,
  Plus,
  ShieldAlert,
  UserPen,
  X,
} from 'lucide-react';
import type { Model } from '../../lib/types';
import { getProjectBillingClient, type BookingProject } from '../../lib/bookingTypes';
import {
  CLIENT_VAT_REGIME_SHORT_LABELS,
  FISCAL_AREA_SHORT_LABELS,
  findClientInCrm,
  isBillingClientValid,
  type ClientBrand,
} from '../../lib/contactsTypes';
import {
  computeDueDate,
  DEFAULT_EXCHANGE_RATE_TO_EUR,
  DEFAULT_PAYMENT_TERMS_OPTIONS,
  foldAgencyFeeLinesForClient,
  formatMoney,
  getClientInvoiceFiscalPreset,
  getInvoiceLineSection,
  getTransactionCategoryBadge,
  getTransactionCategoryLabel,
  getTransactionClientBilled,
  INVOICE_LEGAL_NOTES,
  isExpenseCategory,
  isExpenseClientBillable,
  round2,
  type AccountingTransaction,
  type BankAccount,
  type Currency,
  type Invoice,
  type InvoiceLine,
  type PaymentTerms,
} from '../../lib/accountingTypes';
import { ACCOUNTING_TODAY } from '../../lib/accountingSeed';
import ClientSelector from '../ClientSelector';

interface Props {
  transactions: AccountingTransaction[];
  models: Model[];
  projects: BookingProject[];
  bankAccounts: BankAccount[];
  contactsClients?: ClientBrand[];
  clientTypes?: string[];
  existingInvoicesCount: number;
  initialClient?: string;
  initialProjectIds?: string[];
  initialSelectedIds?: string[];
  paymentTermsOptions?: string[];
  onCreate: (invoice: Invoice, txIds: string[]) => void;
  onSaveClient?: (client: ClientBrand) => void;
  onUpdateProject?: (projectId: string, patch: Partial<BookingProject>) => void;
  onClose: () => void;
}

const UNASSIGNED_PROJECT_KEY = '__unassigned__';

function getTxProjectKey(tx: AccountingTransaction): string {
  return tx.projectId || UNASSIGNED_PROJECT_KEY;
}

function isItalianClientRecord(c?: ClientBrand | null): boolean {
  return getClientInvoiceFiscalPreset(c).vatPct > 0;
}

export default function CreateInvoiceModal({
  transactions,
  models,
  projects,
  bankAccounts,
  contactsClients = [],
  clientTypes = ['Brand', 'Casa di produzione', 'Casting Director', 'Fotografo'],
  existingInvoicesCount,
  initialClient,
  initialProjectIds,
  initialSelectedIds,
  paymentTermsOptions = [],
  onCreate,
  onSaveClient,
  onUpdateProject,
  onClose,
}: Props) {
  const availablePaymentTerms = useMemo(
    () => (paymentTermsOptions.length > 0 ? paymentTermsOptions : DEFAULT_PAYMENT_TERMS_OPTIONS),
    [paymentTermsOptions],
  );

  const billableUninvoiced = useMemo(
    () =>
      transactions.filter(
        (t) => t.billable && !t.invoiced && isExpenseClientBillable(t),
      ),
    [transactions],
  );

  const projectMap = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects],
  );

  // Local immediate overrides so linking/creating a client never empties the current modal selection
  const [projectOverrides, setProjectOverrides] = useState<
    Record<string, { billingClient: string; billingClientId?: string }>
  >({});
  const [txClientOverrides, setTxClientOverrides] = useState<Record<string, string>>({});

  const getEffectiveTxBillingInfo = (
    tx: AccountingTransaction,
  ): { name: string; clientId?: string } => {
    const overrideTx = txClientOverrides[tx.id];
    if (tx.projectId && projectOverrides[tx.projectId]) {
      return {
        name: projectOverrides[tx.projectId].billingClient,
        clientId: projectOverrides[tx.projectId].billingClientId,
      };
    }
    const proj = tx.projectId ? projectMap.get(tx.projectId) : undefined;
    if (proj) {
      return {
        name: getProjectBillingClient(proj),
        clientId: proj.billingClientId,
      };
    }
    return { name: overrideTx || tx.client };
  };

  const getTxBillingClient = (tx: AccountingTransaction): string =>
    getEffectiveTxBillingInfo(tx).name;

  // Groups of uninvoiced billable items by raw billing client label
  const pendingBillingGroups = useMemo(() => {
    const map = new Map<string, { name: string; count: number; total: number }>();
    for (const tx of billableUninvoiced) {
      const name = getTxBillingClient(tx).trim() || 'Senza Cliente';
      const existing = map.get(name);
      const billed = getTransactionClientBilled(tx);
      if (existing) {
        existing.count += 1;
        existing.total = round2(existing.total + billed);
      } else {
        map.set(name, { name, count: 1, total: round2(billed) });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [billableUninvoiced, projectMap, projectOverrides, txClientOverrides]);

  const initialResolvedClient = (() => {
    if (initialClient !== undefined) return initialClient.trim();
    if (initialProjectIds?.length) {
      const proj = projectMap.get(initialProjectIds[0]);
      if (proj) return getProjectBillingClient(proj);
    }
    const firstGroup = pendingBillingGroups[0]?.name || '';
    return firstGroup === 'Senza Cliente' ? '' : firstGroup;
  })();

  const initialCrmMatch = useMemo(() => {
    const proj = initialProjectIds?.length ? projectMap.get(initialProjectIds[0]) : undefined;
    return findClientInCrm(contactsClients, {
      clientId: proj?.billingClientId,
      clientName: initialResolvedClient,
    });
  }, []);

  const [client, setClient] = useState<string>(initialResolvedClient);
  const [linkedClientId, setLinkedClientId] = useState<string | undefined>(initialCrmMatch?.id);

  // Track initial transactions tied to the modal session so associating/creating a CRM client keeps them selected
  const [selectedProjectIds, setSelectedProjectIds] = useState<string[]>(() => {
    const forClient = billableUninvoiced.filter(
      (t) => getTxBillingClient(t).trim().toLowerCase() === initialResolvedClient.toLowerCase(),
    );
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
    const forClient = billableUninvoiced.filter(
      (t) => getTxBillingClient(t).trim().toLowerCase() === initialResolvedClient.toLowerCase(),
    );
    if (initialSelectedIds?.length) {
      return forClient.filter((t) => initialSelectedIds.includes(t.id)).map((t) => t.id);
    }
    if (initialProjectIds?.length) {
      return forClient.filter((t) => initialProjectIds.includes(getTxProjectKey(t))).map((t) => t.id);
    }
    return forClient.map((t) => t.id);
  });

  // Guided resolution inline panels inside the blocking banner
  const [resolutionPanel, setResolutionPanel] = useState<'none' | 'complete' | 'create'>('none');

  // Inline "Completa Dati" form (when client exists in CRM but has missing fiscal fields)
  const [editLegalName, setEditLegalName] = useState('');
  const [editVat, setEditVat] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editSdi, setEditSdi] = useState('');

  // Inline "Crea Nuova Anagrafica" form (when client does NOT exist in CRM)
  const [newName, setNewName] = useState('');
  const [newLegalName, setNewLegalName] = useState('');
  const [newClientType, setNewClientType] = useState(clientTypes[0] ?? 'Brand');
  const [newVat, setNewVat] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newSdi, setNewSdi] = useState('');
  const [newTerms, setNewTerms] = useState(
    availablePaymentTerms.find((t) => t.toUpperCase() === 'NET 30') ?? availablePaymentTerms[0] ?? 'NET 30',
  );
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');

  // Invoice config — initialized automatically from CRM client fiscal profile
  const initialFiscalPreset = getClientInvoiceFiscalPreset(initialCrmMatch);
  const [currency, setCurrency] = useState<Currency>(initialFiscalPreset.defaultCurrency);
  const [exchangeRateToEur, setExchangeRateToEur] = useState<number>(
    initialFiscalPreset.defaultExchangeRateToEur,
  );
  const [paymentTerms, setPaymentTerms] = useState<PaymentTerms>(
    () =>
      initialCrmMatch?.defaultPaymentTerms ||
      availablePaymentTerms.find((t) => t.toUpperCase() === 'NET 30') ||
      availablePaymentTerms[0] ||
      'NET 30',
  );
  const [bankAccountId, setBankAccountId] = useState(bankAccounts[0]?.id ?? '');
  const [issueDate, setIssueDate] = useState(ACCOUNTING_TODAY);
  const [vatPct, setVatPct] = useState(initialFiscalPreset.vatPct);
  const [invoiceNumber, setInvoiceNumber] = useState(
    `MN-2026-${String(42 + existingInvoicesCount).padStart(3, '0')}`,
  );
  const [poReference, setPoReference] = useState('');
  const [notes, setNotes] = useState('');
  const [resolvedBannerMsg, setResolvedBannerMsg] = useState<string | null>(null);

  // REAL CRM VALIDATION — single centralized gate
  const validation = useMemo(
    () =>
      isBillingClientValid({
        clientId: linkedClientId,
        clientName: client,
        clients: contactsClients,
      }),
    [linkedClientId, client, contactsClients],
  );

  const modelMap = useMemo(() => new Map(models.map((m) => [m.id, m])), [models]);

  const clientTxs = useMemo(() => {
    const key = client.trim().toLowerCase();
    return billableUninvoiced.filter((t) => {
      const txClientName = getTxBillingClient(t).trim().toLowerCase();
      const txInfo = getEffectiveTxBillingInfo(t);
      if (linkedClientId && txInfo.clientId === linkedClientId) return true;
      if (key && txClientName === key) return true;
      // Always keep transactions explicitly checked during this modal session
      if (selectedIds.includes(t.id)) return true;
      if (selectedProjectIds.includes(getTxProjectKey(t))) return true;
      return false;
    });
  }, [billableUninvoiced, client, linkedClientId, projectMap, projectOverrides, txClientOverrides, selectedIds, selectedProjectIds]);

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

  const visibleTxs = useMemo(
    () => clientTxs.filter((t) => selectedProjectIds.includes(getTxProjectKey(t))),
    [clientTxs, selectedProjectIds],
  );

  // Links the currently selected project(s) / transactions to a real CRM ClientBrand
  const linkCurrentProjectsToClient = (target: ClientBrand) => {
    const targetName = target.name;
    const realProjectIds = Array.from(
      new Set([
        ...selectedProjectIds.filter((k) => k !== UNASSIGNED_PROJECT_KEY),
        ...selectedIds
          .map((id) => billableUninvoiced.find((t) => t.id === id)?.projectId)
          .filter((pid): pid is string => Boolean(pid)),
      ]),
    );

    if (realProjectIds.length > 0) {
      setProjectOverrides((prev) => {
        const next = { ...prev };
        for (const pid of realProjectIds) {
          next[pid] = { billingClient: targetName, billingClientId: target.id };
        }
        return next;
      });
      if (onUpdateProject) {
        for (const pid of realProjectIds) {
          onUpdateProject(pid, {
            billingClient: targetName,
            billingClientId: target.id,
          });
        }
      }
    }

    if (selectedIds.length > 0) {
      setTxClientOverrides((prev) => {
        const next = { ...prev };
        for (const tid of selectedIds) {
          next[tid] = targetName;
        }
        return next;
      });
    }

    setClient(targetName);
    setLinkedClientId(target.id);
    if (target.defaultPaymentTerms) {
      setPaymentTerms(target.defaultPaymentTerms);
    }
    const preset = getClientInvoiceFiscalPreset(target);
    setVatPct(preset.vatPct);
    setCurrency(preset.defaultCurrency);
    setExchangeRateToEur(preset.defaultExchangeRateToEur);
    setResolutionPanel('none');
  };

  // Switching to a different pending billing group pill
  const handleSelectPendingGroup = (groupName: string) => {
    const cleanName = groupName === 'Senza Cliente' ? '' : groupName;
    const crmMatch = cleanName ? findClientInCrm(contactsClients, { clientName: cleanName }) : undefined;
    const forClient = billableUninvoiced.filter((t) => {
      const label = getTxBillingClient(t).trim() || 'Senza Cliente';
      return label.toLowerCase() === groupName.trim().toLowerCase();
    });
    setClient(cleanName);
    setLinkedClientId(crmMatch?.id);
    setSelectedProjectIds(Array.from(new Set(forClient.map(getTxProjectKey))));
    setSelectedIds(forClient.map((t) => t.id));
    const preset = getClientInvoiceFiscalPreset(crmMatch);
    setVatPct(preset.vatPct);
    setCurrency(preset.defaultCurrency);
    setExchangeRateToEur(preset.defaultExchangeRateToEur);
    if (crmMatch?.defaultPaymentTerms) setPaymentTerms(crmMatch.defaultPaymentTerms);
    setResolutionPanel('none');
    setResolvedBannerMsg(null);
  };

  // Selecting a real client from ClientSelector (header OR "Associa un Cliente Esistente")
  const handleAssociateExistingClient = (clientId: string, clientName: string) => {
    const record = findClientInCrm(contactsClients, { clientId, clientName });
    if (record) {
      linkCurrentProjectsToClient(record);
      const check = isBillingClientValid({
        clientId: record.id,
        clientName: record.name,
        clients: contactsClients,
      });
      if (check.valid) {
        setResolvedBannerMsg(`Progetto collegato a "${record.legalName || record.name}". Fatturazione sbloccata.`);
      } else {
        setResolvedBannerMsg(null);
      }
      return;
    }
    setClient(clientName);
    setLinkedClientId(undefined);
    setResolutionPanel('none');
  };

  const handleCreatedFromSelector = (created: ClientBrand) => {
    onSaveClient?.(created);
    linkCurrentProjectsToClient(created);
    setResolvedBannerMsg(`Anagrafica "${created.legalName || created.name}" creata e collegata. Fatturazione sbloccata.`);
  };

  const openCompletePanel = () => {
    if (!validation.client) return;
    setEditLegalName(validation.client.legalName || validation.client.name || '');
    setEditVat(validation.client.vatNumber || '');
    setEditAddress(validation.client.billingAddress || '');
    setEditSdi(validation.client.sdiOrPec || '');
    setResolutionPanel('complete');
  };

  const handleSaveCompletedClient = () => {
    if (!validation.client) return;
    if (!editLegalName.trim() || !editVat.trim() || !editAddress.trim() || !editSdi.trim()) return;
    const updated: ClientBrand = {
      ...validation.client,
      legalName: editLegalName.trim(),
      vatNumber: editVat.trim(),
      billingAddress: editAddress.trim(),
      sdiOrPec: editSdi.trim(),
    };
    onSaveClient?.(updated);
    linkCurrentProjectsToClient(updated);
    setResolutionPanel('none');
    setResolvedBannerMsg(`Dati fiscali di "${updated.name}" completati e salvati nel CRM. Fatturazione sbloccata.`);
  };

  const openCreatePanel = () => {
    setNewName(client.trim());
    setNewLegalName(client.trim());
    setNewClientType(clientTypes[0] ?? 'Brand');
    setNewVat('');
    setNewAddress('');
    setNewSdi('');
    setNewTerms(
      availablePaymentTerms.find((t) => t.toUpperCase() === 'NET 30') ?? availablePaymentTerms[0] ?? 'NET 30',
    );
    setNewEmail('');
    setNewPhone('');
    setResolutionPanel('create');
  };

  const canSaveNewClient =
    Boolean(newName.trim()) &&
    Boolean(newLegalName.trim()) &&
    Boolean(newVat.trim()) &&
    Boolean(newAddress.trim()) &&
    Boolean(newSdi.trim());

  const handleSaveNewClient = () => {
    if (!canSaveNewClient) return;
    const created: ClientBrand = {
      id: `cli-${Date.now()}`,
      name: newName.trim(),
      legalName: newLegalName.trim(),
      clientType: newClientType,
      vatNumber: newVat.trim(),
      billingAddress: newAddress.trim(),
      sdiOrPec: newSdi.trim(),
      defaultPaymentTerms: newTerms,
      email: newEmail.trim(),
      phone: newPhone.trim(),
      createdAt: new Date().toISOString(),
    };
    onSaveClient?.(created);
    linkCurrentProjectsToClient(created);
    setResolutionPanel('none');
    setResolvedBannerMsg(`Nuova anagrafica "${created.legalName}" creata e associata. Fatturazione sbloccata.`);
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

  const activeFiscalPreset = useMemo(
    () => getClientInvoiceFiscalPreset(validation.client),
    [validation.client],
  );
  const effectiveLegalNote =
    vatPct === 0
      ? (activeFiscalPreset.legalNote || INVOICE_LEGAL_NOTES.EXTRA_EU_OUT_OF_SCOPE)
      : '';
  const safeExchangeRateToEur =
    currency === 'EUR' ? 1 : (exchangeRateToEur > 0 ? exchangeRateToEur : DEFAULT_EXCHANGE_RATE_TO_EUR[currency]);
  // Base transactions are in EUR; convert EUR -> Invoice currency using 1 / (CUR -> EUR)
  const rate = currency === 'EUR' ? 1 : 1 / safeExchangeRateToEur;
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
    const rawLines: InvoiceLine[] = [];

    for (const tx of selectedTxs) {
      const m = modelMap.get(tx.modelId);

      if (tx.category === 'agency_fee') {
        rawLines.push({
          id: `il-fee-${tx.id}`,
          description: `${m ? `${m.name} — ` : ''}${tx.description}`,
          modelId: tx.modelId,
          category: 'agency_fee',
          amount: round2(tx.amount * rate),
          isAgencyFee: true,
          section: 'agency_fee',
        });
        continue;
      }

      if (isExpenseCategory(tx.category)) {
        rawLines.push({
          id: `il-exp-${tx.id}`,
          description: `${m ? `${m.name} — ` : ''}${tx.description}`,
          modelId: tx.modelId,
          category: tx.category,
          amount: round2(getTransactionClientBilled(tx) * rate),
          section: 'expense',
        });
        continue;
      }

      const lineDesc = `${m ? `${m.name} — ` : ''}${tx.description}`;
      rawLines.push({
        id: `il-${tx.id}`,
        description: lineDesc,
        modelId: tx.modelId,
        category: tx.category,
        amount: round2(getTransactionClientBilled(tx) * rate),
        section: 'honorarium',
      });
    }

    return foldAgencyFeeLinesForClient(rawLines);
  }, [selectedTxs, modelMap, rate]);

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
  const subtotalEur = currency === 'EUR' ? subtotal : round2(subtotal * safeExchangeRateToEur);
  const vatAmountEur = currency === 'EUR' ? vatAmount : round2(vatAmount * safeExchangeRateToEur);
  const totalEur = currency === 'EUR' ? total : round2(total * safeExchangeRateToEur);
  const dueDate = computeDueDate(issueDate, paymentTerms);

  const handleSubmit = () => {
    // Hard gate: never allow creating an invoice without a validated real CRM client record
    if (!validation.valid || !validation.client || selectedTxs.length === 0) return;
    const crm = validation.client;
    const brandSummary = includedBrandNames.join(', ');
    const sdiNote = crm.sdiOrPec ? `SDI/PEC: ${crm.sdiOrPec}` : '';
    const userNote = notes.trim();
    const combinedNotes = [userNote, sdiNote].filter(Boolean).join(' · ');

    const invoice: Invoice = {
      id: `inv-${Date.now()}`,
      invoiceNumber: invoiceNumber.trim() || `MN-2026-${Date.now().toString().slice(-3)}`,
      issueDate,
      dueDate,
      client: crm.legalName?.trim() || crm.name,
      brandClient: brandSummary || undefined,
      clientVat: crm.vatNumber.trim(),
      clientAddress: crm.billingAddress.trim(),
      projectIds: Array.from(new Set(selectedTxs.map((t) => t.projectId).filter(Boolean))),
      transactionIds: selectedTxs.map((t) => t.id),
      currency,
      paymentTerms,
      bankAccountId,
      groupAgencyFees: false,
      status: 'draft',
      lines,
      subtotal,
      vatPct,
      vatAmount,
      total,
      fiscalArea: activeFiscalPreset.fiscalArea,
      vatRegime: activeFiscalPreset.vatRegime,
      legalNote: effectiveLegalNote || undefined,
      exchangeRateToEur: currency === 'EUR' ? 1 : safeExchangeRateToEur,
      subtotalEur,
      vatAmountEur,
      totalEur,
      poReference: poReference.trim() || undefined,
      notes: combinedNotes || undefined,
    };
    onCreate(invoice, selectedTxs.map((t) => t.id));
    onClose();
  };

  const canCompleteSave =
    Boolean(editLegalName.trim()) &&
    Boolean(editVat.trim()) &&
    Boolean(editAddress.trim()) &&
    Boolean(editSdi.trim());

  const isSubmitBlocked = !validation.valid || selectedTxs.length === 0;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full max-w-3xl max-h-[92vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 h-14 border-b border-[#E5E5E5] shrink-0">
          <div className="flex items-center gap-2.5">
            <FileText className="w-4 h-4 text-[#111111]" />
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-[14.5px] font-semibold text-[#111111]">Create Invoice</h3>
                <span className="px-2 py-0.5 rounded-full bg-[#111111] text-white text-[9.5px] font-bold tracking-wide">
                  Client Selector v2
                </span>
              </div>
              <p className="text-[11px] text-[#8A8A8A]">
                Verifica fiscale reale sul CRM Contacts prima dell&apos;emissione fattura.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-md hover:bg-[#F8F8F7]" aria-label="Chiudi">
            <X className="w-4 h-4 text-[#6B6B6B]" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {billableUninvoiced.length === 0 ? (
            <div className="py-12 text-center text-[13px] text-[#8A8A8A]">
              Non ci sono voci marcate come <strong>Billable</strong> in attesa di fatturazione.
            </div>
          ) : (
            <>
              {/* Quick pending groups switcher if multiple billing clients have uninvoiced items */}
              {pendingBillingGroups.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A] mr-1">
                    Da fatturare:
                  </span>
                  {pendingBillingGroups.map((grp) => {
                    const grpName = grp.name === 'Senza Cliente' ? '' : grp.name;
                    const active = grpName.toLowerCase() === client.trim().toLowerCase();
                    const grpValid = Boolean(grpName) && isBillingClientValid({
                      clientName: grpName,
                      clients: contactsClients,
                    }).valid;
                    return (
                      <button
                        type="button"
                        key={grp.name}
                        onClick={() => handleSelectPendingGroup(grp.name)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                          active
                            ? 'bg-[#111111] text-white border-[#111111]'
                            : 'bg-white text-[#111111] border-[#E5E5E5] hover:border-[#111111]'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            grpValid ? 'bg-emerald-500' : 'bg-amber-500'
                          }`}
                        />
                        {grp.name} ({grp.count})
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Success unlock message after fixing CRM record */}
              {validation.valid && resolvedBannerMsg && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 flex items-center gap-2.5 text-[12.5px] text-emerald-900">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="font-medium">{resolvedBannerMsg}</span>
                </div>
              )}

              {/* Hard Blocking Validation Box with 3 Guided Immediate Actions */}
              {!validation.valid && (
                <div className="rounded-xl border-2 border-red-300 bg-red-50/80 p-4 space-y-3.5">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-lg bg-red-600 text-white flex items-center justify-center shrink-0">
                      <ShieldAlert className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <p className="text-[13px] font-bold text-red-900">
                        Fatturazione Bloccata — Dati Cliente Mancanti o Incompleti
                      </p>
                      <p className="text-[12px] text-red-800">{validation.reason}</p>
                      {validation.missingFields.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          <span className="text-[10.5px] font-semibold text-red-900 uppercase tracking-wide">
                            Dati mancanti:
                          </span>
                          {validation.missingFields.map((field) => (
                            <span
                              key={field}
                              className="px-2 py-0.5 rounded-full bg-white border border-red-200 text-red-800 text-[10.5px] font-semibold"
                            >
                              {field}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 3 Immediate Guided Actions */}
                  <div className="grid sm:grid-cols-2 gap-2.5 pt-2 border-t border-red-200/80">
                    {/* Action 1: Associa Cliente Esistente */}
                    <div className="bg-white rounded-lg border border-red-200 p-3 space-y-1.5 sm:col-span-2">
                      <p className="text-[11px] font-bold text-[#111111] flex items-center gap-1.5">
                        <Link2 className="w-3.5 h-3.5 text-[#111111]" />
                        Associa Cliente Esistente
                      </p>
                      <ClientSelector
                        clients={contactsClients}
                        selectedClientId={linkedClientId || ''}
                        onSelectClient={handleAssociateExistingClient}
                        onCreateClient={handleCreatedFromSelector}
                        clientTypes={clientTypes}
                        paymentTermsOptions={availablePaymentTerms}
                        defaultClientName={client}
                        placeholder="Seleziona un'anagrafica reale da Contacts…"
                      />
                    </div>

                    {/* Action 2: Completa Dati Cliente (if client exists in CRM but incomplete) */}
                    {validation.client && (
                      <button
                        type="button"
                        onClick={openCompletePanel}
                        className="sm:col-span-2 flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg bg-amber-600 text-white text-[12px] font-semibold hover:bg-amber-700 transition-colors"
                      >
                        <UserPen className="w-3.5 h-3.5" />
                        Completa Dati Cliente ({validation.client.name})
                      </button>
                    )}

                    {/* Action 3: + Crea Nuovo Cliente */}
                    {!validation.client && (
                      <button
                        type="button"
                        onClick={openCreatePanel}
                        className="sm:col-span-2 flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A] transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        {client.trim() ? `+ Crea Nuovo Cliente (${client.trim()})` : '+ Crea Nuovo Cliente'}
                      </button>
                    )}
                  </div>

                  {/* Inline Form for Action 2: Completa Dati Cliente Esistente */}
                  {resolutionPanel === 'complete' && validation.client && (
                    <div className="rounded-xl border border-amber-300 bg-white p-4 space-y-3">
                      <div className="flex items-center justify-between pb-2 border-b border-[#EFEFED]">
                        <p className="text-[12.5px] font-bold text-[#111111] flex items-center gap-1.5">
                          <Building2 className="w-3.5 h-3.5" />
                          Completa Dati Fiscali — {validation.client.name}
                        </p>
                        <button
                          type="button"
                          onClick={() => setResolutionPanel('none')}
                          className="p-1 rounded hover:bg-[#F8F8F7] text-[#6B6B6B]"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="grid sm:grid-cols-2 gap-2.5">
                        <div className="sm:col-span-2">
                          <label className="block text-[10px] font-semibold uppercase text-[#6B6B6B] mb-0.5">
                            Ragione Sociale Completa *
                          </label>
                          <input
                            value={editLegalName}
                            onChange={(e) => setEditLegalName(e.target.value)}
                            placeholder="Es. Prada S.p.A."
                            className="w-full px-3 py-1.5 text-[12.5px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none focus:bg-white focus:border-[#111111]"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold uppercase text-[#6B6B6B] mb-0.5">
                            Partita IVA / VAT Number *
                          </label>
                          <input
                            value={editVat}
                            onChange={(e) => setEditVat(e.target.value)}
                            placeholder="IT10115350158"
                            className="w-full px-3 py-1.5 text-[12.5px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none focus:bg-white focus:border-[#111111]"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold uppercase text-[#6B6B6B] mb-0.5">
                            Codice SDI / PEC *
                          </label>
                          <input
                            value={editSdi}
                            onChange={(e) => setEditSdi(e.target.value)}
                            placeholder="M5UXCR1 o amministrazione@pec.it"
                            className="w-full px-3 py-1.5 text-[12.5px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none focus:bg-white focus:border-[#111111]"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[10px] font-semibold uppercase text-[#6B6B6B] mb-0.5">
                            Indirizzo Completo di Fatturazione *
                          </label>
                          <input
                            value={editAddress}
                            onChange={(e) => setEditAddress(e.target.value)}
                            placeholder="Via Antonio Fogazzaro 28, 20135 Milano MI"
                            className="w-full px-3 py-1.5 text-[12.5px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none focus:bg-white focus:border-[#111111]"
                          />
                        </div>
                      </div>
                      <div className="flex justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setResolutionPanel('none')}
                          className="px-3 py-1.5 rounded-lg border border-[#E5E5E5] text-[12px] font-semibold text-[#6B6B6B]"
                        >
                          Annulla
                        </button>
                        <button
                          type="button"
                          disabled={!canCompleteSave}
                          onClick={handleSaveCompletedClient}
                          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#111111] text-white text-[12px] font-semibold disabled:opacity-40"
                        >
                          <Check className="w-3.5 h-3.5" /> Salva e Sblocca Fatturazione
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Inline Form for Action 3: Crea Nuova Anagrafica Cliente */}
                  {resolutionPanel === 'create' && !validation.client && (
                    <div className="rounded-xl border border-[#111111]/25 bg-white p-4 space-y-3">
                      <div className="flex items-center justify-between pb-2 border-b border-[#EFEFED]">
                        <p className="text-[12.5px] font-bold text-[#111111] flex items-center gap-1.5">
                          <Plus className="w-3.5 h-3.5" />
                          Nuova Anagrafica Cliente nel CRM
                        </p>
                        <button
                          type="button"
                          onClick={() => setResolutionPanel('none')}
                          className="p-1 rounded hover:bg-[#F8F8F7] text-[#6B6B6B]"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="grid sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[10px] font-semibold uppercase text-[#6B6B6B] mb-0.5">
                            Nome Brand / Cliente *
                          </label>
                          <input
                            value={newName}
                            onChange={(e) => setNewName(e.target.value)}
                            placeholder="Es. Armani"
                            className="w-full px-3 py-1.5 text-[12.5px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none focus:bg-white focus:border-[#111111]"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold uppercase text-[#6B6B6B] mb-0.5">
                            Tipologia Cliente
                          </label>
                          <select
                            value={newClientType}
                            onChange={(e) => setNewClientType(e.target.value)}
                            className="w-full px-3 py-1.5 text-[12.5px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none focus:bg-white focus:border-[#111111]"
                          >
                            {clientTypes.map((t) => (
                              <option key={t} value={t}>{t}</option>
                            ))}
                          </select>
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[10px] font-semibold uppercase text-[#6B6B6B] mb-0.5">
                            Ragione Sociale Completa *
                          </label>
                          <input
                            value={newLegalName}
                            onChange={(e) => setNewLegalName(e.target.value)}
                            placeholder="Es. Giorgio Armani S.p.A."
                            className="w-full px-3 py-1.5 text-[12.5px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none focus:bg-white focus:border-[#111111]"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold uppercase text-[#6B6B6B] mb-0.5">
                            Partita IVA / VAT Number *
                          </label>
                          <input
                            value={newVat}
                            onChange={(e) => setNewVat(e.target.value)}
                            placeholder="IT02342870155"
                            className="w-full px-3 py-1.5 text-[12.5px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none focus:bg-white focus:border-[#111111]"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold uppercase text-[#6B6B6B] mb-0.5">
                            Codice SDI / PEC *
                          </label>
                          <input
                            value={newSdi}
                            onChange={(e) => setNewSdi(e.target.value)}
                            placeholder="M5UXCR1 o pec@brand.it"
                            className="w-full px-3 py-1.5 text-[12.5px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none focus:bg-white focus:border-[#111111]"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[10px] font-semibold uppercase text-[#6B6B6B] mb-0.5">
                            Indirizzo Completo *
                          </label>
                          <input
                            value={newAddress}
                            onChange={(e) => setNewAddress(e.target.value)}
                            placeholder="Via Borgonuovo 21, 20121 Milano MI"
                            className="w-full px-3 py-1.5 text-[12.5px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none focus:bg-white focus:border-[#111111]"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold uppercase text-[#6B6B6B] mb-0.5">
                            Termini di Pagamento
                          </label>
                          <select
                            value={newTerms}
                            onChange={(e) => setNewTerms(e.target.value)}
                            className="w-full px-3 py-1.5 text-[12.5px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none focus:bg-white focus:border-[#111111]"
                          >
                            {availablePaymentTerms.map((term) => (
                              <option key={term} value={term}>{term}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold uppercase text-[#6B6B6B] mb-0.5">
                            Email Amministrazione
                          </label>
                          <input
                            value={newEmail}
                            onChange={(e) => setNewEmail(e.target.value)}
                            placeholder="fatture@brand.com"
                            className="w-full px-3 py-1.5 text-[12.5px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none focus:bg-white focus:border-[#111111]"
                          />
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-[10.5px] text-[#8A8A8A]">
                          Verrà salvata in Contacts e collegata subito al progetto.
                        </span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setResolutionPanel('none')}
                            className="px-3 py-1.5 rounded-lg border border-[#E5E5E5] text-[12px] font-semibold text-[#6B6B6B]"
                          >
                            Annulla
                          </button>
                          <button
                            type="button"
                            disabled={!canSaveNewClient}
                            onClick={handleSaveNewClient}
                            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#111111] text-white text-[12px] font-semibold disabled:opacity-40"
                          >
                            <Check className="w-3.5 h-3.5" /> Salva, Collega e Sblocca
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Invoice Header Fields */}
              <div className="grid sm:grid-cols-3 gap-3">
                <div className="sm:col-span-3">
                  <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-1">
                    Intestatario Fattura (Anagrafica Reale CRM)
                  </label>
                  <ClientSelector
                    clients={contactsClients}
                    selectedClientId={linkedClientId || client}
                    onSelectClient={handleAssociateExistingClient}
                    onCreateClient={handleCreatedFromSelector}
                    clientTypes={clientTypes}
                    paymentTermsOptions={availablePaymentTerms}
                    defaultClientName={client}
                  />
                  {validation.valid && validation.client && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#525252]">
                      <span className="px-1.5 py-0.5 rounded bg-[#111111] text-white text-[9.5px] font-bold uppercase tracking-wider">
                        {FISCAL_AREA_SHORT_LABELS[activeFiscalPreset.fiscalArea]}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-900 border border-sky-200 text-[9.5px] font-semibold">
                        {CLIENT_VAT_REGIME_SHORT_LABELS[activeFiscalPreset.vatRegime]}
                      </span>
                      <span>
                        <strong className="text-[#111111]">{validation.client.legalName}</strong> ·{' '}
                        {activeFiscalPreset.fiscalArea === 'EXTRA_EU' ? 'Tax ID' : 'P.IVA'}{' '}
                        <span className="font-mono">{validation.client.vatNumber || '—'}</span>
                        {activeFiscalPreset.fiscalArea !== 'EXTRA_EU' && (
                          <>
                            {' '}· SDI/PEC <span className="font-mono">{validation.client.sdiOrPec || 'XXXXXXX'}</span>
                          </>
                        )}{' '}
                        · {validation.client.billingAddress}
                      </span>
                    </div>
                  )}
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
                    onChange={(e) => {
                      const nextCur = e.target.value as Currency;
                      setCurrency(nextCur);
                      setExchangeRateToEur(DEFAULT_EXCHANGE_RATE_TO_EUR[nextCur]);
                    }}
                    className="w-full px-3 py-2 text-[12.5px] font-medium bg-[#F8F8F7] rounded-lg outline-none"
                  >
                    <option value="EUR">EUR (€)</option>
                    <option value="USD">USD ($)</option>
                    <option value="GBP">GBP (£)</option>
                    <option value="CHF">CHF (Fr.)</option>
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-1">
                    PO / Numero d'Ordine / Causale
                  </label>
                  <input
                    value={poReference}
                    onChange={(e) => setPoReference(e.target.value)}
                    placeholder="Inserisci numero PO, riferimento ordine cliente o causale personalizzata..."
                    className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none border border-transparent focus:bg-white focus:border-[#E5E5E5]"
                  />
                </div>
                {currency !== 'EUR' && (
                  <div className="sm:col-span-3 rounded-xl border border-indigo-200 bg-indigo-50/60 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-[10.5px] font-bold uppercase tracking-wider text-indigo-900">
                        Tasso di Cambio Multi-Valuta
                      </p>
                      <p className="text-[11px] text-indigo-800/80 mt-0.5">
                        La fattura viene emessa in <strong>{currency}</strong>; nei report e negli estratti conto viene registrato il controvalore in <strong>EUR</strong>.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[12px] font-semibold text-indigo-950">1 {currency} =</span>
                      <input
                        type="number"
                        step="0.0001"
                        min="0.0001"
                        value={exchangeRateToEur}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value);
                          setExchangeRateToEur(Number.isFinite(v) && v > 0 ? v : 0);
                        }}
                        aria-label={`Tasso di cambio da ${currency} a EUR`}
                        className="w-24 px-2.5 py-1.5 text-[12.5px] font-semibold bg-white border border-indigo-300 rounded-lg text-right tabular-nums outline-none focus:border-indigo-600"
                      />
                      <span className="text-[12px] font-semibold text-indigo-950">EUR</span>
                    </div>
                  </div>
                )}
                <div>
                  <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-1">
                    Termini di Pagamento
                  </label>
                  <select
                    value={paymentTerms}
                    onChange={(e) => setPaymentTerms(e.target.value as PaymentTerms)}
                    className="w-full px-3 py-2 text-[12.5px] font-medium bg-[#F8F8F7] rounded-lg outline-none"
                  >
                    {Array.from(
                      new Set([
                        ...availablePaymentTerms,
                        ...(paymentTerms ? [paymentTerms] : []),
                      ]),
                    ).map((term) => {
                      const hasOffset =
                        /net\s*\d+/i.test(term) || /\d+\s*(?:gg|giorni|days?)/i.test(term);
                      const label = hasOffset
                        ? `${term} (scad. ${computeDueDate(issueDate, term)})`
                        : term;
                      return (
                        <option key={term} value={term}>
                          {label}
                        </option>
                      );
                    })}
                  </select>
                  <p className="text-[10.5px] text-[#8A8A8A] mt-1">
                    Scadenza calcolata: <strong className="text-[#111111] tabular-nums">{dueDate}</strong>
                  </p>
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
                  {validation.client && (
                    <p className="text-[10.5px] text-[#8A8A8A] mt-1">
                      Profilo cliente: <strong className="text-[#111111]">{FISCAL_AREA_SHORT_LABELS[activeFiscalPreset.fiscalArea]} · {CLIENT_VAT_REGIME_SHORT_LABELS[activeFiscalPreset.vatRegime]}</strong>
                    </p>
                  )}
                </div>
                <div>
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
              </div>

              {/* Project / Campaign Selector linked to Client */}
              <div className="rounded-xl border border-[#E5E5E5] bg-[#FAFAF9] p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#111111]">
                      Progetto / Campagna associata ({selectedProjectIds.length}/{clientProjects.length})
                    </p>
                    <p className="text-[11px] text-[#8A8A8A]">
                      Seleziona un singolo progetto o spuntane più d&apos;uno per una fattura cumulativa.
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
                            <p className="text-[12.5px] font-semibold text-[#111111] whitespace-normal break-words leading-snug">
                              {proj.title}
                            </p>
                            <p className="text-[10.5px] text-[#8A8A8A] tabular-nums whitespace-normal break-words leading-snug">
                              {proj.brand && proj.brand.toLowerCase() !== client.toLowerCase()
                                ? `Brand: ${proj.brand} · `
                                : ''}
                              {proj.count} {proj.count === 1 ? 'voce' : 'voci'} ·{' '}
                              {formatMoney(proj.totalEur * rate, currency)}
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
                          <span className="text-[11px] text-[#8A8A8A] min-w-fit w-auto shrink-0 tabular-nums whitespace-nowrap">{tx.date}</span>
                          <span
                            className={`px-2 py-0.5 rounded border text-[9.5px] font-semibold shrink-0 whitespace-nowrap ${getTransactionCategoryBadge(tx.category)}`}
                          >
                            {getTransactionCategoryLabel(tx.category)}
                          </span>
                          <span className="flex-1 min-w-0 text-[#111111] font-medium">
                            <span className="block whitespace-normal break-words leading-snug">
                              {m ? `${m.name} · ` : ''}
                              {tx.description}
                              {selectedProjectIds.length > 1 && txProjTitle && (
                                <span className="ml-1.5 text-[10px] font-normal text-[#8A8A8A]">
                                  [{txProjTitle}]
                                </span>
                              )}
                            </span>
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
                      {includedBrandNames.length > 0 &&
                        includedBrandNames.some((b) => b.toLowerCase() !== client.toLowerCase()) && (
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
                  {effectiveLegalNote && (
                    <div className="rounded-lg bg-white border border-[#E5E5E5] px-3 py-2 text-[11px] text-[#525252]">
                      <span className="font-bold text-[#111111] uppercase tracking-wider text-[9.5px] block mb-0.5">
                        Dicitura di legge automatica in fattura
                      </span>
                      <em>{effectiveLegalNote}</em>
                    </div>
                  )}
                  <div>
                    <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-1">
                      Note in fattura
                    </label>
                    <input
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Note aggiuntive in fattura..."
                      className="w-full px-3 py-1.5 text-[12px] bg-white border border-[#E5E5E5] rounded-lg outline-none"
                    />
                  </div>
                </div>
                <div className="text-right space-y-0.5 text-[12px] min-w-[240px]">
                  <p className="text-[#6B6B6B] flex justify-between gap-4">
                    <span>Onorari &amp; Prestazioni:</span>
                    <span className="font-semibold text-[#111111] tabular-nums">
                      {formatMoney(sectionTotals.feesTotal, currency)}
                    </span>
                  </p>
                  <p className="text-[#6B6B6B] flex justify-between gap-4">
                    <span>Rimborsi Spese Documentate:</span>
                    <span className="font-semibold text-[#111111] tabular-nums">
                      {formatMoney(sectionTotals.expenses, currency)}
                    </span>
                  </p>
                  <p className="text-[#6B6B6B] flex justify-between gap-4 pt-1 border-t border-[#E5E5E5]">
                    <span>Imponibile:</span>
                    <span className="font-semibold text-[#111111] tabular-nums">
                      {formatMoney(subtotal, currency)}
                    </span>
                  </p>
                  <p className="text-[#6B6B6B] flex justify-between gap-4">
                    <span>IVA ({vatPct}%):</span>
                    <span className="font-semibold text-[#111111] tabular-nums">
                      {formatMoney(vatAmount, currency)}
                    </span>
                  </p>
                  <p className="text-[16px] font-semibold text-[#111111] pt-1 flex justify-between gap-4 border-t border-[#111111]/20">
                    <span>Totale:</span>
                    <span className="tabular-nums">{formatMoney(total, currency)}</span>
                  </p>
                  {currency !== 'EUR' && (
                    <p className="text-[11px] text-indigo-800 font-semibold tabular-nums pt-0.5">
                      Controvalore report: {formatMoney(totalEur, 'EUR')} (1 {currency} = {safeExchangeRateToEur.toFixed(4)} EUR)
                    </p>
                  )}
                  <p className="text-[10.5px] text-[#8A8A8A]">Scadenza: {dueDate}</p>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="px-6 py-4 border-t border-[#E5E5E5] flex flex-wrap items-center justify-between gap-3 shrink-0 bg-white">
          <div className="text-[11.5px]">
            {!validation.valid ? (
              <span className="inline-flex items-center gap-1.5 text-red-700 font-semibold">
                <AlertTriangle className="w-3.5 h-3.5" />
                Emissione bloccata: completa o associa un&apos;anagrafica CRM valida
              </span>
            ) : selectedTxs.length === 0 ? (
              <span className="text-[#8A8A8A]">Seleziona almeno una voce da fatturare.</span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Anagrafica CRM verificata ({validation.client?.legalName})
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button onClick={onClose} className="px-4 py-2 text-[12.5px] text-[#6B6B6B] hover:text-[#111111]">
              Annulla
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isSubmitBlocked}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-[12.5px] font-semibold transition-colors ${
                isSubmitBlocked
                  ? 'bg-neutral-200 text-neutral-500 cursor-not-allowed'
                  : 'bg-[#111111] text-white hover:bg-[#2A2A2A]'
              }`}
            >
              {isSubmitBlocked ? (
                <>
                  <Lock className="w-3.5 h-3.5" /> Fatturazione Bloccata
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5" /> Crea Bozza Fattura
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

import { useMemo, useRef, useState } from 'react';
import { Briefcase, Check, FileText, Receipt, Sparkles, Upload, X } from 'lucide-react';
import { CURRENT_USER, formatBoardDepartmentBadge, type Model } from '../../lib/types';
import { getProjectBillingClient, type BookingProject } from '../../lib/bookingTypes';
import {
  computeModelFiscalSettlement,
  computeTransactionBreakdown,
  EXPENSE_CATEGORIES,
  EXPENSE_PAID_BY_BADGES,
  EXPENSE_PAID_BY_FORM_LABELS,
  EXPENSE_PAID_BY_LABELS,
  EXPENSE_SOURCE_DESCRIPTIONS,
  EXPENSE_SOURCE_LABELS,
  formatMoney,
  getExpenseAllocation,
  getExpenseScenarioDescription,
  getExpenseScenarioLabel,
  getTransactionCategoryLabel,
  isExpenseCategory,
  WORK_CATEGORIES,
  type AccountingTransaction,
  type ExpenseChargedTo,
  type ExpenseSource,
  type TransactionCategory,
} from '../../lib/accountingTypes';
import {
  parseExpenseInput,
  SAMPLE_RECEIPT_NOTES,
  type ParsedExpenseResult,
} from '../../lib/accountingAi';
import { ACCOUNTING_TODAY } from '../../lib/accountingSeed';

interface Props {
  models: Model[];
  projects: BookingProject[];
  defaultProjectId?: string;
  defaultModelId?: string;
  priorityModelIds?: string[];
  initialMode?: 'manual' | 'ai';
  initialKind?: 'work' | 'expense';
  editingTransaction?: AccountingTransaction;
  expenseCategories?: string[];
  modelCommissionsById?: Record<string, number>;
  onAdd: (tx: AccountingTransaction) => void;
  onSaveEdit?: (tx: AccountingTransaction) => void;
  onClose: () => void;
}

type TxKind = 'work' | 'expense';

export default function AddTransactionModal({
  models,
  projects,
  defaultProjectId,
  defaultModelId,
  priorityModelIds,
  initialMode = 'manual',
  initialKind = 'work',
  editingTransaction,
  expenseCategories = [],
  modelCommissionsById = {},
  onAdd,
  onSaveEdit,
  onClose,
}: Props) {
  const dynamicExpenseCategories = useMemo(() => {
    const base = expenseCategories.length > 0 ? expenseCategories : EXPENSE_CATEGORIES;
    const set = new Set<string>(base);
    if (editingTransaction && isExpenseCategory(editingTransaction.category)) {
      set.add(editingTransaction.category);
    }
    return Array.from(set);
  }, [expenseCategories, editingTransaction]);
  const isEditing = Boolean(editingTransaction);
  const initialProject = projects.find(
    (p) => p.id === (editingTransaction?.projectId ?? defaultProjectId ?? projects[0]?.id),
  );
  const initIsExpense = editingTransaction
    ? isExpenseCategory(editingTransaction.category)
    : (initialMode === 'ai' ? 'expense' : initialKind) === 'expense';
  const [mode, setMode] = useState<'manual' | 'ai'>(isEditing ? 'manual' : initialMode);
  const [txKind, setTxKind] = useState<TxKind>(initIsExpense ? 'expense' : 'work');
  const [projectId, setProjectId] = useState(
    editingTransaction?.projectId ?? defaultProjectId ?? projects[0]?.id ?? '',
  );
  const initialModelId =
    editingTransaction?.modelId ??
    defaultModelId ??
    (priorityModelIds && priorityModelIds.length > 0 ? priorityModelIds[0] : undefined) ??
    models[0]?.id ??
    '';

  const getModelDefaultCommission = (id: string, fallbackProject?: BookingProject): number => {
    const fromProfile = modelCommissionsById[id];
    if (typeof fromProfile === 'number' && Number.isFinite(fromProfile)) {
      return Math.max(0, Math.min(100, fromProfile));
    }
    const projComm = fallbackProject?.commissionPct;
    if (typeof projComm === 'number' && Number.isFinite(projComm)) {
      return Math.max(0, Math.min(100, projComm));
    }
    return 20;
  };

  const [modelId, setModelId] = useState(initialModelId);
  const [date, setDate] = useState(editingTransaction?.date ?? ACCOUNTING_TODAY);
  const [category, setCategory] = useState<TransactionCategory>(
    editingTransaction
      ? editingTransaction.category === 'agency_fee'
        ? 'work_day'
        : editingTransaction.category
      : initIsExpense
        ? (dynamicExpenseCategories[0] ?? 'Travel')
        : 'work_day',
  );
  const [description, setDescription] = useState(editingTransaction?.description ?? '');
  const [amount, setAmount] = useState(
    editingTransaction ? String(editingTransaction.amount) : '',
  );
  const [commissionPct, setCommissionPct] = useState<number>(
    editingTransaction?.agencyCommissionPct ?? getModelDefaultCommission(initialModelId, initialProject),
  );
  const [clientAgencyFeePct, setClientAgencyFeePct] = useState<number>(
    editingTransaction?.clientAgencyFeePct ?? 0,
  );
  const initialAlloc = editingTransaction
    ? getExpenseAllocation(editingTransaction)
    : { paidBy: 'agency' as ExpenseSource, chargedTo: 'client' as ExpenseChargedTo };
  const [expensePaidBy, setExpensePaidBy] = useState<ExpenseSource>(initialAlloc.paidBy);
  const [expenseChargedTo, setExpenseChargedTo] = useState<ExpenseChargedTo>(initialAlloc.chargedTo);
  const [billable, setBillable] = useState(
    editingTransaction
      ? isExpenseCategory(editingTransaction.category)
        ? initialAlloc.chargedTo === 'client' && editingTransaction.billable
        : editingTransaction.billable
      : true,
  );
  const [clientPaid, setClientPaid] = useState(editingTransaction?.clientPaid ?? false);
  const [modelPaid, setModelPaid] = useState(editingTransaction?.modelPaid ?? false);
  const [notes, setNotes] = useState(editingTransaction?.notes ?? '');
  const [receiptName, setReceiptName] = useState<string | undefined>(editingTransaction?.receiptName);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);

  // AI Parser state
  const [aiText, setAiText] = useState('');
  const [aiResult, setAiResult] = useState<ParsedExpenseResult | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === projectId),
    [projects, projectId],
  );

  const numericAmount = parseFloat(amount) || 0;

  const previewBreakdown = useMemo(
    () =>
      computeTransactionBreakdown({
        amount: numericAmount,
        category,
        modelCommissionPct: commissionPct,
        clientAgencyFeePct,
        billable: isExpenseCategory(category) ? expenseChargedTo === 'client' && billable : billable,
        expensePaidBy,
        expenseChargedTo,
      }),
    [numericAmount, category, commissionPct, clientAgencyFeePct, billable, expensePaidBy, expenseChargedTo],
  );

  const selectedModel = useMemo(
    () => models.find((m) => m.id === modelId),
    [models, modelId],
  );

  const previewFiscalSettlement = useMemo(
    () =>
      computeModelFiscalSettlement({
        model: selectedModel,
        honorariumNet: previewBreakdown.netModelAmount,
        reimbursements: 0,
        agencyCommission: previewBreakdown.agencyCommissionAmount,
        clientAgencyFee: previewBreakdown.clientAgencyFeeAmount,
      }),
    [selectedModel, previewBreakdown],
  );

  const handleSelectKind = (nextKind: TxKind) => {
    setTxKind(nextKind);
    if (nextKind === 'work') {
      if (!WORK_CATEGORIES.includes(category)) setCategory('work_day');
      setBillable(true);
    } else {
      if (!dynamicExpenseCategories.includes(category)) {
        setCategory(dynamicExpenseCategories[0] ?? 'Travel');
      }
      setBillable(expenseChargedTo === 'client');
    }
  };

  const handleSelectExpensePaidBy = (nextSource: ExpenseSource) => {
    setExpensePaidBy(nextSource);
    let nextChargedTo = expenseChargedTo;
    if (nextSource === 'model' && nextChargedTo === 'model') {
      nextChargedTo = 'client';
      setExpenseChargedTo('client');
    }
    setBillable(nextChargedTo === 'client');
  };

  const handleSelectExpenseChargedTo = (nextChargedTo: ExpenseChargedTo) => {
    setExpenseChargedTo(nextChargedTo);
    setBillable(nextChargedTo === 'client');
  };

  const handleRunAiParser = (textOverride?: string, fileNameOverride?: string) => {
    const raw = textOverride ?? aiText;
    const fName = fileNameOverride ?? receiptName;
    if (!raw.trim() && !fName) return;
    const parsed = parseExpenseInput(raw, models, projects, {
      defaultProjectId: projectId,
      defaultModelId: modelId,
      receiptFileName: fName,
      expenseCategories: dynamicExpenseCategories,
    });
    setAiResult(parsed);
    setProjectId(parsed.projectId || projectId);
    setModelId(parsed.modelId || modelId);
    setDate(parsed.date);
    const parsedIsExpense = isExpenseCategory(parsed.category);
    setTxKind(parsedIsExpense ? 'expense' : 'work');
    setCategory(parsed.category === 'agency_fee' ? 'work_day' : parsed.category);
    if (parsedIsExpense) {
      setBillable(expenseChargedTo === 'client');
    }
    setDescription(parsed.description);
    setAmount(parsed.amount > 0 ? String(parsed.amount) : '');
    const proj = projects.find((p) => p.id === (parsed.projectId || projectId));
    setCommissionPct(getModelDefaultCommission(parsed.modelId || modelId, proj));
  };

  const handleFileUpload = (file: File | undefined) => {
    if (!file) return;
    setReceiptName(file.name);
    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setReceiptPreview(reader.result);
        }
      };
      reader.readAsDataURL(file);
    } else {
      setReceiptPreview(null);
    }
    handleRunAiParser(aiText, file.name);
  };

  const handleSubmit = () => {
    if (!selectedProject || !modelId || numericAmount <= 0 || !description.trim()) return;
    const isExpSubmit = isExpenseCategory(category);
    const effectiveBillable = isExpSubmit ? expenseChargedTo === 'client' && billable : billable;
    const breakdown = computeTransactionBreakdown({
      amount: numericAmount,
      category,
      modelCommissionPct: commissionPct,
      clientAgencyFeePct,
      billable: effectiveBillable,
      expensePaidBy: isExpSubmit ? expensePaidBy : undefined,
      expenseChargedTo: isExpSubmit ? expenseChargedTo : undefined,
    });
    if (editingTransaction && onSaveEdit) {
      const billingClientName = getProjectBillingClient(selectedProject);
      const updated: AccountingTransaction = {
        ...editingTransaction,
        projectId: selectedProject.id,
        client: billingClientName,
        modelId,
        booker: selectedProject.booker || editingTransaction.booker || CURRENT_USER,
        date,
        category,
        description: description.trim(),
        amount: numericAmount,
        ...breakdown,
        billable: effectiveBillable,
        clientPaid,
        modelPaid,
        notes: notes.trim() || undefined,
        usageDetails: undefined,
        receiptName,
      };
      onSaveEdit(updated);
      onClose();
      return;
    }
    const tx: AccountingTransaction = {
      id: `tx-${Date.now()}`,
      projectId: selectedProject.id,
      client: getProjectBillingClient(selectedProject),
      modelId,
      booker: selectedProject.booker || CURRENT_USER,
      date,
      category,
      description: description.trim(),
      amount: numericAmount,
      ...breakdown,
      billable: effectiveBillable,
      invoiced: false,
      clientPaid: false,
      modelPaid: false,
      notes: notes.trim() || undefined,
      receiptName,
      createdAt: new Date().toISOString(),
    };
    onAdd(tx);
    onClose();
  };

  const availableCategories = txKind === 'work' ? WORK_CATEGORIES : dynamicExpenseCategories;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full max-w-2xl max-h-[92vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 h-14 border-b border-[#E5E5E5] shrink-0">
          <div>
            <h3 className="text-[14.5px] font-semibold text-[#111111]">
              {isEditing ? 'Modifica Transazione' : 'Aggiungi Transazione'}
            </h3>
            <p className="text-[11px] text-[#8A8A8A]">
              {isEditing
                ? 'Aggiorna dati, importi e stati: tutti i 4 pilastri e i saldi si ricalcolano in tempo reale.'
                : 'Scegli tra Compenso Lavoro / Diritti (Tipo A) o Spesa Accessoria Pass-Through (Tipo B).'}
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-md hover:bg-[#F8F8F7]" aria-label="Chiudi">
            <X className="w-4 h-4 text-[#6B6B6B]" />
          </button>
        </div>

        {/* Input Mode Switcher */}
        {!isEditing && (
          <div className="px-6 py-2.5 border-b border-[#E5E5E5] bg-[#FAFAF9] flex gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMode('manual')}
              className={`flex-1 py-1.5 px-3 rounded-lg text-[12px] font-semibold border transition-colors ${
                mode === 'manual'
                  ? 'bg-[#111111] text-white border-[#111111]'
                  : 'bg-white text-[#6B6B6B] border-[#E5E5E5] hover:text-[#111111]'
              }`}
            >
              Inserimento Manuale
            </button>
            <button
              type="button"
              onClick={() => setMode('ai')}
              className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-[12px] font-semibold border transition-colors ${
                mode === 'ai'
                  ? 'bg-[#111111] text-white border-[#111111]'
                  : 'bg-white text-[#111111] border-[#E5E5E5] hover:border-[#111111]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" /> AI Expense Parser
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {mode === 'ai' && (
            <div className="rounded-xl border border-[#E5E5E5] bg-[#FAFAF9] p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[12px] font-semibold text-[#111111] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" /> Estrazione da nota spese o ricevuta
                  </p>
                  <p className="text-[11px] text-[#8A8A8A]">
                    Incolla un testo (es. WhatsApp / email) o carica una foto di taxi, volo o hotel.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#E5E5E5] text-[11.5px] font-semibold text-[#111111] hover:border-[#111111]"
                >
                  <Upload className="w-3.5 h-3.5" /> Carica foto
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*,.pdf"
                  className="hidden"
                  onChange={(e) => handleFileUpload(e.target.files?.[0])}
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {SAMPLE_RECEIPT_NOTES.map((sample, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => {
                      setAiText(sample);
                      handleRunAiParser(sample);
                    }}
                    className="px-2.5 py-1 rounded-md bg-white border border-[#E5E5E5] text-[10.5px] text-[#6B6B6B] hover:border-[#111111] hover:text-[#111111] transition-colors text-left"
                  >
                    Esempio {i + 1}: {sample.slice(0, 38)}…
                  </button>
                ))}
              </div>

              <textarea
                rows={2}
                value={aiText}
                onChange={(e) => setAiText(e.target.value)}
                placeholder='Es. "Taxi Linate → Fondazione Prada per Alessia Moretti, 54,50 euro, 24/12/2026"'
                className="w-full px-3 py-2 text-[12.5px] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111] resize-none"
              />

              {(receiptPreview || receiptName) && (
                <div className="flex items-center gap-3 p-2.5 rounded-lg bg-white border border-[#E5E5E5]">
                  {receiptPreview ? (
                    <img src={receiptPreview} alt="Ricevuta" className="w-12 h-12 rounded object-cover border border-[#E5E5E5]" />
                  ) : (
                    <div className="w-10 h-10 rounded bg-[#F8F8F7] flex items-center justify-center">
                      <FileText className="w-4 h-4 text-[#6B6B6B]" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-[11.5px] font-semibold text-[#111111] break-all">{receiptName}</p>
                    <p className="text-[10.5px] text-[#8A8A8A]">Allegato associato alla transazione</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setReceiptName(undefined);
                      setReceiptPreview(null);
                    }}
                    className="text-[11px] text-[#8A8A8A] hover:text-red-600"
                  >
                    Rimuovi
                  </button>
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleRunAiParser()}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A]"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Analizza e compila campi
                </button>
                {aiResult && (
                  <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10.5px] font-semibold">
                    Affidabilità {aiResult.confidence}%
                  </span>
                )}
              </div>

              {aiResult && (
                <div className="pt-2 border-t border-[#E5E5E5] space-y-1">
                  {aiResult.rationale.map((line, idx) => (
                    <p key={idx} className="text-[11px] text-[#6B6B6B] flex items-center gap-1.5">
                      <Check className="w-3 h-3 text-emerald-600 shrink-0" /> {line}
                    </p>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Tipo A / Tipo B Switcher */}
          <div className="grid sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => handleSelectKind('work')}
              className={`p-3.5 rounded-xl border text-left transition-all flex items-start gap-3 ${
                txKind === 'work'
                  ? 'border-[#111111] bg-[#111111] text-white shadow-sm'
                  : 'border-[#E5E5E5] bg-white text-[#111111] hover:border-[#111111]/50'
              }`}
            >
              <Briefcase className={`w-4 h-4 mt-0.5 shrink-0 ${txKind === 'work' ? 'text-white' : 'text-[#6B6B6B]'}`} />
              <div className="min-w-0">
                <p className="text-[12.5px] font-semibold">Tipo A — Compenso / Diritti</p>
                <p className={`text-[10.5px] mt-0.5 leading-snug ${txKind === 'work' ? 'text-white/75' : 'text-[#8A8A8A]'}`}>
                  Work Day, Forfait Totale o Usage/Buyout. Calcola Agency Fee cliente e trattenuta modella.
                </p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => handleSelectKind('expense')}
              className={`p-3.5 rounded-xl border text-left transition-all flex items-start gap-3 ${
                txKind === 'expense'
                  ? 'border-[#111111] bg-[#111111] text-white shadow-sm'
                  : 'border-[#E5E5E5] bg-white text-[#111111] hover:border-[#111111]/50'
              }`}
            >
              <Receipt className={`w-4 h-4 mt-0.5 shrink-0 ${txKind === 'expense' ? 'text-white' : 'text-[#6B6B6B]'}`} />
              <div className="min-w-0">
                <p className="text-[12.5px] font-semibold">Tipo B — Spesa / Rimborso</p>
                <p className={`text-[10.5px] mt-0.5 leading-snug ${txKind === 'expense' ? 'text-white/75' : 'text-[#8A8A8A]'}`}>
                  Treni, taxi, voli, H&amp;M. Pass-through puro (€0 guadagno agenzia).
                </p>
              </div>
            </button>
          </div>

          {/* Core Fields */}
          <div className="grid sm:grid-cols-2 gap-3.5">
            <div>
              <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-1">
                Progetto / Cliente
              </label>
              <select
                value={projectId}
                onChange={(e) => {
                  const id = e.target.value;
                  setProjectId(id);
                  const proj = projects.find((p) => p.id === id);
                  if (proj && typeof modelCommissionsById[modelId] !== 'number') {
                    setCommissionPct(proj.commissionPct);
                  }
                }}
                className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#E5E5E5]"
              >
                {projects.map((p) => {
                  const billing = getProjectBillingClient(p);
                  const diff = billing.toLowerCase() !== p.client.trim().toLowerCase();
                  return (
                    <option key={p.id} value={p.id}>
                      {billing} — {p.title}{diff ? ` (Brand: ${p.client})` : ''}
                    </option>
                  );
                })}
              </select>
              {selectedProject && getProjectBillingClient(selectedProject).toLowerCase() !== selectedProject.client.trim().toLowerCase() && (
                <p className="text-[10px] text-[#6B6B6B] mt-1">
                  Intestatario fattura: <strong className="text-[#111111]">{getProjectBillingClient(selectedProject)}</strong> · Rif. Brand: {selectedProject.client}
                </p>
              )}
            </div>
            <div>
              <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-1">
                Modella / Talento
              </label>
              <select
                value={modelId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setModelId(nextId);
                  setCommissionPct(getModelDefaultCommission(nextId, selectedProject));
                }}
                className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#E5E5E5]"
              >
                {priorityModelIds && priorityModelIds.length > 0 ? (
                  <>
                    <optgroup label="Modelle nel Progetto">
                      {models
                        .filter((m) => priorityModelIds.includes(m.id))
                        .map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} ({formatBoardDepartmentBadge(m)})
                          </option>
                        ))}
                    </optgroup>
                    <optgroup label="Altre Modelle del Roster">
                      {models
                        .filter((m) => !priorityModelIds.includes(m.id))
                        .map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} ({formatBoardDepartmentBadge(m)})
                          </option>
                        ))}
                    </optgroup>
                  </>
                ) : (
                  models.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({formatBoardDepartmentBadge(m)})
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-1">
                Categoria
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as TransactionCategory)}
                className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#E5E5E5]"
              >
                {availableCategories.map((c) => (
                  <option key={c} value={c}>
                    {c === 'work_day_usages'
                      ? 'Work Day + Usages (Forfait Totale)'
                      : getTransactionCategoryLabel(c)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-1">
                Data
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#E5E5E5]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-1">
                Descrizione
              </label>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={
                  txKind === 'work'
                    ? category === 'work_day_usages'
                      ? 'Es. Shooting Campagna SS27 + Diritti Web/Social'
                      : 'Es. Work Day 1 Campagna SS27, Usage Digital 12 mesi…'
                    : 'Es. Treno Frecciarossa Milano–Roma, Taxi stazione…'
                }
                className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#E5E5E5]"
              />
            </div>

            {txKind === 'work' ? (
              <>
                <div>
                  <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-1">
                    {category === 'work_day_usages'
                      ? 'Importo Totale Concordato (€)'
                      : 'Compenso Lordo Modella (€)'}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full px-3 py-2 text-[13px] font-semibold bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#E5E5E5]"
                  />
                  {category === 'work_day_usages' && (
                    <p className="text-[10px] text-[#8A8A8A] mt-1">
                      Compenso base totale comprensivo di shooting/work day e diritti d&apos;uso pattuiti.
                    </p>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-1">
                      Agency Fee Cliente (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={0.5}
                      value={clientAgencyFeePct}
                      onChange={(e) => {
                        const raw = Number(e.target.value);
                        setClientAgencyFeePct(Number.isFinite(raw) ? Math.max(0, Math.min(100, raw)) : 0);
                      }}
                      className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#E5E5E5]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-1">
                      Trattenuta Modella (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={0.5}
                      value={commissionPct}
                      onChange={(e) => {
                        const raw = Number(e.target.value);
                        setCommissionPct(Number.isFinite(raw) ? Math.max(0, Math.min(100, raw)) : 0);
                      }}
                      className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#E5E5E5]"
                    />
                    {typeof modelCommissionsById[modelId] === 'number' && (
                      <p className="text-[9.5px] text-[#8A8A8A] mt-0.5">
                        Profilo modella: {modelCommissionsById[modelId]}%
                      </p>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-1">
                    Importo Spesa (€)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full px-3 py-2 text-[13px] font-semibold bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#E5E5E5]"
                  />
                </div>
                {/* 1. Paid By */}
                <div className="sm:col-span-2">
                  <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-1.5">
                    1. Chi ha pagato / anticipato la spesa? <span className="text-rose-600">*</span>
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {(['agency', 'model'] as ExpenseSource[]).map((src) => {
                      const active = expensePaidBy === src;
                      return (
                        <button
                          key={src}
                          type="button"
                          onClick={() => handleSelectExpensePaidBy(src)}
                          className={`text-left rounded-xl border p-3 transition-all ${
                            active
                              ? src === 'model'
                                ? 'border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-600/20'
                                : 'border-[#111111] bg-[#111111]/5 ring-1 ring-[#111111]/15'
                              : 'border-[#E5E5E5] bg-[#FAFAF9] hover:border-[#111111]/40'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-0.5">
                            <span className="text-[12px] font-semibold text-[#111111]">
                              {EXPENSE_SOURCE_LABELS[src]}
                            </span>
                            <span className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0 ${active ? 'border-[#111111] bg-[#111111]' : 'border-[#BDBDBD] bg-white'}`}>
                              {active && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                            </span>
                          </div>
                          <p className="text-[10px] text-[#6B6B6B] leading-snug">
                            {EXPENSE_SOURCE_DESCRIPTIONS[src]}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Charged To */}
                <div className="sm:col-span-2">
                  <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-1.5">
                    2. A carico finale di chi è la spesa? <span className="text-rose-600">*</span>
                  </label>
                  <div className={`grid grid-cols-1 gap-2 ${expensePaidBy === 'model' ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
                    {((expensePaidBy === 'model'
                      ? ['client', 'agency']
                      : ['client', 'agency', 'model']) as ExpenseChargedTo[]).map((k) => {
                      const active = expenseChargedTo === k;
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => handleSelectExpenseChargedTo(k)}
                          className={`text-left rounded-xl border p-3 transition-all ${
                            active
                              ? k === 'client'
                                ? 'border-sky-600 bg-sky-50/70 ring-1 ring-sky-600/20'
                                : k === 'agency'
                                  ? 'border-rose-600 bg-rose-50/70 ring-1 ring-rose-600/20'
                                  : 'border-amber-600 bg-amber-50/70 ring-1 ring-amber-600/20'
                              : 'border-[#E5E5E5] bg-[#FAFAF9] hover:border-[#111111]/40'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5 mb-1">
                            <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wide border ${EXPENSE_PAID_BY_BADGES[k]}`}>
                              {EXPENSE_PAID_BY_LABELS[k]}
                            </span>
                            <span className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0 ${active ? 'border-[#111111] bg-[#111111]' : 'border-[#BDBDBD] bg-white'}`}>
                              {active && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                            </span>
                          </div>
                          <p className="text-[11px] font-semibold text-[#111111] leading-snug">
                            {EXPENSE_PAID_BY_FORM_LABELS[k]}
                          </p>
                          <p className="text-[10px] text-[#6B6B6B] mt-1 leading-snug">
                            {expensePaidBy === 'model'
                              ? k === 'client'
                                ? 'In fattura cliente · +Rimb. modella · €0 margine'
                                : 'Non fatturabile · +Rimb. modella · −Margine ag.'
                              : k === 'client'
                                ? 'In fattura cliente · €0 impatto margine'
                                : k === 'agency'
                                  ? 'Non fatturabile · −Margine Agenzia'
                                  : 'Non fatturabile · −Netto Modella'}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            <div className="sm:col-span-2">
              <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-1">
                Note interne (opzionale)
              </label>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Riferimenti call sheet, numero ricevuta…"
                className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#E5E5E5]"
              />
            </div>
          </div>

          {/* Billable Toggle */}
          <div className="grid sm:grid-cols-2 gap-2.5">
            {txKind === 'expense' && expenseChargedTo !== 'client' ? (
              <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-[#E5E5E5] bg-[#F8F8F7]">
                <span className="text-[11.5px] font-medium text-[#6B6B6B]">
                  Esclusa automaticamente dalla fattura cliente
                </span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border shrink-0 ${EXPENSE_PAID_BY_BADGES[expenseChargedTo]}`}>
                  {expenseChargedTo === 'agency' ? 'Costo Interno' : 'A Carico Modella'}
                </span>
              </div>
            ) : (
              <label className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-[#E5E5E5] bg-[#FAFAF9] cursor-pointer">
                <span className="flex items-center gap-2 text-[12px] font-medium text-[#111111]">
                  <input
                    type="checkbox"
                    checked={billable}
                    onChange={(e) => setBillable(e.target.checked)}
                    className="rounded border-[#D4D4D4] accent-[#111111]"
                  />
                  Fatturabile al cliente (Billable)
                </span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${billable ? 'bg-sky-50 text-sky-800 border border-sky-200' : 'bg-neutral-100 text-neutral-600 border border-neutral-200'}`}>
                  {billable ? 'Sì' : 'Hold'}
                </span>
              </label>
            )}
            {isEditing && (
              <div className="flex items-center gap-3 px-4 py-3 rounded-xl border border-[#E5E5E5] bg-[#FAFAF9]">
                <label className="flex items-center gap-2 text-[12px] font-medium text-[#111111] cursor-pointer flex-1">
                  <input
                    type="checkbox"
                    checked={clientPaid}
                    onChange={(e) => setClientPaid(e.target.checked)}
                    className="rounded border-[#D4D4D4] accent-emerald-600"
                  />
                  Incassato cliente
                </label>
                <label className="flex items-center gap-2 text-[12px] font-medium text-[#111111] cursor-pointer flex-1">
                  <input
                    type="checkbox"
                    checked={modelPaid}
                    onChange={(e) => setModelPaid(e.target.checked)}
                    className="rounded border-[#D4D4D4] accent-emerald-600"
                  />
                  Pagato modella
                </label>
              </div>
            )}
          </div>

          {/* Live 4-Pillar Breakdown Preview */}
          {txKind === 'work' ? (
            <div className="rounded-xl border border-[#111111]/15 bg-[#FAFAF9] p-4 space-y-2.5">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8A8A8A]">
                Anteprima Scomposizione 4 Pilastri
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-[12px]">
                <div className="rounded-lg bg-white border border-[#E5E5E5] p-2.5">
                  <p className="text-[9.5px] uppercase font-bold text-[#8A8A8A]">Fatturato Cliente</p>
                  <p className="text-[15px] font-semibold text-[#111111] tabular-nums mt-0.5">
                    {formatMoney(previewBreakdown.clientBilledAmount)}
                  </p>
                  <p className="text-[10px] text-[#8A8A8A]">
                    {billable ? `Lordo + ${formatMoney(previewBreakdown.clientAgencyFeeAmount)} Fee` : 'Non fatturabile (Hold)'}
                  </p>
                </div>
                <div className="rounded-lg bg-white border border-emerald-200 p-2.5">
                  <p className="text-[9.5px] uppercase font-bold text-emerald-700">Netto Modella</p>
                  <p className="text-[15px] font-semibold text-emerald-700 tabular-nums mt-0.5">
                    {formatMoney(previewBreakdown.netModelAmount)}
                  </p>
                  <p className="text-[10px] text-emerald-700/80">
                    Trattenuta: -{formatMoney(previewBreakdown.agencyCommissionAmount)} ({previewBreakdown.agencyCommissionPct}%)
                  </p>
                </div>
                <div className="rounded-lg bg-[#111111] text-white p-2.5 col-span-2 sm:col-span-1">
                  <p className="text-[9.5px] uppercase font-bold text-white/60">Guadagno Agenzia</p>
                  <p className="text-[15px] font-semibold tabular-nums mt-0.5">
                    {formatMoney(previewBreakdown.agencyNetProfit)}
                  </p>
                  <p className="text-[10px] text-white/70">
                    Fee {formatMoney(previewBreakdown.clientAgencyFeeAmount)} + Comm {formatMoney(previewBreakdown.agencyCommissionAmount)}
                  </p>
                </div>
              </div>
              {selectedModel && (previewFiscalSettlement.regimeCode || previewFiscalSettlement.motherAgencySplitPct > 0) && (
                <div className="pt-2.5 border-t border-[#E5E5E5] flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="flex flex-wrap items-center gap-1.5 text-[#525252]">
                    <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-900 border border-sky-200 text-[9.5px] font-semibold">
                      {previewFiscalSettlement.shortRegimeLabel}
                    </span>
                    {previewFiscalSettlement.vatAmount > 0 && (
                      <span>
                        IVA +{formatMoney(previewFiscalSettlement.vatAmount)} ({previewFiscalSettlement.vatPct}%)
                      </span>
                    )}
                    {previewFiscalSettlement.withholdingAmount > 0 && (
                      <span className="text-rose-700 font-medium">
                        {previewFiscalSettlement.withholdingLabel}: −{formatMoney(previewFiscalSettlement.withholdingAmount)}
                      </span>
                    )}
                    {previewFiscalSettlement.stampDutyApplies && (
                      <span className="text-[#111111] font-medium">Bollo €2,00</span>
                    )}
                    <span className="text-[#111111] font-semibold tabular-nums">
                      · Bonifico modella: {formatMoney(previewFiscalSettlement.netPayableToModel)}
                    </span>
                  </div>
                  {previewFiscalSettlement.motherAgencySplitPct > 0 && (
                    <div className="text-indigo-800 font-medium tabular-nums">
                      MA {previewFiscalSettlement.motherAgencyName || ''} ({previewFiscalSettlement.motherAgencySplitPct}%):{' '}
                      <strong>{formatMoney(previewFiscalSettlement.motherAgencyShare)}</strong>
                      <span className="text-[#6B6B6B] font-normal"> · Post-MA: </span>
                      <strong className="text-[#111111]">{formatMoney(previewFiscalSettlement.agencyNetAfterMa)}</strong>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-[#E5E5E5] bg-[#FAFAF9] p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8A8A8A]">
                  Impatto Contabile — {getExpenseScenarioLabel({ expensePaidBy, expenseChargedTo })}
                </p>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {expensePaidBy === 'model' && (
                    <span className="px-2 py-0.5 rounded-full text-[9.5px] font-semibold border bg-emerald-50 text-emerald-800 border-emerald-200">
                      +Rimborso Modella
                    </span>
                  )}
                  <span className={`px-2 py-0.5 rounded-full text-[9.5px] font-semibold border ${EXPENSE_PAID_BY_BADGES[expenseChargedTo]}`}>
                    {EXPENSE_PAID_BY_LABELS[expenseChargedTo]}
                  </span>
                </div>
              </div>
              <p className="text-[11.5px] text-[#6B6B6B]">
                {getExpenseScenarioDescription({ paidBy: expensePaidBy, chargedTo: expenseChargedTo })}
              </p>
              <div className="grid grid-cols-3 gap-2 text-[12px]">
                <div className="rounded-lg bg-white border border-[#E5E5E5] p-2.5">
                  <p className="text-[9.5px] uppercase font-bold text-[#8A8A8A]">Fatturato Cliente</p>
                  <p className={`text-[14px] font-semibold tabular-nums mt-0.5 ${previewBreakdown.clientBilledAmount > 0 ? 'text-sky-800' : 'text-[#8A8A8A]'}`}>
                    {formatMoney(previewBreakdown.clientBilledAmount)}
                  </p>
                </div>
                <div className="rounded-lg bg-white border border-[#E5E5E5] p-2.5">
                  <p className="text-[9.5px] uppercase font-bold text-[#8A8A8A]">Netto Modella</p>
                  <p
                    className={`text-[14px] font-semibold tabular-nums mt-0.5 ${
                      previewBreakdown.netModelAmount > 0
                        ? 'text-emerald-700'
                        : previewBreakdown.netModelAmount < 0
                          ? 'text-amber-800'
                          : 'text-[#8A8A8A]'
                    }`}
                  >
                    {previewBreakdown.netModelAmount > 0
                      ? `+${formatMoney(previewBreakdown.netModelAmount)}`
                      : previewBreakdown.netModelAmount < 0
                        ? `−${formatMoney(Math.abs(previewBreakdown.netModelAmount))}`
                        : '€0,00'}
                  </p>
                </div>
                <div className="rounded-lg bg-white border border-[#E5E5E5] p-2.5">
                  <p className="text-[9.5px] uppercase font-bold text-[#8A8A8A]">Guadagno Agenzia</p>
                  <p className={`text-[14px] font-semibold tabular-nums mt-0.5 ${previewBreakdown.agencyNetProfit < 0 ? 'text-rose-700' : 'text-[#8A8A8A]'}`}>
                    {previewBreakdown.agencyNetProfit < 0 ? `−${formatMoney(Math.abs(previewBreakdown.agencyNetProfit))}` : '€0,00'}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-[#E5E5E5] flex items-center justify-end gap-2 shrink-0 bg-white">
          <button type="button" onClick={onClose} className="px-4 py-2 text-[12.5px] text-[#6B6B6B] hover:text-[#111111]">
            Annulla
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={numericAmount <= 0 || !description.trim() || !selectedProject || !modelId}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111111] text-white text-[12.5px] font-semibold hover:bg-[#2A2A2A] disabled:opacity-40"
          >
            <Check className="w-3.5 h-3.5" /> {isEditing ? 'Salva Modifiche' : 'Salva Transazione'}
          </button>
        </div>
      </div>
    </div>
  );
}

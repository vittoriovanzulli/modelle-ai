import { useMemo, useRef, useState } from 'react';
import { Briefcase, Check, FileText, Receipt, Sparkles, Upload, X } from 'lucide-react';
import { CURRENT_USER, formatBoardDepartmentBadge, type Model } from '../../lib/types';
import { getProjectBillingClient, type BookingProject } from '../../lib/bookingTypes';
import {
  computeTransactionBreakdown,
  EXPENSE_CATEGORIES,
  EXPENSE_PAID_BY_LABELS,
  formatMoney,
  getTransactionCategoryLabel,
  isExpenseCategory,
  WORK_CATEGORIES,
  type AccountingTransaction,
  type ExpensePaidBy,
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
  const [modelId, setModelId] = useState(
    editingTransaction?.modelId ??
      defaultModelId ??
      (priorityModelIds && priorityModelIds.length > 0 ? priorityModelIds[0] : undefined) ??
      models[0]?.id ??
      '',
  );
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
    editingTransaction?.agencyCommissionPct ?? initialProject?.commissionPct ?? 20,
  );
  const [clientAgencyFeePct, setClientAgencyFeePct] = useState<number>(
    editingTransaction?.clientAgencyFeePct ?? 20,
  );
  const [paidBy, setPaidBy] = useState<ExpensePaidBy>(editingTransaction?.paidBy ?? 'agency');
  const [billable, setBillable] = useState(editingTransaction?.billable ?? true);
  const [clientPaid, setClientPaid] = useState(editingTransaction?.clientPaid ?? false);
  const [modelPaid, setModelPaid] = useState(editingTransaction?.modelPaid ?? false);
  const [notes, setNotes] = useState(editingTransaction?.notes ?? '');
  const [usageDetails, setUsageDetails] = useState(editingTransaction?.usageDetails ?? '');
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
        billable,
        paidBy,
      }),
    [numericAmount, category, commissionPct, clientAgencyFeePct, billable, paidBy],
  );

  const handleSelectKind = (nextKind: TxKind) => {
    setTxKind(nextKind);
    if (nextKind === 'work') {
      if (!WORK_CATEGORIES.includes(category)) setCategory('work_day');
    } else if (!dynamicExpenseCategories.includes(category)) {
      setCategory(dynamicExpenseCategories[0] ?? 'Travel');
    }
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
    setDescription(parsed.description);
    setAmount(parsed.amount > 0 ? String(parsed.amount) : '');
    const proj = projects.find((p) => p.id === parsed.projectId);
    if (proj) setCommissionPct(proj.commissionPct);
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
        ...previewBreakdown,
        billable,
        clientPaid,
        modelPaid,
        notes: notes.trim() || undefined,
        usageDetails: category === 'work_day_usages' ? (usageDetails.trim() || undefined) : undefined,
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
      ...previewBreakdown,
      billable,
      invoiced: false,
      clientPaid: false,
      modelPaid: false,
      notes: notes.trim() || undefined,
      usageDetails: category === 'work_day_usages' ? (usageDetails.trim() || undefined) : undefined,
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
                    <p className="text-[11.5px] font-semibold text-[#111111] truncate">{receiptName}</p>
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
                  if (proj) setCommissionPct(proj.commissionPct);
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
                onChange={(e) => setModelId(e.target.value)}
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
                {category === 'work_day_usages' && (
                  <div className="sm:col-span-2">
                    <label className="text-[10.5px] font-semibold uppercase tracking-wider text-indigo-800 block mb-1">
                      Utilizzi inclusi nel forfait (opzionale)
                    </label>
                    <input
                      value={usageDetails}
                      onChange={(e) => setUsageDetails(e.target.value)}
                      placeholder="Es. 1 gg shooting + 12 mesi Web/Social Italia"
                      className="w-full px-3 py-2 text-[12.5px] bg-indigo-50/50 border border-indigo-200 rounded-lg outline-none focus:bg-white focus:border-indigo-400"
                    />
                  </div>
                )}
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
                <div>
                  <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A8A8A] block mb-1">
                    Chi ha sostenuto il costo
                  </label>
                  <select
                    value={paidBy}
                    onChange={(e) => setPaidBy(e.target.value as ExpensePaidBy)}
                    className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#E5E5E5]"
                  >
                    {(['agency', 'model', 'client'] as ExpensePaidBy[]).map((k) => (
                      <option key={k} value={k}>
                        {EXPENSE_PAID_BY_LABELS[k]}
                      </option>
                    ))}
                  </select>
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
            </div>
          ) : (
            <div className="rounded-xl border border-[#E5E5E5] bg-[#FAFAF9] p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8A8A8A]">
                  Costo Vivo Pass-Through — €0,00 Guadagno Agenzia
                </p>
                <p className="text-[11.5px] text-[#6B6B6B] mt-0.5">
                  {paidBy === 'model'
                    ? 'Anticipata dalla modella: verrà rimborsata al 100% nel Model Statement.'
                    : paidBy === 'client'
                      ? 'Pagata direttamente dal cliente: nessuna uscita per agenzia o modella.'
                      : 'Anticipata dall’agenzia: costo vivo da ri-addebitare senza ricarico.'}
                </p>
              </div>
              <div className="text-right text-[12px] shrink-0">
                <p className="text-[#8A8A8A]">
                  Fatturato Cliente: <strong className="text-[#111111] tabular-nums">{formatMoney(previewBreakdown.clientBilledAmount)}</strong>
                </p>
                <p className="text-[#8A8A8A]">
                  Rimborso Modella: <strong className="text-emerald-700 tabular-nums">{formatMoney(previewBreakdown.netModelAmount)}</strong>
                </p>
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

import { useEffect, useMemo, useState } from 'react';
import { Building2, Plus, Search, ChevronDown, Check, X } from 'lucide-react';
import {
  CLIENT_CURRENCIES,
  CLIENT_VAT_REGIME_LABELS,
  FISCAL_AREA_LABELS,
  findClientInCrm,
  getDefaultVatRegimeForArea,
  isBillingClientValid,
  type ClientBrand,
  type ClientCurrency,
  type ClientVatRegime,
  type FiscalArea,
} from '../lib/contactsTypes';

interface ClientSelectorProps {
  clients: ClientBrand[];
  selectedClientId: string;
  onSelectClient: (clientId: string, clientName: string) => void;
  onCreateClient: (newClient: ClientBrand) => void;
  placeholder?: string;
  clientTypes?: string[];
  paymentTermsOptions?: string[];
  defaultClientName?: string;
  disabled?: boolean;
  allowClear?: boolean;
  clearLabel?: string;
}

export function isClientFiscalComplete(client?: ClientBrand | null): boolean {
  if (!client) return false;
  return isBillingClientValid({
    clientId: client.id,
    clientName: client.name,
    clients: [client],
  }).valid;
}

export default function ClientSelector({
  clients,
  selectedClientId,
  onSelectClient,
  onCreateClient,
  placeholder = 'Seleziona cliente dall’anagrafica…',
  clientTypes = ['Brand', 'Casa di produzione', 'Casting Director', 'Fotografo'],
  paymentTermsOptions = ['NET 30', 'NET 60', 'Rimessa Diretta / Immediate'],
  defaultClientName = '',
  disabled = false,
  allowClear = false,
  clearLabel = 'Da definire in seguito (nessun cliente)',
}: ClientSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [isCreatingInline, setIsCreatingInline] = useState(false);

  // New client inline form state
  const [newName, setNewName] = useState(defaultClientName);
  const [newLegalName, setNewLegalName] = useState(defaultClientName);
  const [newClientType, setNewClientType] = useState(clientTypes[0] ?? 'Brand');
  const [newFiscalArea, setNewFiscalArea] = useState<FiscalArea>('IT');
  const [newCountry, setNewCountry] = useState('Italia');
  const [newVatRegime, setNewVatRegime] = useState<ClientVatRegime>('IT_22');
  const [newCurrency, setNewCurrency] = useState<ClientCurrency>('EUR');
  const [newVat, setNewVat] = useState('');
  const [newSdi, setNewSdi] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newTerms, setNewTerms] = useState(paymentTermsOptions[0] ?? 'NET 30');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');

  useEffect(() => {
    if (!isCreatingInline && defaultClientName.trim()) {
      setNewName(defaultClientName.trim());
      setNewLegalName(defaultClientName.trim());
    }
  }, [defaultClientName, isCreatingInline]);

  const handleAreaChange = (area: FiscalArea) => {
    setNewFiscalArea(area);
    setNewVatRegime(getDefaultVatRegimeForArea(area));
    if (area === 'EU') {
      if (!newSdi.trim()) setNewSdi('XXXXXXX');
      if (newCountry.trim().toLowerCase() === 'italia') setNewCountry('');
    } else if (area === 'IT') {
      if (newSdi.trim().toUpperCase() === 'XXXXXXX') setNewSdi('');
      if (!newCountry.trim()) setNewCountry('Italia');
    } else {
      if (newSdi.trim().toUpperCase() === 'XXXXXXX') setNewSdi('');
      if (newCountry.trim().toLowerCase() === 'italia') setNewCountry('');
    }
  };

  const selectedClient = useMemo(() => {
    if (!selectedClientId.trim()) return null;
    return findClientInCrm(clients, { clientId: selectedClientId, clientName: selectedClientId }) ?? null;
  }, [clients, selectedClientId]);

  const filteredClients = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.legalName && c.legalName.toLowerCase().includes(q)) ||
        c.vatNumber.toLowerCase().includes(q),
    );
  }, [clients, query]);

  const isComplete = isClientFiscalComplete(selectedClient);
  const canSaveNew =
    Boolean(newName.trim()) &&
    Boolean(newLegalName.trim()) &&
    Boolean(newAddress.trim()) &&
    (newFiscalArea === 'EXTRA_EU' || Boolean(newVat.trim())) &&
    (newFiscalArea !== 'IT' || Boolean(newSdi.trim()));

  const handleSaveNewClient = () => {
    if (!canSaveNew) return;
    const cleanName = newName.trim();
    const created: ClientBrand = {
      id: `cli-${Date.now()}`,
      name: cleanName,
      legalName: newLegalName.trim(),
      clientType: newClientType,
      fiscalArea: newFiscalArea,
      vatRegime: newVatRegime,
      country: newCountry.trim(),
      currency: newCurrency,
      vatNumber: newVat.trim(),
      sdiOrPec: newFiscalArea === 'EU' ? (newSdi.trim() || 'XXXXXXX') : newSdi.trim(),
      billingAddress: newAddress.trim(),
      defaultPaymentTerms: newTerms,
      email: newEmail.trim(),
      phone: newPhone.trim(),
      createdAt: new Date().toISOString(),
    };
    onCreateClient(created);
    onSelectClient(created.id, created.name);
    setIsCreatingInline(false);
    setIsOpen(false);
    setQuery('');
    // Reset form
    setNewName('');
    setNewLegalName('');
    setNewFiscalArea('IT');
    setNewCountry('Italia');
    setNewVatRegime('IT_22');
    setNewCurrency('EUR');
    setNewVat('');
    setNewSdi('');
    setNewAddress('');
    setNewEmail('');
    setNewPhone('');
  };

  return (
    <div className="relative w-full">
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setIsOpen(!isOpen)}
        className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg flex items-center justify-between cursor-pointer hover:bg-white hover:border-[#111111] transition-colors text-left disabled:opacity-50"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Building2 className="w-3.5 h-3.5 text-[#6B6B6B] shrink-0" />
          {selectedClient ? (
            <div className="flex items-center gap-2 min-w-0 flex-wrap">
              <span className="font-semibold text-[#111111] whitespace-normal break-words leading-snug">{selectedClient.name}</span>
              {isComplete ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-semibold shrink-0">
                  ✓ Dati Fatturazione Completi
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-semibold shrink-0">
                  ⚠️ Dati Fiscali Incompleti
                </span>
              )}
            </div>
          ) : selectedClientId ? (
            <div className="flex items-center gap-2 min-w-0 flex-wrap">
              <span className="font-semibold text-red-700 whitespace-normal break-words leading-snug">{selectedClientId}</span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 border border-red-200 text-red-700 text-[10px] font-semibold shrink-0">
                Non in CRM
              </span>
            </div>
          ) : (
            <span className="text-[#8A8A8A]">{placeholder}</span>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0 ml-2">
          {allowClear && (selectedClient || selectedClientId) && !disabled && (
            <span
              role="button"
              tabIndex={0}
              title="Rimuovi cliente (da definire in seguito)"
              onClick={(e) => {
                e.stopPropagation();
                onSelectClient('', '');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  e.stopPropagation();
                  onSelectClient('', '');
                }
              }}
              className="p-0.5 rounded hover:bg-[#E5E5E5] text-[#8A8A8A] hover:text-[#111111]"
            >
              <X className="w-3.5 h-3.5" />
            </span>
          )}
          <ChevronDown className="w-4 h-4 text-[#8A8A8A]" />
        </div>
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div className="absolute left-0 right-0 top-full mt-1 z-50 bg-white rounded-xl shadow-2xl border border-[#E5E5E5] overflow-hidden min-w-[340px]">
            {isCreatingInline ? (
              <div className="p-4 space-y-2.5 bg-[#FAFAF9] max-h-[75vh] overflow-y-auto">
                <div className="flex items-center justify-between pb-2 border-b border-[#E5E5E5]">
                  <p className="text-[12.5px] font-semibold text-[#111111]">+ Crea Nuovo Cliente in Contacts</p>
                  <button
                    type="button"
                    onClick={() => setIsCreatingInline(false)}
                    className="p-1 rounded-md hover:bg-[#E5E5E5] text-[#6B6B6B]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-semibold uppercase text-[#6B6B6B] mb-0.5">Nome Brand / Cliente *</label>
                    <input
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="Es. Armani"
                      className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold uppercase text-[#6B6B6B] mb-0.5">Tipologia</label>
                    <select
                      value={newClientType}
                      onChange={(e) => setNewClientType(e.target.value)}
                      className="w-full px-2 py-1.5 text-[12px] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
                    >
                      {clientTypes.map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-semibold uppercase text-[#6B6B6B] mb-0.5">Ragione Sociale Completa *</label>
                  <input
                    value={newLegalName}
                    onChange={(e) => setNewLegalName(e.target.value)}
                    placeholder="Es. Giorgio Armani S.p.A."
                    className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-semibold uppercase text-[#6B6B6B] mb-0.5">Area Territoriale</label>
                    <select
                      value={newFiscalArea}
                      onChange={(e) => handleAreaChange(e.target.value as FiscalArea)}
                      className="w-full px-2 py-1.5 text-[12px] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
                    >
                      <option value="IT">{FISCAL_AREA_LABELS.IT}</option>
                      <option value="EU">{FISCAL_AREA_LABELS.EU}</option>
                      <option value="EXTRA_EU">{FISCAL_AREA_LABELS.EXTRA_EU}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold uppercase text-[#6B6B6B] mb-0.5">Paese</label>
                    <input
                      value={newCountry}
                      onChange={(e) => setNewCountry(e.target.value)}
                      placeholder={newFiscalArea === 'IT' ? 'Italia' : newFiscalArea === 'EU' ? 'Francia' : 'USA / UK / CH'}
                      className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <label className="block text-[10px] font-semibold uppercase text-[#6B6B6B] mb-0.5">Regime IVA</label>
                    <select
                      value={newVatRegime}
                      onChange={(e) => setNewVatRegime(e.target.value as ClientVatRegime)}
                      className="w-full px-2 py-1.5 text-[11.5px] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
                    >
                      <option value="IT_22">{CLIENT_VAT_REGIME_LABELS.IT_22}</option>
                      <option value="IT_SPLIT">{CLIENT_VAT_REGIME_LABELS.IT_SPLIT}</option>
                      <option value="IT_ART8">{CLIENT_VAT_REGIME_LABELS.IT_ART8}</option>
                      <option value="EU_REVERSE_CHARGE">{CLIENT_VAT_REGIME_LABELS.EU_REVERSE_CHARGE}</option>
                      <option value="EXTRA_EU_OUT_OF_SCOPE">{CLIENT_VAT_REGIME_LABELS.EXTRA_EU_OUT_OF_SCOPE}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold uppercase text-[#6B6B6B] mb-0.5">Valuta</label>
                    <select
                      value={newCurrency}
                      onChange={(e) => setNewCurrency(e.target.value as ClientCurrency)}
                      className="w-full px-2 py-1.5 text-[12px] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
                    >
                      {CLIENT_CURRENCIES.map((cur) => (
                        <option key={cur.value} value={cur.value}>{cur.label}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-semibold uppercase text-[#6B6B6B] mb-0.5">
                      {newFiscalArea === 'EXTRA_EU' ? 'Tax ID (opz.)' : newFiscalArea === 'EU' ? 'VAT UE *' : 'Partita IVA *'}
                    </label>
                    <input
                      value={newVat}
                      onChange={(e) => setNewVat(e.target.value)}
                      placeholder={newFiscalArea === 'IT' ? 'IT01234567890' : newFiscalArea === 'EU' ? 'FR123456789' : 'Opzionale'}
                      className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold uppercase text-[#6B6B6B] mb-0.5">
                      {newFiscalArea === 'IT' ? 'Codice SDI / PEC *' : 'Codice SDI (opz.)'}
                    </label>
                    <input
                      value={newSdi}
                      onChange={(e) => setNewSdi(e.target.value)}
                      placeholder={newFiscalArea === 'IT' ? 'M5UXCR1 o pec@...' : newFiscalArea === 'EU' ? 'XXXXXXX' : 'Non richiesto'}
                      className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-semibold uppercase text-[#6B6B6B] mb-0.5">Indirizzo Completo *</label>
                  <input
                    value={newAddress}
                    onChange={(e) => setNewAddress(e.target.value)}
                    placeholder="Via Borgonuovo 21, 20121 Milano MI"
                    className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-semibold uppercase text-[#6B6B6B] mb-0.5">Termini Pagamento</label>
                    <select
                      value={newTerms}
                      onChange={(e) => setNewTerms(e.target.value)}
                      className="w-full px-2 py-1.5 text-[12px] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
                    >
                      {paymentTermsOptions.map((term) => (
                        <option key={term} value={term}>{term}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold uppercase text-[#6B6B6B] mb-0.5">Email Amministrazione</label>
                    <input
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      placeholder="billing@brand.com"
                      className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
                    />
                  </div>
                </div>
                {!canSaveNew && (
                  <p className="text-[10.5px] text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-1">
                    Compila tutti i campi obbligatori (*) per l’area {FISCAL_AREA_LABELS[newFiscalArea]} per abilitare la fatturazione immediata.
                  </p>
                )}
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setIsCreatingInline(false)}
                    className="px-3 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11.5px] font-semibold text-[#6B6B6B]"
                  >
                    Annulla
                  </button>
                  <button
                    type="button"
                    disabled={!canSaveNew}
                    onClick={handleSaveNewClient}
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-[#111111] text-white text-[11.5px] font-semibold disabled:opacity-40"
                  >
                    <Check className="w-3.5 h-3.5" /> Salva e Seleziona
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="p-2 border-b border-[#E5E5E5] bg-[#FAFAF9]">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Cerca cliente in anagrafica…"
                      className="w-full pl-8 pr-3 py-1.5 text-[12px] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
                      autoFocus
                    />
                  </div>
                </div>

                <div className="max-h-60 overflow-y-auto p-1 divide-y divide-[#F0F0EF]">
                  {allowClear && !query.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        onSelectClient('', '');
                        setIsOpen(false);
                      }}
                      className={`w-full text-left flex items-center justify-between gap-2 px-3 py-2 text-[12px] rounded-lg cursor-pointer transition-colors ${
                        !selectedClientId ? 'bg-[#F0F0EF] text-[#111111] font-semibold' : 'text-[#6B6B6B] hover:bg-[#F8F8F7] hover:text-[#111111]'
                      }`}
                    >
                      <span>{clearLabel}</span>
                      {!selectedClientId && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  )}
                  {filteredClients.length === 0 ? (
                    <div className="py-5 px-3 text-center space-y-2">
                      <p className="text-[12px] text-[#8A8A8A]">
                        Nessun cliente trovato in anagrafica{query.trim() ? ` per "${query.trim()}"` : ''}.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          const prefill = query.trim() || defaultClientName.trim();
                          if (prefill) {
                            setNewName(prefill);
                            setNewLegalName(prefill);
                          }
                          setIsCreatingInline(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111111] text-white text-[11.5px] font-semibold hover:bg-[#2A2A2A]"
                      >
                        <Plus className="w-3.5 h-3.5" /> + Crea Nuovo Cliente
                      </button>
                    </div>
                  ) : (
                    filteredClients.map((c) => {
                      const complete = isClientFiscalComplete(c);
                      const isSelected = selectedClient?.id === c.id;
                      return (
                        <button
                          type="button"
                          key={c.id}
                          onClick={() => {
                            onSelectClient(c.id, c.name);
                            setIsOpen(false);
                          }}
                          className={`w-full text-left flex items-center justify-between gap-2 px-3 py-2 text-[12px] rounded-lg cursor-pointer transition-colors ${
                            isSelected ? 'bg-[#111111] text-white' : 'hover:bg-[#F8F8F7] text-[#111111]'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="font-semibold whitespace-normal break-words leading-snug">{c.name}</p>
                            <p className={`text-[10.5px] whitespace-normal break-words leading-snug ${isSelected ? 'text-white/70' : 'text-[#8A8A8A]'}`}>
                              {c.legalName || 'Rag. sociale mancante'} · {c.vatNumber || 'P.IVA mancante'}
                            </p>
                          </div>
                          <div className="shrink-0">
                            {complete ? (
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-semibold whitespace-nowrap ${
                                  isSelected
                                    ? 'bg-emerald-500/25 text-emerald-100 border border-emerald-300/40'
                                    : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                }`}
                              >
                                ✓ Dati Fatturazione Completi
                              </span>
                            ) : (
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-semibold whitespace-nowrap ${
                                  isSelected
                                    ? 'bg-amber-400/25 text-amber-100 border border-amber-300/40'
                                    : 'bg-amber-50 text-amber-800 border border-amber-200'
                                }`}
                              >
                                ⚠️ Dati Fiscali Incompleti
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>

                <div className="p-2 border-t border-[#E5E5E5] bg-[#FAFAF9]">
                  <button
                    type="button"
                    onClick={() => {
                      const prefill = query.trim() || defaultClientName.trim();
                      if (prefill) {
                        setNewName(prefill);
                        setNewLegalName(prefill);
                      }
                      setIsCreatingInline(true);
                    }}
                    className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A] transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" /> + Crea Nuovo Cliente
                  </button>
                </div>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}


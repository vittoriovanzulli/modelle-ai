import { useMemo, useState } from 'react';
import { Building2, Plus, Search, ChevronDown, Check, X } from 'lucide-react';
import type { ClientBrand } from '../lib/contactsTypes';

interface ClientSelectorProps {
  clients: ClientBrand[];
  selectedClientId: string;
  onSelectClient: (clientId: string, clientName: string) => void;
  onCreateClient: (newClient: ClientBrand) => void;
  placeholder?: string;
  clientTypes?: string[];
  paymentTermsOptions?: string[];
}

export function isClientFiscalComplete(client?: ClientBrand | null): boolean {
  if (!client) return false;
  const hasName = Boolean(client.legalName?.trim() || client.name?.trim());
  const hasVat = Boolean(client.vatNumber?.trim());
  const hasAddress = Boolean(client.billingAddress?.trim());
  const hasSdiOrPec = Boolean(client.sdiOrPec?.trim());
  return hasName && hasVat && hasAddress && hasSdiOrPec;
}

export default function ClientSelector({
  clients,
  selectedClientId,
  onSelectClient,
  onCreateClient,
  placeholder = 'Seleziona cliente dall’anagrafica…',
  clientTypes = ['Brand', 'Casa di produzione', 'Casting Director', 'Fotografo'],
  paymentTermsOptions = ['NET 30', 'NET 60', 'Rimessa Diretta / Immediate'],
}: ClientSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [isCreatingInline, setIsCreatingInline] = useState(false);

  // New client inline form state
  const [newName, setNewName] = useState('');
  const [newLegalName, setNewLegalName] = useState('');
  const [newClientType, setNewClientType] = useState(clientTypes[0] ?? 'Brand');
  const [newVat, setNewVat] = useState('');
  const [newSdi, setNewSdi] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newTerms, setNewTerms] = useState(paymentTermsOptions[0] ?? 'NET 30');

  const selectedClient = useMemo(() => {
    return (
      clients.find(
        (c) =>
          c.id === selectedClientId ||
          c.name.trim().toLowerCase() === selectedClientId.trim().toLowerCase() ||
          c.legalName?.trim().toLowerCase() === selectedClientId.trim().toLowerCase(),
      ) ?? null
    );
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

  const handleSaveNewClient = () => {
    if (!newName.trim() || !newVat.trim() || !newAddress.trim()) return;
    const created: ClientBrand = {
      id: `cli-${Date.now()}`,
      name: newName.trim(),
      legalName: newLegalName.trim() || newName.trim(),
      clientType: newClientType,
      vatNumber: newVat.trim(),
      sdiOrPec: newSdi.trim() || '0000000',
      billingAddress: newAddress.trim(),
      defaultPaymentTerms: newTerms,
      email: `billing@${newName.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`,
      phone: '+39 02 000000',
      createdAt: new Date().toISOString(),
    };
    onCreateClient(created);
    onSelectClient(created.id, created.name);
    setIsCreatingInline(false);
    setIsOpen(false);
    // Reset form
    setNewName('');
    setNewLegalName('');
    setNewVat('');
    setNewSdi('');
    setNewAddress('');
  };

  return (
    <div className="relative w-full">
      <div
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg flex items-center justify-between cursor-pointer hover:bg-white hover:border-[#111111] transition-colors"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Building2 className="w-3.5 h-3.5 text-[#6B6B6B] shrink-0" />
          {selectedClient ? (
            <div className="flex items-center gap-2 min-w-0 flex-wrap">
              <span className="font-semibold text-[#111111] truncate">{selectedClient.name}</span>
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
          ) : (
            <span className="text-[#8A8A8A]">{selectedClientId || placeholder}</span>
          )}
        </div>
        <ChevronDown className="w-4 h-4 text-[#8A8A8A] shrink-0 ml-2" />
      </div>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div className="absolute left-0 right-0 top-full mt-1 z-50 bg-white rounded-xl shadow-2xl border border-[#E5E5E5] overflow-hidden">
            {isCreatingInline ? (
              <div className="p-4 space-y-3 bg-[#FAFAF9]">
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
                    <label className="block text-[10px] font-semibold uppercase text-[#6B6B6B] mb-0.5">Nome Commerciale *</label>
                    <input
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="Es. Armani"
                      className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-[#E5E5E5] rounded-lg outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold uppercase text-[#6B6B6B] mb-0.5">Tipologia</label>
                    <select
                      value={newClientType}
                      onChange={(e) => setNewClientType(e.target.value)}
                      className="w-full px-2 py-1.5 text-[12px] bg-white border border-[#E5E5E5] rounded-lg outline-none"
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
                    className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-[#E5E5E5] rounded-lg outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-semibold uppercase text-[#6B6B6B] mb-0.5">Partita IVA *</label>
                    <input
                      value={newVat}
                      onChange={(e) => setNewVat(e.target.value)}
                      placeholder="IT..."
                      className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-[#E5E5E5] rounded-lg outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold uppercase text-[#6B6B6B] mb-0.5">Codice SDI / PEC *</label>
                    <input
                      value={newSdi}
                      onChange={(e) => setNewSdi(e.target.value)}
                      placeholder="M5UXCR1"
                      className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-[#E5E5E5] rounded-lg outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-semibold uppercase text-[#6B6B6B] mb-0.5">Indirizzo di Fatturazione *</label>
                  <input
                    value={newAddress}
                    onChange={(e) => setNewAddress(e.target.value)}
                    placeholder="Via Borgonuovo 21, 20121 Milano"
                    className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-[#E5E5E5] rounded-lg outline-none"
                  />
                </div>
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
                    disabled={!newName.trim() || !newVat.trim() || !newAddress.trim()}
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
                  {filteredClients.length === 0 ? (
                    <div className="py-6 text-center text-[12px] text-[#8A8A8A]">
                      Nessun cliente trovato in anagrafica.
                    </div>
                  ) : (
                    filteredClients.map((c) => {
                      const complete = isClientFiscalComplete(c);
                      const isSelected = selectedClient?.id === c.id;
                      return (
                        <div
                          key={c.id}
                          onClick={() => {
                            onSelectClient(c.id, c.name);
                            setIsOpen(false);
                          }}
                          className={`flex items-center justify-between px-3 py-2 text-[12px] rounded-lg cursor-pointer transition-colors ${
                            isSelected ? 'bg-[#111111] text-white' : 'hover:bg-[#F8F8F7] text-[#111111]'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="font-semibold truncate">{c.name}</p>
                            <p className={`text-[10.5px] truncate ${isSelected ? 'text-white/70' : 'text-[#8A8A8A]'}`}>
                              {c.vatNumber || 'P.IVA mancante'} · {c.billingAddress || 'Indirizzo mancante'}
                            </p>
                          </div>
                          <div className="shrink-0 ml-2">
                            {complete ? (
                              <span
                                className={`px-2 py-0.5 rounded-full text-[9.5px] font-semibold ${
                                  isSelected
                                    ? 'bg-white/20 text-white border border-white/30'
                                    : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                }`}
                              >
                                Completo
                              </span>
                            ) : (
                              <span
                                className={`px-2 py-0.5 rounded-full text-[9.5px] font-semibold ${
                                  isSelected
                                    ? 'bg-amber-400/20 text-amber-200 border border-amber-300/30'
                                    : 'bg-amber-50 text-amber-800 border border-amber-200'
                                }`}
                              >
                                Incompleto
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="p-2 border-t border-[#E5E5E5] bg-[#FAFAF9]">
                  <button
                    type="button"
                    onClick={() => setIsCreatingInline(true)}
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

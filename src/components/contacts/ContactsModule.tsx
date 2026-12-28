import { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Check,
  Edit3,
  Globe,
  Landmark,
  Mail,
  MessageCircle,
  Phone,
  Plus,
  Search,
  Star,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import {
  ALL_CONTACT_ROLES,
  type ClientBrand,
  type ContactPerson,
  type ContactRole,
  type ContactsState,
  type MotherAgency,
} from '../../lib/contactsTypes';
import { ALL_PRODUCT_CATEGORIES, type ProductCategory } from '../../lib/usageRightsTypes';
import type { PaymentTerms } from '../../lib/accountingTypes';

type Tab = 'clients' | 'contacts' | 'mother_agencies';

interface Props {
  state: ContactsState;
  searchQuery?: string;
  onSaveClient: (client: ClientBrand, syncedContacts?: ContactPerson[]) => void;
  onDeleteClient: (clientId: string) => void;
  onSaveContact: (contact: ContactPerson) => void;
  onDeleteContact: (contactId: string) => void;
  onSaveMotherAgency: (ma: MotherAgency) => void;
  onDeleteMotherAgency: (maId: string) => void;
  onToast: (msg: string) => void;
  paymentTermsOptions?: string[];
  exclusivitySectors?: string[];
  clientTypes?: string[];
  focusTarget?: { seq: number; tab: Tab; clientId?: string; query?: string } | null;
}

const DEFAULT_TERMS_OPTIONS: PaymentTerms[] = [
  'Rimessa Diretta / Immediate',
  'NET 15',
  'NET 30',
  'NET 60',
  '50% Anticipo + 50% Consegna',
];
const CURRENCY_OPTIONS: Array<'EUR' | 'USD' | 'GBP'> = ['EUR', 'USD', 'GBP'];
const DEFAULT_CLIENT_TYPES = ['Brand', 'Casa di produzione', 'Casting Director', 'Fotografo'];

export default function ContactsModule({
  state,
  searchQuery = '',
  onSaveClient,
  onDeleteClient,
  onSaveContact,
  onDeleteContact,
  onSaveMotherAgency,
  onDeleteMotherAgency,
  onToast,
  paymentTermsOptions = [],
  exclusivitySectors = [],
  clientTypes = [],
  focusTarget,
}: Props) {
  const availablePaymentTerms = useMemo(
    () => (paymentTermsOptions.length > 0 ? paymentTermsOptions : DEFAULT_TERMS_OPTIONS),
    [paymentTermsOptions],
  );
  const availableSectors = useMemo(
    () => (exclusivitySectors.length > 0 ? exclusivitySectors : ALL_PRODUCT_CATEGORIES),
    [exclusivitySectors],
  );
  const availableClientTypes = useMemo(
    () => (clientTypes.length > 0 ? clientTypes : DEFAULT_CLIENT_TYPES),
    [clientTypes],
  );
  const [tab, setTab] = useState<Tab>('clients');
  const [localQ, setLocalQ] = useState('');
  const [editingClient, setEditingClient] = useState<ClientBrand | 'new' | null>(null);
  const [editingContact, setEditingContact] = useState<ContactPerson | 'new' | null>(null);
  const [editingMa, setEditingMa] = useState<MotherAgency | 'new' | null>(null);

  useEffect(() => {
    if (!focusTarget) return;
    setTab(focusTarget.tab);
    if (focusTarget.clientId) {
      const target = state.clients.find((c) => c.id === focusTarget.clientId);
      if (target) {
        setLocalQ('');
        setEditingClient(target);
        return;
      }
    }
    if (focusTarget.query !== undefined) {
      setLocalQ(focusTarget.query);
    }
  }, [focusTarget, state.clients]);

  const q = (localQ || searchQuery).trim().toLowerCase();
  const clientMap = useMemo(() => new Map(state.clients.map((c) => [c.id, c])), [state.clients]);

  const filteredClients = useMemo(
    () =>
      state.clients.filter(
        (c) =>
          !q ||
          c.name.toLowerCase().includes(q) ||
          c.clientType.toLowerCase().includes(q) ||
          c.vatNumber.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q),
      ),
    [state.clients, q],
  );

  const filteredContacts = useMemo(
    () =>
      state.contacts.filter((p) => {
        if (!q) return true;
        const clientName = p.clientId ? clientMap.get(p.clientId)?.name ?? '' : '';
        return (
          p.name.toLowerCase().includes(q) ||
          p.role.toLowerCase().includes(q) ||
          p.email.toLowerCase().includes(q) ||
          clientName.toLowerCase().includes(q)
        );
      }),
    [state.contacts, clientMap, q],
  );

  const filteredMa = useMemo(
    () =>
      state.motherAgencies.filter(
        (m) =>
          !q ||
          m.name.toLowerCase().includes(q) ||
          m.city.toLowerCase().includes(q) ||
          m.country.toLowerCase().includes(q) ||
          m.contactName.toLowerCase().includes(q),
      ),
    [state.motherAgencies, q],
  );

  return (
    <div className="flex flex-col h-full overflow-hidden bg-[#F8F8F7]">
      {/* Sub-header */}
      <div className="px-4 lg:px-6 py-2.5 min-h-[56px] bg-white border-b border-[#E5E5E5] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        <div className="flex flex-wrap items-center gap-1.5">
          {([
            ['clients', `Clients / Brands (${state.clients.length})`, Building2],
            ['contacts', `Contatti (${state.contacts.length})`, UserRound],
            ['mother_agencies', `Mother Agencies (${state.motherAgencies.length})`, Globe],
          ] as Array<[Tab, string, typeof Building2]>).map(([id, label, Icon]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-colors whitespace-nowrap ${
                tab === id
                  ? 'bg-[#111111] text-white'
                  : 'text-[#6B6B6B] hover:bg-[#F8F8F7] hover:text-[#111111]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              value={localQ}
              onChange={(e) => setLocalQ(e.target.value)}
              placeholder="Filtra contatti…"
              className="pl-8 pr-3 py-1.5 text-[12px] bg-[#F8F8F7] rounded-lg border border-transparent focus:bg-white focus:border-[#E5E5E5] outline-none w-44"
            />
          </div>
          {tab === 'clients' && (
            <button
              onClick={() => setEditingClient('new')}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A] whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" /> Add New Client
            </button>
          )}
          {tab === 'contacts' && (
            <button
              onClick={() => setEditingContact('new')}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A] whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" /> Add Contact
            </button>
          )}
          {tab === 'mother_agencies' && (
            <button
              onClick={() => setEditingMa('new')}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A] whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" /> Add Mother Agency
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-4 lg:px-6 py-5">
        <div className="max-w-[1380px] mx-auto">
          {tab === 'clients' && (
            filteredClients.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#D4D4D4] bg-white py-16 text-center space-y-2">
                <p className="text-[14px] font-semibold text-[#111111]">Nessun cliente registrato</p>
                <p className="text-[12.5px] text-[#8A8A8A]">Aggiungi brand e clienti per collegarli a Booking, Fatture ed Esclusive.</p>
                <button
                  onClick={() => setEditingClient('new')}
                  className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111111] text-white text-[12px] font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" /> Add New Client
                </button>
              </div>
            ) : (
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {filteredClients.map((c) => {
                  const clientContacts = state.contacts.filter((p) => p.clientId === c.id);
                  const primaryContact = clientContacts.find((p) => p.isPrimary) ?? clientContacts[0];
                  return (
                    <div
                      key={c.id}
                      onClick={() => setEditingClient(c)}
                      className="cursor-pointer rounded-2xl border border-[#E5E5E5] bg-white p-5 space-y-3 hover:border-[#111111]/40 hover:shadow-sm transition-all"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                            <span className="inline-block px-2 py-0.5 rounded-full bg-[#F8F8F7] border border-[#E5E5E5] text-[10px] font-bold text-[#6B6B6B]">
                              {c.clientType}
                            </span>
                            {c.currency && (
                              <span className="inline-block px-1.5 py-0.5 rounded bg-[#111111] text-white text-[9.5px] font-bold">
                                {c.currency}
                              </span>
                            )}
                          </div>
                          <h3 className="text-[15.5px] font-semibold text-[#111111] truncate">{c.name}</h3>
                          {c.legalName && c.legalName !== c.name && (
                            <p className="text-[11px] text-[#6B6B6B] truncate">{c.legalName}</p>
                          )}
                          <p className="text-[11.5px] text-[#8A8A8A] mt-0.5">
                            P.IVA: {c.vatNumber || '—'} · {c.defaultPaymentTerms}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => setEditingClient(c)}
                            className="p-1.5 rounded-lg hover:bg-[#F8F8F7] text-[#6B6B6B]"
                            title="Apri scheda completa"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              onDeleteClient(c.id);
                              onToast(`Cliente "${c.name}" eliminato`);
                            }}
                            className="p-1.5 rounded-lg hover:bg-red-50 text-[#8A8A8A] hover:text-red-600"
                            title="Elimina"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="text-[12px] text-[#525252] truncate">
                        {c.billingAddress || 'Indirizzo non indicato'}
                        {c.city ? ` · ${c.city}` : ''}
                      </p>
                      {primaryContact && (
                        <div className="flex items-center gap-1.5 text-[11px] text-[#111111] bg-[#F8F8F7] rounded-lg px-2.5 py-1.5 border border-[#EFEFED]">
                          <Star className="w-3 h-3 text-amber-500 fill-amber-400 shrink-0" />
                          <span className="font-semibold truncate">{primaryContact.name}</span>
                          <span className="text-[#8A8A8A] truncate">({primaryContact.role})</span>
                        </div>
                      )}
                      <div className="flex flex-wrap items-center gap-3 text-[11.5px] text-[#6B6B6B] pt-1 border-t border-[#F0F0EF]">
                        {c.email && (
                          <span className="flex items-center gap-1 truncate"><Mail className="w-3 h-3" /> {c.email}</span>
                        )}
                        {c.phone && (
                          <span className="flex items-center gap-1"><Phone className="w-3 h-3" /> {c.phone}</span>
                        )}
                        <span className="ml-auto text-[10.5px] font-semibold text-[#8A8A8A]">
                          {clientContacts.length} {clientContacts.length === 1 ? 'referente' : 'referenti'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          )}

          {tab === 'contacts' && (
            filteredContacts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#D4D4D4] bg-white py-16 text-center space-y-2">
                <p className="text-[14px] font-semibold text-[#111111]">Nessun referente registrato</p>
                <button
                  onClick={() => setEditingContact('new')}
                  className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111111] text-white text-[12px] font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Contact
                </button>
              </div>
            ) : (
              <div className="rounded-2xl border border-[#E5E5E5] bg-white overflow-x-auto">
                <table className="w-full text-left text-[12.5px]">
                  <thead className="bg-[#F8F8F7] border-b border-[#E5E5E5] text-[10.5px] uppercase tracking-wider text-[#8A8A8A]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Nome</th>
                      <th className="px-4 py-3 font-semibold">Ruolo</th>
                      <th className="px-4 py-3 font-semibold">Azienda / Brand</th>
                      <th className="px-4 py-3 font-semibold">Contatti</th>
                      <th className="px-4 py-3 font-semibold">Note</th>
                      <th className="px-4 py-3 text-right font-semibold">Azioni</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F0EF]">
                    {filteredContacts.map((p) => {
                      const client = p.clientId ? clientMap.get(p.clientId) : undefined;
                      return (
                        <tr key={p.id} className="hover:bg-[#FAFAF9]">
                          <td className="px-4 py-3 font-semibold text-[#111111] whitespace-nowrap">
                            <span className="inline-flex items-center gap-1.5">
                              {p.isPrimary && <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400 shrink-0" />}
                              {p.name}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <span className="px-2 py-0.5 rounded-full bg-[#F8F8F7] border border-[#E5E5E5] text-[11px] font-medium whitespace-nowrap">
                              {p.role}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-[#525252] whitespace-nowrap">{client?.name ?? '—'}</td>
                          <td className="px-4 py-3 text-[11.5px] text-[#6B6B6B] space-y-0.5">
                            {p.email && <div className="flex items-center gap-1"><Mail className="w-3 h-3" /> {p.email}</div>}
                            {p.phone && <div className="flex items-center gap-1"><Phone className="w-3 h-3" /> {p.phone}</div>}
                            {p.whatsapp && <div className="flex items-center gap-1 text-emerald-700"><MessageCircle className="w-3 h-3" /> {p.whatsapp}</div>}
                          </td>
                          <td className="px-4 py-3 text-[11.5px] text-[#8A8A8A] max-w-[240px] truncate">{p.notes || '—'}</td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <button onClick={() => setEditingContact(p)} className="p-1.5 rounded-lg hover:bg-[#F8F8F7] text-[#6B6B6B]">
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => {
                                onDeleteContact(p.id);
                                onToast(`Contatto "${p.name}" eliminato`);
                              }}
                              className="p-1.5 rounded-lg hover:bg-red-50 text-[#8A8A8A] hover:text-red-600"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )
          )}

          {tab === 'mother_agencies' && (
            filteredMa.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#D4D4D4] bg-white py-16 text-center space-y-2">
                <p className="text-[14px] font-semibold text-[#111111]">Nessuna Mother Agency registrata</p>
                <button
                  onClick={() => setEditingMa('new')}
                  className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111111] text-white text-[12px] font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Mother Agency
                </button>
              </div>
            ) : (
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {filteredMa.map((m) => (
                  <div key={m.id} className="rounded-2xl border border-[#E5E5E5] bg-white p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-[15.5px] font-semibold text-[#111111]">{m.name}</h3>
                        <p className="text-[12px] text-[#8A8A8A]">{m.city}{m.country ? `, ${m.country}` : ''}</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="px-2 py-0.5 rounded-full bg-[#F8F8F7] border border-[#E5E5E5] text-[10.5px] font-bold">
                          Split {m.defaultSplitPct}%
                        </span>
                        <button onClick={() => setEditingMa(m)} className="p-1.5 rounded-lg hover:bg-[#F8F8F7] text-[#6B6B6B]">
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            onDeleteMotherAgency(m.id);
                            onToast(`Mother Agency "${m.name}" eliminata`);
                          }}
                          className="p-1.5 rounded-lg hover:bg-red-50 text-[#8A8A8A] hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="text-[12px] text-[#525252] space-y-1">
                      <p>Referente: <strong>{m.contactName || '—'}</strong></p>
                      {m.email && <p className="flex items-center gap-1.5 text-[#6B6B6B]"><Mail className="w-3 h-3" /> {m.email}</p>}
                      {m.phone && <p className="flex items-center gap-1.5 text-[#6B6B6B]"><Phone className="w-3 h-3" /> {m.phone}</p>}
                    </div>
                    {m.notes && <p className="text-[11px] text-[#8A8A8A] italic">{m.notes}</p>}
                  </div>
                ))}
              </div>
            )
          )}
        </div>
      </div>

      {/* Client Full Editor Drawer/Modal */}
      {editingClient && (
        <ClientFormModal
          initial={editingClient === 'new' ? undefined : editingClient}
          initialContacts={
            editingClient === 'new'
              ? []
              : state.contacts.filter((ct) => ct.clientId === editingClient.id)
          }
          paymentTermsOptions={availablePaymentTerms}
          exclusivitySectors={availableSectors}
          clientTypes={availableClientTypes}
          onSave={(c, syncedContacts) => {
            onSaveClient(c, syncedContacts);
            onToast(editingClient === 'new' ? `Cliente "${c.name}" aggiunto al CRM` : 'Profilo aggiornato con successo');
            if (editingClient === 'new') setEditingClient(null);
            else setEditingClient(c);
          }}
          onClose={() => setEditingClient(null)}
        />
      )}

      {/* Contact Person Modal */}
      {editingContact && (
        <ContactPersonModal
          initial={editingContact === 'new' ? undefined : editingContact}
          clients={state.clients}
          onSave={(p) => {
            onSaveContact(p);
            setEditingContact(null);
            onToast(editingContact === 'new' ? `Contatto "${p.name}" aggiunto` : `Contatto "${p.name}" aggiornato`);
          }}
          onClose={() => setEditingContact(null)}
        />
      )}

      {/* Mother Agency Modal */}
      {editingMa && (
        <MotherAgencyModal
          initial={editingMa === 'new' ? undefined : editingMa}
          onSave={(m) => {
            onSaveMotherAgency(m);
            setEditingMa(null);
            onToast(editingMa === 'new' ? `Mother Agency "${m.name}" aggiunta` : `Mother Agency "${m.name}" aggiornata`);
          }}
          onClose={() => setEditingMa(null)}
        />
      )}
    </div>
  );
}

const fieldCls =
  'w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none focus:bg-white focus:border-[#111111] transition-colors text-[#111111] placeholder:text-[#B0B0B0]';
const lblCls = 'block text-[10.5px] font-semibold uppercase tracking-wider text-[#6B6B6B] mb-1';

function buildClientDraft(initial?: ClientBrand): ClientBrand {
  return {
    id: initial?.id ?? `cli-${Date.now()}`,
    name: initial?.name ?? '',
    legalName: initial?.legalName ?? initial?.name ?? '',
    clientType: initial?.clientType ?? 'Brand',
    vatNumber: initial?.vatNumber ?? '',
    sdiOrPec: initial?.sdiOrPec ?? '',
    billingAddress: initial?.billingAddress ?? '',
    city: initial?.city ?? '',
    country: initial?.country ?? 'Italia',
    defaultPaymentTerms: initial?.defaultPaymentTerms ?? 'NET 30',
    currency: initial?.currency ?? 'EUR',
    bankName: initial?.bankName ?? '',
    iban: initial?.iban ?? '',
    email: initial?.email ?? '',
    phone: initial?.phone ?? '',
    website: initial?.website ?? '',
    notes: initial?.notes ?? '',
    createdAt: initial?.createdAt ?? new Date().toISOString(),
  };
}

function ClientFormModal({
  initial,
  initialContacts,
  paymentTermsOptions,
  exclusivitySectors,
  clientTypes,
  onSave,
  onClose,
}: {
  initial?: ClientBrand;
  initialContacts: ContactPerson[];
  paymentTermsOptions: string[];
  exclusivitySectors: string[];
  clientTypes: string[];
  onSave: (client: ClientBrand, contacts: ContactPerson[]) => void;
  onClose: () => void;
}) {
  const [section, setSection] = useState<'company' | 'commercial' | 'contacts'>('company');
  const [draft, setDraft] = useState<ClientBrand>(() => buildClientDraft(initial));
  const [contacts, setContacts] = useState<ContactPerson[]>(() =>
    initialContacts.map((ct) => ({ ...ct })),
  );
  const [baseline, setBaseline] = useState<string>(() =>
    JSON.stringify({ draft: buildClientDraft(initial), contacts: initialContacts }),
  );
  const isDirty = useMemo(
    () => JSON.stringify({ draft, contacts }) !== baseline,
    [draft, contacts, baseline],
  );

  const patch = (p: Partial<ClientBrand>) => setDraft((prev) => ({ ...prev, ...p }));

  const addContactPerson = () => {
    const isFirst = contacts.length === 0;
    setContacts((prev) => [
      ...prev,
      {
        id: `cnt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        clientId: draft.id,
        name: '',
        role: 'Casting Director',
        email: '',
        phone: '',
        whatsapp: '',
        isPrimary: isFirst,
        notes: '',
        createdAt: new Date().toISOString(),
      },
    ]);
  };

  const updateContactPerson = (id: string, p: Partial<ContactPerson>) => {
    setContacts((prev) =>
      prev.map((ct) => {
        if (p.isPrimary === true) {
          return ct.id === id ? { ...ct, ...p, isPrimary: true } : { ...ct, isPrimary: false };
        }
        return ct.id === id ? { ...ct, ...p } : ct;
      }),
    );
  };

  const removeContactPerson = (id: string) => {
    setContacts((prev) => prev.filter((ct) => ct.id !== id));
  };

  const handleRevert = () => {
    const resetClient = buildClientDraft(initial);
    const resetContacts = initialContacts.map((ct) => ({ ...ct }));
    setDraft(resetClient);
    setContacts(resetContacts);
    setBaseline(JSON.stringify({ draft: resetClient, contacts: resetContacts }));
  };

  const handleSave = () => {
    if (!draft.name.trim()) return;
    const cleanClient: ClientBrand = {
      ...draft,
      name: draft.name.trim(),
      legalName: draft.legalName?.trim() || draft.name.trim(),
      clientType: draft.clientType || 'Brand',
      vatNumber: draft.vatNumber.trim(),
      sdiOrPec: draft.sdiOrPec?.trim() || '',
      billingAddress: draft.billingAddress.trim(),
      city: draft.city?.trim() || '',
      country: draft.country?.trim() || '',
      bankName: draft.bankName?.trim() || '',
      iban: draft.iban?.trim().toUpperCase() || '',
      email: draft.email.trim(),
      phone: draft.phone.trim(),
      website: draft.website?.trim() || '',
      notes: draft.notes?.trim() || '',
    };
    const cleanContacts: ContactPerson[] = contacts
      .filter((ct) => ct.name.trim().length > 0)
      .map((ct) => ({
        ...ct,
        clientId: cleanClient.id,
        name: ct.name.trim(),
        email: ct.email.trim(),
        phone: ct.phone.trim(),
        whatsapp: ct.whatsapp?.trim() || undefined,
      }));
    onSave(cleanClient, cleanContacts);
    setDraft(cleanClient);
    setContacts(cleanContacts);
    setBaseline(JSON.stringify({ draft: cleanClient, contacts: cleanContacts }));
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center md:p-5" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full h-full md:h-[88vh] md:max-w-4xl bg-[#F8F8F7] md:rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-[#E5E5E5]">
        {/* Header */}
        <div className="bg-white border-b border-[#E5E5E5] px-4 sm:px-6 pt-4 pb-0 shrink-0">
          <div className="flex items-center justify-between gap-3 pb-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-[17px] font-semibold text-[#111111] truncate">
                  {initial ? `Scheda Cliente — ${draft.name || initial.name}` : 'Add New Client / Brand'}
                </h3>
                {isDirty && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-semibold">
                    Modifiche non salvate
                  </span>
                )}
              </div>
              <p className="text-[11.5px] text-[#8A8A8A] mt-0.5">
                {draft.clientType} · {draft.defaultPaymentTerms} · {contacts.length} referent{contacts.length === 1 ? 'e' : 'i'}
              </p>
            </div>
            <button onClick={onClose} className="w-9 h-9 rounded-lg border border-[#E5E5E5] flex items-center justify-center hover:bg-[#F8F8F7] shrink-0">
              <X className="w-4 h-4 text-[#525252]" />
            </button>
          </div>
          <div className="flex gap-1 overflow-x-auto no-scrollbar">
            {([
              ['company', 'Dati Aziendali & Fatturazione', Building2],
              ['commercial', 'Condizioni Commerciali', Landmark],
              ['contacts', `Rubrica Referenti (${contacts.length})`, UserRound],
            ] as const).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSection(id)}
                className={`flex items-center gap-1.5 px-3 py-2.5 text-[12px] font-semibold border-b-2 -mb-px whitespace-nowrap transition-colors ${
                  section === id
                    ? 'border-[#111111] text-[#111111]'
                    : 'border-transparent text-[#8A8A8A] hover:text-[#111111]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {label}
              </button>
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 pb-28">
          <div className="max-w-3xl mx-auto space-y-4">
            {section === 'company' && (
              <div className="rounded-xl border border-[#E5E5E5] bg-white p-4 sm:p-5 space-y-4">
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className={lblCls}>Nome Brand *</label>
                    <input value={draft.name} onChange={(e) => patch({ name: e.target.value })} placeholder="Es. Bottega Veneta" className={fieldCls} />
                  </div>
                  <div>
                    <label className={lblCls}>Ragione Sociale Completa</label>
                    <input value={draft.legalName ?? ''} onChange={(e) => patch({ legalName: e.target.value })} placeholder="Es. Bottega Veneta S.r.l." className={fieldCls} />
                  </div>
                </div>
                <div className="grid sm:grid-cols-3 gap-3">
                  <div>
                    <label className={lblCls}>Tipologia Cliente / Ruolo *</label>
                    <select value={draft.clientType} onChange={(e) => patch({ clientType: e.target.value })} className={fieldCls}>
                      {Array.from(new Set([...clientTypes, draft.clientType].filter(Boolean))).map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className={lblCls}>Partita IVA / VAT Number</label>
                    <input value={draft.vatNumber} onChange={(e) => patch({ vatNumber: e.target.value })} placeholder="IT..." className={fieldCls} />
                  </div>
                  <div>
                    <label className={lblCls}>Codice SDI / PEC</label>
                    <input value={draft.sdiOrPec ?? ''} onChange={(e) => patch({ sdiOrPec: e.target.value })} placeholder="Es. M5UXCR1 / pec@..." className={fieldCls} />
                  </div>
                </div>
                <div>
                  <label className={lblCls}>Indirizzo Completo di Fatturazione</label>
                  <input value={draft.billingAddress} onChange={(e) => patch({ billingAddress: e.target.value })} placeholder="Via ..., CAP" className={fieldCls} />
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className={lblCls}>Città</label>
                    <input value={draft.city ?? ''} onChange={(e) => patch({ city: e.target.value })} placeholder="Es. Milano" className={fieldCls} />
                  </div>
                  <div>
                    <label className={lblCls}>Paese</label>
                    <input value={draft.country ?? ''} onChange={(e) => patch({ country: e.target.value })} placeholder="Es. Italia" className={fieldCls} />
                  </div>
                </div>
                <div className="grid sm:grid-cols-3 gap-3">
                  <div>
                    <label className={lblCls}>Email Amministrazione</label>
                    <input type="email" value={draft.email} onChange={(e) => patch({ email: e.target.value })} placeholder="billing@brand.com" className={fieldCls} />
                  </div>
                  <div>
                    <label className={lblCls}>Telefono</label>
                    <input value={draft.phone} onChange={(e) => patch({ phone: e.target.value })} placeholder="+39 02 ..." className={fieldCls} />
                  </div>
                  <div>
                    <label className={lblCls}>Sito Web</label>
                    <input value={draft.website ?? ''} onChange={(e) => patch({ website: e.target.value })} placeholder="https://..." className={fieldCls} />
                  </div>
                </div>
                <div>
                  <label className={lblCls}>Note Interne</label>
                  <textarea value={draft.notes ?? ''} onChange={(e) => patch({ notes: e.target.value })} rows={2} className={`${fieldCls} resize-none`} />
                </div>
              </div>
            )}

            {section === 'commercial' && (
              <div className="rounded-xl border border-[#E5E5E5] bg-white p-4 sm:p-5 space-y-4">
                <h4 className="text-[12.5px] font-semibold uppercase tracking-wider text-[#111111] border-b border-[#F0F0EF] pb-2">
                  Condizioni Commerciali & Pagamento
                </h4>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className={lblCls}>Termini di Pagamento</label>
                    <select
                      value={draft.defaultPaymentTerms}
                      onChange={(e) => patch({ defaultPaymentTerms: e.target.value as PaymentTerms })}
                      className={fieldCls}
                    >
                      {Array.from(new Set([...paymentTermsOptions, draft.defaultPaymentTerms].filter(Boolean))).map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={lblCls}>Valuta Fatturazione</label>
                    <select
                      value={draft.currency ?? 'EUR'}
                      onChange={(e) => patch({ currency: e.target.value as 'EUR' | 'USD' | 'GBP' })}
                      className={fieldCls}
                    >
                      {CURRENCY_OPTIONS.map((cur) => (
                        <option key={cur} value={cur}>{cur}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className={lblCls}>Banca d’Appoggio</label>
                    <input value={draft.bankName ?? ''} onChange={(e) => patch({ bankName: e.target.value })} placeholder="Es. UniCredit Corporate" className={fieldCls} />
                  </div>
                  <div>
                    <label className={lblCls}>IBAN Cliente</label>
                    <input value={draft.iban ?? ''} onChange={(e) => patch({ iban: e.target.value.toUpperCase() })} placeholder="IT60 X054 ..." className={`${fieldCls} font-mono`} />
                  </div>
                </div>
              </div>
            )}

            {section === 'contacts' && (
              <div className="rounded-xl border border-[#E5E5E5] bg-white p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0F0EF] pb-2.5">
                  <div>
                    <h4 className="text-[12.5px] font-semibold uppercase tracking-wider text-[#111111]">
                      Rubrica Referenti Multipli
                    </h4>
                    <p className="text-[11px] text-[#8A8A8A]">
                      Aggiungi Casting Director, Producer, Art Director o referenti Amministrazione per questo cliente.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={addContactPerson}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111111] text-white text-[11.5px] font-semibold hover:bg-[#2A2A2A]"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Contact Person
                  </button>
                </div>

                {contacts.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#D4D4D4] bg-[#FAFAF9] py-10 text-center space-y-2">
                    <p className="text-[12.5px] font-medium text-[#525252]">Nessun referente associato a questo cliente</p>
                    <button
                      type="button"
                      onClick={addContactPerson}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11.5px] font-semibold hover:border-[#111111]"
                    >
                      <Plus className="w-3.5 h-3.5" /> Aggiungi primo referente
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {contacts.map((ct) => (
                      <div key={ct.id} className="rounded-xl border border-[#E5E5E5] bg-[#FAFAF9] p-3.5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => updateContactPerson(ct.id, { isPrimary: !ct.isPrimary })}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                              ct.isPrimary
                                ? 'bg-amber-50 border-amber-300 text-amber-900'
                                : 'bg-white border-[#E5E5E5] text-[#6B6B6B] hover:border-[#111111]'
                            }`}
                          >
                            <Star className={`w-3 h-3 ${ct.isPrimary ? 'fill-amber-400 text-amber-500' : ''}`} />
                            {ct.isPrimary ? 'Referente Principale' : 'Imposta come Principale'}
                          </button>
                          <button
                            type="button"
                            onClick={() => removeContactPerson(ct.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Rimuovi
                          </button>
                        </div>
                        <div className="grid sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className={lblCls}>Nome e Cognome *</label>
                            <input
                              value={ct.name}
                              onChange={(e) => updateContactPerson(ct.id, { name: e.target.value })}
                              placeholder="Es. Elena Ferretti"
                              className={fieldCls}
                            />
                          </div>
                          <div>
                            <label className={lblCls}>Ruolo</label>
                            <select
                              value={ct.role}
                              onChange={(e) => updateContactPerson(ct.id, { role: e.target.value as ContactRole })}
                              className={fieldCls}
                            >
                              {ALL_CONTACT_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                            </select>
                          </div>
                        </div>
                        <div className="grid sm:grid-cols-3 gap-2.5">
                          <div>
                            <label className={lblCls}>Email</label>
                            <input
                              type="email"
                              value={ct.email}
                              onChange={(e) => updateContactPerson(ct.id, { email: e.target.value })}
                              className={fieldCls}
                            />
                          </div>
                          <div>
                            <label className={lblCls}>Telefono</label>
                            <input
                              value={ct.phone}
                              onChange={(e) => updateContactPerson(ct.id, { phone: e.target.value })}
                              className={fieldCls}
                            />
                          </div>
                          <div>
                            <label className={lblCls}>WhatsApp</label>
                            <input
                              value={ct.whatsapp ?? ''}
                              onChange={(e) => updateContactPerson(ct.id, { whatsapp: e.target.value })}
                              className={fieldCls}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer / Floating Unsaved-Changes Save Bar */}
        {isDirty ? (
          <div className="absolute bottom-3 left-3 right-3 sm:left-6 sm:right-6 z-20 flex justify-center pointer-events-none pb-[env(safe-area-inset-bottom)]">
            <div className="pointer-events-auto w-full max-w-2xl rounded-2xl bg-[#111111] text-white px-4 py-3 shadow-2xl border border-white/10 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-[12.5px] font-medium">
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse shrink-0" />
                <span>Hai modifiche non salvate</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleRevert}
                  className="px-3.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[12px] font-semibold transition-colors"
                >
                  Annulla
                </button>
                <button
                  type="button"
                  disabled={!draft.name.trim()}
                  onClick={handleSave}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-white text-[#111111] hover:bg-[#F0F0EF] text-[12px] font-semibold disabled:opacity-40 transition-colors"
                >
                  <Check className="w-3.5 h-3.5" /> Salva Modifiche
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="px-6 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-[#E5E5E5] bg-white flex justify-between items-center shrink-0">
            <span className="text-[11.5px] text-[#8A8A8A]">Tutte le modifiche sono salvate</span>
            <button onClick={onClose} className="px-4 py-1.5 rounded-lg border border-[#E5E5E5] text-[12px] font-semibold text-[#111111] hover:bg-[#F8F8F7]">
              Chiudi
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function ContactPersonModal({
  initial,
  clients,
  onSave,
  onClose,
}: {
  initial?: ContactPerson;
  clients: ClientBrand[];
  onSave: (contact: ContactPerson) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [role, setRole] = useState<ContactRole>(initial?.role ?? 'Casting Director');
  const [clientId, setClientId] = useState(initial?.clientId ?? clients[0]?.id ?? '');
  const [email, setEmail] = useState(initial?.email ?? '');
  const [phone, setPhone] = useState(initial?.phone ?? '');
  const [whatsapp, setWhatsapp] = useState(initial?.whatsapp ?? '');
  const [notes, setNotes] = useState(initial?.notes ?? '');

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 h-14 border-b border-[#E5E5E5]">
          <h3 className="text-[15px] font-semibold text-[#111111]">{initial ? 'Modifica Referente' : 'Add Contact'}</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[#F8F8F7]"><X className="w-4 h-4 text-[#6B6B6B]" /></button>
        </div>
        <div className="p-6 space-y-3">
          <div>
            <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Nome e Cognome *</label>
            <input value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 text-[13px] bg-[#F8F8F7] rounded-lg outline-none" />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Ruolo</label>
              <select value={role} onChange={(e) => setRole(e.target.value as ContactRole)} className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none">
                {ALL_CONTACT_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Cliente / Brand</label>
              <select value={clientId} onChange={(e) => setClientId(e.target.value)} className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none">
                <option value="">— Freelance / Non collegato —</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Email</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none" />
            </div>
            <div>
              <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Telefono</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none" />
            </div>
            <div>
              <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">WhatsApp</label>
              <input value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none" />
            </div>
          </div>
          <div>
            <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Note</label>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none resize-none" />
          </div>
        </div>
        <div className="px-6 py-3.5 border-t border-[#E5E5E5] bg-[#FAFAF9] flex justify-end gap-2">
          <button onClick={onClose} className="px-3.5 py-2 rounded-lg border border-[#E5E5E5] bg-white text-[12px] font-medium text-[#6B6B6B]">Annulla</button>
          <button
            disabled={!name.trim()}
            onClick={() =>
              onSave({
                id: initial?.id ?? `cnt-${Date.now()}`,
                clientId: clientId || undefined,
                name: name.trim(),
                role,
                email: email.trim(),
                phone: phone.trim(),
                whatsapp: whatsapp.trim() || undefined,
                notes: notes.trim() || undefined,
                createdAt: initial?.createdAt ?? new Date().toISOString(),
              })
            }
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111111] text-white text-[12px] font-semibold disabled:opacity-40"
          >
            <Check className="w-3.5 h-3.5" /> Salva Contatto
          </button>
        </div>
      </div>
    </div>
  );
}

function MotherAgencyModal({
  initial,
  onSave,
  onClose,
}: {
  initial?: MotherAgency;
  onSave: (ma: MotherAgency) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [city, setCity] = useState(initial?.city ?? '');
  const [country, setCountry] = useState(initial?.country ?? '');
  const [contactName, setContactName] = useState(initial?.contactName ?? '');
  const [email, setEmail] = useState(initial?.email ?? '');
  const [phone, setPhone] = useState(initial?.phone ?? '');
  const [defaultSplitPct, setDefaultSplitPct] = useState(initial?.defaultSplitPct ?? 10);
  const [notes, setNotes] = useState(initial?.notes ?? '');

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 h-14 border-b border-[#E5E5E5]">
          <h3 className="text-[15px] font-semibold text-[#111111]">{initial ? 'Modifica Mother Agency' : 'Add Mother Agency'}</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[#F8F8F7]"><X className="w-4 h-4 text-[#6B6B6B]" /></button>
        </div>
        <div className="p-6 space-y-3">
          <div>
            <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Nome Agenzia *</label>
            <input value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 text-[13px] bg-[#F8F8F7] rounded-lg outline-none" />
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Città</label>
              <input value={city} onChange={(e) => setCity(e.target.value)} className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none" />
            </div>
            <div>
              <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Nazione</label>
              <input value={country} onChange={(e) => setCountry(e.target.value)} className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none" />
            </div>
            <div>
              <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Split Default %</label>
              <input type="number" min={0} max={50} value={defaultSplitPct} onChange={(e) => setDefaultSplitPct(Number(e.target.value))} className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none" />
            </div>
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Referente</label>
              <input value={contactName} onChange={(e) => setContactName(e.target.value)} className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none" />
            </div>
            <div>
              <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Email</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none" />
            </div>
            <div>
              <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Telefono</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none" />
            </div>
          </div>
          <div>
            <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Note</label>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none resize-none" />
          </div>
        </div>
        <div className="px-6 py-3.5 border-t border-[#E5E5E5] bg-[#FAFAF9] flex justify-end gap-2">
          <button onClick={onClose} className="px-3.5 py-2 rounded-lg border border-[#E5E5E5] bg-white text-[12px] font-medium text-[#6B6B6B]">Annulla</button>
          <button
            disabled={!name.trim()}
            onClick={() =>
              onSave({
                id: initial?.id ?? `ma-${Date.now()}`,
                name: name.trim(),
                city: city.trim(),
                country: country.trim(),
                contactName: contactName.trim(),
                email: email.trim(),
                phone: phone.trim(),
                defaultSplitPct: Number(defaultSplitPct) || 0,
                notes: notes.trim() || undefined,
                createdAt: initial?.createdAt ?? new Date().toISOString(),
              })
            }
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111111] text-white text-[12px] font-semibold disabled:opacity-40"
          >
            <Check className="w-3.5 h-3.5" /> Salva Mother Agency
          </button>
        </div>
      </div>
    </div>
  );
}

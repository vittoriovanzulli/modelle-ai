import { useState } from 'react';
import {
  Check, Pencil, Plus, SlidersHorizontal, Tags, Table as TableIcon, Trash2, Layers, X,
} from 'lucide-react';
import {
  ALL_FEATURE_FIELDS,
  FEATURE_SET_LABELS,
  type AgencyConfig,
  type ConfigSection,
  type FeatureSetField,
  type ManagedConfigListKey,
} from '../../lib/managementTypes';
import { MEN_SIZE_CHART, SHOE_CHART, SIZE_CHART } from '../../lib/sizeCharts';
import type { BookingSubtype } from '../../lib/bookingTypes';

interface Props {
  config: AgencyConfig;
  section: ConfigSection;
  onSectionChange: (s: ConfigSection) => void;
  onUpdateConfig: (next: AgencyConfig) => void;
  onRenameConfigItem?: (field: ManagedConfigListKey, oldValue: string, newValue: string) => void;
  subtypes?: BookingSubtype[];
  onOpenSubtypes?: () => void;
  onToast: (msg: string) => void;
}



type StringConfigListKey =
  | 'tags'
  | ManagedConfigListKey
  | 'callsheetRoles';

export default function ConfigurationsView({
  config,
  section,
  onSectionChange,
  onUpdateConfig,
  onRenameConfigItem,
  subtypes = [],
  onOpenSubtypes,
  onToast,
}: Props) {
  const [newTag, setNewTag] = useState('');
  const [newChecklist, setNewChecklist] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [newExpenseCategory, setNewExpenseCategory] = useState('');
  const [newUsage, setNewUsage] = useState('');
  const [newPaymentTerm, setNewPaymentTerm] = useState('');
  const [newSector, setNewSector] = useState('');
  const [newClientType, setNewClientType] = useState('');
  const [newRole, setNewRole] = useState('');
  const [editingItem, setEditingItem] = useState<{ field: StringConfigListKey; oldValue: string; draft: string } | null>(null);

  const addStringItem = (
    field: StringConfigListKey,
    value: string,
    clear: () => void,
  ) => {
    const clean = value.trim();
    if (!clean) return;
    const list = Array.isArray(config[field]) ? config[field] : [];
    if (list.some((x) => x.toLowerCase() === clean.toLowerCase())) {
      onToast(`"${clean}" è già presente nella lista`);
      return;
    }
    onUpdateConfig({ ...config, [field]: [...list, clean] });
    clear();
    onToast(`"${clean}" aggiunto e sincronizzato nell'app`);
  };

  const removeStringItem = (
    field: StringConfigListKey,
    value: string,
  ) => {
    const list = Array.isArray(config[field]) ? config[field] : [];
    onUpdateConfig({ ...config, [field]: list.filter((x) => x !== value) });
    if (editingItem && editingItem.field === field && editingItem.oldValue === value) {
      setEditingItem(null);
    }
    onToast(`"${value}" rimosso`);
  };

  const commitRename = () => {
    if (!editingItem) return;
    const { field, oldValue, draft } = editingItem;
    const clean = draft.trim();
    if (!clean || clean === oldValue) {
      setEditingItem(null);
      return;
    }
    const list = Array.isArray(config[field]) ? config[field] : [];
    if (list.some((x) => x !== oldValue && x.toLowerCase() === clean.toLowerCase())) {
      onToast(`"${clean}" esiste già in questa lista`);
      return;
    }
    onUpdateConfig({
      ...config,
      [field]: list.map((x) => (x === oldValue ? clean : x)),
    });
    if (
      onRenameConfigItem &&
      (field === 'projectCategories' ||
        field === 'expenseCategories' ||
        field === 'usageTypes' ||
        field === 'paymentTerms' ||
        field === 'exclusivitySectors' ||
        field === 'clientTypes')
    ) {
      onRenameConfigItem(field, oldValue, clean);
    }
    setEditingItem(null);
    onToast(`"${oldValue}" rinominato in "${clean}" in tutta l'app`);
  };

  const addChecklistItem = () => {
    const clean = newChecklist.trim();
    if (!clean) return;
    onUpdateConfig({
      ...config,
      checklistItems: [
        ...config.checklistItems,
        { id: `chk-${Date.now()}`, label: clean, required: true },
      ],
    });
    setNewChecklist('');
    onToast(`Documento "${clean}" aggiunto alla checklist`);
  };

  const toggleFeatureField = (group: 'models' | 'talent', field: FeatureSetField) => {
    const cur = config.featureSets[group];
    const next = cur.includes(field) ? cur.filter((x) => x !== field) : [...cur, field];
    onUpdateConfig({ ...config, featureSets: { ...config.featureSets, [group]: next } });
  };

  return (
    <div className="grid lg:grid-cols-[240px_1fr] gap-5 items-start">
      <div className="rounded-xl border border-[#E5E5E5] bg-white p-2 space-y-0.5">
        {([
          ['tags', 'Tags & Checklists', Tags],
          ['categories', 'Categories & Usage', Layers],
          ['charts', 'Conversion Charts', TableIcon],
          ['features', 'Feature Sets', SlidersHorizontal],
        ] as Array<[ConfigSection, string, typeof Tags]>).map(([id, label, Icon]) => (
          <button
            key={id}
            onClick={() => onSectionChange(id)}
            className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-[12.5px] font-medium transition-colors text-left ${
              section === id ? 'bg-[#111111] text-white' : 'text-[#6B6B6B] hover:bg-[#F8F8F7] hover:text-[#111111]'
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      <div className="space-y-5">
        {section === 'tags' && (
          <>
            <div className="rounded-xl border border-[#E5E5E5] bg-white p-5 space-y-4">
              <div>
                <h3 className="text-[15px] font-semibold text-[#111111]">Tags Roster Agenzia</h3>
                <p className="text-[12px] text-[#8A8A8A]">Etichette riutilizzabili su Models Browser, Smart Sets e Package.</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {config.tags.map((t) => (
                  <span key={t} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F8F8F7] border border-[#E5E5E5] text-[11.5px] font-medium text-[#111111]">
                    {t}
                    <button onClick={() => removeStringItem('tags', t)} className="text-[#8A8A8A] hover:text-red-600">×</button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  value={newTag}
                  onChange={(e) => setNewTag(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addStringItem('tags', newTag, () => setNewTag(''))}
                  placeholder="Nuovo tag…"
                  className="flex-1 px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none border border-transparent focus:bg-white focus:border-[#E5E5E5]"
                />
                <button onClick={() => addStringItem('tags', newTag, () => setNewTag(''))} className="px-3.5 py-2 rounded-lg bg-[#111111] text-white text-[12px] font-semibold flex items-center gap-1">
                  <Plus className="w-3.5 h-3.5" /> Aggiungi
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-[#E5E5E5] bg-white p-5 space-y-4">
              <div>
                <h3 className="text-[15px] font-semibold text-[#111111]">Checklist Documenti Obbligatori</h3>
                <p className="text-[12px] text-[#8A8A8A]">Riflessa automaticamente nella barra di completamento sulla scheda modella e nell&apos;AI Compliance Sentinel.</p>
              </div>
              <div className="divide-y divide-[#EFEFED] border border-[#E5E5E5] rounded-xl overflow-hidden">
                {config.checklistItems.map((item) => (
                  <div key={item.id} className="px-4 py-3 flex items-center gap-3 text-[12.5px]">
                    <span className="flex-1 font-medium text-[#111111]">{item.label}</span>
                    <button
                      onClick={() =>
                        onUpdateConfig({
                          ...config,
                          checklistItems: config.checklistItems.map((c) =>
                            c.id === item.id ? { ...c, urgent: !c.urgent } : c,
                          ),
                        })
                      }
                      className={`px-2.5 py-1 rounded-full text-[10.5px] font-semibold border ${
                        item.urgent
                          ? 'bg-red-50 text-red-700 border-red-200'
                          : 'bg-white text-[#8A8A8A] border-[#E5E5E5]'
                      }`}
                    >
                      {item.urgent ? 'Urgente' : 'Normale'}
                    </button>
                    <button
                      onClick={() =>
                        onUpdateConfig({
                          ...config,
                          checklistItems: config.checklistItems.map((c) =>
                            c.id === item.id ? { ...c, required: !c.required } : c,
                          ),
                        })
                      }
                      className={`px-2.5 py-1 rounded-full text-[10.5px] font-semibold border ${
                        item.required
                          ? 'bg-[#111111] text-white border-[#111111]'
                          : 'bg-white text-[#6B6B6B] border-[#E5E5E5]'
                      }`}
                    >
                      {item.required ? 'Obbligatorio' : 'Facoltativo'}
                    </button>
                    <button
                      onClick={() =>
                        onUpdateConfig({
                          ...config,
                          checklistItems: config.checklistItems.filter((c) => c.id !== item.id),
                        })
                      }
                      className="p-1 text-[#B0B0B0] hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  value={newChecklist}
                  onChange={(e) => setNewChecklist(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addChecklistItem()}
                  placeholder="Es. Assicurazione Viaggi…"
                  className="flex-1 px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none border border-transparent focus:bg-white focus:border-[#E5E5E5]"
                />
                <button onClick={addChecklistItem} className="px-3.5 py-2 rounded-lg bg-[#111111] text-white text-[12px] font-semibold flex items-center gap-1">
                  <Plus className="w-3.5 h-3.5" /> Aggiungi
                </button>
              </div>
            </div>
          </>
        )}

        {section === 'categories' && (
          <div className="grid gap-4">
            {([
              [
                'projectCategories',
                '1. Tipologia di Lavoro (Project Categories)',
                'Sincronizzata in Crea/Modifica Progetto e Booking Quick Create.',
                newCategory,
                setNewCategory,
                'Es. Trunk Show, Catalogo…',
              ],
              [
                'expenseCategories',
                '2. Voci di Spesa (Expense Categories)',
                'Sincronizzata in + Add Transaction (Progetti & Accounting) e nell’AI Expense Parser.',
                newExpenseCategory,
                setNewExpenseCategory,
                'Es. Hair & Make-up, Parcheggio, Treno…',
              ],
              [
                'usageTypes',
                '3. Tipologia di Diritti & Utilizzi (Usage Types & Channels)',
                'Sincronizzata in Usage Rights Modal, Nuovi Progetti e contratti di licenza.',
                newUsage,
                setNewUsage,
                'Es. Cinema, Podcast, DOOH…',
              ],
              [
                'paymentTerms',
                '4. Condizioni di Pagamento (Payment Terms)',
                'Sincronizzata in Scheda Cliente (Contacts), Create Invoice e Modifica Fattura. I termini "NET <giorni>" calcolano la scadenza automaticamente.',
                newPaymentTerm,
                setNewPaymentTerm,
                'Es. NET 45, 30gg Fine Mese…',
              ],
              [
                'exclusivitySectors',
                '5. Categorie Merceologiche Esclusiva (Exclusivity Sectors)',
                'Sincronizzata in Projects (Linea Prodotto), Usage Rights e controllo conflitti di esclusiva.',
                newSector,
                setNewSector,
                'Es. Sportswear, Tech, Gioielli Fine…',
              ],
              [
                'clientTypes',
                'Tipologie Clienti & Contatti (Client Types)',
                'Sincronizzata nella creazione e modifica clienti (Contacts).',
                newClientType,
                setNewClientType,
                'Es. Agenzia Pubblicitaria, Stylist…',
              ],
              [
                'callsheetRoles',
                'Callsheet Roles (Team sul Set)',
                'Ruoli disponibili nei fogli di lavorazione (Call Sheet).',
                newRole,
                setNewRole,
                'Es. Casting Director…',
              ],
            ] as const).map(([key, title, subtitle, draft, setDraft, placeholder]) => {
              const items = Array.isArray(config[key]) ? config[key] : [];
              return (
                <div key={key} className="rounded-xl border border-[#E5E5E5] bg-white p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-[14.5px] font-semibold text-[#111111]">{title}</h3>
                      <p className="text-[11.5px] text-[#8A8A8A] mt-0.5">{subtitle}</p>
                    </div>
                    <span className="shrink-0 px-2 py-0.5 rounded-full bg-[#F8F8F7] border border-[#E5E5E5] text-[10.5px] font-semibold text-[#6B6B6B] tabular-nums">
                      {items.length} voc{items.length === 1 ? 'e' : 'i'}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {items.length === 0 ? (
                      <span className="text-[12px] text-[#8A8A8A] italic">Nessuna voce presente — aggiungine una qui sotto.</span>
                    ) : (
                      items.map((item) => {
                        const isEditingThis =
                          editingItem?.field === key && editingItem.oldValue === item;
                        if (isEditingThis) {
                          return (
                            <span
                              key={item}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white border border-[#111111] shadow-sm"
                            >
                              <input
                                autoFocus
                                value={editingItem.draft}
                                onChange={(e) =>
                                  setEditingItem({ ...editingItem, draft: e.target.value })
                                }
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') commitRename();
                                  if (e.key === 'Escape') setEditingItem(null);
                                }}
                                className="w-40 text-[11.5px] text-[#111111] outline-none bg-transparent"
                              />
                              <button
                                type="button"
                                onClick={commitRename}
                                className="p-0.5 rounded text-emerald-700 hover:bg-emerald-50"
                                title="Salva rinomina"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingItem(null)}
                                className="p-0.5 rounded text-[#8A8A8A] hover:text-[#111111]"
                                title="Annulla"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </span>
                          );
                        }
                        return (
                          <span
                            key={item}
                            className="group inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F8F8F7] border border-[#E5E5E5] hover:border-[#111111]/40 text-[11.5px] font-medium text-[#111111] transition-colors"
                          >
                            <span>{item}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setEditingItem({ field: key, oldValue: item, draft: item })
                              }
                              className="text-[#8A8A8A] hover:text-[#111111] transition-colors"
                              title={`Rinomina "${item}"`}
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeStringItem(key, item)}
                              className="text-[#8A8A8A] hover:text-red-600 transition-colors"
                              title={`Elimina "${item}"`}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </span>
                        );
                      })
                    )}
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && addStringItem(key, draft, () => setDraft(''))}
                      placeholder={placeholder}
                      className="flex-1 px-3 py-2 text-[12px] bg-[#F8F8F7] rounded-lg border border-transparent outline-none focus:bg-white focus:border-[#E5E5E5]"
                    />
                    <button
                      type="button"
                      onClick={() => addStringItem(key, draft, () => setDraft(''))}
                      className="px-3.5 py-2 rounded-lg bg-[#111111] text-white text-[12px] font-semibold flex items-center gap-1 hover:bg-[#2A2A2A]"
                    >
                      <Plus className="w-3.5 h-3.5" /> Aggiungi
                    </button>
                  </div>
                </div>
              );
            })}

            {onOpenSubtypes && (
              <div className="rounded-xl border border-[#E5E5E5] bg-white p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-[14.5px] font-semibold text-[#111111]">
                      Booking Event Subtypes
                    </h3>
                    <p className="text-[11.5px] text-[#8A8A8A] mt-0.5">
                      Personalizza sottotipi (Direct Booking, Shows, Paid Test, Showroom) e codici colore Option/Job nel Calendario Booking.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="px-2 py-0.5 rounded-full bg-[#F8F8F7] border border-[#E5E5E5] text-[10.5px] font-semibold text-[#6B6B6B] tabular-nums">
                      {subtypes.length} voc{subtypes.length === 1 ? 'e' : 'i'}
                    </span>
                    <button
                      type="button"
                      onClick={onOpenSubtypes}
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A] transition-colors"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" /> Gestisci
                    </button>
                  </div>
                </div>
                {subtypes.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {subtypes.map((s) => (
                      <span
                        key={s.id}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F8F8F7] border border-[#E5E5E5] text-[11.5px] font-medium text-[#111111]"
                      >
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: s.optionColor }} />
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: s.jobColor }} />
                        {s.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {section === 'charts' && (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="rounded-xl border border-[#E5E5E5] bg-white overflow-hidden">
              <div className="px-5 py-3 border-b border-[#E5E5E5] bg-[#FAFAF9]">
                <h3 className="text-[13px] font-semibold text-[#111111]">Taglie Donna (EU / US / UK)</h3>
              </div>
              <table className="w-full text-center text-[12.5px]">
                <thead>
                  <tr className="border-b border-[#E5E5E5] text-[10px] font-bold uppercase text-[#8A8A8A]">
                    <th className="py-2.5">EU</th>
                    <th className="py-2.5">US</th>
                    <th className="py-2.5">UK</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEFED]">
                  {SIZE_CHART.map((r) => (
                    <tr key={r.eu}>
                      <td className="py-2 font-semibold">{r.eu}</td>
                      <td className="py-2">{r.us}</td>
                      <td className="py-2">{r.uk}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="rounded-xl border border-[#E5E5E5] bg-white overflow-hidden">
              <div className="px-5 py-3 border-b border-[#E5E5E5] bg-[#FAFAF9]">
                <h3 className="text-[13px] font-semibold text-[#111111]">Taglie Uomo (EU / US / UK)</h3>
              </div>
              <table className="w-full text-center text-[12.5px]">
                <thead>
                  <tr className="border-b border-[#E5E5E5] text-[10px] font-bold uppercase text-[#8A8A8A]">
                    <th className="py-2.5">EU</th>
                    <th className="py-2.5">US</th>
                    <th className="py-2.5">UK</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEFED]">
                  {MEN_SIZE_CHART.map((r) => (
                    <tr key={r.eu}>
                      <td className="py-2 font-semibold">{r.eu}</td>
                      <td className="py-2">{r.us}</td>
                      <td className="py-2">{r.uk}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="rounded-xl border border-[#E5E5E5] bg-white overflow-hidden">
              <div className="px-5 py-3 border-b border-[#E5E5E5] bg-[#FAFAF9]">
                <h3 className="text-[13px] font-semibold text-[#111111]">Conversione Scarpe (EU / US / UK)</h3>
              </div>
              <table className="w-full text-center text-[12.5px]">
                <thead>
                  <tr className="border-b border-[#E5E5E5] text-[10px] font-bold uppercase text-[#8A8A8A]">
                    <th className="py-2.5">EU</th>
                    <th className="py-2.5">US</th>
                    <th className="py-2.5">UK</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEFED]">
                  {SHOE_CHART.map((r) => (
                    <tr key={r.eu}>
                      <td className="py-2 font-semibold">{r.eu}</td>
                      <td className="py-2">{r.us}</td>
                      <td className="py-2">{r.uk}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {section === 'features' && (
          <div className="grid md:grid-cols-2 gap-4">
            {(['models', 'talent'] as const).map((group) => (
              <div key={group} className="rounded-xl border border-[#E5E5E5] bg-white p-5 space-y-3">
                <div>
                  <h3 className="text-[14.5px] font-semibold text-[#111111] capitalize">
                    Feature Set — {group}
                  </h3>
                  <p className="text-[11.5px] text-[#8A8A8A]">Scegli quali misure e campi mostrare nei composit e nelle schede.</p>
                </div>
                <div className="space-y-1.5">
                  {ALL_FEATURE_FIELDS.map((field) => {
                    const active = config.featureSets[group].includes(field);
                    return (
                      <button
                        key={field}
                        onClick={() => toggleFeatureField(group, field)}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border text-[12px] transition-colors ${
                          active ? 'bg-[#111111] text-white border-[#111111]' : 'bg-white text-[#6B6B6B] border-[#E5E5E5] hover:border-[#111111]'
                        }`}
                      >
                        <span>{FEATURE_SET_LABELS[field]}</span>
                        {active && <Check className="w-3.5 h-3.5" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

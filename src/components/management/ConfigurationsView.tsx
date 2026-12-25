import { useState } from 'react';
import {
  Check, Plus, SlidersHorizontal, Tags, Table as TableIcon, Trash2, Layers,
} from 'lucide-react';
import {
  ALL_FEATURE_FIELDS,
  FEATURE_SET_LABELS,
  type AgencyConfig,
  type ConfigSection,
  type FeatureSetField,
} from '../../lib/managementTypes';

interface Props {
  config: AgencyConfig;
  section: ConfigSection;
  onSectionChange: (s: ConfigSection) => void;
  onUpdateConfig: (next: AgencyConfig) => void;
  onToast: (msg: string) => void;
}

const SIZE_CHART = [
  { eu: '34', it: '38', us: '2', uk: '6' },
  { eu: '36', it: '40', us: '4', uk: '8' },
  { eu: '38', it: '42', us: '6', uk: '10' },
  { eu: '40', it: '44', us: '8', uk: '12' },
  { eu: '42', it: '46', us: '10', uk: '14' },
  { eu: '44', it: '48', us: '12', uk: '16' },
];

const SHOE_CHART = [
  { eu: '37', us: '6.5', uk: '4' },
  { eu: '38', us: '7.5', uk: '5' },
  { eu: '39', us: '8', uk: '6' },
  { eu: '40', us: '9', uk: '6.5' },
  { eu: '41', us: '9.5', uk: '7.5' },
  { eu: '42', us: '10.5', uk: '8' },
  { eu: '43', us: '11', uk: '9' },
  { eu: '44', us: '12', uk: '10' },
];

export default function ConfigurationsView({
  config,
  section,
  onSectionChange,
  onUpdateConfig,
  onToast,
}: Props) {
  const [newTag, setNewTag] = useState('');
  const [newChecklist, setNewChecklist] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [newUsage, setNewUsage] = useState('');
  const [newRole, setNewRole] = useState('');

  const addStringItem = (
    field: 'tags' | 'projectCategories' | 'usageTypes' | 'callsheetRoles',
    value: string,
    clear: () => void,
  ) => {
    const clean = value.trim();
    if (!clean) return;
    if (config[field].includes(clean)) return;
    onUpdateConfig({ ...config, [field]: [...config[field], clean] });
    clear();
    onToast(`"${clean}" aggiunto alle configurazioni`);
  };

  const removeStringItem = (
    field: 'tags' | 'projectCategories' | 'usageTypes' | 'callsheetRoles',
    value: string,
  ) => {
    onUpdateConfig({ ...config, [field]: config[field].filter((x) => x !== value) });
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
              ['projectCategories', 'Categorie Progetto', newCategory, setNewCategory, 'Es. Trunk Show…'],
              ['usageTypes', 'Usage Types (Diritti d’uso)', newUsage, setNewUsage, 'Es. Cinema / OOH…'],
              ['callsheetRoles', 'Callsheet Roles', newRole, setNewRole, 'Es. Casting Director…'],
            ] as const).map(([key, title, draft, setDraft, placeholder]) => (
              <div key={key} className="rounded-xl border border-[#E5E5E5] bg-white p-5 space-y-3">
                <h3 className="text-[14.5px] font-semibold text-[#111111]">{title}</h3>
                <div className="flex flex-wrap gap-1.5">
                  {config[key].map((item) => (
                    <span key={item} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F8F8F7] border border-[#E5E5E5] text-[11.5px] text-[#111111]">
                      {item}
                      <button onClick={() => removeStringItem(key, item)} className="text-[#8A8A8A] hover:text-red-600">×</button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && addStringItem(key, draft, () => setDraft(''))}
                    placeholder={placeholder}
                    className="flex-1 px-3 py-2 text-[12px] bg-[#F8F8F7] rounded-lg outline-none"
                  />
                  <button
                    onClick={() => addStringItem(key, draft, () => setDraft(''))}
                    className="px-3 py-2 rounded-lg bg-[#111111] text-white text-[12px] font-semibold"
                  >
                    Aggiungi
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {section === 'charts' && (
          <div className="grid md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-[#E5E5E5] bg-white overflow-hidden">
              <div className="px-5 py-3 border-b border-[#E5E5E5] bg-[#FAFAF9]">
                <h3 className="text-[13px] font-semibold text-[#111111]">Conversione Taglie Donna (EU / IT / US / UK)</h3>
              </div>
              <table className="w-full text-center text-[12.5px]">
                <thead>
                  <tr className="border-b border-[#E5E5E5] text-[10px] font-bold uppercase text-[#8A8A8A]">
                    <th className="py-2.5">EU</th>
                    <th className="py-2.5">IT</th>
                    <th className="py-2.5">US</th>
                    <th className="py-2.5">UK</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEFED]">
                  {SIZE_CHART.map((r) => (
                    <tr key={r.eu}>
                      <td className="py-2.5 font-semibold">{r.eu}</td>
                      <td className="py-2.5">{r.it}</td>
                      <td className="py-2.5">{r.us}</td>
                      <td className="py-2.5">{r.uk}</td>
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
                      <td className="py-2.5 font-semibold">{r.eu}</td>
                      <td className="py-2.5">{r.us}</td>
                      <td className="py-2.5">{r.uk}</td>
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

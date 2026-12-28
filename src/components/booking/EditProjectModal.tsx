import { useMemo, useState } from 'react';
import { Check, Link2, X } from 'lucide-react';
import type { ClientBrand } from '../../lib/contactsTypes';
import { getProjectBillingClient, type BookingProject } from '../../lib/bookingTypes';
import { ALL_PRODUCT_CATEGORIES } from '../../lib/usageRightsTypes';

export const FALLBACK_PROJECT_CATEGORIES = [
  'Shows',
  'Campaign',
  'Editorial Shoot',
  'Showroom',
  'Lookbook',
  'Paid Test',
  'E-Commerce',
];

interface Props {
  project: BookingProject;
  clients: ClientBrand[];
  projectCategories?: string[];
  exclusivitySectors?: string[];
  onSave: (patch: Partial<BookingProject>) => void;
  onClose: () => void;
}

export default function EditProjectModal({
  project,
  clients,
  projectCategories = [],
  exclusivitySectors = [],
  onSave,
  onClose,
}: Props) {
  const [title, setTitle] = useState(project.title);
  const [brandClient, setBrandClient] = useState(project.client);
  const [billingClient, setBillingClient] = useState(getProjectBillingClient(project));
  const [category, setCategory] = useState(project.category || '');
  const availableSectors = useMemo(
    () => (exclusivitySectors.length > 0 ? exclusivitySectors : ALL_PRODUCT_CATEGORIES),
    [exclusivitySectors],
  );
  const [productCategory, setProductCategory] = useState(
    project.productCategory || availableSectors[0] || 'Luxury Fashion',
  );
  const [notes, setNotes] = useState(project.notes || '');

  const availableCategories = useMemo(() => {
    const base = projectCategories.length > 0 ? projectCategories : FALLBACK_PROJECT_CATEGORIES;
    const set = new Set<string>(base);
    if (project.category?.trim()) set.add(project.category.trim());
    return Array.from(set);
  }, [projectCategories, project.category]);

  const billingOptions = useMemo(() => {
    const set = new Set<string>();
    for (const c of clients) {
      if (c.legalName?.trim()) set.add(c.legalName.trim());
      if (c.name.trim()) set.add(c.name.trim());
    }
    return Array.from(set);
  }, [clients]);

  const handleCopyBrandToBilling = () => {
    const matched = clients.find(
      (c) => c.name.trim().toLowerCase() === brandClient.trim().toLowerCase(),
    );
    setBillingClient(matched?.legalName?.trim() || brandClient.trim());
  };

  const canSave =
    Boolean(title.trim()) &&
    Boolean(brandClient.trim()) &&
    Boolean(billingClient.trim());

  const handleSubmit = () => {
    if (!canSave) return;
    onSave({
      title: title.trim(),
      client: brandClient.trim(),
      billingClient: billingClient.trim(),
      category: category.trim() || availableCategories[0] || 'Campaign',
      productCategory: productCategory.trim() || availableSectors[0] || 'Luxury Fashion',
      notes: notes.trim(),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-[#E5E5E5] flex flex-col overflow-hidden max-h-[90vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E5E5] shrink-0">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8A8A8A]">
              Project Details
            </p>
            <h2 className="text-[16.5px] font-semibold text-[#111111]">
              Modifica Progetto
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[#F8F8F7]"
            aria-label="Chiudi"
          >
            <X className="w-4 h-4 text-[#6B6B6B]" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          <div>
            <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">
              Nome Progetto *
            </label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Es. Campagna SS27 Lookbook"
              className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none focus:bg-white focus:border-[#111111]"
            />
          </div>

          <div className="space-y-3 rounded-xl border border-[#E5E5E5] bg-[#FAFAF9] p-4">
            <div>
              <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">
                Brand / Cliente Finale del Progetto (o Referente Esterno) *
              </label>
              <input
                value={brandClient}
                onChange={(e) => setBrandClient(e.target.value)}
                list="edit-project-brand-list"
                placeholder="Es. Armani oppure Studio Casting Rossi"
                className="w-full px-3 py-2 text-[12.5px] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
              />
              <datalist id="edit-project-brand-list">
                {clients.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.clientType}
                  </option>
                ))}
              </datalist>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <label className="text-[11px] font-medium text-[#6B6B6B]">
                  Cliente Intestatario Fattura (Billing Client) *
                </label>
                <button
                  type="button"
                  onClick={handleCopyBrandToBilling}
                  disabled={!brandClient.trim()}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[#D4D4D4] bg-white text-[10.5px] font-semibold text-[#111111] hover:border-[#111111] disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <Link2 className="w-3 h-3" /> Coincide con Brand/Referente
                </button>
              </div>
              <input
                value={billingClient}
                onChange={(e) => setBillingClient(e.target.value)}
                list="edit-project-billing-list"
                placeholder="Es. Armani S.p.A. oppure Studio Casting Rossi S.r.l."
                className="w-full px-3 py-2 text-[12.5px] bg-white border border-[#E5E5E5] rounded-lg outline-none focus:border-[#111111]"
              />
              <datalist id="edit-project-billing-list">
                {billingOptions.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
              <p className="text-[10.5px] text-[#8A8A8A] mt-1">
                Soggetto fiscale usato automaticamente in Accounting per intestare le fatture di questo progetto.
              </p>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">
                Categoria Progetto
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none focus:bg-white focus:border-[#111111]"
              >
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">
                Categoria Merceologica / Linea Prodotto
              </label>
              <select
                value={productCategory}
                onChange={(e) => setProductCategory(e.target.value)}
                className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none focus:bg-white focus:border-[#111111]"
              >
                {Array.from(new Set([...availableSectors, productCategory].filter(Boolean))).map((sec) => (
                  <option key={sec} value={sec}>
                    {sec}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">
              Note
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-lg outline-none focus:bg-white focus:border-[#111111] resize-none"
            />
          </div>
        </div>

        <div className="px-6 py-3.5 border-t border-[#E5E5E5] bg-[#FAFAF9] flex justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-[#E5E5E5] bg-white text-[12px] font-medium text-[#6B6B6B] hover:text-[#111111]"
          >
            Annulla
          </button>
          <button
            type="button"
            disabled={!canSave}
            onClick={handleSubmit}
            className="flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#111111] text-white text-[12.5px] font-semibold hover:bg-[#2A2A2A] disabled:opacity-40"
          >
            <Check className="w-4 h-4" /> Salva Modifiche
          </button>
        </div>
      </div>
    </div>
  );
}

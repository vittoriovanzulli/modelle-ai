import { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ImagePlus,
  Link as LinkIcon,
  Star,
  Trash2,
  Upload,
  User,
  Ruler,
  Camera,
  X,
} from 'lucide-react';
import {
  ALL_TAGS,
  CUPS,
  CURRENT_USER,
  DIVISIONS,
  ETHNICITIES,
  EYE_COLORS,
  HAIR_COLORS,
  HAIR_LENGTHS,
  STATUSES,
  STATUS_LABELS,
  TRAIT_LABELS,
  type Division,
  type Model,
  type Status,
  type TraitKey,
} from '../lib/types';
import { compressImageFileToDataUrl, slugifyName } from '../lib/imageUtils';
import type { Department } from '../lib/managementTypes';
import type { MotherAgency } from '../lib/contactsTypes';

interface Props {
  initialModel?: Model | null;
  departments: Department[];
  motherAgencies: MotherAgency[];
  bookerNames: string[];
  initialCommissionPct?: number;
  initialDepartmentId?: string;
  onSave: (payload: {
    model: Model;
    departmentId: string;
    commissionPct: number;
    isEdit: boolean;
  }) => void;
  onClose: () => void;
}

const FALLBACK_COVER =
  'https://images.pexels.com/photos/7945547/pexels-photo-7945547.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=600&h=800';

type Step = 1 | 2 | 3;

export default function AddEditModelModal({
  initialModel,
  departments,
  motherAgencies,
  bookerNames,
  initialCommissionPct = 20,
  initialDepartmentId,
  onSave,
  onClose,
}: Props) {
  const isEdit = Boolean(initialModel);
  const [step, setStep] = useState<Step>(1);

  // Step 1 — Anagrafica & Contatti
  const initialParts = (initialModel?.name ?? '').trim().split(/\s+/);
  const [firstName, setFirstName] = useState(initialParts[0] ?? '');
  const [lastName, setLastName] = useState(initialParts.slice(1).join(' '));
  const [nationality, setNationality] = useState(initialModel?.nationality ?? 'Italiana');
  const [birthDate, setBirthDate] = useState(initialModel?.birthDate ?? '');
  const [email, setEmail] = useState(initialModel?.email ?? '');
  const [phone, setPhone] = useState(initialModel?.phone ?? '');
  const [city, setCity] = useState(initialModel?.city ?? 'Milano');
  const [status, setStatus] = useState<Status>(initialModel?.status ?? 'in-town');
  const [statusNote, setStatusNote] = useState(initialModel?.statusNote ?? 'In Town - Milano');
  const [division, setDivision] = useState<Division>(initialModel?.division ?? 'Women');
  const [departmentId, setDepartmentId] = useState(initialDepartmentId ?? departments[0]?.id ?? 'dept-main');
  const [motherAgency, setMotherAgency] = useState(initialModel?.motherAgency ?? 'MAISON NOVA');
  const [booker, setBooker] = useState(initialModel?.booker ?? bookerNames[0] ?? CURRENT_USER);
  const [commissionPct, setCommissionPct] = useState(initialCommissionPct);
  const [instagram, setInstagram] = useState(initialModel?.instagram ?? '');
  const [tiktok, setTiktok] = useState(initialModel?.tiktok ?? '');
  const [passportExpiry, setPassportExpiry] = useState(initialModel?.passportExpiry ?? '');
  const [visaExpiry, setVisaExpiry] = useState(initialModel?.visaExpiry ?? '');
  const [description, setDescription] = useState(initialModel?.description ?? '');

  // Step 2 — Misure & Caratteristiche
  const [heightCm, setHeightCm] = useState(initialModel?.heightCm ?? 177);
  const [bust, setBust] = useState(initialModel?.bust ?? 82);
  const [waist, setWaist] = useState(initialModel?.waist ?? 60);
  const [hips, setHips] = useState(initialModel?.hips ?? 90);
  const [weightKg, setWeightKg] = useState(initialModel?.weightKg ?? 55);
  const [sizeIt, setSizeIt] = useState(initialModel?.sizes.it ?? '40');
  const [sizeUs, setSizeUs] = useState(initialModel?.sizes.us ?? '4');
  const [sizeUk, setSizeUk] = useState(initialModel?.sizes.uk ?? '8');
  const [cup, setCup] = useState(initialModel?.cup ?? 'B');
  const [shoe, setShoe] = useState(initialModel?.shoe ?? '39');
  const [eyes, setEyes] = useState(initialModel?.eyes ?? 'Marroni');
  const [hair, setHair] = useState(initialModel?.hair ?? 'Castano');
  const [hairLength, setHairLength] = useState<Model['hairLength']>(initialModel?.hairLength ?? 'Lunghe');
  const [ethnicity, setEthnicity] = useState(initialModel?.ethnicity ?? '');
  const [tags, setTags] = useState<string[]>(initialModel?.tags ?? ['Editorial']);
  const [traits, setTraits] = useState<Model['traits']>(
    initialModel?.traits ?? {
      tattoos: false,
      piercings: false,
      scars: false,
      freckles: false,
      teeth: true,
      sport: false,
    },
  );
  const [notes, setNotes] = useState(initialModel?.notes ?? '');

  // Step 3 — Foto & Book
  const [portfolioLabel, setPortfolioLabel] = useState(initialModel?.customBookLabels?.portfolio ?? 'Portfolio');
  const [digitalsLabel, setDigitalsLabel] = useState(initialModel?.customBookLabels?.digitals ?? 'Digitals');
  const [videoLabel, setVideoLabel] = useState(initialModel?.customBookLabels?.video ?? 'Video');
  const [cover, setCover] = useState(initialModel?.cover ?? '');
  const [photos, setPhotos] = useState<string[]>(initialModel?.photos ?? []);
  const [polaroids, setPolaroids] = useState<string[]>(initialModel?.polaroids ?? []);
  const [videoUrl, setVideoUrl] = useState(initialModel?.videoUrl ?? '');
  const [urlInput, setUrlInput] = useState('');
  const [urlTarget, setUrlTarget] = useState<'portfolio' | 'digitals'>('portfolio');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const portfolioFileRef = useRef<HTMLInputElement>(null);
  const digitalsFileRef = useRef<HTMLInputElement>(null);

  const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();

  const toggleTag = (t: string) =>
    setTags((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));

  const handleFileUpload = async (files: FileList | null, target: 'portfolio' | 'digitals') => {
    if (!files || files.length === 0) return;
    setUploading(true);
    setUploadError(null);
    try {
      const compressed: string[] = [];
      for (const file of Array.from(files).slice(0, 8)) {
        if (!file.type.startsWith('image/')) continue;
        const dataUrl = await compressImageFileToDataUrl(file, 720, 0.72);
        compressed.push(dataUrl);
      }
      if (target === 'portfolio') {
        setPhotos((prev) => {
          const next = [...prev, ...compressed];
          if (!cover && next[0]) setCover(next[0]);
          return next;
        });
      } else {
        setPolaroids((prev) => [...prev, ...compressed]);
      }
    } catch (e) {
      setUploadError(e instanceof Error ? e.message : 'Errore nel caricamento immagine.');
    } finally {
      setUploading(false);
    }
  };

  const addImageByUrl = () => {
    const clean = urlInput.trim();
    if (!clean) return;
    if (urlTarget === 'portfolio') {
      setPhotos((prev) => {
        const next = [...prev, clean];
        if (!cover) setCover(clean);
        return next;
      });
    } else {
      setPolaroids((prev) => [...prev, clean]);
    }
    setUrlInput('');
  };

  const movePhoto = (list: 'portfolio' | 'digitals', idx: number, dir: -1 | 1) => {
    const setter = list === 'portfolio' ? setPhotos : setPolaroids;
    setter((prev) => {
      const targetIdx = idx + dir;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[targetIdx]] = [copy[targetIdx], copy[idx]];
      return copy;
    });
  };

  const removePhoto = (list: 'portfolio' | 'digitals', idx: number) => {
    if (list === 'portfolio') {
      setPhotos((prev) => {
        const removed = prev[idx];
        const next = prev.filter((_, i) => i !== idx);
        if (cover === removed) setCover(next[0] ?? '');
        return next;
      });
    } else {
      setPolaroids((prev) => prev.filter((_, i) => i !== idx));
    }
  };

  const handleSubmit = () => {
    if (!fullName) {
      setStep(1);
      return;
    }
    const finalCover = cover || photos[0] || polaroids[0] || FALLBACK_COVER;
    const model: Model = {
      id: initialModel?.id ?? `mod-${Date.now()}`,
      slug: slugifyName(fullName),
      name: fullName,
      division,
      status,
      statusNote: statusNote.trim() || STATUS_LABELS[status],
      city: city.trim() || 'Milano',
      motherAgency: motherAgency.trim() || 'MAISON NOVA',
      heightCm: Number(heightCm) || 175,
      bust: Number(bust) || 82,
      waist: Number(waist) || 60,
      hips: Number(hips) || 90,
      weightKg: Number(weightKg) || 55,
      shoe: shoe.trim() || '39',
      cup,
      eyes,
      hair,
      hairLength,
      ethnicity: ethnicity || undefined,
      tags,
      description: description.trim() || notes.trim(),
      cover: finalCover,
      photos: photos.length > 0 ? photos : [finalCover],
      polaroids,
      videoUrl: videoUrl.trim(),
      instagram: instagram.trim().replace(/^@/, ''),
      tiktok: tiktok.trim().replace(/^@/, ''),
      passportExpiry: passportExpiry || null,
      visaExpiry: visaExpiry || null,
      sizes: { it: sizeIt.trim() || '40', us: sizeUs.trim() || '4', uk: sizeUk.trim() || '8' },
      castings: initialModel?.castings ?? [],
      options: initialModel?.options ?? [],
      booker: booker.trim() || CURRENT_USER,
      lastUpdated: new Date().toISOString().slice(0, 10),
      traits,
      email: email.trim(),
      phone: phone.trim(),
      nationality: nationality.trim(),
      birthDate,
      notes: notes.trim(),
      customBookLabels: {
        portfolio: portfolioLabel.trim() || 'Portfolio',
        digitals: digitalsLabel.trim() || 'Digitals',
        video: videoLabel.trim() || 'Video',
      },
    };
    onSave({
      model,
      departmentId,
      commissionPct: Math.min(50, Math.max(0, Number(commissionPct) || 20)),
      isEdit,
    });
  };

  const steps: Array<{ id: Step; label: string; icon: typeof User }> = [
    { id: 1, label: 'Anagrafica & Contatti', icon: User },
    { id: 2, label: 'Misure & Tratti', icon: Ruler },
    { id: 3, label: 'Foto & Book', icon: Camera },
  ];

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center md:p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full h-full md:h-auto md:max-w-3xl md:max-h-[92vh] bg-white rounded-none md:rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E5E5] shrink-0">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8A8A8A]">
              {isEdit ? 'Modifica Profilo Talento' : 'Nuova Scheda Talento'}
            </p>
            <h2 className="text-[17px] font-semibold text-[#111111]">
              {isEdit ? initialModel?.name : 'Add New Model'}
            </h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[#F8F8F7]" aria-label="Chiudi">
            <X className="w-4 h-4 text-[#6B6B6B]" />
          </button>
        </div>

        {/* Stepper */}
        <div className="px-6 py-3 bg-[#F8F8F7] border-b border-[#E5E5E5] flex items-center gap-2 shrink-0 overflow-x-auto">
          {steps.map(({ id, label, icon: Icon }) => {
            const active = step === id;
            const done = step > id;
            return (
              <button
                key={id}
                onClick={() => setStep(id)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#111111] text-white'
                    : done
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-white text-[#6B6B6B] border border-[#E5E5E5]'
                }`}
              >
                {done ? <Check className="w-3.5 h-3.5" /> : <Icon className="w-3.5 h-3.5" />}
                <span>{id}. {label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {step === 1 && (
            <>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Nome *</label>
                  <input
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Es. Martina"
                    className="w-full px-3 py-2 text-[13px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#E5E5E5]"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Cognome *</label>
                  <input
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Es. Bellini"
                    className="w-full px-3 py-2 text-[13px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#E5E5E5]"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Nazionalità</label>
                  <input
                    value={nationality}
                    onChange={(e) => setNationality(e.target.value)}
                    placeholder="Italiana"
                    className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none focus:bg-white border border-transparent focus:border-[#E5E5E5]"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Data di nascita</label>
                  <input
                    type="date"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none focus:bg-white border border-transparent focus:border-[#E5E5E5]"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Città base</label>
                  <input
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Milano"
                    className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none focus:bg-white border border-transparent focus:border-[#E5E5E5]"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="modella@email.com"
                    className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none focus:bg-white border border-transparent focus:border-[#E5E5E5]"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Telefono / WhatsApp</label>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+39 340 ..."
                    className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none focus:bg-white border border-transparent focus:border-[#E5E5E5]"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Divisione</label>
                  <select
                    value={division}
                    onChange={(e) => setDivision(e.target.value as Division)}
                    className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none"
                  >
                    {DIVISIONS.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Dipartimento</label>
                  <select
                    value={departmentId}
                    onChange={(e) => setDepartmentId(e.target.value)}
                    className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none"
                  >
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Commissione Agenzia %</label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={commissionPct}
                    onChange={(e) => setCommissionPct(Number(e.target.value))}
                    className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Stato</label>
                  <select
                    value={status}
                    onChange={(e) => {
                      const next = e.target.value as Status;
                      setStatus(next);
                      if (next === 'in-town') setStatusNote(`In Town - ${city || 'Milano'}`);
                      else setStatusNote(STATUS_LABELS[next]);
                    }}
                    className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>{STATUS_LABELS[s]}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Nota Stato</label>
                  <input
                    value={statusNote}
                    onChange={(e) => setStatusNote(e.target.value)}
                    className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Booker assegnato</label>
                  <input
                    list="booker-suggestions"
                    value={booker}
                    onChange={(e) => setBooker(e.target.value)}
                    className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none"
                  />
                  <datalist id="booker-suggestions">
                    {bookerNames.map((b) => (
                      <option key={b} value={b} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Mother Agency</label>
                  <input
                    list="ma-suggestions"
                    value={motherAgency}
                    onChange={(e) => setMotherAgency(e.target.value)}
                    className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none"
                  />
                  <datalist id="ma-suggestions">
                    <option value="MAISON NOVA" />
                    {motherAgencies.map((ma) => (
                      <option key={ma.id} value={ma.name} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Instagram (@)</label>
                  <input
                    value={instagram}
                    onChange={(e) => setInstagram(e.target.value)}
                    placeholder="martina.bellini"
                    className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">TikTok (@)</label>
                  <input
                    value={tiktok}
                    onChange={(e) => setTiktok(e.target.value)}
                    placeholder="martinabellini"
                    className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Scadenza Passaporto</label>
                  <input
                    type="date"
                    value={passportExpiry}
                    onChange={(e) => setPassportExpiry(e.target.value)}
                    className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Scadenza Visto</label>
                  <input
                    type="date"
                    value={visaExpiry}
                    onChange={(e) => setVisaExpiry(e.target.value)}
                    className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Bio / Descrizione breve</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                  placeholder="Profilo editoriale, attitudine sul set, lingue parlate…"
                  className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none resize-none"
                />
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div>
                  <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Altezza (cm)</label>
                  <input type="number" value={heightCm} onChange={(e) => setHeightCm(Number(e.target.value))} className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none" />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Busto (cm)</label>
                  <input type="number" value={bust} onChange={(e) => setBust(Number(e.target.value))} className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none" />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Vita (cm)</label>
                  <input type="number" value={waist} onChange={(e) => setWaist(Number(e.target.value))} className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none" />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Fianchi (cm)</label>
                  <input type="number" value={hips} onChange={(e) => setHips(Number(e.target.value))} className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none" />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Peso (kg)</label>
                  <input type="number" value={weightKg} onChange={(e) => setWeightKg(Number(e.target.value))} className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none" />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div>
                  <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Taglia IT</label>
                  <input value={sizeIt} onChange={(e) => setSizeIt(e.target.value)} className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none" />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Taglia US</label>
                  <input value={sizeUs} onChange={(e) => setSizeUs(e.target.value)} className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none" />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Taglia UK</label>
                  <input value={sizeUk} onChange={(e) => setSizeUk(e.target.value)} className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none" />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Coppa</label>
                  <select value={cup} onChange={(e) => setCup(e.target.value)} className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none">
                    {CUPS.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Scarpe (EU)</label>
                  <input value={shoe} onChange={(e) => setShoe(e.target.value)} className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none" />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Ethnicity / Etnia</label>
                  <select value={ethnicity} onChange={(e) => setEthnicity(e.target.value)} className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none">
                    <option value="">Non specificata</option>
                    {ETHNICITIES.map((et) => <option key={et} value={et}>{et}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Occhi</label>
                  <select value={eyes} onChange={(e) => setEyes(e.target.value)} className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none">
                    {EYE_COLORS.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Capelli</label>
                  <select value={hair} onChange={(e) => setHair(e.target.value)} className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none">
                    {HAIR_COLORS.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Lunghezza capelli</label>
                  <select value={hairLength} onChange={(e) => setHairLength(e.target.value as Model['hairLength'])} className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none">
                    {HAIR_LENGTHS.map((l) => <option key={l} value={l}>{l}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1.5">Tag / Categorie</label>
                <div className="flex flex-wrap gap-1.5">
                  {ALL_TAGS.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => toggleTag(t)}
                      className={`px-3 py-1.5 rounded-full text-[11.5px] font-semibold border transition-colors ${
                        tags.includes(t)
                          ? 'bg-[#111111] text-white border-[#111111]'
                          : 'bg-white text-[#6B6B6B] border-[#E5E5E5] hover:border-[#111111]'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1.5">Caratteristiche particolari</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {(Object.keys(TRAIT_LABELS) as TraitKey[]).map((key) => (
                    <label key={key} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#F8F8F7] text-[12px] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={traits[key]}
                        onChange={(e) => setTraits((prev) => ({ ...prev, [key]: e.target.checked }))}
                        className="accent-[#111111]"
                      />
                      <span>{TRAIT_LABELS[key]}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Note interne</label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  placeholder="Allergie, disponibilità particolari, preferenze set…"
                  className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none resize-none"
                />
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Nome Book 1</label>
                  <input value={portfolioLabel} onChange={(e) => setPortfolioLabel(e.target.value)} className="w-full px-3 py-1.5 text-[12px] bg-[#F8F8F7] rounded-lg outline-none" />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Nome Book 2</label>
                  <input value={digitalsLabel} onChange={(e) => setDigitalsLabel(e.target.value)} className="w-full px-3 py-1.5 text-[12px] bg-[#F8F8F7] rounded-lg outline-none" />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">Nome Book 3 (Video)</label>
                  <input value={videoLabel} onChange={(e) => setVideoLabel(e.target.value)} className="w-full px-3 py-1.5 text-[12px] bg-[#F8F8F7] rounded-lg outline-none" />
                </div>
              </div>

              {/* Add by URL */}
              <div className="rounded-xl border border-[#E5E5E5] bg-[#FAFAF9] p-3.5 space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#8A8A8A] flex items-center gap-1.5">
                  <LinkIcon className="w-3.5 h-3.5" /> Aggiungi scatto tramite URL
                </p>
                <div className="flex flex-wrap gap-2">
                  <select
                    value={urlTarget}
                    onChange={(e) => setUrlTarget(e.target.value as 'portfolio' | 'digitals')}
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-[#E5E5E5] text-[12px]"
                  >
                    <option value="portfolio">{portfolioLabel || 'Portfolio'}</option>
                    <option value="digitals">{digitalsLabel || 'Digitals'}</option>
                  </select>
                  <input
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://..."
                    className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg bg-white border border-[#E5E5E5] text-[12px] outline-none"
                  />
                  <button
                    type="button"
                    onClick={addImageByUrl}
                    className="px-3 py-1.5 rounded-lg bg-[#111111] text-white text-[12px] font-semibold"
                  >
                    Aggiungi
                  </button>
                </div>
              </div>

              {uploadError && (
                <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-[12px] text-red-700">
                  {uploadError}
                </div>
              )}

              {/* Portfolio Grid */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-[12.5px] font-semibold text-[#111111]">
                    {portfolioLabel || 'Portfolio'} ({photos.length})
                  </h3>
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => portfolioFileRef.current?.click()}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11.5px] font-semibold hover:border-[#111111]"
                  >
                    <Upload className="w-3.5 h-3.5" /> {uploading ? 'Compressione…' : 'Carica dal PC'}
                  </button>
                  <input
                    ref={portfolioFileRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      handleFileUpload(e.target.files, 'portfolio');
                      e.target.value = '';
                    }}
                  />
                </div>
                {photos.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => portfolioFileRef.current?.click()}
                    className="w-full py-8 rounded-xl border border-dashed border-[#D4D4D4] text-[12px] text-[#8A8A8A] flex flex-col items-center gap-1 hover:border-[#111111] hover:text-[#111111]"
                  >
                    <ImagePlus className="w-5 h-5" />
                    Carica foto (compresse automaticamente per localStorage) o usa URL sopra
                  </button>
                ) : (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                    {photos.map((src, idx) => {
                      const isCover = cover === src;
                      return (
                        <div key={`${idx}-${src.slice(0, 24)}`} className="rounded-lg border border-[#E5E5E5] overflow-hidden bg-white group">
                          <div className="relative aspect-[3/4]">
                            <img src={src} alt="" className="w-full h-full object-cover" />
                            {isCover && (
                              <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-[#111111] text-white text-[9px] font-bold uppercase">
                                Cover
                              </span>
                            )}
                          </div>
                          <div className="flex items-center justify-between px-1.5 py-1 bg-[#F8F8F7]">
                            <div className="flex items-center gap-0.5">
                              <button type="button" onClick={() => movePhoto('portfolio', idx, -1)} className="p-1 text-[#6B6B6B] hover:text-[#111111]" title="Sposta prima">
                                <ArrowLeft className="w-3 h-3" />
                              </button>
                              <button type="button" onClick={() => movePhoto('portfolio', idx, 1)} className="p-1 text-[#6B6B6B] hover:text-[#111111]" title="Sposta dopo">
                                <ArrowRight className="w-3 h-3" />
                              </button>
                            </div>
                            <button type="button" onClick={() => setCover(src)} className={`p-1 ${isCover ? 'text-amber-500' : 'text-[#8A8A8A] hover:text-amber-500'}`} title="Imposta come copertina">
                              <Star className="w-3 h-3 fill-current" />
                            </button>
                            <button type="button" onClick={() => removePhoto('portfolio', idx)} className="p-1 text-[#8A8A8A] hover:text-red-600" title="Elimina scatto">
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Digitals Grid */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-[12.5px] font-semibold text-[#111111]">
                    {digitalsLabel || 'Digitals'} ({polaroids.length})
                  </h3>
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => digitalsFileRef.current?.click()}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[11.5px] font-semibold hover:border-[#111111]"
                  >
                    <Upload className="w-3.5 h-3.5" /> Carica Digitals
                  </button>
                  <input
                    ref={digitalsFileRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      handleFileUpload(e.target.files, 'digitals');
                      e.target.value = '';
                    }}
                  />
                </div>
                {polaroids.length > 0 && (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                    {polaroids.map((src, idx) => (
                      <div key={`p-${idx}-${src.slice(0, 24)}`} className="rounded-lg border border-[#E5E5E5] overflow-hidden bg-white">
                        <img src={src} alt="" className="w-full aspect-[3/4] object-cover" />
                        <div className="flex items-center justify-between px-1.5 py-1 bg-[#F8F8F7]">
                          <div className="flex items-center gap-0.5">
                            <button type="button" onClick={() => movePhoto('digitals', idx, -1)} className="p-1 text-[#6B6B6B] hover:text-[#111111]">
                              <ArrowLeft className="w-3 h-3" />
                            </button>
                            <button type="button" onClick={() => movePhoto('digitals', idx, 1)} className="p-1 text-[#6B6B6B] hover:text-[#111111]">
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          </div>
                          <button type="button" onClick={() => removePhoto('digitals', idx)} className="p-1 text-[#8A8A8A] hover:text-red-600">
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="text-[11px] font-medium text-[#6B6B6B] block mb-1">URL {videoLabel || 'Video'} (opzionale)</label>
                <input
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="https://... (.mp4)"
                  className="w-full px-3 py-2 text-[12.5px] bg-[#F8F8F7] rounded-lg outline-none"
                />
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-[#E5E5E5] bg-[#FAFAF9] flex items-center justify-between gap-2 shrink-0">
          <div>
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((step - 1) as Step)}
                className="flex items-center gap-1 px-3.5 py-2 rounded-lg border border-[#E5E5E5] bg-white text-[12px] font-semibold text-[#111111] hover:bg-[#F8F8F7]"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Indietro
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg border border-[#E5E5E5] bg-white text-[12px] font-medium text-[#6B6B6B]"
            >
              Annulla
            </button>
            {step < 3 ? (
              <button
                type="button"
                onClick={() => setStep((step + 1) as Step)}
                disabled={step === 1 && !fullName}
                className="flex items-center gap-1 px-4 py-2 rounded-lg bg-[#111111] text-white text-[12px] font-semibold disabled:opacity-40"
              >
                Continua <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={!fullName}
                className="flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#111111] text-white text-[12.5px] font-semibold hover:bg-[#2A2A2A] disabled:opacity-40"
              >
                <Check className="w-4 h-4" />
                {isEdit ? 'Salva Modifiche' : 'Crea Modella'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

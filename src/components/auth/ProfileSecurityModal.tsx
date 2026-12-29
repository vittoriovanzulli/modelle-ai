import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Camera, Check, Eye, EyeOff, Lock, Trash2, X } from 'lucide-react';
import type { AgencyUser } from '../../lib/managementTypes';
import {
  getUserInitials,
  hashPassword,
  isSafeAvatarUrl,
  verifyPassword,
} from '../../lib/authStore';

interface Props {
  open: boolean;
  user: AgencyUser;
  roleName: string;
  onClose: () => void;
  onSaveProfile: (patch: Partial<AgencyUser>) => void;
  onToast?: (msg: string) => void;
}

const AVATAR_COLORS = [
  '#111111',
  '#1D4ED8',
  '#0369A1',
  '#059669',
  '#7C3AED',
  '#B45309',
  '#BE123C',
  '#475569',
];

export default function ProfileSecurityModal({
  open,
  user,
  roleName,
  onClose,
  onSaveProfile,
  onToast,
}: Props) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [phone, setPhone] = useState(user.phone ?? '');
  const [color, setColor] = useState(user.color || '#111111');
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl ?? '');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const hasSafeAvatar = isSafeAvatarUrl(avatarUrl);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Seleziona un file immagine valido (PNG, JPG o WebP).');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError('L’immagine supera i 2 MB. Scegli una foto più leggera.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && isSafeAvatarUrl(reader.result)) {
        setAvatarUrl(reader.result);
        setError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedNotice(null);

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanName) {
      setError('Il nome non può essere vuoto.');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Inserisci un indirizzo email valido.');
      return;
    }

    const patch: Partial<AgencyUser> = {
      name: cleanName,
      email: cleanEmail,
      phone: phone.trim() || undefined,
      color,
      avatarUrl: avatarUrl.trim() && isSafeAvatarUrl(avatarUrl) ? avatarUrl.trim() : undefined,
    };

    if (newPassword || confirmPassword || currentPassword) {
      if (user.passwordHash) {
        if (!currentPassword) {
          setError('Inserisci la password attuale per confermare il cambio.');
          return;
        }
        setBusy(true);
        const ok = await verifyPassword(currentPassword, user.passwordHash);
        setBusy(false);
        if (!ok) {
          setError('La password attuale non è corretta.');
          return;
        }
      }
      if (newPassword.length < 6) {
        setError('La nuova password deve avere almeno 6 caratteri.');
        return;
      }
      if (newPassword !== confirmPassword) {
        setError('La nuova password e la conferma non coincidono.');
        return;
      }
      setBusy(true);
      try {
        patch.passwordHash = await hashPassword(newPassword);
      } finally {
        setBusy(false);
      }
    }

    onSaveProfile(patch);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setSavedNotice('Profilo e sicurezza aggiornati.');
    onToast?.('Profilo personale aggiornato');
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white border border-[#E5E5E5] shadow-2xl">
        <div className="sticky top-0 bg-white border-b border-[#EFEFED] px-6 py-4 flex items-center justify-between gap-4 z-10">
          <div>
            <h2 className="text-[16px] font-semibold text-[#111111]">Il Mio Profilo &amp; Sicurezza</h2>
            <p className="text-[12px] text-[#737373] mt-0.5">{roleName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi"
            className="p-1.5 rounded-lg text-[#6B6B6B] hover:text-[#111111] hover:bg-[#F5F5F3] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Avatar section */}
          <div className="flex flex-wrap items-center gap-4">
            <div className="relative">
              {hasSafeAvatar ? (
                <img
                  src={avatarUrl}
                  alt={name}
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-full object-cover border border-[#E5E5E5]"
                />
              ) : (
                <div
                  className="w-16 h-16 rounded-full text-white flex items-center justify-center text-[18px] font-semibold"
                  style={{ backgroundColor: color }}
                >
                  {getUserInitials(name || user.name)}
                </div>
              )}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Carica foto profilo"
                className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-[#111111] text-white flex items-center justify-center border-2 border-white hover:bg-[#2A2A2A] cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            <div className="flex-1 min-w-[200px] space-y-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-lg border border-[#DCD8D0] text-[12px] font-medium text-[#111111] hover:border-[#111111] cursor-pointer"
                >
                  Carica foto
                </button>
                {avatarUrl && (
                  <button
                    type="button"
                    onClick={() => setAvatarUrl('')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5E5E5] text-[12px] text-[#6B6B6B] hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Rimuovi
                  </button>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                {AVATAR_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Colore ${c}`}
                    onClick={() => setColor(c)}
                    className={`w-5 h-5 rounded-full cursor-pointer transition-transform ${
                      color === c ? 'ring-2 ring-offset-2 ring-[#111111] scale-105' : ''
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Personal info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-4 border-t border-[#EFEFED]">
            <div className="sm:col-span-2">
              <label className="block text-[12px] font-medium text-[#3F3F3D] mb-1">Nome e Cognome</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#DCD8D0] text-[13px] text-[#111111] focus:outline-none focus:border-[#111111]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#3F3F3D] mb-1">Email aziendale</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#DCD8D0] text-[13px] text-[#111111] focus:outline-none focus:border-[#111111]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#3F3F3D] mb-1">Telefono</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+39 02 ..."
                className="w-full px-3 py-2 rounded-lg border border-[#DCD8D0] text-[13px] text-[#111111] focus:outline-none focus:border-[#111111]"
              />
            </div>
          </div>

          {/* Security / Password */}
          <div className="space-y-3 pt-4 border-t border-[#EFEFED]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-[#111111]">
                <Lock className="w-4 h-4 text-[#6B6B6B]" />
                {user.passwordHash ? 'Cambia Password' : 'Imposta Password Personale'}
              </div>
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                className="inline-flex items-center gap-1 text-[11.5px] text-[#6B6B6B] hover:text-[#111111] cursor-pointer"
              >
                {showPw ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                {showPw ? 'Nascondi' : 'Mostra'}
              </button>
            </div>
            {!user.passwordHash && (
              <p className="text-[11.5px] text-[#737373]">
                Non hai ancora impostato una password personale. Dopo averla salvata potrai accedere tramite Email e Password.
              </p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {user.passwordHash && (
                <div className="sm:col-span-2">
                  <label className="block text-[12px] font-medium text-[#3F3F3D] mb-1">Password attuale</label>
                  <input
                    type={showPw ? 'text' : 'password'}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Password attuale"
                    className="w-full px-3 py-2 rounded-lg border border-[#DCD8D0] text-[13px] text-[#111111] focus:outline-none focus:border-[#111111]"
                  />
                </div>
              )}
              <div>
                <label className="block text-[12px] font-medium text-[#3F3F3D] mb-1">Nuova password</label>
                <input
                  type={showPw ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min. 6 caratteri"
                  className="w-full px-3 py-2 rounded-lg border border-[#DCD8D0] text-[13px] text-[#111111] focus:outline-none focus:border-[#111111]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#3F3F3D] mb-1">Conferma nuova password</label>
                <input
                  type={showPw ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ripeti password"
                  className="w-full px-3 py-2 rounded-lg border border-[#DCD8D0] text-[13px] text-[#111111] focus:outline-none focus:border-[#111111]"
                />
              </div>
            </div>
          </div>

          {error && (
            <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-[12.5px]">
              {error}
            </div>
          )}
          {savedNotice && (
            <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[12.5px]">
              <Check className="w-4 h-4 shrink-0" />
              {savedNotice}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-[#DCD8D0] text-[12.5px] font-medium text-[#111111] hover:bg-[#F7F6F3] cursor-pointer"
            >
              Chiudi
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2 rounded-lg bg-[#111111] text-white text-[12.5px] font-medium hover:bg-[#2A2A2A] disabled:opacity-50 cursor-pointer"
            >
              {busy ? 'Salvataggio…' : 'Salva modifiche'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

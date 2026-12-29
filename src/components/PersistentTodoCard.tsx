import { useRef, useState } from 'react';
import { Check, ClipboardList, Globe, Lock, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { TodoTask } from '../lib/modelDetail';

interface Props {
  title: string;
  subtitle?: string;
  todos: TodoTask[];
  onToggle: (todoId: string) => void;
  onAdd: (task: Omit<TodoTask, 'id'>) => void;
  onDelete: (todoId: string) => void;
  onUpdate?: (todoId: string, patch: Partial<Omit<TodoTask, 'id'>>) => void;
  placeholder?: string;
  emptyText?: string;
  addButtonLabel?: string;
}

export default function PersistentTodoCard({
  title,
  subtitle,
  todos,
  onToggle,
  onAdd,
  onDelete,
  onUpdate,
  placeholder = 'Nuova attività…',
  emptyText = 'Nessuna attività salvata.',
  addButtonLabel = 'Aggiungi',
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState('');
  const [draftDueDate, setDraftDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [visibility, setVisibility] = useState<'personal' | 'team'>('team');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{ label: string; dueDate: string; visibility: 'personal' | 'team' }>({
    label: '',
    dueDate: new Date().toISOString().slice(0, 10),
    visibility: 'team',
  });

  const handleAdd = () => {
    const clean = draft.trim();
    if (!clean) return;
    onAdd({
      label: clean,
      dueDate: draftDueDate || new Date().toISOString().slice(0, 10),
      visibility,
      done: false,
    });
    setDraft('');
  };

  const startEdit = (t: TodoTask) => {
    setEditingId(t.id);
    setEditDraft({
      label: t.label,
      dueDate: t.dueDate.slice(0, 10),
      visibility: t.visibility,
    });
  };

  const saveEdit = () => {
    if (!editingId || !onUpdate) return;
    const clean = editDraft.label.trim();
    if (!clean) return;
    onUpdate(editingId, {
      label: clean,
      dueDate: editDraft.dueDate || new Date().toISOString().slice(0, 10),
      visibility: editDraft.visibility,
    });
    setEditingId(null);
  };

  const doneCount = todos.filter((t) => t.done).length;

  return (
    <div className="rounded-2xl border border-[#E5E5E5] bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[#111111]">
              {title}
            </h3>
            <span className="px-2 py-0.5 rounded-md bg-[#F8F8F7] border border-[#E5E5E5] text-[10.5px] font-semibold text-[#6B6B6B] tabular-nums">
              {doneCount}/{todos.length}
            </span>
          </div>
          {subtitle && (
            <p className="text-[11.5px] text-[#8A8A8A] mt-0.5">{subtitle}</p>
          )}
        </div>
        <div className="flex rounded-lg border border-[#E5E5E5] overflow-hidden shrink-0">
          {(['personal', 'team'] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setVisibility(v)}
              className={`flex items-center gap-1 px-2.5 py-1 text-[10.5px] font-semibold transition-colors ${
                visibility === v ? 'bg-[#111111] text-white' : 'text-[#6B6B6B] hover:bg-[#F8F8F7]'
              }`}
            >
              {v === 'team' ? <Globe className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
              {v === 'team' ? 'Team' : 'Personale'}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5 mb-3.5 max-h-[260px] overflow-y-auto pr-1">
        {todos.length === 0 && (
          <button
            type="button"
            onClick={() => inputRef.current?.focus()}
            className="w-full rounded-xl border border-dashed border-[#E5E5E5] bg-[#FAFAF9] hover:border-[#D4D4D4] px-4 py-6 text-center transition-colors flex flex-col items-center justify-center gap-1.5"
          >
            <ClipboardList className="w-4 h-4 text-[#B0B0B0]" />
            <p className="text-[12px] text-[#737373] leading-snug">{emptyText}</p>
          </button>
        )}
        {todos.map((t) =>
          editingId === t.id ? (
            <div
              key={t.id}
              className="flex flex-wrap items-center gap-2 px-3 py-2 rounded-lg border border-[#111111]/30 bg-white"
            >
              <input
                value={editDraft.label}
                onChange={(e) => setEditDraft((d) => ({ ...d, label: e.target.value }))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') saveEdit();
                  if (e.key === 'Escape') setEditingId(null);
                }}
                autoFocus
                className="flex-1 min-w-[160px] px-2.5 py-1 text-[12.5px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-md outline-none focus:bg-white focus:border-[#111111]"
              />
              <input
                type="date"
                value={editDraft.dueDate}
                onChange={(e) => setEditDraft((d) => ({ ...d, dueDate: e.target.value }))}
                className="px-2 py-1 text-[11.5px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-md outline-none"
              />
              <select
                value={editDraft.visibility}
                onChange={(e) => setEditDraft((d) => ({ ...d, visibility: e.target.value as 'personal' | 'team' }))}
                className="px-2 py-1 text-[11.5px] bg-[#F8F8F7] border border-[#E5E5E5] rounded-md outline-none"
              >
                <option value="team">Team</option>
                <option value="personal">Personale</option>
              </select>
              <button
                type="button"
                onClick={saveEdit}
                className="p-1.5 rounded-md bg-[#111111] text-white hover:bg-[#2A2A2A]"
                aria-label="Salva modifica"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setEditingId(null)}
                className="p-1.5 rounded-md border border-[#E5E5E5] text-[#6B6B6B] hover:text-[#111111]"
                aria-label="Annulla modifica"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div
              key={t.id}
              className="group flex items-start gap-2.5 px-3 py-2 rounded-lg border border-[#EFEFED] bg-[#FAFAF9] hover:border-[#D4D4D4] transition-colors"
            >
              <input
                type="checkbox"
                checked={t.done}
                onChange={() => onToggle(t.id)}
                className="w-3.5 h-3.5 mt-0.5 accent-[#111111] shrink-0 cursor-pointer"
              />
              <div className="flex-1 min-w-0">
                <p
                  onClick={() => onToggle(t.id)}
                  className={`text-[12.5px] leading-snug cursor-pointer ${
                    t.done ? 'text-[#9A9A9A] line-through' : 'text-[#111111] font-medium'
                  }`}
                >
                  {t.label}
                </p>
                <p className="text-[10.5px] text-[#8A8A8A] mt-0.5">
                  {new Date(t.dueDate).toLocaleDateString('it-IT')} · {t.visibility === 'team' ? 'Team' : 'Personale'}
                </p>
              </div>
              <div className="flex items-center gap-0.5 shrink-0 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                {onUpdate && (
                  <button
                    type="button"
                    onClick={() => startEdit(t)}
                    className="p-1 text-[#8A8A8A] hover:text-[#111111]"
                    aria-label={`Modifica ${t.label}`}
                    title="Modifica attività"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onDelete(t.id)}
                  className="p-1 text-[#B0B0B0] hover:text-red-600"
                  aria-label={`Elimina ${t.label}`}
                  title="Elimina attività"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ),
        )}
      </div>

      <div className="flex flex-wrap sm:flex-nowrap gap-2">
        <input
          ref={inputRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleAdd();
          }}
          placeholder={placeholder}
          className="flex-1 min-w-[160px] px-3 py-2 text-[12.5px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#E5E5E5]"
        />
        <input
          type="date"
          value={draftDueDate}
          onChange={(e) => setDraftDueDate(e.target.value)}
          title="Scadenza"
          className="px-2.5 py-2 text-[12px] bg-[#F8F8F7] border border-transparent rounded-lg outline-none focus:bg-white focus:border-[#E5E5E5]"
        />
        <button
          type="button"
          onClick={handleAdd}
          className="px-3.5 py-2 rounded-lg bg-[#111111] text-white text-[12px] font-semibold hover:bg-[#2A2A2A] transition-colors flex items-center gap-1 shrink-0"
        >
          <Plus className="w-3.5 h-3.5" /> {addButtonLabel}
        </button>
      </div>
    </div>
  );
}

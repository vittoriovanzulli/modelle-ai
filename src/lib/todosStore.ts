import type { TodoTask } from './modelDetail';
import { isSupabaseConfigured, supabase } from './supabase';
import { isSeedDisabled } from './seedControl';

export const TODOS_STORAGE_KEY = 'maison_nova_todos_v1';

export type TodoScope =
  | { kind: 'model'; id: string }
  | { kind: 'project'; id: string }
  | { kind: 'agency' };

export interface TodosState {
  byModel: Record<string, TodoTask[]>;
  byProject: Record<string, TodoTask[]>;
  agency: TodoTask[];
}

export function getDefaultAgencyTodos(): TodoTask[] {
  return [
    {
      id: 'ag-t1',
      label: 'Verificare opzioni in scadenza questa settimana',
      dueDate: '2026-12-27',
      visibility: 'team',
      done: false,
    },
    {
      id: 'ag-t2',
      label: 'Richiedere certificati medici mancanti per onboarding',
      dueDate: '2026-12-30',
      visibility: 'team',
      done: false,
    },
    {
      id: 'ag-t3',
      label: 'Inviare call sheet aggiornata ai clienti Prada',
      dueDate: '2026-12-26',
      visibility: 'personal',
      done: true,
    },
  ];
}

export function createEmptyTodosState(): TodosState {
  return {
    byModel: {},
    byProject: {},
    agency: [],
  };
}

export function createInitialTodosState(): TodosState {
  return {
    byModel: {},
    byProject: {},
    agency: getDefaultAgencyTodos(),
  };
}

function isValidTodoArray(val: unknown): val is TodoTask[] {
  return Array.isArray(val) && val.every((x) => x && typeof x.id === 'string' && typeof x.label === 'string');
}

export function loadTodosState(): TodosState {
  try {
    const raw = localStorage.getItem(TODOS_STORAGE_KEY);
    if (!raw) return isSeedDisabled() ? createEmptyTodosState() : createInitialTodosState();
    const parsed = JSON.parse(raw) as Partial<TodosState>;
    const byModel: Record<string, TodoTask[]> = {};
    if (parsed.byModel && typeof parsed.byModel === 'object') {
      for (const [k, v] of Object.entries(parsed.byModel)) {
        if (isValidTodoArray(v)) byModel[k] = v;
      }
    }
    const byProject: Record<string, TodoTask[]> = {};
    if (parsed.byProject && typeof parsed.byProject === 'object') {
      for (const [k, v] of Object.entries(parsed.byProject)) {
        if (isValidTodoArray(v)) byProject[k] = v;
      }
    }
    const agency = isValidTodoArray(parsed.agency)
      ? parsed.agency
      : isSeedDisabled()
        ? []
        : getDefaultAgencyTodos();
    return { byModel, byProject, agency };
  } catch {
    return isSeedDisabled() ? createEmptyTodosState() : createInitialTodosState();
  }
}

export function saveTodosState(state: TodosState): void {
  try {
    localStorage.setItem(TODOS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
  if (isSupabaseConfigured) {
    try {
      void supabase
        .from('agency_todos')
        .upsert({ id: 'default', payload: state, updated_at: new Date().toISOString() }, { onConflict: 'id' });
    } catch {
      // Ignore if remote table is not provisioned
    }
  }
}

export function getTodosForScope(state: TodosState, scope: TodoScope): TodoTask[] {
  if (scope.kind === 'agency') return state.agency;
  if (scope.kind === 'model') return state.byModel[scope.id] ?? [];
  return state.byProject[scope.id] ?? [];
}

export function updateTodosForScope(
  state: TodosState,
  scope: TodoScope,
  updater: (prev: TodoTask[]) => TodoTask[],
): TodosState {
  const current = getTodosForScope(state, scope);
  const nextList = updater(current);
  if (scope.kind === 'agency') {
    return { ...state, agency: nextList };
  }
  if (scope.kind === 'model') {
    return { ...state, byModel: { ...state.byModel, [scope.id]: nextList } };
  }
  return { ...state, byProject: { ...state.byProject, [scope.id]: nextList } };
}

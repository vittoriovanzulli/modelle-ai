export type BookingEventType =
  | 'job'
  | 'option'
  | 'casting'
  | 'external'
  | 'travel'
  | 'accommodation';

export type ModelDayStatus =
  | 'confirmed'
  | 'option-1'
  | 'option-2'
  | 'option-3'
  | 'option-4'
  | 'casting'
  | 'external'
  | 'travel'
  | 'accommodation'
  | 'canceled';

export interface BookingSubtype {
  id: string;
  name: string;
  optionColor: string;
  jobColor: string;
}

export interface EventModelAssignment {
  modelId: string;
  dayStatuses: Record<string, ModelDayStatus>;
}

export interface BookingEvent {
  id: string;
  projectId: string;
  title: string;
  type: BookingEventType;
  subtypeId?: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  location: string;
  notes: string;
  stylingNotes: string;
  canceled?: boolean;
  assignments: EventModelAssignment[];
}

export interface ProjectExpense {
  id: string;
  label: string;
  amount: number;
  category: string;
}

export const PRIMARY_EVENT_TYPES: BookingEventType[] = ['casting', 'option', 'job'];

export interface BookingProject {
  id: string;
  /** Brand / Cliente finale del progetto o referente esterno */
  client: string;
  /** Cliente intestatario fattura (Billing Client) in Accounting */
  billingClient?: string;
  title: string;
  category: string;
  productCategory?: string;
  department?: string;
  booker: string;
  commissionPct: number;
  expenses: ProjectExpense[];
  recipients: string[];
  packageIds: string[];
  modelIds?: string[];
  notes: string;
  createdAt: string;
}

export function getProjectBillingClient(
  project?: Pick<BookingProject, 'client' | 'billingClient'> | null,
): string {
  if (!project) return '';
  return (project.billingClient || project.client || '').trim();
}

export interface BookingState {
  projects: BookingProject[];
  events: BookingEvent[];
  subtypes: BookingSubtype[];
}

export const EVENT_TYPE_LABELS: Record<BookingEventType, string> = {
  job: 'Job',
  option: 'Option',
  casting: 'Casting',
  external: 'External Job',
  travel: 'Travel',
  accommodation: 'Accommodation',
};

export const EVENT_TYPE_COLORS: Record<BookingEventType, { bg: string; text: string; border: string; dot: string }> = {
  job: { bg: 'bg-[#111111]', text: 'text-white', border: 'border-[#111111]', dot: 'bg-[#111111]' },
  option: { bg: 'bg-amber-50', text: 'text-amber-900', border: 'border-amber-200', dot: 'bg-amber-500' },
  casting: { bg: 'bg-sky-50', text: 'text-sky-900', border: 'border-sky-200', dot: 'bg-sky-500' },
  external: { bg: 'bg-violet-50', text: 'text-violet-900', border: 'border-violet-200', dot: 'bg-violet-500' },
  travel: { bg: 'bg-emerald-50', text: 'text-emerald-900', border: 'border-emerald-200', dot: 'bg-emerald-500' },
  accommodation: { bg: 'bg-stone-100', text: 'text-stone-800', border: 'border-stone-300', dot: 'bg-stone-500' },
};

export const DAY_STATUS_LABELS: Record<ModelDayStatus, string> = {
  confirmed: 'CONFIRMED',
  'option-1': 'Option 1ª',
  'option-2': 'Option 2ª',
  'option-3': 'Option 3ª',
  'option-4': 'Option 4ª',
  casting: 'Casting',
  external: 'External',
  travel: 'Travel',
  accommodation: 'Hotel',
  canceled: 'Canceled',
};

export const DAY_STATUS_SHORT: Record<ModelDayStatus, string> = {
  confirmed: 'CONF',
  'option-1': '1',
  'option-2': '2',
  'option-3': '3',
  'option-4': '4',
  casting: 'C',
  external: 'EXT',
  travel: 'TRV',
  accommodation: 'HTL',
  canceled: 'X',
};

export const DEFAULT_SUBTYPES: BookingSubtype[] = [
  { id: 'st-direct', name: 'Direct Booking', optionColor: '#D97706', jobColor: '#111111' },
  { id: 'st-shows', name: 'Shows', optionColor: '#2563EB', jobColor: '#0F172A' },
  { id: 'st-paid-test', name: 'Paid Test', optionColor: '#059669', jobColor: '#064E3B' },
  { id: 'st-showroom', name: 'Showroom', optionColor: '#7C3AED', jobColor: '#4C1D95' },
  { id: 'st-editorial', name: 'Editorial Shoot', optionColor: '#EA580C', jobColor: '#7C2D12' },
  { id: 'st-campaign', name: 'Campaign', optionColor: '#BE123C', jobColor: '#881337' },
];

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function formatIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayIso(): string {
  return formatIsoDate(new Date());
}

export function addDays(iso: string, days: number): string {
  const dt = parseIsoDate(iso);
  dt.setDate(dt.getDate() + days);
  return formatIsoDate(dt);
}

export function getDateRange(startIso: string, endIso: string): string[] {
  const result: string[] = [];
  const start = parseIsoDate(startIso);
  const end = parseIsoDate(endIso);
  if (end < start) return [startIso];
  const cursor = new Date(start);
  let guard = 0;
  while (cursor <= end && guard < 62) {
    result.push(formatIsoDate(cursor));
    cursor.setDate(cursor.getDate() + 1);
    guard += 1;
  }
  return result;
}

export function getWeekStart(iso: string): string {
  const dt = parseIsoDate(iso);
  const day = dt.getDay(); // 0 = Sun
  const diff = day === 0 ? -6 : 1 - day; // Monday start
  dt.setDate(dt.getDate() + diff);
  return formatIsoDate(dt);
}

export function getMonthDays(iso: string): string[] {
  const dt = parseIsoDate(iso);
  const year = dt.getFullYear();
  const month = dt.getMonth();
  const last = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: last }, (_, i) => formatIsoDate(new Date(year, month, i + 1)));
}

export function formatShortDay(iso: string): { weekday: string; day: string; month: string; isWeekend: boolean } {
  const dt = parseIsoDate(iso);
  const weekday = dt.toLocaleDateString('it-IT', { weekday: 'short' }).replace('.', '');
  const day = String(dt.getDate());
  const month = dt.toLocaleDateString('it-IT', { month: 'short' }).replace('.', '');
  const wd = dt.getDay();
  return { weekday, day, month, isWeekend: wd === 0 || wd === 6 };
}

export function defaultDayStatusForType(type: BookingEventType): ModelDayStatus {
  switch (type) {
    case 'job':
      return 'confirmed';
    case 'option':
      return 'option-1';
    case 'casting':
      return 'casting';
    case 'external':
      return 'external';
    case 'travel':
      return 'travel';
    case 'accommodation':
      return 'accommodation';
  }
}

export function isOptionStatus(status: ModelDayStatus): boolean {
  return status.startsWith('option-');
}

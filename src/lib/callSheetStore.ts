import { getPublicAppBaseUrl, type AgencySettings, type Model } from './types';
import {
  EVENT_TYPE_LABELS,
  type BookingEvent,
  type BookingProject,
  type BookingState,
} from './bookingTypes';
import { BOOKING_STORAGE_KEY } from './bookingSeed';

export const BOOKING_UPDATED_EVENT = 'maison_nova_booking_updated';

export interface LinkedLogistics {
  travelEvents: BookingEvent[];
  accommodationEvents: BookingEvent[];
}

export interface CallSheetConfirmationUpdate {
  confirmedByModel: boolean;
  confirmedAt?: string;
  modelIssueNote?: string;
  modelIssueAt?: string;
}

/** Generate the public mobile-first Call Sheet URL for a specific event and model. */
export function buildCallSheetUrl(
  eventId: string,
  modelId: string,
  settings?: Pick<AgencySettings, 'publicAppUrl'> | null,
): string {
  const hash = `#/callsheet/${encodeURIComponent(eventId)}/${encodeURIComponent(modelId)}`;
  const base = getPublicAppBaseUrl(settings);
  return `${base}${hash}`;
}

export function buildCallSheetHash(eventId: string, modelId: string): string {
  return `#/callsheet/${encodeURIComponent(eventId)}/${encodeURIComponent(modelId)}`;
}

/** Collect Travel and Accommodation events in the same project linked to this model. */
export function getLinkedLogisticsForModel(
  allProjectEvents: BookingEvent[],
  currentEventId: string,
  modelId: string,
): LinkedLogistics {
  const relevant = allProjectEvents
    .filter(
      (ev) =>
        !ev.canceled &&
        ev.id !== currentEventId &&
        (ev.type === 'travel' || ev.type === 'accommodation') &&
        ev.assignments.some((a) => a.modelId === modelId),
    )
    .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.startTime.localeCompare(b.startTime));

  return {
    travelEvents: relevant.filter((ev) => ev.type === 'travel'),
    accommodationEvents: relevant.filter((ev) => ev.type === 'accommodation'),
  };
}

/** Build a clean Google Maps search URL for a set address, station, airport or hotel. */
export function buildGoogleMapsUrl(location: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location.trim())}`;
}

/** Normalize a phone number for WhatsApp `wa.me` links (digits only, defaults Italian mobile to +39). */
export function sanitizePhoneForWhatsApp(raw?: string | null): string {
  if (!raw) return '';
  let digits = raw.replace(/[^\d+]/g, '');
  if (digits.startsWith('+')) {
    digits = digits.slice(1);
  } else if (digits.startsWith('00')) {
    digits = digits.slice(2);
  } else if (/^3\d{8,9}$/.test(digits)) {
    digits = `39${digits}`;
  }
  return digits.replace(/\D/g, '');
}

export function getModelPhone(model?: Pick<Model, 'whatsapp' | 'phone'> | null): string {
  if (!model) return '';
  return (model.whatsapp || model.phone || '').trim();
}

export function formatDateIt(iso?: string): string {
  if (!iso) return '—';
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return iso;
  const [, y, m, d] = match;
  const dt = new Date(Number(y), Number(m) - 1, Number(d));
  return dt.toLocaleDateString('it-IT', {
    weekday: 'short',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

export function formatDateTimeIt(iso?: string): string {
  if (!iso) return '';
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return iso;
    return dt.toLocaleString('it-IT', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function formatTimeShortIt(iso?: string): string {
  if (!iso) return '';
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return '';
    return dt.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function buildWhatsAppCallSheetMessage(params: {
  model: Model;
  project: BookingProject;
  event: BookingEvent;
  settings: AgencySettings;
  callSheetUrl: string;
}): string {
  const { model, project, event, settings, callSheetUrl } = params;
  const firstName = model.firstName?.trim() || model.name.split(' ')[0] || model.name;
  const typeLabel = EVENT_TYPE_LABELS[event.type] || event.type;
  const dateLabel =
    event.endDate && event.endDate !== event.startDate
      ? `${formatDateIt(event.startDate)} - ${formatDateIt(event.endDate)}`
      : formatDateIt(event.startDate);
  const timeLabel = event.endTime ? `${event.startTime} - ${event.endTime}` : event.startTime;
  const agencyName = (settings.name || settings.logoText || 'Agency').trim();

  const lines = [
    `Ciao ${firstName},`,
    `ecco il Call Sheet per *${project.client} - ${project.title}* (${typeLabel}):`,
    '',
    `*Data:* ${dateLabel}`,
    `*Call Time:* ${timeLabel || 'Da confermare'}`,
    event.location ? `*Location:* ${event.location}` : null,
    event.setContact ? `*Referente:* ${event.setContact}` : null,
    '',
    `Apri il Call Sheet mobile completo e conferma presenza con 1 click:`,
    callSheetUrl,
    '',
    `${project.booker || agencyName} - ${agencyName}`,
  ].filter((l): l is string => l !== null);

  return lines.join('\n');
}

export function buildWhatsAppCallSheetUrl(params: {
  model: Model;
  phoneOverride?: string;
  project: BookingProject;
  event: BookingEvent;
  settings: AgencySettings;
  callSheetUrl: string;
}): string {
  const message = buildWhatsAppCallSheetMessage(params);
  const digits = sanitizePhoneForWhatsApp(params.phoneOverride ?? getModelPhone(params.model));
  const encoded = encodeURIComponent(message);
  return digits ? `https://wa.me/${digits}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function buildWhatsAppBookerUrl(params: {
  settings: AgencySettings;
  project: BookingProject;
  event: BookingEvent;
  model: Model;
  issueNote?: string;
}): string {
  const { settings, project, event, model, issueNote } = params;
  const digits = sanitizePhoneForWhatsApp(settings.phone);
  const baseText = issueNote?.trim()
    ? `Ciao ${project.booker || settings.name}, sono ${model.name} per "${project.client} — ${event.title}" (${event.startDate}). Segnalazione: ${issueNote.trim()}`
    : `Ciao ${project.booker || settings.name}, sono ${model.name} riguardo "${project.client} — ${event.title}" (${event.startDate}, Call Time ${event.startTime}).`;
  const encoded = encodeURIComponent(baseText);
  return digits ? `https://wa.me/${digits}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

/**
 * Persist a model's 1-click confirmation or delay/issue note directly into
 * the booking state in `localStorage` and notify any open views immediately.
 */
export function applyCallSheetConfirmationToStorage(
  eventId: string,
  modelId: string,
  update: CallSheetConfirmationUpdate,
): BookingState | null {
  try {
    const raw = localStorage.getItem(BOOKING_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as BookingState;
    if (!parsed || !Array.isArray(parsed.events)) return null;

    let changed = false;
    const nextEvents = parsed.events.map((ev) => {
      if (ev.id !== eventId) return ev;
      const nextAssignments = ev.assignments.map((a) => {
        if (a.modelId !== modelId) return a;
        changed = true;
        return {
          ...a,
          confirmedByModel: update.confirmedByModel,
          confirmedAt: update.confirmedAt,
          modelIssueNote: update.modelIssueNote,
          modelIssueAt: update.modelIssueAt,
        };
      });
      return { ...ev, assignments: nextAssignments };
    });

    if (!changed) return parsed;
    const nextState: BookingState = { ...parsed, events: nextEvents };
    localStorage.setItem(BOOKING_STORAGE_KEY, JSON.stringify(nextState));
    window.dispatchEvent(new CustomEvent(BOOKING_UPDATED_EVENT));
    return nextState;
  } catch {
    return null;
  }
}

export function getAssignmentConfirmationSummary(event: BookingEvent): {
  total: number;
  confirmedCount: number;
  issueCount: number;
} {
  let confirmedCount = 0;
  let issueCount = 0;
  for (const a of event.assignments) {
    if (a.confirmedByModel) confirmedCount += 1;
    if (a.modelIssueNote?.trim()) issueCount += 1;
  }
  return { total: event.assignments.length, confirmedCount, issueCount };
}

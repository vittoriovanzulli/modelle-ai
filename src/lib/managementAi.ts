import type { AgencySettings, Model } from './types';
import type { AccountingState } from './accountingTypes';
import type { BookingState } from './bookingTypes';
import { ACCOUNTING_TODAY } from './accountingSeed';
import type { ManagementState, WebsiteDivision } from './managementTypes';

export interface RosterInsight {
  id: string;
  kind: 'promotion' | 'workload' | 'commission';
  title: string;
  description: string;
  actionLabel?: string;
  modelId?: string;
  targetDepartmentId?: string;
  targetCommissionPct?: number;
  fromUserId?: string;
  toUserId?: string;
}

export function computeRosterInsights(
  models: Model[],
  management: ManagementState,
  accounting: AccountingState,
): RosterInsight[] {
  const insights: RosterInsight[] = [];

  // Revenue per model
  const revByModel = new Map<string, number>();
  for (const tx of accounting.transactions) {
    if (tx.category === 'agency_fee') continue;
    revByModel.set(tx.modelId, (revByModel.get(tx.modelId) ?? 0) + tx.amount);
  }

  // Promotion suggestion for New Faces with strong revenue
  const mainDept = management.departments.find((d) => d.name.toLowerCase().includes('main'));
  const newFacesDept = management.departments.find((d) => d.name.toLowerCase().includes('new'));

  if (mainDept && newFacesDept) {
    const candidates = models
      .filter((m) => management.modelGovernance[m.id]?.departmentId === newFacesDept.id)
      .map((m) => ({ model: m, rev: revByModel.get(m.id) ?? 0 }))
      .sort((a, b) => b.rev - a.rev);

    const top = candidates[0];
    if (top && top.rev >= 2000) {
      const gov = management.modelGovernance[top.model.id];
      insights.push({
        id: `promo-${top.model.id}`,
        kind: 'promotion',
        title: `${top.model.name} pronta per Main Board`,
        description: `Ha generato €${top.rev.toLocaleString('it-IT')} come New Face (comm. attuale ${gov?.commissionPct ?? 20}%): consigliato passaggio a Main Board e revisione commissione al 20%.`,
        actionLabel: 'Promuovi a Main',
        modelId: top.model.id,
        targetDepartmentId: mainDept.id,
        targetCommissionPct: 20,
      });
    }
  }

  // Booker workload capacity check
  const countByUser = new Map<string, number>();
  for (const gov of Object.values(management.modelGovernance)) {
    if (!gov.active) continue;
    for (const uid of gov.bookerIds) {
      countByUser.set(uid, (countByUser.get(uid) ?? 0) + 1);
    }
  }

  const usersSorted = management.users
    .map((u) => ({
      user: u,
      count: countByUser.get(u.id) ?? 0,
      pct: Math.round(((countByUser.get(u.id) ?? 0) / Math.max(1, u.maxCapacityModels)) * 100),
    }))
    .sort((a, b) => b.pct - a.pct);

  const busiest = usersSorted[0];
  const lightest = usersSorted[usersSorted.length - 1];
  if (busiest && lightest && busiest.user.id !== lightest.user.id && busiest.pct >= 85) {
    insights.push({
      id: `workload-${busiest.user.id}`,
      kind: 'workload',
      title: `${busiest.user.name} al ${busiest.pct}% di capacità`,
      description: `Gestisce ${busiest.count}/${busiest.user.maxCapacityModels} talenti attivi. Suggerito riequilibrare 1 profilo su ${lightest.user.name} (${lightest.pct}% di carico).`,
      actionLabel: `Sposta 1 talento a ${lightest.user.name.split(' ')[0]}`,
      fromUserId: busiest.user.id,
      toUserId: lightest.user.id,
    });
  }

  // High-earning commission review
  const topMain = models
    .map((m) => ({ model: m, rev: revByModel.get(m.id) ?? 0 }))
    .sort((a, b) => b.rev - a.rev)[0];
  if (topMain && topMain.rev >= 5000) {
    const gov = management.modelGovernance[topMain.model.id];
    if (gov && gov.commissionPct <= 20) {
      insights.push({
        id: `comm-${topMain.model.id}`,
        kind: 'commission',
        title: `Opportunità margine su ${topMain.model.name}`,
        description: `Top performer con €${topMain.rev.toLocaleString('it-IT')} fatturati. Puoi valutare un adeguamento commissione agenzia al 22%.`,
        actionLabel: 'Aggiorna al 22%',
        modelId: topMain.model.id,
        targetCommissionPct: 22,
      });
    }
  }

  return insights;
}

export interface ComplianceIssue {
  label: string;
  severity: 'critical' | 'warning';
  docType?: Model['documentsList'] extends Array<infer T> | undefined
    ? T extends { type: infer D }
      ? D
      : never
    : never;
}

export interface ComplianceAlert {
  model: Model;
  severity: 'critical' | 'warning';
  missingItems: string[];
  issues: ComplianceIssue[];
  upcomingConfirmedEventTitle?: string;
  upcomingDate?: string;
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function daysUntilDate(iso: string | null | undefined, ref = getTodayIso()): number | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso.trim())) return null;
  const [ry, rm, rd] = ref.split('-').map(Number);
  const [ty, tm, td] = iso.trim().split('-').map(Number);
  return Math.round(
    (new Date(ty, (tm || 1) - 1, td || 1).getTime() - new Date(ry, (rm || 1) - 1, rd || 1).getTime()) /
      86400000,
  );
}

const DOC_TYPE_LABELS: Record<'passport' | 'id_card' | 'visa' | 'medical' | 'contract', string> = {
  passport: 'Passaporto',
  id_card: "Carta d'Identità",
  visa: 'Permesso di Soggiorno / Visto',
  medical: 'Certificato Medico',
  contract: 'Contratto Agenzia',
};

function evaluateDocIssue(
  label: string,
  status: string | undefined,
  expiryDate: string | null | undefined,
  refToday: string,
): { label: string; severity: 'critical' | 'warning' } | null {
  const normStatus = (status ?? '').trim().toLowerCase();
  const isExplicitlyMissing = normStatus === 'mancante' || normStatus === 'missing';
  const days = daysUntilDate(expiryDate, refToday);

  if (days !== null) {
    // If postponed beyond 30 days in the future (and not explicitly missing), never raise an alert
    if (days > 30 && !isExplicitlyMissing) {
      return null;
    }
    if (isExplicitlyMissing) {
      return { label: `${label} mancante`, severity: 'critical' };
    }
    if (days < 0) {
      return { label: `${label} scaduto`, severity: 'critical' };
    }
    if (days <= 30) {
      return {
        label: days === 0 ? `${label} in scadenza oggi` : `${label} in scadenza tra ${days} giorni`,
        severity: 'warning',
      };
    }
    return null;
  }

  // No expiry date recorded
  if (isExplicitlyMissing) {
    return { label: `${label} mancante`, severity: 'critical' };
  }
  if (normStatus === 'scaduto' || normStatus === 'expired') {
    return { label: `${label} scaduto`, severity: 'critical' };
  }
  // Valid / received without expiry date -> no alert
  return null;
}

export function computeComplianceAlerts(
  models: Model[],
  management: ManagementState,
  booking: BookingState,
  refToday = getTodayIso(),
): ComplianceAlert[] {
  const alerts: ComplianceAlert[] = [];

  for (const model of models) {
    const gov = management.modelGovernance[model.id];
    if (gov && !gov.active) continue;

    const issues: ComplianceIssue[] = [];
    const seenLabels = new Set<string>();
    const pushIssue = (issue: ComplianceIssue | null) => {
      if (!issue || seenLabels.has(issue.label)) return;
      seenLabels.add(issue.label);
      issues.push(issue);
    };

    const docs = Array.isArray(model.documentsList) ? model.documentsList : [];
    const handledDocTypes = new Set<string>();

    // 1. Single source of truth: evaluate every document stored inside model.documentsList
    for (const doc of docs) {
      handledDocTypes.add(doc.type);
      const label = DOC_TYPE_LABELS[doc.type] ?? doc.type;
      const evaluated = evaluateDocIssue(label, doc.status, doc.expiryDate || null, refToday);
      if (evaluated) {
        pushIssue({ ...evaluated, docType: doc.type });
      }
    }

    // 2. Fallback to legacy fields ONLY for doc types not present in model.documentsList
    if (!handledDocTypes.has('passport') && model.passportExpiry) {
      const evaluated = evaluateDocIssue('Passaporto', 'Valido', model.passportExpiry, refToday);
      if (evaluated) pushIssue({ ...evaluated, docType: 'passport' });
    }
    if (!handledDocTypes.has('visa') && model.visaExpiry) {
      const evaluated = evaluateDocIssue('Permesso di Soggiorno / Visto', 'Valido', model.visaExpiry, refToday);
      if (evaluated) pushIssue({ ...evaluated, docType: 'visa' });
    }
    if (!handledDocTypes.has('contract') && gov?.docExpiries.contract) {
      const evaluated = evaluateDocIssue('Contratto Agenzia', 'Valido', gov.docExpiries.contract, refToday);
      if (evaluated) pushIssue({ ...evaluated, docType: 'contract' });
    }
    if (!handledDocTypes.has('medical') && gov?.docExpiries.medical) {
      const evaluated = evaluateDocIssue('Certificato Medico', 'Valido', gov.docExpiries.medical, refToday);
      if (evaluated) pushIssue({ ...evaluated, docType: 'medical' });
    }

    // 3. Checklist items (skip any doc already explicitly tracked by model.documentsList)
    for (const item of management.config.checklistItems) {
      if (!item.required) continue;
      if (/contratto\s+(?:di\s+)?rappresentanza/i.test(item.label)) continue;
      const low = item.label.toLowerCase();
      if ((item.id === 'chk-contract' || low.includes('contratto')) && handledDocTypes.has('contract')) continue;
      if (
        (item.id === 'chk-passport' || low.includes('passaport')) &&
        (handledDocTypes.has('passport') || (low.includes('id') && handledDocTypes.has('id_card')))
      ) {
        continue;
      }
      if (low.includes("carta d'ident") && !low.includes('passaport') && handledDocTypes.has('id_card')) {
        continue;
      }
      if ((item.id === 'chk-medical' || (low.includes('certificat') && low.includes('medic'))) && handledDocTypes.has('medical')) continue;

      if (!gov?.checklist?.[item.id]) {
        pushIssue({
          label: `${item.label} mancante`,
          severity: item.urgent ? 'critical' : 'warning',
        });
      }
    }

    if (issues.length === 0) continue;

    const upcomingEvt = booking.events.find(
      (e) =>
        !e.canceled &&
        e.endDate >= (refToday || ACCOUNTING_TODAY) &&
        (e.type === 'job' || e.type === 'travel') &&
        e.assignments.some((a) => a.modelId === model.id),
    );

    const hasCriticalIssue = issues.some((i) => i.severity === 'critical');
    const severity: 'critical' | 'warning' = hasCriticalIssue ? 'critical' : 'warning';

    alerts.push({
      model,
      severity,
      missingItems: issues.map((i) => i.label),
      issues,
      upcomingConfirmedEventTitle: upcomingEvt?.title,
      upcomingDate: upcomingEvt?.startDate,
    });
  }

  return alerts.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'critical' ? -1 : 1));
}

export function generateComplianceReminder(
  alert: ComplianceAlert,
  recipient: 'model' | 'mother_agency',
  settings: AgencySettings,
): { subject: string; body: string } {
  const dest =
    recipient === 'model'
      ? `Ciao ${alert.model.name.split(' ')[0]},`
      : `Gentile Team ${alert.model.motherAgency},`;

  const eventLine = alert.upcomingConfirmedEventTitle
    ? `\nIn vista del prossimo impegno confermato (${alert.upcomingConfirmedEventTitle}, dal ${alert.upcomingDate}), abbiamo necessità di regolarizzare con priorità:`
    : `\nDal controllo periodico di compliance del roster risultano mancanti o in scadenza i seguenti documenti:`;

  return {
    subject: `Sollecito documenti compliance — ${alert.model.name} | ${settings.name}`,
    body: `${dest}
${eventLine}
${alert.missingItems.map((i) => `• ${i}`).join('\n')}

Vi chiediamo cortesemente di inviarci le scansioni aggiornate rispondendo a questa email entro 48 ore così da garantire piena operatività su booking e trasferte.

Grazie per la collaborazione,
Management & Compliance — ${settings.name} (${settings.city})`,
  };
}

export function optimizeWebsiteOrder(
  divisions: WebsiteDivision[],
  models: Model[],
  booking: BookingState,
): { divisions: WebsiteDivision[]; summary: string } {
  const bookingScore = new Map<string, number>();
  for (const evt of booking.events) {
    if (evt.canceled) continue;
    const pts = evt.type === 'job' ? 3 : evt.type === 'option' ? 2 : 1;
    for (const a of evt.assignments) {
      bookingScore.set(a.modelId, (bookingScore.get(a.modelId) ?? 0) + pts);
    }
  }

  const modelMap = new Map(models.map((m) => [m.id, m]));
  let movedCount = 0;

  const updated = divisions.map((div) => {
    const scored = div.modelIds
      .map((id) => {
        const m = modelMap.get(id);
        if (!m) return { id, score: 0 };
        const score =
          (bookingScore.get(id) ?? 0) * 10 +
          m.photos.length * 2 +
          (m.status === 'in-town' ? 5 : 0) +
          (m.tags.includes('Editorial') || m.tags.includes('Runway') ? 4 : 0);
        return { id, score };
      })
      .sort((a, b) => b.score - a.score);

    const nextIds = scored.map((s) => s.id);
    if (nextIds.some((id, i) => id !== div.modelIds[i])) movedCount += 1;
    return { ...div, modelIds: nextIds };
  });

  return {
    divisions: updated,
    summary:
      movedCount > 0
        ? `Ordine e copertine ottimizzati in ${movedCount} divisioni in base a booking recenti, qualità book e disponibilità.`
        : 'Le divisioni risultano già ordinate secondo il punteggio ottimale di booking e book.',
  };
}

import type { AgencySettings, Model } from './types';
import type { AccountingState } from './accountingTypes';
import type { BookingState } from './bookingTypes';
import { ACCOUNTING_TODAY } from './accountingSeed';
import {
  computeChecklistProgress,
  type ManagementState,
  type WebsiteDivision,
} from './managementTypes';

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

export interface ComplianceAlert {
  model: Model;
  severity: 'critical' | 'warning';
  missingItems: string[];
  upcomingConfirmedEventTitle?: string;
  upcomingDate?: string;
}

function daysUntil(iso: string | null | undefined, ref = ACCOUNTING_TODAY): number | null {
  if (!iso) return null;
  const [ry, rm, rd] = ref.split('-').map(Number);
  const [ty, tm, td] = iso.split('-').map(Number);
  return Math.round(
    (new Date(ty, (tm || 1) - 1, td || 1).getTime() - new Date(ry, (rm || 1) - 1, rd || 1).getTime()) /
      86400000,
  );
}

export function computeComplianceAlerts(
  models: Model[],
  management: ManagementState,
  booking: BookingState,
): ComplianceAlert[] {
  const alerts: ComplianceAlert[] = [];

  for (const model of models) {
    const gov = management.modelGovernance[model.id];
    if (gov && !gov.active) continue;

    const missing: string[] = [];
    const chk = computeChecklistProgress(gov, management.config.checklistItems);
    missing.push(...chk.missingLabels);

    const passDays = daysUntil(model.passportExpiry);
    if (passDays !== null && passDays <= 45) {
      missing.push(passDays < 0 ? 'Passaporto scaduto' : `Passaporto in scadenza tra ${passDays} gg`);
    }

    const contractDays = daysUntil(gov?.docExpiries.contract);
    if (contractDays !== null && contractDays <= 30) {
      missing.push(contractDays < 0 ? 'Contratto scaduto' : `Contratto in scadenza tra ${contractDays} gg`);
    }

    const medicalDays = daysUntil(gov?.docExpiries.medical);
    if (medicalDays !== null && medicalDays <= 30) {
      missing.push(medicalDays < 0 ? 'Certificato medico scaduto' : `Cert. medico in scadenza tra ${medicalDays} gg`);
    }

    const uniqueMissing = Array.from(new Set(missing));
    if (uniqueMissing.length === 0) continue;

    const upcomingEvt = booking.events.find(
      (e) =>
        !e.canceled &&
        e.endDate >= ACCOUNTING_TODAY &&
        (e.type === 'job' || e.type === 'travel') &&
        e.assignments.some((a) => a.modelId === model.id),
    );

    const severity: 'critical' | 'warning' =
      upcomingEvt ||
      (contractDays !== null && contractDays < 0) ||
      (medicalDays !== null && medicalDays < 0)
        ? 'critical'
        : 'warning';

    alerts.push({
      model,
      severity,
      missingItems: uniqueMissing,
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

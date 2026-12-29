import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CalendarDays,
  Command,
  CornerDownLeft,
  FileText,
  Inbox,
  Landmark,
  LayoutDashboard,
  LayoutGrid,
  Loader2,
  Package,
  Radar,
  Receipt,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  User,
  UserRound,
  X,
} from 'lucide-react';
import {
  formatMoney,
  isInvoiceOverdue,
  type AccountingTab,
  type AccountingTransaction,
  type Invoice,
} from '../lib/accountingTypes';
import type { BookingEvent, BookingProject } from '../lib/bookingTypes';
import type { ClientBrand, ContactPerson, MotherAgency } from '../lib/contactsTypes';
import {
  buildCommandDatabaseSummary,
  runGlobalCommandAi,
  type CommandAiAction,
  type GlobalCommandAiResponse,
} from '../lib/globalCommandAi';
import type { CuratedPackage } from '../lib/packageTypes';
import { formatBoardDepartmentBadge, type Model } from '../lib/types';
import type { UsageRightsContract } from '../lib/usageRightsTypes';
import { useI18n } from '../lib/i18n';

export type CommandNavView =
  | 'dashboard'
  | 'browser'
  | 'booking'
  | 'projects'
  | 'packages'
  | 'contacts'
  | 'accounting'
  | 'management'
  | 'settings';

interface Props {
  open: boolean;
  today: string;
  models: Model[];
  projects: BookingProject[];
  events: BookingEvent[];
  packages: CuratedPackage[];
  clients: ClientBrand[];
  contacts: ContactPerson[];
  motherAgencies: MotherAgency[];
  invoices: Invoice[];
  transactions: AccountingTransaction[];
  usageRights: UsageRightsContract[];
  onClose: () => void;
  onNavigateView: (view: CommandNavView) => void;
  onOpenModel: (model: Model) => void;
  onOpenModelsInBrowser: (modelIds: string[], label: string) => void;
  onCreatePackageFromModels: (title: string, modelIds: string[]) => void;
  onOpenProjectInBooking: (projectId: string) => void;
  onOpenEventInBooking: (eventId: string, date: string) => void;
  onOpenClient: (clientId?: string, clientName?: string, tab?: 'clients' | 'contacts' | 'mother_agencies') => void;
  onOpenInvoice: (invoiceId: string) => void;
  onOpenPackage: (pkgId: string) => void;
  onOpenAccountingTab: (tab: AccountingTab) => void;
  onOpenCompliance: () => void;
  onOpenUsageRadar: () => void;
  onOpenClientRequests: () => void;
  onOpenAiPackageBuilder: (brief: string) => void;
  onCreateOption: (payload: { modelId?: string; clientName?: string; date: string }) => void;
  onConfirmOption: (eventId: string) => void;
}

interface SearchResultItem {
  id: string;
  group: string;
  title: string;
  subtitle: string;
  badge?: string;
  badgeTone?: 'dark' | 'emerald' | 'amber' | 'red' | 'neutral';
  icon: React.ReactNode;
  accent?: boolean;
  action: () => void;
}

const EXAMPLE_PROMPTS_IT = [
  'Chi ha i capelli biondi ed è libera questa settimana?',
  'Quanto abbiamo fatturato a Gap Multimedia?',
  'Quali passaporti sono in scadenza?',
  'Mostra tutte le fatture non pagate',
  "Crea un'opzione per Anna S. lunedì prossimo",
  'Ci sono diritti d’uso o esclusive in scadenza?',
];

const EXAMPLE_PROMPTS_EN = [
  'Who is blonde and available this week?',
  'How much have we billed to Gap Multimedia?',
  'Which passports are expiring soon?',
  'Show all unpaid invoices',
  'Create an option for Anna S. next Monday',
  'Are any usage rights or exclusivities expiring?',
];

const BADGE_CLASSES: Record<NonNullable<SearchResultItem['badgeTone']>, string> = {
  dark: 'bg-[#111111] text-white border-[#111111]',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  red: 'bg-red-50 text-red-700 border-red-200',
  neutral: 'bg-[#F3F3F2] text-[#555555] border-[#E5E5E5]',
};

function invoiceStatusLabel(inv: Invoice, today: string, lang: 'it' | 'en'): { label: string; tone: NonNullable<SearchResultItem['badgeTone']> } {
  if (inv.status === 'paid') return { label: lang === 'en' ? 'Paid' : 'Pagata', tone: 'emerald' };
  if (inv.status === 'draft') return { label: lang === 'en' ? 'Draft' : 'Bozza', tone: 'neutral' };
  if (isInvoiceOverdue(inv, today)) return { label: lang === 'en' ? 'Overdue · Unpaid' : 'Scaduta · Non pagata', tone: 'red' };
  return { label: lang === 'en' ? 'Unpaid' : 'Non pagata', tone: 'amber' };
}

export default function GlobalCommandBar({
  open,
  today,
  models,
  projects,
  events,
  packages,
  clients,
  contacts,
  motherAgencies,
  invoices,
  transactions,
  usageRights,
  onClose,
  onNavigateView,
  onOpenModel,
  onOpenModelsInBrowser,
  onCreatePackageFromModels,
  onOpenProjectInBooking,
  onOpenEventInBooking,
  onOpenClient,
  onOpenInvoice,
  onOpenPackage,
  onOpenAccountingTab,
  onOpenCompliance,
  onOpenUsageRadar,
  onOpenClientRequests,
  onOpenAiPackageBuilder,
  onCreateOption,
  onConfirmOption,
}: Props) {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiSubmittedQuery, setAiSubmittedQuery] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<GlobalCommandAiResponse | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIdx(0);
      setAiLoading(false);
      setAiSubmittedQuery(null);
      setAiResult(null);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  const modelMap = useMemo(() => new Map(models.map((m) => [m.id, m])), [models]);
  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const clientMap = useMemo(() => new Map(clients.map((c) => [c.id, c])), [clients]);
  const invoiceMap = useMemo(() => new Map(invoices.map((i) => [i.id, i])), [invoices]);
  const packageMap = useMemo(() => new Map(packages.map((p) => [p.id, p])), [packages]);

  const dbSummary = useMemo(
    () =>
      buildCommandDatabaseSummary({
        models,
        projects,
        events,
        clients,
        contacts,
        motherAgencies,
        packages,
        invoices,
        transactions,
        usageRights,
        today,
      }),
    [models, projects, events, clients, contacts, motherAgencies, packages, invoices, transactions, usageRights, today],
  );

  const { lang, tr } = useI18n();
  const runAiInterpreter = async (rawText?: string) => {
    const text = (rawText ?? query).trim();
    if (!text) return;
    setQuery(text);
    setAiSubmittedQuery(text);
    setAiLoading(true);
    setAiResult(null);
    const res = await runGlobalCommandAi(text, dbSummary, today, lang);
    setAiResult(res);
    setAiLoading(false);
  };

  const executeAiAction = (act: CommandAiAction) => {
    switch (act.type) {
      case 'open_models_browser': {
        const ids = (act.modelIds ?? []).filter((id) => modelMap.has(id));
        if (ids.length > 0) {
          onOpenModelsInBrowser(ids, aiSubmittedQuery ? `AI: ${aiSubmittedQuery}` : act.label);
        } else {
          onNavigateView('browser');
        }
        onClose();
        return;
      }
      case 'create_package_from_models': {
        const ids = (act.modelIds ?? []).filter((id) => modelMap.has(id));
        if (ids.length > 0) {
          onCreatePackageFromModels(
            aiSubmittedQuery ? `${tr('Selezione AI', 'AI Selection')} — ${aiSubmittedQuery.slice(0, 42)}` : act.label,
            ids,
          );
        } else {
          onOpenAiPackageBuilder(aiSubmittedQuery || query);
        }
        onClose();
        return;
      }
      case 'open_model': {
        const m = act.modelId ? modelMap.get(act.modelId) : undefined;
        if (m) onOpenModel(m);
        else onNavigateView('browser');
        onClose();
        return;
      }
      case 'open_project': {
        if (act.projectId && projectMap.has(act.projectId)) {
          onOpenProjectInBooking(act.projectId);
        } else {
          onNavigateView('booking');
        }
        onClose();
        return;
      }
      case 'open_booking_date': {
        onOpenEventInBooking(act.eventId ?? '', act.date ?? today);
        onClose();
        return;
      }
      case 'create_option': {
        onCreateOption({
          modelId: act.modelId,
          clientName: act.clientName,
          date: act.date ?? today,
        });
        onClose();
        return;
      }
      case 'confirm_option': {
        if (act.eventId) onConfirmOption(act.eventId);
        else onNavigateView('booking');
        onClose();
        return;
      }
      case 'open_client': {
        onOpenClient(act.clientId, act.clientName, 'clients');
        onClose();
        return;
      }
      case 'open_invoice': {
        if (act.invoiceId && invoiceMap.has(act.invoiceId)) {
          onOpenInvoice(act.invoiceId);
        } else {
          onOpenAccountingTab('invoices');
        }
        onClose();
        return;
      }
      case 'open_package': {
        if (act.packageId && packageMap.has(act.packageId)) {
          onOpenPackage(act.packageId);
        } else {
          onNavigateView('packages');
        }
        onClose();
        return;
      }
      case 'open_accounting_tab': {
        onOpenAccountingTab(act.tab ?? 'billing');
        onClose();
        return;
      }
      case 'open_compliance': {
        onOpenCompliance();
        onClose();
        return;
      }
      case 'open_usage_radar': {
        onOpenUsageRadar();
        onClose();
        return;
      }
      case 'open_client_requests': {
        onOpenClientRequests();
        onClose();
        return;
      }
      case 'open_ai_package_builder': {
        onOpenAiPackageBuilder(act.brief || aiSubmittedQuery || query);
        onClose();
        return;
      }
      case 'navigate': {
        onNavigateView(act.view ?? 'dashboard');
        onClose();
        return;
      }
    }
  };

  const menuEntries = useMemo(
    () => [
      {
        id: 'menu-dashboard',
        title: 'Executive Dashboard',
        subtitle: 'Morning Briefing, KPI e Urgent Action Feed',
        keywords: 'dashboard home briefing kpi overview riepilogo',
        icon: <LayoutDashboard className="w-4 h-4" />,
        action: () => onNavigateView('dashboard'),
      },
      {
        id: 'menu-models',
        title: 'Models Browser',
        subtitle: 'Roster completo, filtri avanzati e AI Visual Lookalike',
        keywords: 'models modelle browser roster lookalike filtri',
        icon: <LayoutGrid className="w-4 h-4" />,
        action: () => onNavigateView('browser'),
      },
      {
        id: 'menu-booking',
        title: 'Booking Calendar',
        subtitle: 'Calendario matrice, progetti, opzioni e conferme',
        keywords: 'booking calendar calendario opzioni progetti matrix',
        icon: <CalendarDays className="w-4 h-4" />,
        action: () => onNavigateView('booking'),
      },
      {
        id: 'menu-packages',
        title: 'Packages & Casting Room',
        subtitle: 'Presentazioni cliente e confronti affiancati',
        keywords: 'packages pacchetti casting room portale presentazione',
        icon: <Package className="w-4 h-4" />,
        action: () => onNavigateView('packages'),
      },
      {
        id: 'menu-ai-pkg',
        title: 'AI Smart Package Builder',
        subtitle: 'Crea una proposta clienti automatica da un brief libero',
        keywords: 'ai smart package builder brief genera pacchetto',
        icon: <Sparkles className="w-4 h-4" />,
        action: () => onOpenAiPackageBuilder(''),
      },
      {
        id: 'menu-contacts',
        title: 'Contacts & Clienti',
        subtitle: 'Brand, referenti casting e Mother Agencies',
        keywords: 'contacts contatti clienti brand rubrica mother agency',
        icon: <Building2 className="w-4 h-4" />,
        action: () => onNavigateView('contacts'),
      },
      {
        id: 'menu-inbox',
        title: 'Client Requests Inbox',
        subtitle: 'Richieste di opzione/booking arrivate dalla Casting Room',
        keywords: 'client requests inbox richieste opzioni casting room',
        icon: <Inbox className="w-4 h-4" />,
        action: () => onOpenClientRequests(),
      },
      {
        id: 'menu-billing',
        title: 'Accounting — Billing',
        subtitle: 'Scomposizione 4 pilastri, spese pass-through e pronti fattura',
        keywords: 'accounting billing contabilità compensi spese net profit',
        icon: <Receipt className="w-4 h-4" />,
        action: () => onOpenAccountingTab('billing'),
      },
      {
        id: 'menu-invoices',
        title: 'Accounting — Invoices',
        subtitle: 'Fatture emesse, bozze, scadenze e solleciti',
        keywords: 'invoices fatture paid unpaid insoluti scadute sollecito',
        icon: <FileText className="w-4 h-4" />,
        action: () => onOpenAccountingTab('invoices'),
      },
      {
        id: 'menu-statements',
        title: 'Accounting — Model Statements',
        subtitle: 'Estratti conto modelle e liquidazione netti',
        keywords: 'statements estratti conto modelle pagamenti sepa bonifici',
        icon: <User className="w-4 h-4" />,
        action: () => onOpenAccountingTab('statements'),
      },
      {
        id: 'menu-reports',
        title: 'Accounting — Reports',
        subtitle: 'Margini reali agenzia per modella, cliente e booker',
        keywords: 'reports report statistiche fatturato margini csv profit',
        icon: <Receipt className="w-4 h-4" />,
        action: () => onOpenAccountingTab('reports'),
      },
      {
        id: 'menu-usage-radar',
        title: 'Usage & Exclusivity Radar',
        subtitle: 'Diritti d’uso, rinnovi, buyout ed esclusive merceologiche',
        keywords: 'usage radar diritti esclusiva exclusivity rinnovi buyout',
        icon: <Radar className="w-4 h-4" />,
        action: () => onOpenUsageRadar(),
      },
      {
        id: 'menu-management',
        title: 'Management',
        subtitle: 'Dipartimenti, commissioni individuali, RBAC e AI Optimizer',
        keywords: 'management gestione dipartimenti ruoli rbac commissioni optimizer',
        icon: <Settings className="w-4 h-4" />,
        action: () => onNavigateView('management'),
      },
      {
        id: 'menu-compliance',
        title: 'Compliance Center',
        subtitle: 'Passaporti, visti, contratti e scadenze documentali',
        keywords: 'compliance documenti passaporto visto scadenze contratti',
        icon: <ShieldCheck className="w-4 h-4" />,
        action: () => onOpenCompliance(),
      },
      {
        id: 'menu-settings',
        title: 'Settings & Brand',
        subtitle: 'Logo agenzia personalizzato, colori e configurazioni',
        keywords: 'settings impostazioni brand logo colori configurazioni',
        icon: <Settings className="w-4 h-4" />,
        action: () => onNavigateView('settings'),
      },
    ],
    [onNavigateView, onOpenAiPackageBuilder, onOpenClientRequests, onOpenAccountingTab, onOpenUsageRadar, onOpenCompliance],
  );

  const items = useMemo<SearchResultItem[]>(() => {
    const raw = query.trim();
    const q = raw.toLowerCase();
    const list: SearchResultItem[] = [];
    const examplePrompts = lang === 'en' ? EXAMPLE_PROMPTS_EN : EXAMPLE_PROMPTS_IT;

    if (!q) {
      for (const prompt of examplePrompts) {
        list.push({
          id: `example-${prompt}`,
          group: tr('Chiedi all’AI (esempi liberi)', 'Ask AI (example prompts)'),
          title: prompt,
          subtitle: tr('Premi Invio o clicca per interrogare tutto il gestionale', 'Press Enter or click to query your workspace'),
          icon: <Sparkles className="w-3.5 h-3.5" />,
          action: () => {
            void runAiInterpreter(prompt);
          },
        });
      }
      for (const m of menuEntries.slice(0, 9)) {
        list.push({
          id: m.id,
          group: tr('Voci di Menu & Funzioni', 'Menu & Quick Actions'),
          title: m.title,
          subtitle: m.subtitle,
          icon: m.icon,
          action: () => {
            m.action();
            onClose();
          },
        });
      }
      return list;
    }

    // Always place the free-text AI trigger at index 0
    list.push({
      id: 'ai-free-query',
      group: tr('Interprete AI Libero', 'AI Natural Language'),
      title: tr(`Chiedi all'AI: «${raw}»`, `Ask AI: "${raw}"`),
      subtitle: tr('Analizza modelle, calendari, fatture, diritti, clienti e esegue azioni dirette (Invio)', 'Queries models, schedules, invoices, rights, clients and triggers actions (Enter)'),
      badge: tr('Invio', 'Enter'),
      badgeTone: 'dark',
      icon: <Sparkles className="w-4 h-4" />,
      accent: true,
      action: () => {
        void runAiInterpreter(raw);
      },
    });

    // 1. MODELLE
    const matchedModels = models
      .filter((m) => {
        const blob = [
          m.name,
          m.firstName,
          m.lastName,
          m.stageName,
          m.division,
          ...(m.departments ?? []),
          m.city,
          m.motherAgency,
          m.motherAgencyDetails?.name,
          m.eyes,
          m.hair,
          m.hairstyle,
          m.booker,
          m.nationality,
          m.ethnicity,
          m.description,
          m.notes,
          ...(m.tags ?? []),
          ...(m.skills ?? []),
          ...(m.languages ?? []),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return blob.includes(q);
      })
      .slice(0, 6);

    for (const m of matchedModels) {
      list.push({
        id: `model-${m.id}`,
        group: 'Modelle',
        title: m.name,
        subtitle: `${formatBoardDepartmentBadge(m)} · ${m.heightCm > 0 ? `${m.heightCm} cm` : '—'} · Occhi ${m.eyes} · Capelli ${m.hair} (${m.hairstyle}) · ${m.city}${m.motherAgency ? ` · MA: ${m.motherAgency}` : ''}`,
        badge: m.status === 'in-town' ? 'In Town' : formatBoardDepartmentBadge(m),
        badgeTone: m.status === 'in-town' ? 'emerald' : 'neutral',
        icon: <User className="w-4 h-4" />,
        action: () => {
          onOpenModel(m);
          onClose();
        },
      });
    }

    // 2. PROGETTI & EVENTI
    const matchedProjects = projects
      .filter((p) => {
        const blob = [p.title, p.client, p.booker, p.category, p.notes]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return blob.includes(q);
      })
      .slice(0, 4);

    for (const p of matchedProjects) {
      list.push({
        id: `proj-${p.id}`,
        group: 'Progetti & Eventi',
        title: p.title,
        subtitle: `Progetto · ${p.client} · Booker: ${p.booker}`,
        badge: p.category,
        badgeTone: 'neutral',
        icon: <CalendarDays className="w-4 h-4" />,
        action: () => {
          onOpenProjectInBooking(p.id);
          onClose();
        },
      });
    }

    const matchedEvents = events
      .filter((e) => {
        const proj = projectMap.get(e.projectId);
        const blob = [e.title, proj?.client, proj?.title, e.location, e.notes, e.startDate, e.type]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return blob.includes(q);
      })
      .slice(0, 4);

    for (const e of matchedEvents) {
      const proj = projectMap.get(e.projectId);
      list.push({
        id: `evt-${e.id}`,
        group: 'Progetti & Eventi',
        title: e.title,
        subtitle: `${e.startDate}${e.endDate !== e.startDate ? ` → ${e.endDate}` : ''} · ${proj?.client ?? 'Progetto'}${e.location ? ` · ${e.location}` : ''}`,
        badge: e.type,
        badgeTone: e.type === 'job' ? 'emerald' : e.type === 'option' ? 'amber' : 'neutral',
        icon: <CalendarDays className="w-4 h-4" />,
        action: () => {
          onOpenEventInBooking(e.id, e.startDate);
          onClose();
        },
      });
    }

    // 3. CLIENTI & CONTATTI (+ Mother Agencies)
    const matchedClients = clients
      .filter((c) => {
        const blob = [c.name, c.legalName, c.clientType, c.email, c.city, c.vatNumber, c.billingAddress, c.notes]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return blob.includes(q);
      })
      .slice(0, 4);

    for (const c of matchedClients) {
      list.push({
        id: `client-${c.id}`,
        group: 'Clienti & Contatti',
        title: c.name,
        subtitle: `${c.clientType}${c.city ? ` · ${c.city}` : ''}${c.email ? ` · ${c.email}` : ''}`,
        badge: 'Brand',
        badgeTone: 'neutral',
        icon: <Building2 className="w-4 h-4" />,
        action: () => {
          onOpenClient(c.id, c.name, 'clients');
          onClose();
        },
      });
    }

    const matchedContacts = contacts
      .filter((ct) => {
        const clientName = ct.clientId ? clientMap.get(ct.clientId)?.name ?? '' : '';
        const blob = [ct.name, ct.role, ct.email, ct.phone, clientName, ct.notes]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return blob.includes(q);
      })
      .slice(0, 4);

    for (const ct of matchedContacts) {
      const clientName = ct.clientId ? clientMap.get(ct.clientId)?.name : undefined;
      list.push({
        id: `contact-${ct.id}`,
        group: 'Clienti & Contatti',
        title: ct.name,
        subtitle: `${ct.role}${clientName ? ` @ ${clientName}` : ''}${ct.email ? ` · ${ct.email}` : ''}`,
        badge: 'Referente',
        badgeTone: 'neutral',
        icon: <UserRound className="w-4 h-4" />,
        action: () => {
          onOpenClient(undefined, ct.name, 'contacts');
          onClose();
        },
      });
    }

    const matchedMas = motherAgencies
      .filter((ma) => {
        const blob = [ma.name, ma.city, ma.country, ma.contactName, ma.email]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return blob.includes(q);
      })
      .slice(0, 3);

    for (const ma of matchedMas) {
      list.push({
        id: `ma-${ma.id}`,
        group: 'Clienti & Contatti',
        title: ma.name,
        subtitle: `Mother Agency · ${ma.city}, ${ma.country}${ma.contactName ? ` · ${ma.contactName}` : ''}`,
        badge: 'MA',
        badgeTone: 'neutral',
        icon: <Landmark className="w-4 h-4" />,
        action: () => {
          onOpenClient(undefined, ma.name, 'mother_agencies');
          onClose();
        },
      });
    }

    // 4. PACKAGES & FATTURE
    const matchedPackages = packages
      .filter((pkg) => {
        const blob = [pkg.title, pkg.client, pkg.booker, pkg.status, pkg.emailSubject]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return blob.includes(q);
      })
      .slice(0, 4);

    for (const pkg of matchedPackages) {
      list.push({
        id: `pkg-${pkg.id}`,
        group: 'Packages & Fatture',
        title: pkg.title,
        subtitle: `Package · ${pkg.client} · ${pkg.items.length} modelle · Booker: ${pkg.booker}`,
        badge: pkg.status,
        badgeTone: pkg.status === 'sent' ? 'emerald' : 'neutral',
        icon: <Package className="w-4 h-4" />,
        action: () => {
          onOpenPackage(pkg.id);
          onClose();
        },
      });
    }

    const matchedInvoices = invoices
      .filter((inv) => {
        const st = invoiceStatusLabel(inv, today, lang).label;
        const statusAliases =
          inv.status === 'paid'
            ? 'paid pagata saldata'
            : isInvoiceOverdue(inv, today)
            ? 'unpaid non pagata insoluto overdue scaduta'
            : inv.status === 'draft'
            ? 'draft bozza'
            : 'unpaid non pagata emessa issued';
        const blob = [inv.invoiceNumber, inv.client, st, statusAliases, inv.notes]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return blob.includes(q);
      })
      .slice(0, 5);

    for (const inv of matchedInvoices) {
      const st = invoiceStatusLabel(inv, today, lang);
      list.push({
        id: `inv-${inv.id}`,
        group: tr('Packages & Fatture', 'Packages & Invoices'),
        title: `${inv.invoiceNumber} — ${inv.client}`,
        subtitle: `${tr('Fattura', 'Invoice')} · ${formatMoney(inv.total, inv.currency)} · ${tr('Scad.', 'Due')} ${inv.dueDate}`,
        badge: st.label,
        badgeTone: st.tone,
        icon: <FileText className="w-4 h-4" />,
        action: () => {
          onOpenInvoice(inv.id);
          onClose();
        },
      });
    }

    // 5. VOCI DI MENU & FUNZIONI
    const matchedMenu = menuEntries.filter((m) =>
      `${m.title} ${m.subtitle} ${m.keywords}`.toLowerCase().includes(q),
    );
    for (const m of matchedMenu) {
      list.push({
        id: m.id,
        group: 'Voci di Menu & Funzioni',
        title: m.title,
        subtitle: m.subtitle,
        icon: m.icon,
        action: () => {
          m.action();
          onClose();
        },
      });
    }

    return list;
  }, [
    query,
    models,
    projects,
    events,
    clients,
    contacts,
    motherAgencies,
    packages,
    invoices,
    today,
    projectMap,
    clientMap,
    menuEntries,
    lang,
    tr,
    onClose,
    onOpenModel,
    onOpenProjectInBooking,
    onOpenEventInBooking,
    onOpenClient,
    onOpenPackage,
    onOpenInvoice,
  ]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  if (!open) return null;

  const grouped: Array<{ group: string; entries: Array<SearchResultItem & { flatIndex: number }> }> = [];
  items.forEach((item, flatIndex) => {
    let g = grouped.find((x) => x.group === item.group);
    if (!g) {
      g = { group: item.group, entries: [] };
      grouped.push(g);
    }
    g.entries.push({ ...item, flatIndex });
  });

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      if (aiResult || aiLoading) {
        setAiResult(null);
        setAiLoading(false);
        setAiSubmittedQuery(null);
      } else {
        onClose();
      }
      return;
    }
    if (aiResult || aiLoading) {
      if (e.key === 'Enter' && query.trim() && query.trim() !== aiSubmittedQuery) {
        e.preventDefault();
        void runAiInterpreter();
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => (items.length ? (i + 1) % items.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => (items.length ? (i - 1 + items.length) % items.length : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (query.trim() && activeIdx === 0) {
        void runAiInterpreter();
        return;
      }
      const chosen = items[activeIdx];
      if (chosen) {
        chosen.action();
      } else if (query.trim()) {
        void runAiInterpreter();
      }
    }
  };

  const hasAiPanel = aiLoading || aiResult !== null;

  return (
    <div
      className="fixed inset-0 z-[90] bg-[#111111]/45 backdrop-blur-[2px] flex items-start justify-center pt-[8vh] sm:pt-[11vh] px-3 sm:px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[680px] rounded-2xl bg-white border border-[#E5E5E5] shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#E5E5E5] shrink-0">
          {aiLoading ? (
            <Loader2 className="w-4 h-4 text-[#111111] animate-spin shrink-0" />
          ) : (
            <Search className="w-4 h-4 text-[#9A9A9A] shrink-0" />
          )}
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (aiResult && e.target.value.trim() !== aiSubmittedQuery) {
                setAiResult(null);
                setAiSubmittedQuery(null);
              }
            }}
            onKeyDown={handleKeyDown}
            placeholder={tr('Cerca ovunque o scrivi qualsiasi domanda AI libera…', 'Search anything or ask AI a question…')}
            className="flex-1 text-[14px] text-[#111111] placeholder:text-[#9A9A9A] bg-transparent outline-none min-w-0"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setAiResult(null);
                setAiLoading(false);
                setAiSubmittedQuery(null);
                inputRef.current?.focus();
              }}
              className="p-1 rounded-md text-[#9A9A9A] hover:text-[#111111] hover:bg-[#F3F3F2]"
              title={tr('Pulisci', 'Clear')}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-2 py-0.5 rounded border border-[#E5E5E5] text-[10px] font-mono text-[#6B6B6B] hover:bg-[#F8F8F7] shrink-0"
          >
            ESC
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto py-2">
          {hasAiPanel ? (
            <div className="px-4 py-3 space-y-4">
              {/* User prompt echo */}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#9A9A9A] flex items-center gap-1.5">
                    <Sparkles className="w-3 h-3 text-[#111111]" />
                    {tr('Risposta AI', 'AI Answer')} · {aiSubmittedQuery}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAiResult(null);
                    setAiLoading(false);
                    setAiSubmittedQuery(null);
                    inputRef.current?.focus();
                  }}
                  className="text-[11px] font-medium text-[#6B6B6B] hover:text-[#111111] shrink-0"
                >
                  {tr('Torna ai risultati', 'Back to results')}
                </button>
              </div>

              {aiLoading ? (
                <div className="rounded-xl border border-[#E5E5E5] bg-[#F8F8F7] p-5 flex items-center gap-3">
                  <Loader2 className="w-5 h-5 animate-spin text-[#111111] shrink-0" />
                  <div>
                    <div className="text-[13px] font-medium text-[#111111]">
                      {tr('Sto analizzando il database dell’agenzia…', 'Analyzing your agency database…')}
                    </div>
                    <div className="text-[11.5px] text-[#6B6B6B]">
                      {tr('Modelle, disponibilità calendario, clienti, fatture e scadenze diritti.', 'Models, calendar availability, clients, invoices, and usage rights.')}
                    </div>
                  </div>
                </div>
              ) : aiResult ? (
                <div className="space-y-3.5">
                  {aiResult.notice && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 flex items-start gap-2 text-[11.5px] text-amber-900">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
                      <span>{aiResult.notice}</span>
                    </div>
                  )}

                  {/* Main concise answer */}
                  <div className="rounded-xl border border-[#E5E5E5] bg-[#F8F8F7] p-4 space-y-2.5">
                    <p className="text-[13.5px] leading-relaxed text-[#111111]">
                      {aiResult.answer}
                    </p>
                    <div className="flex items-center gap-2 text-[10.5px] font-mono text-[#767676]">
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white border border-[#E5E5E5]">
                        {aiResult.source === 'gemini' ? (
                          <>
                            <Sparkles className="w-2.5 h-2.5 text-[#111111]" />
                            {aiResult.modelUsed || 'Gemini'}
                          </>
                        ) : (
                          tr('Interprete locale', 'Local Engine')
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Direct clickable entity chips */}
                  {(aiResult.matchedModelIds.length > 0 ||
                    aiResult.matchedInvoiceIds.length > 0 ||
                    aiResult.matchedClientIds.length > 0 ||
                    aiResult.matchedProjectIds.length > 0 ||
                    aiResult.matchedPackageIds.length > 0) && (
                    <div className="space-y-1.5">
                      <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#9A9A9A]">
                        {tr('Elementi individuati', 'Matched items')}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {aiResult.matchedModelIds.slice(0, 10).map((id) => {
                          const m = modelMap.get(id);
                          if (!m) return null;
                          return (
                            <button
                              key={`chip-m-${id}`}
                              type="button"
                              onClick={() => {
                                onOpenModel(m);
                                onClose();
                              }}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#E5E5E5] bg-white hover:border-[#111111] text-[12px] text-[#111111] transition-colors"
                            >
                              <User className="w-3 h-3 text-[#6B6B6B]" />
                              {m.name}
                            </button>
                          );
                        })}
                        {aiResult.matchedInvoiceIds.slice(0, 6).map((id) => {
                          const inv = invoiceMap.get(id);
                          if (!inv) return null;
                          return (
                            <button
                              key={`chip-i-${id}`}
                              type="button"
                              onClick={() => {
                                onOpenInvoice(inv.id);
                                onClose();
                              }}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#E5E5E5] bg-white hover:border-[#111111] text-[12px] text-[#111111] transition-colors"
                            >
                              <FileText className="w-3 h-3 text-[#6B6B6B]" />
                              {inv.invoiceNumber} · {formatMoney(inv.total, inv.currency)}
                            </button>
                          );
                        })}
                        {aiResult.matchedClientIds.slice(0, 6).map((id) => {
                          const c = clientMap.get(id);
                          if (!c) return null;
                          return (
                            <button
                              key={`chip-c-${id}`}
                              type="button"
                              onClick={() => {
                                onOpenClient(c.id, c.name, 'clients');
                                onClose();
                              }}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#E5E5E5] bg-white hover:border-[#111111] text-[12px] text-[#111111] transition-colors"
                            >
                              <Building2 className="w-3 h-3 text-[#6B6B6B]" />
                              {c.name}
                            </button>
                          );
                        })}
                        {aiResult.matchedProjectIds.slice(0, 5).map((id) => {
                          const p = projectMap.get(id);
                          if (!p) return null;
                          return (
                            <button
                              key={`chip-p-${id}`}
                              type="button"
                              onClick={() => {
                                onOpenProjectInBooking(p.id);
                                onClose();
                              }}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#E5E5E5] bg-white hover:border-[#111111] text-[12px] text-[#111111] transition-colors"
                            >
                              <CalendarDays className="w-3 h-3 text-[#6B6B6B]" />
                              {p.title}
                            </button>
                          );
                        })}
                        {aiResult.matchedPackageIds.slice(0, 5).map((id) => {
                          const pkg = packageMap.get(id);
                          if (!pkg) return null;
                          return (
                            <button
                              key={`chip-pkg-${id}`}
                              type="button"
                              onClick={() => {
                                onOpenPackage(pkg.id);
                                onClose();
                              }}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#E5E5E5] bg-white hover:border-[#111111] text-[12px] text-[#111111] transition-colors"
                            >
                              <Package className="w-3 h-3 text-[#6B6B6B]" />
                              {pkg.title}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Action Buttons */}
                  {aiResult.actions.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#9A9A9A]">
                        {tr('Azioni rapide', 'Quick actions')}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {aiResult.actions.map((act, idx) => (
                          <button
                            key={`${act.type}-${idx}`}
                            type="button"
                            onClick={() => executeAiAction(act)}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[12.5px] font-medium transition-colors ${
                              idx === 0
                                ? 'bg-[#111111] text-white hover:bg-[#2A2A2A]'
                                : 'bg-white text-[#111111] border border-[#E5E5E5] hover:border-[#111111]'
                            }`}
                          >
                            {act.label}
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          ) : (
            grouped.map((g) => (
              <div key={g.group} className="mb-2 last:mb-0">
                <div className="px-4 py-1 text-[10px] font-mono uppercase tracking-[0.12em] text-[#9A9A9A]">
                  {g.group}
                </div>
                {g.entries.map((entry) => {
                  const active = entry.flatIndex === activeIdx;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onMouseEnter={() => setActiveIdx(entry.flatIndex)}
                      onClick={entry.action}
                      className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors ${
                        entry.accent
                          ? active
                            ? 'bg-[#111111] text-white'
                            : 'bg-[#F3F3F2] text-[#111111] hover:bg-[#111111] hover:text-white'
                          : active
                          ? 'bg-[#F8F8F7] text-[#111111]'
                          : 'text-[#111111] hover:bg-[#F8F8F7]'
                      }`}
                    >
                      <span
                        className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${
                          entry.accent
                            ? active
                              ? 'bg-white/15 border-white/25 text-white'
                              : 'bg-[#111111] border-[#111111] text-white'
                            : 'bg-white border-[#E5E5E5] text-[#6B6B6B]'
                        }`}
                      >
                        {entry.icon}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="text-[13px] font-medium whitespace-normal break-words leading-snug">{entry.title}</div>
                        <div
                          className={`text-[11.5px] whitespace-normal break-words leading-snug ${
                            entry.accent && active ? 'text-white/75' : 'text-[#6B6B6B]'
                          }`}
                        >
                          {entry.subtitle}
                        </div>
                      </div>
                      {entry.badge && (
                        <span
                          className={`px-2 py-0.5 rounded border text-[10px] font-mono shrink-0 ${
                            entry.accent && active
                              ? 'bg-white/15 text-white border-white/25'
                              : BADGE_CLASSES[entry.badgeTone ?? 'neutral']
                          }`}
                        >
                          {entry.badge}
                        </span>
                      )}
                      {active && !entry.badge && (
                        <ArrowRight
                          className={`w-3.5 h-3.5 shrink-0 ${
                            entry.accent ? 'text-white' : 'text-[#6B6B6B]'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        {/* Footer legend */}
        <div className="px-4 py-2.5 border-t border-[#E5E5E5] bg-[#F8F8F7] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6B6B6B] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <CornerDownLeft className="w-3 h-3 shrink-0" />
            <span className="whitespace-normal break-words">
              {tr(
                'Digita per cercare ovunque • Premi Invio per eseguire qualsiasi comando AI libero • ESC per chiudere',
                'Type to search anything • Press Enter to run an AI command • ESC to close',
              )}
            </span>
          </div>
          <div className="hidden sm:flex items-center gap-1 text-[10px] font-mono text-[#9A9A9A] shrink-0">
            <Command className="w-3 h-3" />K
          </div>
        </div>
      </div>
    </div>
  );
}

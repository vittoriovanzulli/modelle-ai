import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { ModelDocumentStatus, ModelDocumentType, Status, TraitKey } from './types';
import type { ProjectStatus } from './bookingTypes';
import type { PackageAvailabilityStatus, PackageStatus } from './packageTypes';

export type Language = 'it' | 'en';

export const LANGUAGE_STORAGE_KEY = 'mn_language_v1';
export const USER_LANGUAGES_STORAGE_KEY = 'mn_user_languages_v1';

export function readStoredLanguage(userId?: string): Language {
  try {
    if (userId) {
      const mapRaw = localStorage.getItem(USER_LANGUAGES_STORAGE_KEY);
      if (mapRaw) {
        const parsed = JSON.parse(mapRaw) as Record<string, unknown>;
        const userVal = parsed?.[userId];
        if (userVal === 'it' || userVal === 'en') return userVal;
      }
    }
    const raw = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (raw === 'it' || raw === 'en') return raw;
  } catch {
    // ignore storage errors
  }
  return 'it';
}

export function writeStoredLanguage(lang: Language, userId?: string): void {
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
    if (userId) {
      const mapRaw = localStorage.getItem(USER_LANGUAGES_STORAGE_KEY);
      const parsed = mapRaw ? (JSON.parse(mapRaw) as Record<string, Language>) : {};
      parsed[userId] = lang;
      localStorage.setItem(USER_LANGUAGES_STORAGE_KEY, JSON.stringify(parsed));
    }
  } catch {
    // ignore storage errors
  }
}

export function getLocale(lang: Language): string {
  return lang === 'en' ? 'en-US' : 'it-IT';
}

// ---------------------------------------------------------------------------
// Centralized Bilingual Translations Dictionary (IT / EN)
// ---------------------------------------------------------------------------

export const translations = {
  it: {
    common: {
      save: 'Salva',
      cancel: 'Annulla',
      close: 'Chiudi',
      delete: 'Elimina',
      edit: 'Modifica',
      add: 'Aggiungi',
      create: 'Crea',
      search: 'Cerca',
      reset: 'Azzera',
      confirm: 'Conferma',
      copied: 'Copiato!',
      copyLink: 'Copia Link',
      copyText: 'Copia testo',
      send: 'Invia',
      yes: 'Sì',
      no: 'No',
      any: 'Ind.',
      all: 'Tutti',
      none: 'Nessuno',
      back: 'Indietro',
      next: 'Avanti',
      loading: 'Caricamento…',
      optional: 'Opzionale',
      required: 'Obbligatorio',
      status: 'Stato',
      notes: 'Note',
      date: 'Data',
      dates: 'Date',
      from: 'Dal',
      to: 'Al',
      client: 'Cliente',
      booker: 'Booker',
      agency: 'Agenzia',
      profiles: 'profili',
      profile: 'profilo',
      talent: 'talento',
      talents: 'talenti',
      model: 'Modella',
      models: 'Modelle',
      results: 'Risultati',
      showResults: 'Mostra {count} Risultati',
      language: 'Lingua',
      logout: 'Esci (Logout)',
      myProfile: 'Il Mio Profilo & Sicurezza',
      active: 'Attivo',
      suspended: 'Sospeso',
      pending: 'In attesa',
      expired: 'Scaduto',
      expiring: 'In scadenza',
      valid: 'Valido',
      missing: 'Mancante',
      actions: 'Azioni',
      open: 'Apri',
      preview: 'Anteprima',
      download: 'Scarica',
      export: 'Esporta',
      filter: 'Filtra',
      filters: 'Filtri',
    },
    nav: {
      dashboard: 'Dashboard',
      modelsBrowser: 'Models Browser',
      contactsCrm: 'Contacts CRM',
      smartPackages: 'Smart Packages',
      bookingCalendar: 'Booking & Calendar',
      projects: 'Progetti',
      settingsBackup: 'Settings & Backup',
      settingsBrand: 'Settings & Brand',
      billingToBill: 'Billing & To Bill',
      invoicesCollections: 'Invoices & Incassi',
      modelStatements: 'Model Statements',
      financialReports: 'Financial Reports',
      rosterGovernance: 'Roster Governance',
      websiteCms: 'Website CMS',
      configurations: 'Configurations',
      usersRbac: 'Users & RBAC',
      accountingMode: 'Accounting Mode',
      managementMode: 'Management Mode',
      bookingMode: 'Booking',
      accounting: 'Accounting',
      management: 'Management',
      tools: 'Tools',
      inbox: 'Inbox',
      aiCommand: 'AI Command',
      aiCopilot: 'AI Co-Pilot',
      aiCopilotHint: "Incolla un messaggio WhatsApp e lascia che l'AI filtri le modelle.",
      collapse: 'Comprimi',
      copyDemoCasting: 'Copia link demo casting',
      linkCopied: 'Link copiato',
      home: 'Home',
      more: 'Altro',
      appContext: 'Contesto Applicazione',
      bookingNav: 'Navigazione Booking',
      quickTools: 'Strumenti Rapidi',
      simulateRole: 'Simula Ruolo (Admin)',
      switchUserAdmin: 'Passa a un altro utente (Modalità Test Admin)',
      testView: 'Vista test:',
      exitTest: 'Esci',
      manageTeamRoles: 'Gestisci Team, Ruoli & Permessi',
      agencyBrandSettings: 'Agency Brand Settings',
      websiteManagementCms: 'Website Management (CMS)',
      netwalkConfigurations: 'Netwalk Configurations',
      complianceSentinel: 'AI Compliance Sentinel',
      searchPlaceholder: 'Cerca nome, tag, agenzia, occhio, città…',
      notifications: 'Notifiche',
    },
    auth: {
      workspaceSubtitle: 'Private Agency Workspace',
      heroTitle: 'Direzione talenti, booking e amministrazione riservata alle agenzie partner.',
      heroDesc: 'Accesso esclusivo su abbonamento e su invito per garantire riservatezza su roster, contratti, smart packages e team RBAC.',
      welcomeTitle: 'Bentornato in agenzia',
      welcomeSub: 'Accedi con le tue credenziali aziendali o seleziona un profilo demo.',
      activateTitle: 'Attiva il tuo account',
      activateAgencyTitle: 'Attiva {agency}',
      activateAgencySub: "Completa la configurazione del workspace come Admin dell'agenzia partner.",
      activateInviteSub: 'Inserisci il codice invito ricevuto (AGENZIA o STAFF) per attivare il tuo accesso.',
      tabSignIn: 'Accedi',
      tabInvite: 'Attiva con Invito',
      emailLabel: 'Email aziendale',
      emailPlaceholder: 'nome@agenzia.it',
      passwordLabel: 'Password',
      passwordPlaceholder: 'Inserisci la tua password',
      showPassword: 'Mostra password',
      hidePassword: 'Nascondi password',
      rememberMe: 'Ricordami',
      forgotPassword: 'Password dimenticata?',
      signInButton: 'Accedi al gestionale',
      verifying: 'Verifica in corso…',
      commercialNotice: 'Piattaforma riservata alle agenzie partner. Per richiedere una demo o attivare un abbonamento, contatta il team commerciale.',
      recoveryTitle: 'Recupero accesso',
      recoveryDesc: "Inserisci la tua email aziendale. Per sicurezza l'amministratore potrà inviarti un nuovo codice invito dalla sezione Team.",
      recoverySent: 'Richiesta annotata. Se possiedi un codice invito o reset, inseriscilo in “Attiva con Invito”.',
      backToLogin: 'Torna al Login',
      sendRequest: 'Invia richiesta',
      demoAccess: 'Accesso Rapido Demo (1-Click)',
      teamProfiles: 'Profili del team',
      inviteCodeLabel: 'Codice Invito',
      inviteCodePlaceholder: 'es. AGENCY-9482 oppure STAFF-7K2P',
      planLabel: 'Piano {plan} · Scadenza {date}',
      assignedRole: 'Ruolo assegnato: {role}',
      adminFirstName: 'Nome Admin',
      adminLastName: 'Cognome Admin',
      firstName: 'Nome',
      lastName: 'Cognome',
      vatNumber: 'Partita IVA',
      country: 'Paese',
      currency: 'Valuta',
      emptyDb: 'Database vuoto',
      emptyDbSub: 'Dati reali da zero',
      demoDb: 'Carica dati demo',
      demoDbSub: 'Esplora subito i moduli',
      ownerEmailLabel: 'Email titolare (Admin)',
      yourEmailLabel: 'La tua email aziendale',
      newPassword: 'Nuova Password',
      minChars: 'Min. 6 caratteri',
      confirmPassword: 'Conferma Password',
      repeatPassword: 'Ripeti password',
      activating: 'Attivazione in corso…',
      createWorkspaceBtn: 'Crea Workspace & Entra come Admin',
      activateAccountBtn: 'Attiva Account & Accedi',
      suspendedTitle: 'Abbonamento agenzia sospeso',
      suspendedDesc: "L'accesso al workspace è temporaneamente bloccato. Contatta il team commerciale per rinnovare o riattivare il piano.",
      ownerConsole: 'Platform Owner Console',
      errSuspended: 'Abbonamento sospeso per questa agenzia. Contatta il supporto commerciale per il rinnovo.',
      errEmptyLogin: 'Inserisci email aziendale e password.',
      errNotFound: 'Nessun account trovato con questa email.',
      errUserSuspended: "Questo account è temporaneamente sospeso. Contatta l'Admin dell'agenzia.",
      errInvitePending: 'Account in attesa di attivazione. Inserisci il tuo codice invito nella scheda “Attiva Invito”.',
      errNoPassword: 'Questo profilo demo non ha ancora una password personale. Usa “Accesso Rapido Demo (1-Click)” qui sotto e impostane una dal menu Profilo.',
      errWrongPassword: 'Password non corretta. Riprova o usa “Password dimenticata?”.',
      errInvalidCode: 'Codice invito non valido o scaduto. Verifica il link ricevuto dall’Admin o dal team commerciale.',
      errAlreadyUsed: 'Questo codice di attivazione agenzia è già stato utilizzato. Accedi con email e password.',
      errAdminName: 'Inserisci nome e cognome del titolare (Admin).',
      errEmailMismatch: "L'email inserita non corrisponde a quella associata a questo invito.",
      errShortPassword: 'Scegli una password personale di almeno 6 caratteri.',
      errPwMismatch: 'Le password non coincidono.',
      toastForgot: "Richiesta registrata: l'Admin può generare un nuovo codice invito dal pannello Team.",
    },
    dashboard: {
      morningBriefing: 'AI Morning Briefing',
      aiCommandBar: 'AI Command Bar (⌘K)',
      urgentActionFeed: 'Urgent Action Feed',
      quickActions: 'Azioni Rapide',
      noUrgentActions: 'Nessuna urgenza attiva al momento.',
      openBooking: 'Apri Booking',
      openAccounting: 'Apri Accounting',
      openPackages: 'Apri Packages',
      openRoster: 'Apri Roster',
      todaysJobs: 'Job di Oggi',
      activeOptions: 'Opzioni Attive',
      pendingInvoices: 'Fatture in Sospeso',
      expiringRights: 'Diritti in Scadenza',
      inTownModels: 'Modelle In Town',
      complianceAlerts: 'Alert Compliance',
      clientRequests: 'Richieste Clienti',
      openCalendar: 'Vai al Calendario',
      usageRadar: 'Usage Radar',
      proposeRenewal: 'Proponi Rinnovo',
    },
    browser: {
      filtersTab: 'FILTERS',
      savedSearchesTab: 'SAVED SEARCHES',
      mineOnly: 'Mine Only',
      inTownOnly: 'In Town Only',
      boardAndDepts: 'Board & Departments',
      board: 'Board',
      department: 'Department',
      tags: 'Tag',
      searchTags: 'Cerca tag (es. Runway)…',
      noTags: 'Nessun tag corrispondente.',
      measurementRange: 'Range Misure',
      height: 'Altezza',
      bust: 'Busto',
      waist: 'Vita',
      hips: 'Fianchi',
      dressSize: 'Taglia',
      cup: 'Coppa',
      shoes: 'Scarpe',
      weight: 'Peso',
      hairColor: 'Colore Capelli',
      hairstyle: 'Hairstyle',
      eyeColor: 'Colore Occhi',
      ethnicity: 'Ethnicity / Etnia',
      details: 'Dettagli',
      smartLists: 'Smart Lists',
      savedSearches: 'Ricerche salvate',
      savedSearchesEmpty: 'Imposta dei filtri e premi “Save Search” per riutilizzarli con un clic.',
      saveSearch: 'Save Search',
      saveSearchPlaceholder: 'Es. "178 Occhi Verdi"',
      manualSets: 'Sets manuali',
      addNewSet: 'Add New Set',
      newSetTitle: 'Nuovo Set manuale',
      newSetPlaceholder: 'Es. "Casting Vogue FW26"',
      createSet: 'Crea Set',
      hidePanel: 'Nascondi pannello',
      smartToday: 'Models Working Today',
      smartTodayDesc: 'Job confermati o in town oggi',
      smartInTown: 'In Town',
      smartInTownDesc: 'Fisicamente in città',
      smartMine: 'My Models',
      smartMineDesc: 'Roster di {name}',
      inTownBadge: 'In Town',
      grid: 'Griglia',
      list: 'Lista',
      sortBy: 'Ordina per',
      newModel: 'Nuova Modella',
      selected: 'selezionate',
      createPackage: 'Crea Package',
      lookalike: 'Lookalike AI',
    },
    modelDetail: {
      overview: 'Overview',
      details: 'Dettagli & Misure',
      media: 'Media & Book',
      docs: 'Documenti & Compliance',
      finance: 'Finance',
      rights: 'Diritti & Esclusive',
      onboardingChecklist: 'Checklist Onboarding',
      documentsCompliance: 'Documenti & Compliance',
      addDocument: 'Aggiungi Documento',
      passport: 'Passaporto',
      idCard: "Carta d'Identità",
      visa: 'Visto',
      medical: 'Certificato Medico',
      contract: 'Contratto',
      editProfile: 'Modifica Scheda',
      motherAgency: 'Mother Agency',
      representations: 'Rappresentanze Estere',
      inTownAddress: 'Indirizzo in In Town',
      taxBank: 'Dati Fiscali & IBAN',
      expiryDate: 'Scadenza',
      issueDate: 'Rilascio',
      issuingCountry: 'Paese Rilascio',
      documentNumber: 'Numero Documento',
      noDocuments: 'Nessun documento registrato.',
      quickOption: 'Nuova Opzione',
      shareCompCard: 'Condividi Comp Card',
      measurements: 'Misure',
      traits: 'Tratti Distintivi',
      languages: 'Lingue',
      skills: 'Skill',
    },
    booking: {
      calendar: 'Calendario',
      projects: 'Progetti',
      newProject: 'Nuovo Progetto',
      options: 'Opzioni',
      confirmed: 'Confermati',
      completed: 'Conclusi',
      canceled: 'Cancellati',
      directJob: 'Direct Job',
      firstOption: '1ª Opzione',
      secondOption: '2ª Opzione',
      confirmedJob: 'Job Confermato',
      casting: 'Casting',
      fitting: 'Fitting',
      travel: 'Travel',
      accommodation: 'Accommodation',
      availabilityMatrix: 'Models Availability Matrix',
      noProjectsInTab: 'Nessun progetto in "{status}"',
      conflicts: 'Conflitti',
      addModels: 'Aggiungi Modelle',
      createPackageFromProject: 'Crea Package da Progetto',
    },
    packages: {
      drafts: 'Bozze',
      sent: 'Inviati',
      archived: 'Archiviati',
      allPackages: 'Tutti i Package',
      newPackage: 'Nuovo Package',
      saveAndGenerateLink: 'Salva & Genera Link',
      sendPackage: 'Invia Package',
      sendModalTitle: 'Invio & Condivisione Package',
      sentAt: 'Inviato {date}',
      uniqueLink: 'Link Univoco del Package',
      recipients: 'Destinatario',
      showDirectory: 'Scegli da rubrica CRM',
      hideDirectory: 'Nascondi rubrica CRM',
      recipientNamePlaceholder: 'Nome destinatario',
      recipientEmailPlaceholder: 'email@cliente.com',
      searchContactsPlaceholder: 'Cerca contatti o clienti nel CRM…',
      noContactsFound: 'Nessun contatto trovato.',
      subjectAndBody: 'Oggetto & Messaggio di Accompagnamento',
      generateEmailBtn: 'Genera Email di Invio',
      emailSubjectPlaceholder: 'Oggetto email',
      sendWhatsApp: 'Invia su WhatsApp',
      sendEmail: 'Invia via Email',
      statusUpdatedEmail: 'Stato aggiornato a Inviato via Email.',
      statusUpdatedWhatsApp: 'Stato aggiornato a Inviato su WhatsApp.',
      refShootDates: 'Date Lavoro / Shooting di Riferimento',
      showAvailabilityToClient: 'Mostra disponibilità al cliente',
      availabilityHidden: 'Disponibilità nascosta',
      availabilityVisible: 'Disponibilità visibile',
      toastLinkCopied: 'Link del package copiato negli appunti',
      toastEmailGenerated: 'Email di presentazione pulita generata',
      toastSentEmail: 'Package "{title}" segnato come Inviato via Email',
      toastSentWhatsApp: 'Package "{title}" segnato come Inviato su WhatsApp',
      sourceProject: 'Progetto',
      sourceContact: 'Referente',
      sourceClientCrm: 'CRM Cliente',
      sourceClient: 'Cliente',
      clientPortal: {
        availabilityFor: 'Disponibilità per {dates}',
        availabilityLabel: 'Disponibilità ({dates})',
        available: 'Disponibile',
        optioned: 'Opzionata',
        booked: 'Non Disponibile',
        shortlist: 'Shortlist',
        requestOption: 'Richiedi Opzione',
        maybe: 'Da valutare',
        reject: 'Scarta',
        portfolio: 'Portfolio',
        digitals: 'Digitals',
        video: 'Video',
        compare: 'Confronta',
        downloadPdf: 'Scarica PDF',
        measurements: 'Misure',
        height: 'Altezza',
        bust: 'Busto',
        waist: 'Vita',
        hips: 'Fianchi',
        shoes: 'Scarpe',
        hair: 'Capelli',
        hairstyle: 'Hairstyle',
        eyes: 'Occhi',
        size: 'Taglia',
        ethnicity: 'Etnia',
        submitRequest: 'Invia Richiesta all’Agenzia',
        selectedTalents: 'Talenti selezionati',
        noteForAgency: 'Note per il booker',
        requestSent: 'Richiesta inviata con successo!',
        dayByDay: 'Disponibilità giornaliera',
        privacySafeNote: 'Stati sincronizzati in tempo reale dal calendario agenzia (privacy altri clienti tutelata).',
        allSections: 'Tutti',
        noTalents: 'Nessun talento in questa sezione.',
        agencyPresented: 'Presentazione Talenti',
        requestBookingTitle: 'Richiedi Opzione / Booking',
        clientNameLabel: 'Nome e Azienda',
        clientEmailLabel: 'Email di contatto',
        shootDatesLabel: 'Date desiderate',
        confirmRequest: 'Conferma Richiesta',
        favorite: 'Preferita',
        pass: 'No',
        resetChoice: 'Rimuovi scelta',
      },
    },
    accounting: {
      title: 'Accounting & Finance',
      billing: 'Billing & To Bill',
      invoices: 'Invoices & Incassi',
      statements: 'Model Statements',
      reports: 'Financial Reports',
      clientBilled: 'Fatturato Cliente',
      modelNetPayout: 'Netto Modella',
      passThroughExpenses: 'Spese Accessorie',
      agencyNetMargin: 'Guadagno Agenzia',
      totalDue: 'Totale Dovuto',
      overdue: 'Scaduto',
      paid: 'Pagato',
      unpaid: 'Non Pagato',
      draft: 'Bozza',
      issued: 'Emessa',
      createInvoice: 'Nuova Fattura',
      addTransaction: 'Nuova Voce',
      exportCsv: 'Esporta CSV',
      feesAndExpenses: 'Fees & Expenses',
      commission: 'Commissione',
      vat: 'IVA',
      currency: 'Valuta',
      dueDate: 'Scadenza',
      issueDate: 'Data Emissione',
      invoiceNumber: 'Numero Fattura',
    },
    contacts: {
      title: 'Contacts & CRM',
      clients: 'Clienti / Brand',
      contacts: 'Referenti',
      newClient: 'Nuovo Cliente',
      newContact: 'Nuovo Referente',
      category: 'Categoria',
      city: 'Città',
      email: 'Email',
      phone: 'Telefono',
      vatNumber: 'P.IVA',
      packagesSent: 'Packages Inviati',
      activeProjects: 'Progetti Attivi',
      searchPlaceholder: 'Cerca clienti, referenti o email…',
      noResults: 'Nessun contatto trovato.',
    },
    management: {
      title: 'Management & Governance',
      roster: 'Roster Governance',
      website: 'Website CMS',
      config: 'Configurations',
      rbac: 'Team, Ruoli & Permessi',
      addMember: '+ Aggiungi Membro Team',
      roles: 'Ruoli',
      permissionsMatrix: 'Matrice Permessi',
      activeUser: 'Utente Attivo',
      settingsTitle: 'Settings, Brand & Backup',
      agencyName: 'Nome Agenzia',
      city: 'Città',
      accentColor: 'Colore Accento',
      logoText: 'Testo Logo',
      backupExport: 'Esporta Backup JSON',
      backupImport: 'Importa Backup JSON',
    },
    ai: {
      commandPlaceholder: 'Chiedi in italiano o inglese (es. "Modelle libere domani" o "Fatturato Prada")…',
      commandHint: 'Premi Invio per interrogare il database live o usa un comando rapido.',
      sourceGemini: 'Gemini Live AI',
      sourceLocal: 'Motore Locale',
      renewalTitle: 'Proponi Rinnovo',
      renewalSubtitle: 'AI Renewal & Upsell Email Generator',
      currentExpiry: 'Scadenza attuale:',
      monthsPlus: '+{n} mesi',
      emailSubject: 'Oggetto Email',
      emailBodyEditable: 'Testo Proposta (modificabile)',
      whatsappPreview: 'Anteprima WhatsApp rapida',
      sendRenewalEmail: 'Invia Email Rinnovo',
      sendWhatsApp: 'Invia WhatsApp',
      usageRadar: 'Usage Radar',
      copilotTitle: 'AI Co-Pilot',
      copilotDesc: 'Incolla un messaggio WhatsApp o brief di casting per generare i filtri automatici.',
    },
  },
  en: {
    common: {
      save: 'Save',
      cancel: 'Cancel',
      close: 'Close',
      delete: 'Delete',
      edit: 'Edit',
      add: 'Add',
      create: 'Create',
      search: 'Search',
      reset: 'Reset',
      confirm: 'Confirm',
      copied: 'Copied!',
      copyLink: 'Copy Link',
      copyText: 'Copy Text',
      send: 'Send',
      yes: 'Yes',
      no: 'No',
      any: 'Any',
      all: 'All',
      none: 'None',
      back: 'Back',
      next: 'Next',
      loading: 'Loading…',
      optional: 'Optional',
      required: 'Required',
      status: 'Status',
      notes: 'Notes',
      date: 'Date',
      dates: 'Dates',
      from: 'From',
      to: 'To',
      client: 'Client',
      booker: 'Booker',
      agency: 'Agency',
      profiles: 'profiles',
      profile: 'profile',
      talent: 'talent',
      talents: 'talents',
      model: 'Model',
      models: 'Models',
      results: 'Results',
      showResults: 'Show {count} Results',
      language: 'Language',
      logout: 'Log Out',
      myProfile: 'My Profile & Security',
      active: 'Active',
      suspended: 'Suspended',
      pending: 'Pending',
      expired: 'Expired',
      expiring: 'Expiring soon',
      valid: 'Valid',
      missing: 'Missing',
      actions: 'Actions',
      open: 'Open',
      preview: 'Preview',
      download: 'Download',
      export: 'Export',
      filter: 'Filter',
      filters: 'Filters',
    },
    nav: {
      dashboard: 'Dashboard',
      modelsBrowser: 'Models Browser',
      contactsCrm: 'Contacts CRM',
      smartPackages: 'Smart Packages',
      bookingCalendar: 'Booking & Calendar',
      projects: 'Projects',
      settingsBackup: 'Settings & Backup',
      settingsBrand: 'Settings & Brand',
      billingToBill: 'Billing & To Bill',
      invoicesCollections: 'Invoices & Payments',
      modelStatements: 'Model Statements',
      financialReports: 'Financial Reports',
      rosterGovernance: 'Roster Governance',
      websiteCms: 'Website CMS',
      configurations: 'Configurations',
      usersRbac: 'Users & RBAC',
      accountingMode: 'Accounting Mode',
      managementMode: 'Management Mode',
      bookingMode: 'Booking',
      accounting: 'Accounting',
      management: 'Management',
      tools: 'Tools',
      inbox: 'Inbox',
      aiCommand: 'AI Command',
      aiCopilot: 'AI Co-Pilot',
      aiCopilotHint: 'Paste a WhatsApp message and let AI filter the models.',
      collapse: 'Collapse',
      copyDemoCasting: 'Copy demo casting link',
      linkCopied: 'Link copied',
      home: 'Home',
      more: 'More',
      appContext: 'Workspace Mode',
      bookingNav: 'Booking Navigation',
      quickTools: 'Quick Tools',
      simulateRole: 'Simulate Role (Admin)',
      switchUserAdmin: 'Switch user (Admin Test Mode)',
      testView: 'Test view:',
      exitTest: 'Exit',
      manageTeamRoles: 'Manage Team, Roles & Permissions',
      agencyBrandSettings: 'Agency Brand Settings',
      websiteManagementCms: 'Website Management (CMS)',
      netwalkConfigurations: 'Netwalk Configurations',
      complianceSentinel: 'AI Compliance Sentinel',
      searchPlaceholder: 'Search name, tag, agency, eyes, city…',
      notifications: 'Notifications',
    },
    auth: {
      workspaceSubtitle: 'Private Agency Workspace',
      heroTitle: 'Talent direction, booking, and administration reserved for partner agencies.',
      heroDesc: 'Exclusive subscription and invite-only access safeguarding roster data, contracts, smart packages, and RBAC teams.',
      welcomeTitle: 'Welcome back to the agency',
      welcomeSub: 'Sign in with your agency credentials or choose a demo profile.',
      activateTitle: 'Activate your account',
      activateAgencyTitle: 'Activate {agency}',
      activateAgencySub: 'Complete the workspace setup as the partner agency Admin.',
      activateInviteSub: 'Enter your invite code (AGENCY or STAFF) to activate your access.',
      tabSignIn: 'Sign In',
      tabInvite: 'Activate Invite',
      emailLabel: 'Work email',
      emailPlaceholder: 'name@agency.com',
      passwordLabel: 'Password',
      passwordPlaceholder: 'Enter your password',
      showPassword: 'Show password',
      hidePassword: 'Hide password',
      rememberMe: 'Remember me',
      forgotPassword: 'Forgot password?',
      signInButton: 'Sign in to workspace',
      verifying: 'Verifying…',
      commercialNotice: 'Platform reserved for partner agencies. To request a demo or activate a subscription, contact our commercial team.',
      recoveryTitle: 'Access recovery',
      recoveryDesc: 'Enter your work email. For security, your administrator can issue a new invite code from the Team panel.',
      recoverySent: 'Request noted. If you have an invite or reset code, enter it under “Activate Invite”.',
      backToLogin: 'Back to Sign In',
      sendRequest: 'Send request',
      demoAccess: 'Quick Demo Access (1-Click)',
      teamProfiles: 'Team profiles',
      inviteCodeLabel: 'Invite Code',
      inviteCodePlaceholder: 'e.g. AGENCY-9482 or STAFF-7K2P',
      planLabel: '{plan} Plan · Expires {date}',
      assignedRole: 'Assigned role: {role}',
      adminFirstName: 'Admin First Name',
      adminLastName: 'Admin Last Name',
      firstName: 'First Name',
      lastName: 'Last Name',
      vatNumber: 'VAT Number',
      country: 'Country',
      currency: 'Currency',
      emptyDb: 'Empty database',
      emptyDbSub: 'Real data from scratch',
      demoDb: 'Load demo data',
      demoDbSub: 'Explore modules immediately',
      ownerEmailLabel: 'Owner email (Admin)',
      yourEmailLabel: 'Your work email',
      newPassword: 'New Password',
      minChars: 'Min. 6 characters',
      confirmPassword: 'Confirm Password',
      repeatPassword: 'Repeat password',
      activating: 'Activating…',
      createWorkspaceBtn: 'Create Workspace & Enter as Admin',
      activateAccountBtn: 'Activate Account & Sign In',
      suspendedTitle: 'Agency subscription suspended',
      suspendedDesc: 'Workspace access is temporarily locked. Contact the commercial team to renew or reactivate your plan.',
      ownerConsole: 'Platform Owner Console',
      errSuspended: 'Subscription suspended for this agency. Contact commercial support to renew.',
      errEmptyLogin: 'Please enter your work email and password.',
      errNotFound: 'No account found with this email.',
      errUserSuspended: 'This account is temporarily suspended. Please contact your agency Admin.',
      errInvitePending: 'Account pending activation. Enter your invite code in the “Activate Invite” tab.',
      errNoPassword: 'This demo profile has no personal password yet. Use “Quick Demo Access (1-Click)” below and set one from your Profile menu.',
      errWrongPassword: 'Incorrect password. Try again or use “Forgot password?”.',
      errInvalidCode: 'Invalid or expired invite code. Check the link sent by your Admin or commercial team.',
      errAlreadyUsed: 'This agency activation code has already been used. Please sign in with email and password.',
      errAdminName: 'Please enter the owner (Admin) first and last name.',
      errEmailMismatch: 'The email entered does not match the email linked to this invite.',
      errShortPassword: 'Choose a password of at least 6 characters.',
      errPwMismatch: 'Passwords do not match.',
      toastForgot: 'Request logged: your Admin can generate a new invite code from the Team panel.',
    },
    dashboard: {
      morningBriefing: 'AI Morning Briefing',
      aiCommandBar: 'AI Command Bar (⌘K)',
      urgentActionFeed: 'Urgent Action Feed',
      quickActions: 'Quick Actions',
      noUrgentActions: 'No urgent actions right now.',
      openBooking: 'Open Booking',
      openAccounting: 'Open Accounting',
      openPackages: 'Open Packages',
      openRoster: 'Open Roster',
      todaysJobs: "Today's Jobs",
      activeOptions: 'Active Options',
      pendingInvoices: 'Pending Invoices',
      expiringRights: 'Expiring Rights',
      inTownModels: 'In Town Models',
      complianceAlerts: 'Compliance Alerts',
      clientRequests: 'Client Requests',
      openCalendar: 'Open Calendar',
      usageRadar: 'Usage Radar',
      proposeRenewal: 'Propose Renewal',
    },
    browser: {
      filtersTab: 'FILTERS',
      savedSearchesTab: 'SAVED SEARCHES',
      mineOnly: 'Mine Only',
      inTownOnly: 'In Town Only',
      boardAndDepts: 'Board & Departments',
      board: 'Board',
      department: 'Department',
      tags: 'Tags',
      searchTags: 'Search tags (e.g. Runway)…',
      noTags: 'No matching tags.',
      measurementRange: 'Measurements',
      height: 'Height',
      bust: 'Bust',
      waist: 'Waist',
      hips: 'Hips',
      dressSize: 'Size',
      cup: 'Cup',
      shoes: 'Shoes',
      weight: 'Weight',
      hairColor: 'Hair Color',
      hairstyle: 'Hairstyle',
      eyeColor: 'Eye Color',
      ethnicity: 'Ethnicity',
      details: 'Details',
      smartLists: 'Smart Lists',
      savedSearches: 'Saved searches',
      savedSearchesEmpty: 'Apply filters and press “Save Search” to reuse them in one click.',
      saveSearch: 'Save Search',
      saveSearchPlaceholder: 'e.g. "178 Green Eyes"',
      manualSets: 'Manual sets',
      addNewSet: 'Add New Set',
      newSetTitle: 'New manual set',
      newSetPlaceholder: 'e.g. "Vogue FW26 Casting"',
      createSet: 'Create Set',
      hidePanel: 'Hide panel',
      smartToday: 'Models Working Today',
      smartTodayDesc: 'Confirmed jobs or in town today',
      smartInTown: 'In Town',
      smartInTownDesc: 'Physically in town',
      smartMine: 'My Models',
      smartMineDesc: "{name}'s roster",
      inTownBadge: 'In Town',
      grid: 'Grid',
      list: 'List',
      sortBy: 'Sort by',
      newModel: 'New Model',
      selected: 'selected',
      createPackage: 'Create Package',
      lookalike: 'AI Lookalike',
    },
    modelDetail: {
      overview: 'Overview',
      details: 'Details & Measurements',
      media: 'Media & Book',
      docs: 'Documents & Compliance',
      finance: 'Finance',
      rights: 'Usage Rights & Exclusivity',
      onboardingChecklist: 'Onboarding Checklist',
      documentsCompliance: 'Documents & Compliance',
      addDocument: 'Add Document',
      passport: 'Passport',
      idCard: 'ID Card',
      visa: 'Visa',
      medical: 'Medical Certificate',
      contract: 'Contract',
      editProfile: 'Edit Profile',
      motherAgency: 'Mother Agency',
      representations: 'International Placements',
      inTownAddress: 'In Town Address',
      taxBank: 'Tax & Bank Details',
      expiryDate: 'Expiry Date',
      issueDate: 'Issue Date',
      issuingCountry: 'Issuing Country',
      documentNumber: 'Document Number',
      noDocuments: 'No documents recorded.',
      quickOption: 'New Option',
      shareCompCard: 'Share Comp Card',
      measurements: 'Measurements',
      traits: 'Distinctive Traits',
      languages: 'Languages',
      skills: 'Skills',
    },
    booking: {
      calendar: 'Calendar',
      projects: 'Projects',
      newProject: 'New Project',
      options: 'Options',
      confirmed: 'Confirmed',
      completed: 'Completed',
      canceled: 'Canceled',
      directJob: 'Direct Job',
      firstOption: '1st Option',
      secondOption: '2nd Option',
      confirmedJob: 'Confirmed Job',
      casting: 'Casting',
      fitting: 'Fitting',
      travel: 'Travel',
      accommodation: 'Accommodation',
      availabilityMatrix: 'Models Availability Matrix',
      noProjectsInTab: 'No projects in "{status}"',
      conflicts: 'Conflicts',
      addModels: 'Add Models',
      createPackageFromProject: 'Create Package from Project',
    },
    packages: {
      drafts: 'Drafts',
      sent: 'Sent',
      archived: 'Archived',
      allPackages: 'All Packages',
      newPackage: 'New Package',
      saveAndGenerateLink: 'Save & Generate Link',
      sendPackage: 'Send Package',
      sendModalTitle: 'Send & Share Package',
      sentAt: 'Sent {date}',
      uniqueLink: 'Unique Package Link',
      recipients: 'Recipient',
      showDirectory: 'Pick from CRM directory',
      hideDirectory: 'Hide CRM directory',
      recipientNamePlaceholder: 'Recipient name',
      recipientEmailPlaceholder: 'email@client.com',
      searchContactsPlaceholder: 'Search contacts or clients in CRM…',
      noContactsFound: 'No contacts found.',
      subjectAndBody: 'Email Subject & Cover Message',
      generateEmailBtn: 'Generate Cover Email',
      emailSubjectPlaceholder: 'Email subject',
      sendWhatsApp: 'Send via WhatsApp',
      sendEmail: 'Send via Email',
      statusUpdatedEmail: 'Status updated to Sent via Email.',
      statusUpdatedWhatsApp: 'Status updated to Sent via WhatsApp.',
      refShootDates: 'Reference Shoot / Work Dates',
      showAvailabilityToClient: 'Show availability to client',
      availabilityHidden: 'Availability hidden',
      availabilityVisible: 'Availability visible',
      toastLinkCopied: 'Package link copied to clipboard',
      toastEmailGenerated: 'Clean cover email generated',
      toastSentEmail: 'Package "{title}" marked as Sent via Email',
      toastSentWhatsApp: 'Package "{title}" marked as Sent via WhatsApp',
      sourceProject: 'Project',
      sourceContact: 'Contact',
      sourceClientCrm: 'CRM Client',
      sourceClient: 'Client',
      clientPortal: {
        availabilityFor: 'Availability for {dates}',
        availabilityLabel: 'Availability ({dates})',
        available: 'Available',
        optioned: 'On Option',
        booked: 'Booked',
        shortlist: 'Shortlist',
        requestOption: 'Request Option',
        maybe: 'Maybe',
        reject: 'Pass',
        portfolio: 'Portfolio',
        digitals: 'Digitals',
        video: 'Video',
        compare: 'Compare',
        downloadPdf: 'Download PDF',
        measurements: 'Measurements',
        height: 'Height',
        bust: 'Bust',
        waist: 'Waist',
        hips: 'Hips',
        shoes: 'Shoes',
        hair: 'Hair',
        hairstyle: 'Hairstyle',
        eyes: 'Eyes',
        size: 'Size',
        ethnicity: 'Ethnicity',
        submitRequest: 'Send Request to Agency',
        selectedTalents: 'Selected talents',
        noteForAgency: 'Notes for the booker',
        requestSent: 'Request sent successfully!',
        dayByDay: 'Day-by-day availability',
        privacySafeNote: 'Statuses synced in real time from the agency calendar (other clients remain private).',
        allSections: 'All',
        noTalents: 'No talents in this section.',
        agencyPresented: 'Talent Presentation',
        requestBookingTitle: 'Request Option / Booking',
        clientNameLabel: 'Name & Company',
        clientEmailLabel: 'Contact email',
        shootDatesLabel: 'Requested dates',
        confirmRequest: 'Confirm Request',
        favorite: 'Shortlist',
        pass: 'Pass',
        resetChoice: 'Clear choice',
      },
    },
    accounting: {
      title: 'Accounting & Finance',
      billing: 'Billing & To Bill',
      invoices: 'Invoices & Payments',
      statements: 'Model Statements',
      reports: 'Financial Reports',
      clientBilled: 'Client Billed',
      modelNetPayout: 'Model Net Payout',
      passThroughExpenses: 'Pass-Through Expenses',
      agencyNetMargin: 'Agency Net Margin',
      totalDue: 'Total Due',
      overdue: 'Overdue',
      paid: 'Paid',
      unpaid: 'Unpaid',
      draft: 'Draft',
      issued: 'Issued',
      createInvoice: 'New Invoice',
      addTransaction: 'New Entry',
      exportCsv: 'Export CSV',
      feesAndExpenses: 'Fees & Expenses',
      commission: 'Commission',
      vat: 'VAT',
      currency: 'Currency',
      dueDate: 'Due Date',
      issueDate: 'Issue Date',
      invoiceNumber: 'Invoice Number',
    },
    contacts: {
      title: 'Contacts & CRM',
      clients: 'Clients / Brands',
      contacts: 'Contacts',
      newClient: 'New Client',
      newContact: 'New Contact',
      category: 'Category',
      city: 'City',
      email: 'Email',
      phone: 'Phone',
      vatNumber: 'VAT Number',
      packagesSent: 'Packages Sent',
      activeProjects: 'Active Projects',
      searchPlaceholder: 'Search clients, contacts or email…',
      noResults: 'No contacts found.',
    },
    management: {
      title: 'Management & Governance',
      roster: 'Roster Governance',
      website: 'Website CMS',
      config: 'Configurations',
      rbac: 'Team, Roles & Permissions',
      addMember: '+ Add Team Member',
      roles: 'Roles',
      permissionsMatrix: 'Permissions Matrix',
      activeUser: 'Active User',
      settingsTitle: 'Settings, Brand & Backup',
      agencyName: 'Agency Name',
      city: 'City',
      accentColor: 'Accent Color',
      logoText: 'Logo Text',
      backupExport: 'Export JSON Backup',
      backupImport: 'Import JSON Backup',
    },
    ai: {
      commandPlaceholder: 'Ask in English or Italian (e.g. "Models free tomorrow" or "Prada revenue")…',
      commandHint: 'Press Enter to query the live database or pick a quick command.',
      sourceGemini: 'Gemini Live AI',
      sourceLocal: 'Local Engine',
      renewalTitle: 'Propose Renewal',
      renewalSubtitle: 'AI Renewal & Upsell Email Generator',
      currentExpiry: 'Current expiry:',
      monthsPlus: '+{n} months',
      emailSubject: 'Email Subject',
      emailBodyEditable: 'Proposal Body (editable)',
      whatsappPreview: 'Quick WhatsApp preview',
      sendRenewalEmail: 'Send Renewal Email',
      sendWhatsApp: 'Send WhatsApp',
      usageRadar: 'Usage Radar',
      copilotTitle: 'AI Co-Pilot',
      copilotDesc: 'Paste a WhatsApp message or casting brief to generate automatic filters.',
    },
  },
} as const;

export type TranslationDict = typeof translations.it;

// ---------------------------------------------------------------------------
// Fashion Domain Value Translators (keeps canonical DB values untouched)
// ---------------------------------------------------------------------------

const HAIRSTYLE_EN: Record<string, string> = {
  Lunghi: 'Long',
  Medi: 'Medium',
  Corti: 'Short',
  Rasati: 'Shaved',
  Treccine: 'Braids',
  Afro: 'Afro',
};

const HAIR_COLOR_EN: Record<string, string> = {
  Neri: 'Black',
  'Castano scuro': 'Dark Brown',
  'Castano chiaro': 'Light Brown',
  'Biondo scuro': 'Dark Blonde',
  Biondo: 'Blonde',
  Cenere: 'Ash',
  Platino: 'Platinum',
};

const EYE_COLOR_EN: Record<string, string> = {
  Neri: 'Black',
  Marroni: 'Brown',
  Verdi: 'Green',
  Azzurri: 'Blue',
  'Blu/Verdi': 'Blue/Green',
  Grigi: 'Grey',
  Hazel: 'Hazel',
};

const ETHNICITY_IT: Record<string, string> = {
  'European / White': 'Europea / Caucasica',
  'Black / African Descent': 'Afrodiscendente',
  'East Asian': 'Est Asiatica',
  'South Asian': 'Sud Asiatica',
  'Southeast Asian': 'Sud-Est Asiatica',
  'Middle Eastern / North African': 'Mediorientale / Nordafricana',
  'Hispanic / Latina': 'Ispanica / Latina',
  'Indigenous / Native': 'Indigena / Nativa',
  'Pacific Islander': 'Isole del Pacifico',
  'Mixed / Multiracial': 'Mista / Multirazziale',
};

const TRAIT_EN: Record<TraitKey, string> = {
  tattoos: 'Tattoos',
  piercings: 'Piercings',
  scars: 'Scars',
  freckles: 'Freckles',
  teeth: 'Perfect teeth',
  sport: 'Sport / Skills',
};

const TRAIT_IT: Record<TraitKey, string> = {
  tattoos: 'Tatuaggi',
  piercings: 'Piercing',
  scars: 'Cicatrici',
  freckles: 'Lentiggini (Skin)',
  teeth: 'Denti perfetti',
  sport: 'Sport / Skill',
};

const COUNTRY_EN: Record<string, string> = {
  Italia: 'Italy',
  Francia: 'France',
  'Regno Unito': 'United Kingdom',
  'Stati Uniti': 'United States',
  Germania: 'Germany',
  Spagna: 'Spain',
  Svizzera: 'Switzerland',
  'Paesi Bassi': 'Netherlands',
};

export function translateHairstyle(val: string, lang: Language): string {
  if (lang === 'en') return HAIRSTYLE_EN[val] ?? val;
  return val;
}

export function translateHairColor(val: string, lang: Language): string {
  if (lang === 'en') return HAIR_COLOR_EN[val] ?? val;
  return val;
}

export function translateEyeColor(val: string, lang: Language): string {
  if (lang === 'en') return EYE_COLOR_EN[val] ?? val;
  return val;
}

export function translateEthnicity(val: string, lang: Language): string {
  if (lang === 'it') return ETHNICITY_IT[val] ?? val;
  return val;
}

export function translateTrait(key: TraitKey, lang: Language): string {
  return lang === 'en' ? TRAIT_EN[key] : TRAIT_IT[key];
}

export function translateCountry(val: string, lang: Language): string {
  if (lang === 'en') return COUNTRY_EN[val] ?? val;
  return val;
}

export function translateModelStatus(status: Status, lang: Language): string {
  if (lang === 'it') {
    if (status === 'in-town') return 'In Town';
    if (status === 'on-option') return 'In Opzione';
    if (status === 'travelling') return 'In Viaggio';
    return 'Disponibile';
  }
  if (status === 'in-town') return 'In Town';
  if (status === 'on-option') return 'On Option';
  if (status === 'travelling') return 'Travelling';
  return 'Available';
}

export function translateDocType(type: ModelDocumentType, lang: Language): string {
  const itMap: Record<ModelDocumentType, string> = {
    passport: 'Passaporto',
    id_card: "Carta d'Identità",
    visa: 'Visto',
    medical: 'Certificato Medico',
    contract: 'Contratto',
  };
  const enMap: Record<ModelDocumentType, string> = {
    passport: 'Passport',
    id_card: 'ID Card',
    visa: 'Visa',
    medical: 'Medical Certificate',
    contract: 'Contract',
  };
  return lang === 'en' ? enMap[type] : itMap[type];
}

export function translateDocStatus(status: ModelDocumentStatus, lang: Language): string {
  if (lang === 'it') return status;
  if (status === 'Valido') return 'Valid';
  if (status === 'Scaduto') return 'Expired';
  return 'Missing';
}

export function translateProjectStatus(status: ProjectStatus, lang: Language): string {
  const itMap: Record<ProjectStatus, string> = {
    request: 'Richiesta',
    option: 'Opzione',
    confirmed: 'Confermato',
    completed: 'Concluso',
    canceled: 'Cancellato',
  };
  const enMap: Record<ProjectStatus, string> = {
    request: 'Request',
    option: 'Option',
    confirmed: 'Confirmed',
    completed: 'Completed',
    canceled: 'Canceled',
  };
  return lang === 'en' ? enMap[status] : itMap[status];
}

export function translatePackageStatus(status: PackageStatus, lang: Language): string {
  const itMap: Record<PackageStatus, string> = {
    draft: 'Bozza',
    sent: 'Inviato',
    active: 'Attivo',
    expired: 'Scaduto',
    archived: 'Archiviato',
  };
  const enMap: Record<PackageStatus, string> = {
    draft: 'Draft',
    sent: 'Sent',
    active: 'Active',
    expired: 'Expired',
    archived: 'Archived',
  };
  return lang === 'en' ? enMap[status] ?? status : itMap[status] ?? status;
}

export function translatePackageAvailability(
  status: PackageAvailabilityStatus,
  lang: Language,
): string {
  if (lang === 'en') {
    if (status === 'available') return 'Available';
    if (status === 'optioned') return 'On Option';
    return 'Booked';
  }
  if (status === 'available') return 'Disponibile';
  if (status === 'optioned') return 'Opzionata';
  return 'Non Disponibile';
}

export function formatTpl(template: string, params?: Record<string, string | number>): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_, k) =>
    params[k] !== undefined ? String(params[k]) : `{${k}}`,
  );
}

// ---------------------------------------------------------------------------
// React Context & Hook
// ---------------------------------------------------------------------------

interface I18nContextValue {
  lang: Language;
  setLang: (next: Language, userId?: string) => void;
  t: TranslationDict;
  locale: string;
  tr: (itText: string, enText: string) => string;
  fmt: (template: string, params?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'it',
  setLang: () => {},
  t: translations.it,
  locale: 'it-IT',
  tr: (itText) => itText,
  fmt: formatTpl,
});

export function I18nProvider({
  children,
  activeUserId,
}: {
  children: ReactNode;
  activeUserId?: string;
}) {
  const [lang, setLangState] = useState<Language>(() => readStoredLanguage(activeUserId));

  useEffect(() => {
    const stored = readStoredLanguage(activeUserId);
    setLangState(stored);
  }, [activeUserId]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback(
    (next: Language, overrideUserId?: string) => {
      setLangState(next);
      writeStoredLanguage(next, overrideUserId ?? activeUserId);
    },
    [activeUserId],
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      lang,
      setLang,
      t: translations[lang] as unknown as TranslationDict,
      locale: getLocale(lang),
      tr: (itText: string, enText: string) => (lang === 'en' ? enText : itText),
      fmt: formatTpl,
    }),
    [lang, setLang],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}

// ---------------------------------------------------------------------------
// Editorial Compact Language Switcher (IT | EN)
// ---------------------------------------------------------------------------

export function LanguageSwitcher({
  compact = false,
  dark = false,
  className = '',
}: {
  compact?: boolean;
  dark?: boolean;
  className?: string;
}) {
  const { lang, setLang } = useI18n();
  return (
    <div
      role="group"
      aria-label={lang === 'en' ? 'Language selector' : 'Selettore lingua'}
      className={`inline-flex items-center rounded-lg border p-0.5 shrink-0 ${
        dark
          ? 'bg-white/10 border-white/20'
          : 'bg-[#F8F8F7] border-[#E5E5E5]'
      } ${className}`}
    >
      {(['it', 'en'] as const).map((code) => {
        const active = lang === code;
        return (
          <button
            key={code}
            type="button"
            onClick={() => setLang(code)}
            aria-pressed={active}
            className={`${compact ? 'px-1.5 py-0.5 text-[9.5px]' : 'px-2 py-1 text-[10px]'} rounded-md font-bold tracking-wider uppercase transition-colors cursor-pointer whitespace-nowrap ${
              active
                ? dark
                  ? 'bg-white text-[#111111]'
                  : 'bg-[#111111] text-white shadow-sm'
                : dark
                  ? 'text-white/75 hover:text-white'
                  : 'text-[#737373] hover:text-[#111111]'
            }`}
          >
            {code.toUpperCase()}
          </button>
        );
      })}
    </div>
  );
}

export type Locale = 'fr' | 'en';

export const LINKS = {
  github: 'https://github.com/Synapsr/Komz',
  githubIos: 'https://github.com/Synapsr/Komz/tree/main/apps/ios',
  githubAndroid: 'https://github.com/Synapsr/Komz/tree/main/apps/android',
  githubDesktop: 'https://github.com/Synapsr/Komz/tree/main/apps/desktop',
  githubLicense: 'https://github.com/Synapsr/Komz/blob/main/LICENSE',
  githubContributing: 'https://github.com/Synapsr/Komz/blob/main/CONTRIBUTING.md',
  githubModelContract: 'https://github.com/Synapsr/Komz/blob/main/docs/model-contract.md',
  githubPrivacyDoc: 'https://github.com/Synapsr/Komz/blob/main/docs/privacy.md',
  synapsr: 'https://github.com/Synapsr',
  androidInternalTest: 'https://play.google.com/apps/internaltest/4700694919290139458',
} as const;

export interface HomeContent {
  meta: {
    title: string;
    description: string;
  };
  nav: {
    github: string;
    download: string;
    switchLangLabel: string;
    themeToLight: string;
    themeToDark: string;
    homeAria: string;
  };
  hero: {
    titleLine1: string;
    titleLine2: string;
    subtitle: string;
    primaryCta: string;
    secondaryCta: string;
    trustLine: string;
  };
  preview: {
    ariaLabel: string;
    navRecord: string;
    navHistory: string;
    navSettings: string;
    statusOffline: string;
    staticCommitted: string;
    staticProvisional: string;
    demoSteps: Array<{
      committed: string;
      provisional: string;
      time: string;
    }>;
    pauseLabel: string;
    playLabel: string;
  };
  statement: {
    line1: string;
    line2: string;
    body: string;
  };
  simplicity: {
    eyebrow: string;
    title: string;
    cards: Array<{
      id: 'speak' | 'offline' | 'import';
      title: string;
      description: string;
      caption: string;
    }>;
    ui: {
      liveWordDone: string;
      liveWordDraft: string;
      packLightName: string;
      packLightMeta: string;
      packProName: string;
      packProMeta: string;
      importFile: string;
      importProgress: string;
      importCopy: string;
    };
  };
  openSource: {
    eyebrow: string;
    title: string;
    intro: string;
    pillars: Array<{
      title: string;
      body: string;
    }>;
    modelNoteTitle: string;
    modelNoteBody: string;
    repoHeader: string;
    cliLabel: string;
    ctaGithub: string;
    ctaContributing: string;
  };
  download: {
    eyebrow: string;
    title: string;
    subtitle: string;
    platforms: Array<{
      id: 'ios' | 'android' | 'desktop';
      name: string;
      stack: string;
      badge: string;
      description: string;
      primaryLabel: string;
      primaryHref: string;
      secondaryLabel?: string;
      secondaryHref?: string;
    }>;
    communityLead: string;
    communityLink: string;
  };
  footer: {
    promise: string;
    ctaGithub: string;
    ctaDownload: string;
    links: {
      github: string;
      privacy: string;
      license: string;
      contributing: string;
      studio: string;
    };
    themeGroupLabel: string;
    themeLight: string;
    themeDark: string;
    themeSystem: string;
    langGroupLabel: string;
  };
}

export interface PrivacyContent {
  meta: {
    title: string;
    description: string;
  };
  backHome: string;
  eyebrow: string;
  title: string;
  lead: string;
  versionBadge: string;
  draftNotice: string;
  sourceDocLabel: string;
  sections: Array<{
    heading: string;
    paragraphs?: string[];
    bullets?: Array<{ lead?: string; text: string }>;
    callout?: { title: string; text: string };
    steps?: string[];
  }>;
}

export const HOME_CONTENT: Record<Locale, HomeContent> = {
  fr: {
    meta: {
      title: 'Komz — Transcription vocale hors ligne, gratuite et open source',
      description:
        'Parlez. Le texte apparaît. Transcription vocale 100 % hors ligne, gratuite et sous licence Apache-2.0. Conçue pour le breton, prête sur iPhone, Android et ordinateur.',
    },
    nav: {
      github: 'GitHub',
      download: 'Télécharger',
      switchLangLabel: 'Switch to English',
      themeToLight: 'Passer en mode clair',
      themeToDark: 'Passer en mode sombre',
      homeAria: 'Komz — Accueil',
    },
    hero: {
      titleLine1: 'Parlez.',
      titleLine2: 'Le texte apparaît.',
      subtitle:
        'Transcription vocale hors ligne, gratuite et open source. Conçue pour le breton, prête sur iPhone, Android et ordinateur.',
      primaryCta: 'Télécharger',
      secondaryCta: 'Code source sur GitHub',
      trustLine: '100 % hors ligne · Licence Apache-2.0 · Zéro compte · Par Synapsr, Brest.',
    },
    preview: {
      ariaLabel: 'Aperçu de l’interface Komz en cours de transcription hors ligne',
      navRecord: 'Enregistrer',
      navHistory: 'Historique',
      navSettings: 'Réglages',
      statusOffline: 'Hors ligne · Local',
      staticCommitted: 'Demat deoc’h ! Je viens d’arriver au port de Brest, dirak ar mor. ',
      staticProvisional: 'Le texte apparaît ici, sans connexion.',
      demoSteps: [
        {
          committed: 'Demat deoc’h ! ',
          provisional: 'Je viens d’arriver au port de Brest…',
          time: '00:05',
        },
        {
          committed: 'Demat deoc’h ! Je viens d’arriver au port de Brest, ',
          provisional: 'dirak ar mor, e-kichen ar c’haeoù…',
          time: '00:09',
        },
        {
          committed: 'Demat deoc’h ! Je viens d’arriver au port de Brest, dirak ar mor. ',
          provisional: 'Le texte apparaît ici, sans connexion.',
          time: '00:14',
        },
        {
          committed:
            'Demat deoc’h ! Je viens d’arriver au port de Brest, dirak ar mor. Le texte apparaît ici, sans connexion.',
          provisional: '',
          time: '00:18',
        },
      ],
      pauseLabel: 'Mettre la démonstration en pause',
      playLabel: 'Relancer la démonstration',
    },
    statement: {
      line1: 'Zéro cloud.',
      line2: 'Zéro compte.',
      body: 'Votre voix ne quitte jamais votre appareil. Toute la reconnaissance tourne en local, même en mode avion.',
    },
    simplicity: {
      eyebrow: 'La simplicité au quotidien',
      title: 'Pensée pour être immédiate, sans réglage superflu.',
      cards: [
        {
          id: 'speak',
          title: 'Appuyez et parlez',
          description:
            'Les mots s’affichent au fur et à mesure pendant que vous parlez, puis se figent proprement à chaque pause.',
          caption: 'Transcription progressive en direct',
        },
        {
          id: 'offline',
          title: 'Hors ligne, sur tous vos écrans',
          description:
            'Téléchargez un pack une seule fois (Léger 107 Mo sur mobile ou Pro 670 Mo sur ordinateur), puis dictez sans réseau sur iPhone, Android, macOS, Windows et Linux.',
          caption: 'Deux tailles de packs, même contrat ouvert',
        },
        {
          id: 'import',
          title: 'Importez aussi vos fichiers',
          description:
            'Transcrivez vos mémos vocaux et enregistrements audio en local, puis copiez ou exportez le texte en un geste.',
          caption: 'Mémos vocaux, interviews, notes audio',
        },
      ],
      ui: {
        liveWordDone: 'Kenavo ar wech all, ',
        liveWordDraft: 'a-benn arc’hoazh…',
        packLightName: 'Léger · Mobile',
        packLightMeta: '107 Mo · prêt hors ligne',
        packProName: 'Pro · Ordinateur',
        packProMeta: '670 Mo · précision élevée',
        importFile: 'memo-brest.m4a',
        importProgress: '68 %',
        importCopy: 'Copier',
      },
    },
    openSource: {
      eyebrow: 'Code libre & transparence',
      title: 'Tout est ouvert, lisible et vérifiable.',
      intro:
        'Komz est un bien commun technique : pas de boîte noire, pas d’abonnement caché, et un format de modèles pensé pour durer.',
      pillars: [
        {
          title: 'Licence Apache-2.0',
          body: 'Le code source complet des trois apps natives (apps/ios, apps/android, apps/desktop), du serveur de retours auto-hébergeable (server/) et du design system (design/) est librement consultable et réutilisable sur GitHub.',
        },
        {
          title: 'Format de modèles ouvert (sherpa-onnx)',
          body: 'Chaque pack suit un contrat de fichiers simple et ouvert. Vous pouvez importer n’importe quel pack compatible directement depuis les réglages de l’application.',
        },
        {
          title: 'Vie privée vérifiable dans le code',
          body: 'Zéro analytics, zéro télémétrie, zéro IP stockée. Les retours qualité (👍/👎 pour aider à entraîner le modèle breton ouvert) sont 100 % optionnels et décochés par défaut.',
        },
      ],
      modelNoteTitle: 'Point transparent sur le modèle breton',
      modelNoteBody:
        'Le modèle breton libre est en cours d’entraînement. Komz embarque aujourd’hui des modèles français temporaires avec le même format exact, pour basculer vers le breton sans changer une ligne de code.',
      repoHeader: 'Synapsr/Komz · Apache-2.0',
      cliLabel: 'Tester un pack en local avec komz-cli',
      ctaGithub: 'Explorer sur GitHub',
      ctaContributing: 'Contribuer au projet',
    },
    download: {
      eyebrow: 'Essayer et télécharger',
      title: 'Sur iPhone, Android et ordinateur.',
      subtitle:
        'Komz est gratuit, libre et développé nativement pour chaque plateforme afin de rester rapide et sobre.',
      platforms: [
        {
          id: 'ios',
          name: 'iPhone (iOS)',
          stack: 'App native SwiftUI',
          badge: 'Bêta interne TestFlight',
          description:
            'Disponible en bêta interne TestFlight et en code source complet sur GitHub pour compiler directement avec Xcode.',
          primaryLabel: 'Code source iOS',
          primaryHref: LINKS.githubIos,
        },
        {
          id: 'android',
          name: 'Android',
          stack: 'App native Kotlin',
          badge: 'Test interne Google Play',
          description:
            'Disponible dès maintenant en test interne sur Google Play et en code source complet sur GitHub.',
          primaryLabel: 'Test interne Google Play',
          primaryHref: LINKS.androidInternalTest,
          secondaryLabel: 'Code source',
          secondaryHref: LINKS.githubAndroid,
        },
        {
          id: 'desktop',
          name: 'macOS, Windows & Linux',
          stack: 'App native Tauri 2 + komz-cli',
          badge: 'Code source & builds',
          description:
            'Application de bureau légère accompagnée de l’outil en ligne de commande komz-cli pour transcrire et tester des packs.',
          primaryLabel: 'Voir sur GitHub',
          primaryHref: LINKS.github,
          secondaryLabel: 'Dossier desktop',
          secondaryHref: LINKS.githubDesktop,
        },
      ],
      communityLead:
        'Bretonnant·e ou développeur·euse ? Rejoignez l’effort pour la traduction bretonne (br), les retours vocaux volontaires ou le code.',
      communityLink: 'Lire le guide de contribution',
    },
    footer: {
      promise: 'Parlez librement. Tout reste chez vous.',
      ctaGithub: 'Voir sur GitHub',
      ctaDownload: 'Télécharger',
      links: {
        github: 'GitHub',
        privacy: 'Confidentialité',
        license: 'Licence Apache-2.0',
        contributing: 'Contribuer',
        studio: 'Synapsr · Brest',
      },
      themeGroupLabel: 'Apparence',
      themeLight: 'Clair',
      themeDark: 'Sombre',
      themeSystem: 'Système',
      langGroupLabel: 'Langue',
    },
  },
  en: {
    meta: {
      title: 'Komz — Free, open-source offline speech-to-text',
      description:
        'Speak. The words appear. 100% offline, free, Apache-2.0 speech-to-text built for Breton and ready on iPhone, Android, and desktop.',
    },
    nav: {
      github: 'GitHub',
      download: 'Download',
      switchLangLabel: 'Passer en français',
      themeToLight: 'Switch to light theme',
      themeToDark: 'Switch to dark theme',
      homeAria: 'Komz — Home',
    },
    hero: {
      titleLine1: 'Speak.',
      titleLine2: 'The words appear.',
      subtitle:
        'Free, open-source offline speech-to-text. Built for Breton, ready on iPhone, Android, and desktop.',
      primaryCta: 'Download',
      secondaryCta: 'Source code on GitHub',
      trustLine: '100% offline · Apache-2.0 license · No account · By Synapsr, Brest.',
    },
    preview: {
      ariaLabel: 'Preview of the Komz interface transcribing speech offline',
      navRecord: 'Record',
      navHistory: 'History',
      navSettings: 'Settings',
      statusOffline: 'Offline · On-device',
      staticCommitted: 'Demat deoc’h! Arrived at Brest harbor this morning, dirak ar mor. ',
      staticProvisional: 'The words appear right here, completely offline.',
      demoSteps: [
        {
          committed: 'Demat deoc’h! ',
          provisional: 'Arrived at Brest harbor this morning…',
          time: '00:05',
        },
        {
          committed: 'Demat deoc’h! Arrived at Brest harbor this morning, ',
          provisional: 'dirak ar mor, calm tide along the pier…',
          time: '00:09',
        },
        {
          committed: 'Demat deoc’h! Arrived at Brest harbor this morning, dirak ar mor. ',
          provisional: 'The words appear right here, completely offline.',
          time: '00:14',
        },
        {
          committed:
            'Demat deoc’h! Arrived at Brest harbor this morning, dirak ar mor. The words appear right here, completely offline.',
          provisional: '',
          time: '00:18',
        },
      ],
      pauseLabel: 'Pause live demo',
      playLabel: 'Resume live demo',
    },
    statement: {
      line1: 'No cloud.',
      line2: 'No account.',
      body: 'Your voice never leaves your device. All speech recognition runs locally, even in airplane mode.',
    },
    simplicity: {
      eyebrow: 'Everyday simplicity',
      title: 'Designed to feel immediate, with zero clutter.',
      cards: [
        {
          id: 'speak',
          title: 'Tap and speak',
          description:
            'Words appear as you speak, then settle cleanly into final text at every natural pause.',
          caption: 'Progressive live transcription',
        },
        {
          id: 'offline',
          title: 'Offline, on every screen',
          description:
            'Download a pack once (Light 107 MB on mobile or Pro 670 MB on desktop), then dictate with no signal on iPhone, Android, macOS, Windows, and Linux.',
          caption: 'Two pack sizes, one open contract',
        },
        {
          id: 'import',
          title: 'Import your audio files too',
          description:
            'Transcribe voice memos and audio recordings locally, then copy or export the text in a single tap.',
          caption: 'Voice memos, interviews, field notes',
        },
      ],
      ui: {
        liveWordDone: 'Kenavo ar wech all, ',
        liveWordDraft: 'a-benn arc’hoazh…',
        packLightName: 'Light · Mobile',
        packLightMeta: '107 MB · ready offline',
        packProName: 'Pro · Desktop',
        packProMeta: '670 MB · higher accuracy',
        importFile: 'brest-memo.m4a',
        importProgress: '68%',
        importCopy: 'Copy',
      },
    },
    openSource: {
      eyebrow: 'Open source & transparency',
      title: 'Everything is open, readable, and verifiable.',
      intro:
        'Komz is built as a digital commons: no black box, no hidden subscription, and an open model contract built to last.',
      pillars: [
        {
          title: 'Apache-2.0 license',
          body: 'The full source code of all three native apps (apps/ios, apps/android, apps/desktop), the self-hostable feedback server (server/), and the design system (design/) is open on GitHub.',
        },
        {
          title: 'Open model format (sherpa-onnx)',
          body: 'Every pack follows a flat, documented file contract. You can import any compatible model folder straight from app Settings.',
        },
        {
          title: 'Privacy you can verify in code',
          body: 'Zero analytics, zero telemetry, zero stored IP addresses. Quality feedback (👍/👎 to help train the open Breton model) is 100% optional and unchecked by default.',
        },
      ],
      modelNoteTitle: 'Transparent note on the Breton model',
      modelNoteBody:
        'The open Breton model is currently being trained. In the meantime, Komz ships temporary French models with the exact same format so switching to Breton requires zero code changes.',
      repoHeader: 'Synapsr/Komz · Apache-2.0',
      cliLabel: 'Test any model pack locally with komz-cli',
      ctaGithub: 'Browse on GitHub',
      ctaContributing: 'Contribute to Komz',
    },
    download: {
      eyebrow: 'Try & download',
      title: 'Ready on iPhone, Android, and desktop.',
      subtitle:
        'Komz is free, open source, and built natively for each platform to stay fast and unobtrusive.',
      platforms: [
        {
          id: 'ios',
          name: 'iPhone (iOS)',
          stack: 'Native SwiftUI app',
          badge: 'TestFlight internal beta',
          description:
            'Available via TestFlight internal beta and full source code on GitHub to build directly with Xcode.',
          primaryLabel: 'iOS source code',
          primaryHref: LINKS.githubIos,
        },
        {
          id: 'android',
          name: 'Android',
          stack: 'Native Kotlin app',
          badge: 'Google Play internal test',
          description:
            'Available now through the Google Play internal testing track and as full open source on GitHub.',
          primaryLabel: 'Google Play internal test',
          primaryHref: LINKS.androidInternalTest,
          secondaryLabel: 'Source code',
          secondaryHref: LINKS.githubAndroid,
        },
        {
          id: 'desktop',
          name: 'macOS, Windows & Linux',
          stack: 'Native Tauri 2 app + komz-cli',
          badge: 'Source code & builds',
          description:
            'Lightweight desktop app alongside the komz-cli command-line tool for transcribing audio and testing model packs.',
          primaryLabel: 'View on GitHub',
          primaryHref: LINKS.github,
          secondaryLabel: 'Desktop folder',
          secondaryHref: LINKS.githubDesktop,
        },
      ],
      communityLead:
        'Breton speaker or developer? Help with human Breton (br) UI translations, voluntary voice feedback, or code.',
      communityLink: 'Read the contributing guide',
    },
    footer: {
      promise: 'Speak freely. Everything stays yours.',
      ctaGithub: 'View on GitHub',
      ctaDownload: 'Download',
      links: {
        github: 'GitHub',
        privacy: 'Privacy',
        license: 'Apache-2.0 License',
        contributing: 'Contribute',
        studio: 'Synapsr · Brest',
      },
      themeGroupLabel: 'Appearance',
      themeLight: 'Light',
      themeDark: 'Dark',
      themeSystem: 'System',
      langGroupLabel: 'Language',
    },
  },
};

export const PRIVACY_CONTENT: Record<Locale, PrivacyContent> = {
  fr: {
    meta: {
      title: 'Politique de confidentialité — Komz',
      description:
        'Komz fonctionne 100 % hors ligne par défaut. Zéro compte, zéro analytics, zéro télémétrie. Consentement explicite et suppression RGPD.',
    },
    backHome: 'Retour à l’accueil',
    eyebrow: 'Confidentialité',
    title: 'Hors ligne par défaut. Rien ne quitte votre appareil sans votre accord.',
    lead: 'Komz est une application de transcription vocale hors ligne développée par Synapsr (Brest, France). Voici exactement ce qui se passe — et ce qui ne se passe jamais — avec votre voix.',
    versionBadge: 'Version du texte de consentement : 2026-12-01',
    draftNotice:
      'Notice alignée sur docs/privacy.md (brouillon en cours de finalisation avant publication publique).',
    sourceDocLabel: 'Lire docs/privacy.md sur GitHub',
    sections: [
      {
        heading: '1. En résumé : hors ligne par défaut',
        bullets: [
          {
            text: 'La reconnaissance vocale s’exécute entièrement sur votre appareil.',
          },
          {
            text: 'Komz ne demande aucun compte, ne contient aucun traceur publicitaire, aucune mesure d’audience (analytics) et aucune télémétrie.',
          },
          {
            lead: 'Réseau limité à deux cas :',
            text: 'télécharger les packs de modèles vocaux que vous choisissez d’installer, et envoyer un retour d’évaluation (feedback) uniquement si vous cochez explicitement la case de consentement lors de cet envoi.',
          },
        ],
        paragraphs: [
          'Si vous ne cochez pas la case de consentement (décochée par défaut), rien ne quitte votre appareil : votre appréciation 👍 / 👎 reste uniquement locale.',
        ],
      },
      {
        heading: '2. Quelles données sont envoyées lorsque vous donnez votre consentement ?',
        paragraphs: [
          'Pour chaque retour envoyé avec votre accord explicite, l’application transmet au serveur de retours Komz :',
        ],
        bullets: [
          {
            lead: 'L’enregistrement audio',
            text: 'au format WAV (16 kHz, mono, 16 bits, 13 minutes maximum) correspondant à la transcription évaluée.',
          },
          {
            lead: 'La transcription produite par le modèle',
            text: 'et, si vous l’avez saisie, votre texte corrigé.',
          },
          {
            lead: 'Des métadonnées techniques',
            text: 'votre appréciation (good / bad), l’identifiant et la version du modèle utilisé, la source (mic ou import), la durée de l’audio, la langue de l’interface, la plateforme et la version de l’application, ainsi que la date et la version de votre consentement.',
          },
          {
            lead: 'Un identifiant aléatoire d’installation (clientId)',
            text: 'généré localement sur votre appareil. Il n’est lié à aucun nom, courriel, numéro de téléphone ou identifiant matériel. Il sert uniquement à limiter les abus et à vous permettre de demander la suppression de vos contributions.',
          },
        ],
        callout: {
          title: 'Ce que nous ne conservons pas',
          text: 'Le serveur Komz est conçu pour ne jamais enregistrer votre adresse IP ni l’en-tête User-Agent dans sa base de données, son stockage ou ses journaux (logs). L’adresse IP n’est utilisée qu’en mémoire vive, de manière hachée et éphémère, pour la limitation de débit contre le spam.',
        },
      },
      {
        heading: '3. Pourquoi ces données sont-elles collectées et publiées en jeu de données ouvert ?',
        paragraphs: [
          'Vos contributions volontaires servent à entraîner, corriger et évaluer le modèle ouvert de reconnaissance vocale du breton porté par le projet Komz et la communauté.',
          'En cochant la case de consentement, vous acceptez que votre enregistrement audio et sa transcription (ainsi que votre correction) puissent être inclus et publiés dans un jeu de données ouvert (par exemple sous licence ouverte sur Hugging Face) afin de faire progresser les technologies libres pour la langue bretonne.',
        ],
        bullets: [
          {
            text: 'L’identifiant clientId n’est jamais inclus dans les exports ni dans le jeu de données ouvert.',
          },
          {
            text: 'Avant d’envoyer un enregistrement, évitez d’y mentionner des informations personnelles sensibles (noms complets, adresses, numéros de téléphone, données de santé, etc.) vous concernant ou concernant des tiers.',
          },
        ],
      },
      {
        heading: '4. Durée de conservation',
        paragraphs: [
          'Les retours reçus sur le serveur sont conservés le temps nécessaire à la préparation, au nettoyage et à l’évaluation des jeux de données et modèles ouverts du projet Komz, puis archivés ou supprimés dès qu’ils ne sont plus nécessaires, ou immédiatement en cas de demande de suppression de votre part.',
        ],
        callout: {
          title: 'Remarque sur les jeux de données ouverts déjà publiés',
          text: 'Une fois qu’une version d’un jeu de données ouvert a été publiée publiquement et téléchargée par des tiers, il n’est techniquement plus possible de retirer l’enregistrement des copies déjà diffusées. Votre demande de suppression effacera toutefois immédiatement toutes vos données de nos serveurs et les exclura de toute publication future.',
        },
      },
      {
        heading: '5. Vos droits et demande de suppression (RGPD)',
        paragraphs: [
          'Conformément au Règlement général sur la protection des données (RGPD), vous disposez d’un droit d’accès, de rectification, de retrait de votre consentement et d’effacement de vos données.',
          'Pour demander la suppression de tous les retours envoyés depuis votre appareil :',
        ],
        steps: [
          'Ouvrez Komz → Paramètres → Confidentialité et copiez votre identifiant anonyme clientId.',
          'Adressez une demande de suppression en indiquant ce clientId au responsable de traitement : Synapsr (Brest, France) — l’adresse e-mail dédiée à la confidentialité sera publiée avant la sortie publique.',
        ],
      },
    ],
  },
  en: {
    meta: {
      title: 'Privacy Notice — Komz',
      description:
        'Komz runs 100% offline by default. No account, no analytics, no telemetry. Explicit opt-in consent and GDPR deletion via anonymous clientId.',
    },
    backHome: 'Back to home',
    eyebrow: 'Privacy Notice',
    title: 'Offline by default. Nothing leaves your device without your consent.',
    lead: 'Komz is an offline speech-to-text application built by Synapsr (Brest, France). Here is clearly what happens — and what never happens — with your voice.',
    versionBadge: 'Consent text version: 2026-12-01',
    draftNotice:
      'Aligned with docs/privacy.md (draft to be finalized before public release).',
    sourceDocLabel: 'Read docs/privacy.md on GitHub',
    sections: [
      {
        heading: '1. Summary: Offline by Default',
        bullets: [
          {
            text: 'Speech recognition runs 100% locally on your device.',
          },
          {
            text: 'Komz requires no account, contains no ads, no analytics, and no telemetry.',
          },
          {
            lead: 'Network used in only two situations:',
            text: 'to download the speech model packs you choose to install, and to upload transcription feedback only when you explicitly check the consent box for that submission.',
          },
        ],
        paragraphs: [
          'If you do not check the consent box (unchecked by default), nothing leaves your device: your 👍 / 👎 rating stays local only.',
        ],
      },
      {
        heading: '2. What Data Is Collected When You Give Consent?',
        paragraphs: [
          'For each feedback submission you explicitly consent to send, the app uploads to the Komz feedback server:',
        ],
        bullets: [
          {
            lead: 'The audio recording',
            text: 'in WAV format (16 kHz, mono, 16-bit PCM, max 13 minutes) corresponding to the rated transcription.',
          },
          {
            lead: 'The model transcript',
            text: 'and, if you edited it, your corrected text.',
          },
          {
            lead: 'Technical metadata',
            text: 'your rating (good / bad), model ID and version, audio source (mic or import), duration, app locale, app platform and version, and the consent version and timestamp.',
          },
          {
            lead: 'A random per-install identifier (clientId)',
            text: 'generated locally on your device. It is not linked to your name, email, phone number, or hardware ID. It is used solely for abuse prevention and to let you request deletion of your submissions.',
          },
        ],
        callout: {
          title: 'What we do NOT store',
          text: 'The Komz server is designed to never store IP addresses or User-Agent headers in its database, object storage, or logs. IP addresses are used only ephemerally in memory (HMAC-hashed) for rate limiting.',
        },
      },
      {
        heading: '3. Why We Collect It & Open Dataset Publication',
        paragraphs: [
          'Voluntary feedback is used to train, improve, and evaluate the open Breton speech recognition model for the Komz project and community.',
          'By checking the consent box, you agree that your audio recording and its transcription/correction may be published in an open dataset (for example on Hugging Face under an open license) to advance open-source speech technology for the Breton language.',
        ],
        bullets: [
          {
            text: 'Your clientId is never included in dataset exports or open dataset releases.',
          },
          {
            text: 'Before submitting a recording, please avoid speaking sensitive personal information (full names, addresses, phone numbers, medical details, etc.) about yourself or others.',
          },
        ],
      },
      {
        heading: '4. Retention',
        paragraphs: [
          'Feedback stored on the Komz server is kept only for as long as needed to prepare, curate, and evaluate open datasets and models for Komz, or until you request its deletion.',
        ],
        callout: {
          title: 'Important note on published open datasets',
          text: 'Once a snapshot of an open dataset has been publicly released and downloaded by third parties, we cannot technically remove entries from copies already distributed. However, a deletion request will immediately erase all of your recordings and metadata from our servers and exclude them from all future exports and releases.',
        },
      },
      {
        heading: '5. Your Rights & How to Request Deletion (GDPR)',
        paragraphs: [
          'Under the EU General Data Protection Regulation (GDPR), you have the right to access, rectify, withdraw consent, and erase your data.',
          'To request erasure of all feedback sent from your installation:',
        ],
        steps: [
          'Open Komz → Settings → Privacy and copy your anonymous clientId.',
          'Send a deletion request with that clientId to the data controller: Synapsr (Brest, France) — the dedicated privacy contact email will be published before public release.',
        ],
      },
    ],
  },
};

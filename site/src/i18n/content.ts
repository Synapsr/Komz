export type Locale = 'fr' | 'en';

export type IconName =
  | 'microphone'
  | 'microphone-fill'
  | 'history'
  | 'settings'
  | 'cloud-slash'
  | 'shield-check'
  | 'download'
  | 'arrow-left'
  | 'github'
  | 'sun'
  | 'moon'
  | 'apple'
  | 'android'
  | 'desktop'
  | 'arrow-up-right';

export const LINKS = {
  github: 'https://github.com/Synapsr/Komz',
  license: 'https://github.com/Synapsr/Komz/blob/main/LICENSE',
  synapsr: 'https://github.com/Synapsr',
  androidInternalTest: 'https://play.google.com/apps/internaltest/4700694919290139458',
} as const;

export interface PillarItem {
  id: 'simple' | 'offline' | 'opensource';
  title: string;
  body: string;
}

export interface PlatformItem {
  id: 'ios' | 'android' | 'desktop';
  name: string;
  stack: string;
  description: string;
  primaryLabel: string;
  primaryHref: string;
  secondaryLabel?: string;
  secondaryHref?: string;
}

export interface PrivacySection {
  title: string;
  paragraphs: string[];
  bullets?: string[];
  note?: string;
}

export interface SiteCopy {
  locale: Locale;
  otherLocale: Locale;
  otherLocaleLabel: string;
  otherLocaleAria: string;
  skipToContent: string;
  themeToggleLabel: string;
  themeLightLabel: string;
  themeDarkLabel: string;
  meta: {
    title: string;
    description: string;
    privacyTitle: string;
    privacyDescription: string;
  };
  nav: {
    github: string;
    download: string;
    homeAria: string;
  };
  hero: {
    headline: string;
    subtitle: string;
    primaryCta: string;
    secondaryCta: string;
    metaLine: string;
  };
  preview: {
    ariaLabel: string;
    navRecord: string;
    navHistory: string;
    navSettings: string;
    stopLabel: string;
    staticText: string;
    settledSegments: string[];
    provisionalSegments: string[];
  };
  pillars: {
    ariaLabel: string;
    items: PillarItem[];
  };
  download: {
    heading: string;
    subtitle: string;
    platforms: PlatformItem[];
  };
  footer: {
    tagline: string;
    githubCta: string;
    privacyLabel: string;
    privacyHref: string;
    licenseLabel: string;
    orgLabel: string;
  };
  privacy: {
    backLabel: string;
    backHref: string;
    heading: string;
    lead: string;
    versionNote: string;
    sections: PrivacySection[];
  };
}

export const COPY: Record<Locale, SiteCopy> = {
  fr: {
    locale: 'fr',
    otherLocale: 'en',
    otherLocaleLabel: 'EN',
    otherLocaleAria: 'Switch to English',
    skipToContent: 'Aller au contenu',
    themeToggleLabel: 'Changer de thème',
    themeLightLabel: 'Clair',
    themeDarkLabel: 'Sombre',
    meta: {
      title: 'Komz — Transcription vocale hors ligne, libre et conçue pour le breton',
      description:
        'Transcription vocale hors ligne, gratuite et open source (Apache-2.0). Conçue pour le breton, prête sur iPhone, Android et ordinateur.',
      privacyTitle: 'Confidentialité — Komz',
      privacyDescription:
        'Politique de confidentialité de Komz : 100 % hors ligne, zéro compte, zéro traceur et consentement explicite pour les retours.',
    },
    nav: {
      github: 'GitHub',
      download: 'Télécharger',
      homeAria: 'Accueil Komz',
    },
    hero: {
      headline: 'Parlez. Le texte apparaît.',
      subtitle:
        'Transcription vocale hors ligne, gratuite et open source. Conçue pour le breton, prête sur iPhone, Android et ordinateur.',
      primaryCta: 'Télécharger',
      secondaryCta: 'Code source',
      metaLine: '100 % hors ligne · Licence Apache-2.0 · Zéro compte · Par Synapsr, Brest.',
    },
    preview: {
      ariaLabel: 'Aperçu de l’application Komz en cours de transcription hors ligne',
      navRecord: 'Enregistrer',
      navHistory: 'Historique',
      navSettings: 'Réglages',
      stopLabel: 'Arrêter l’enregistrement',
      staticText:
        'Bonjour, je viens d’arriver au port de Brest. Le temps est calme ce matin, tout reste sur mon appareil.',
      settledSegments: [
        'Bonjour, je viens d’arriver au port de Brest. ',
        'Le temps est calme ce matin, ',
        'tout reste sur mon appareil.',
      ],
      provisionalSegments: [
        'Le temps est calme…',
        'tout reste sur mon…',
        '',
      ],
    },
    pillars: {
      ariaLabel: 'Principes essentiels de Komz',
      items: [
        {
          id: 'simple',
          title: 'Simple',
          body: 'Appuyez et parlez, le texte s’affiche en direct — aucun compte, aucun réglage compliqué.',
        },
        {
          id: 'offline',
          title: '100 % hors ligne',
          body: 'Votre voix reste sur votre appareil. Un seul modèle téléchargé une fois, même en mode avion (modèles français temporaires aujourd’hui, bascule directe vers le modèle breton ouvert dès sa sortie).',
        },
        {
          id: 'opensource',
          title: 'Code libre (Apache-2.0)',
          body: 'Apps natives, format ouvert sherpa-onnx et zéro traceur — tout est lisible et vérifiable sur GitHub.',
        },
      ],
    },
    download: {
      heading: 'Télécharger Komz',
      subtitle: 'Gratuit, open source et sans compte sur toutes vos plateformes.',
      platforms: [
        {
          id: 'ios',
          name: 'iPhone (iOS)',
          stack: 'SwiftUI natif',
          description: 'App native SwiftUI — bêta TestFlight et code source sur GitHub.',
          primaryLabel: 'Code source & TestFlight',
          primaryHref: LINKS.github,
        },
        {
          id: 'android',
          name: 'Android',
          stack: 'Kotlin natif',
          description:
            'App native Kotlin — rejoignez le test interne Google Play ou compilez depuis GitHub.',
          primaryLabel: 'Test interne Google Play',
          primaryHref: LINKS.androidInternalTest,
          secondaryLabel: 'Code source sur GitHub',
          secondaryHref: LINKS.github,
        },
        {
          id: 'desktop',
          name: 'macOS · Windows · Linux',
          stack: 'Tauri 2 natif',
          description: 'App native Tauri 2 — code source et builds sur GitHub.',
          primaryLabel: 'Code source & builds',
          primaryHref: LINKS.github,
        },
      ],
    },
    footer: {
      tagline: 'Parlez. Le texte apparaît.',
      githubCta: 'GitHub',
      privacyLabel: 'Confidentialité',
      privacyHref: '/privacy/',
      licenseLabel: 'Licence Apache-2.0',
      orgLabel: 'Synapsr · Brest',
    },
    privacy: {
      backLabel: 'Retour à l’accueil',
      backHref: '/',
      heading: 'Confidentialité',
      lead: 'Komz est conçue pour fonctionner entièrement hors ligne. Sans action explicite de votre part, rien ne quitte votre appareil.',
      versionNote: 'Texte de consentement : version 2026-12-01 · Référence : docs/privacy.md',
      sections: [
        {
          title: '1. Hors ligne par défaut',
          paragraphs: [
            'Komz est une application de transcription vocale hors ligne développée par Synapsr (Brest, France). La reconnaissance vocale s’exécute intégralement sur votre appareil.',
            'Komz ne demande aucun compte, ne contient aucun traceur publicitaire, aucune mesure d’audience (analytics) et aucune télémétrie.',
          ],
          bullets: [
            'Le réseau n’est utilisé que pour télécharger les packs de modèles vocaux que vous choisissez d’installer.',
            'Un retour d’évaluation (feedback) n’est envoyé que si vous cochez explicitement la case de consentement — décochée par défaut. Sans consentement, votre appréciation 👍 / 👎 reste uniquement locale.',
          ],
        },
        {
          title: '2. Données envoyées uniquement avec votre consentement',
          paragraphs: [
            'Si vous choisissez de cocher la case de consentement lors d’un retour, l’application transmet au serveur de retours Komz :',
          ],
          bullets: [
            'L’enregistrement audio WAV (16 kHz, mono, 16 bits, 13 minutes maximum) correspondant à la transcription évaluée.',
            'La transcription produite par le modèle et, si vous l’avez saisie, votre correction.',
            'Des métadonnées techniques (appréciation good/bad, identifiant et version du modèle, source micro ou import, durée, langue, plateforme, version de l’app et horodatage du consentement).',
            'Un identifiant aléatoire d’installation (clientId) généré localement, non lié à votre identité, permettant de prévenir les abus et de demander l’effacement de vos contributions.',
          ],
          note: 'Le serveur Komz ne conserve jamais votre adresse IP ni l’en-tête User-Agent dans sa base de données, son stockage ou ses journaux. L’adresse IP n’est utilisée qu’en mémoire vive, hachée et éphémère, pour la limitation de débit.',
        },
        {
          title: '3. Jeu de données ouvert pour le breton',
          paragraphs: [
            'Vos contributions volontaires servent à entraîner, corriger et évaluer le modèle ouvert de reconnaissance vocale du breton. En cochant la case de consentement, vous acceptez que l’audio et la transcription corrigée puissent être publiés dans un jeu de données ouvert.',
          ],
          bullets: [
            'Votre clientId n’est jamais inclus dans les exports ni dans le jeu de données ouvert.',
            'Évitez de prononcer des informations personnelles sensibles (noms complets, adresses, numéros de téléphone, données de santé) dans un enregistrement que vous choisissez de partager.',
          ],
        },
        {
          title: '4. Durée de conservation & droits RGPD',
          paragraphs: [
            'Les retours sont conservés le temps nécessaire à la préparation et à l’évaluation des jeux de données et modèles ouverts, ou immédiatement supprimés sur simple demande.',
            'Conformément au RGPD, vous disposez d’un droit d’accès, de rectification, de retrait du consentement et d’effacement. Ouvrez Komz → Paramètres → Confidentialité pour copier votre clientId anonyme et adresser votre demande à Synapsr (Brest, France).',
          ],
          note: 'Une fois qu’une version d’un jeu de données ouvert a été publiée publiquement et téléchargée par des tiers, il n’est techniquement plus possible de retirer l’entrée des copies déjà diffusées. Votre demande supprime toutefois immédiatement vos données de nos serveurs et les exclut de toute future publication.',
        },
      ],
    },
  },
  en: {
    locale: 'en',
    otherLocale: 'fr',
    otherLocaleLabel: 'FR',
    otherLocaleAria: 'Passer en français',
    skipToContent: 'Skip to content',
    themeToggleLabel: 'Toggle theme',
    themeLightLabel: 'Light',
    themeDarkLabel: 'Dark',
    meta: {
      title: 'Komz — Offline, open-source voice transcription built for Breton',
      description:
        'Offline, free, open-source (Apache-2.0) voice transcription. Built for Breton, ready on iPhone, Android, and desktop.',
      privacyTitle: 'Privacy — Komz',
      privacyDescription:
        'Komz privacy notice: 100% offline by default, zero accounts, zero trackers, and explicit opt-in consent for feedback.',
    },
    nav: {
      github: 'GitHub',
      download: 'Download',
      homeAria: 'Komz home',
    },
    hero: {
      headline: 'Speak. The words appear.',
      subtitle:
        'Offline, free, open-source voice transcription. Built for Breton, ready on iPhone, Android, and desktop.',
      primaryCta: 'Download',
      secondaryCta: 'Source code',
      metaLine: '100% offline · Apache-2.0 License · No account · By Synapsr, Brest.',
    },
    preview: {
      ariaLabel: 'Preview of the Komz app performing offline live transcription',
      navRecord: 'Record',
      navHistory: 'History',
      navSettings: 'Settings',
      stopLabel: 'Stop recording',
      staticText:
        'Hello, I just arrived at Brest harbour. The sea is calm this morning, and everything stays on my device.',
      settledSegments: [
        'Hello, I just arrived at Brest harbour. ',
        'The sea is calm this morning, ',
        'and everything stays on my device.',
      ],
      provisionalSegments: [
        'The sea is calm…',
        'and everything stays…',
        '',
      ],
    },
    pillars: {
      ariaLabel: 'Core principles of Komz',
      items: [
        {
          id: 'simple',
          title: 'Simple',
          body: 'Tap and speak, text appears live — no account, no complicated setup.',
        },
        {
          id: 'offline',
          title: '100% offline',
          body: 'Your voice stays on your device. Download one model once and transcribe even in airplane mode (temporary French models today, drop-in swap to the open Breton model as soon as it ships).',
        },
        {
          id: 'opensource',
          title: 'Open source (Apache-2.0)',
          body: 'Native apps, open sherpa-onnx format, and zero trackers — everything is readable and verifiable on GitHub.',
        },
      ],
    },
    download: {
      heading: 'Download Komz',
      subtitle: 'Free, open source, and account-free across all your devices.',
      platforms: [
        {
          id: 'ios',
          name: 'iPhone (iOS)',
          stack: 'Native SwiftUI',
          description: 'Native SwiftUI app — TestFlight beta and source code on GitHub.',
          primaryLabel: 'Source code & TestFlight',
          primaryHref: LINKS.github,
        },
        {
          id: 'android',
          name: 'Android',
          stack: 'Native Kotlin',
          description:
            'Native Kotlin app — join the Google Play internal test or build from GitHub.',
          primaryLabel: 'Google Play internal test',
          primaryHref: LINKS.androidInternalTest,
          secondaryLabel: 'Source code on GitHub',
          secondaryHref: LINKS.github,
        },
        {
          id: 'desktop',
          name: 'macOS · Windows · Linux',
          stack: 'Native Tauri 2',
          description: 'Native Tauri 2 app — source code and builds on GitHub.',
          primaryLabel: 'Source code & builds',
          primaryHref: LINKS.github,
        },
      ],
    },
    footer: {
      tagline: 'Speak. The words appear.',
      githubCta: 'GitHub',
      privacyLabel: 'Privacy',
      privacyHref: '/en/privacy/',
      licenseLabel: 'Apache-2.0 License',
      orgLabel: 'Synapsr · Brest',
    },
    privacy: {
      backLabel: 'Back to home',
      backHref: '/en/',
      heading: 'Privacy',
      lead: 'Komz is built to work entirely offline. Unless you explicitly opt in, nothing ever leaves your device.',
      versionNote: 'Consent version: 2026-12-01 · Reference: docs/privacy.md',
      sections: [
        {
          title: '1. Offline by default',
          paragraphs: [
            'Komz is an offline speech-to-text application built by Synapsr (Brest, France). All speech recognition runs locally on your device.',
            'Komz requires no account, contains no ads, no analytics, and no telemetry.',
          ],
          bullets: [
            'The network is only used to download the speech model packs you choose to install.',
            'Transcription feedback is uploaded only if you explicitly check the consent box — unchecked by default. Without consent, your 👍 / 👎 rating stays strictly local.',
          ],
        },
        {
          title: '2. Data sent only with explicit consent',
          paragraphs: [
            'For each feedback submission you explicitly consent to share, the app sends to the Komz feedback server:',
          ],
          bullets: [
            'The audio recording in WAV format (16 kHz, mono, 16-bit PCM, max 13 minutes) for that transcription.',
            'The model transcript and, if you edited it, your corrected text.',
            'Technical metadata (good/bad rating, model ID and version, mic or import source, duration, app locale, platform, app version, and consent timestamp).',
            'A random per-install identifier (clientId) generated locally, never linked to your identity, used solely for abuse prevention and GDPR deletion requests.',
          ],
          note: 'The Komz server never stores IP addresses or User-Agent headers in its database, object storage, or logs. IP addresses are used only ephemerally in memory (HMAC-hashed) for rate limiting.',
        },
        {
          title: '3. Open dataset for the Breton language',
          paragraphs: [
            'Voluntary feedback helps train, improve, and evaluate the open Breton speech recognition model. By checking the consent box, you agree that your recording and transcript/correction may be published in an open dataset.',
          ],
          bullets: [
            'Your clientId is never included in exports or open dataset releases.',
            'Please avoid speaking sensitive personal details (full names, addresses, phone numbers, medical details) in any recording you choose to submit.',
          ],
        },
        {
          title: '4. Retention & GDPR rights',
          paragraphs: [
            'Submitted feedback is kept only as long as needed to curate and evaluate open datasets and models for Komz, or immediately deleted upon request.',
            'Under GDPR, you have the right to access, rectify, withdraw consent, and erase your data. Open Komz → Settings → Privacy to copy your anonymous clientId and contact Synapsr (Brest, France).',
          ],
          note: 'Once a snapshot of an open dataset has been publicly released and downloaded by third parties, entries cannot technically be removed from already distributed copies. A deletion request immediately erases your records from our servers and excludes them from all future releases.',
        },
      ],
    },
  },
};

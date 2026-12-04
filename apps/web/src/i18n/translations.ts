export type Locale = 'fr' | 'en';

export const SUPPORTED_LOCALES: readonly Locale[] = ['fr', 'en'] as const;

export const LINKS = {
  github: 'https://github.com/Synapsr/Komz',
  synapsr: 'https://github.com/Synapsr',
  synapsrSite: 'https://synapsr.io',
  lumySite: 'https://lumy.bzh',
  lumyRadio: 'https://lumyradio.fr/',
  lumyCloud: 'https://lumy.cloud/',
  synapseBreton: 'https://synapse.radios.bzh/',
  selaou: 'https://selaou.radios.bzh/',
  releases: 'https://github.com/Synapsr/Komz/releases',
  ios: 'https://github.com/Synapsr/Komz/tree/main/apps/ios',
  androidPlayTest: 'https://play.google.com/apps/internaltest/4700694919290139458',
  buildGuide: 'https://github.com/Synapsr/Komz#building--running-each-component',
  modelContract: 'https://github.com/Synapsr/Komz/blob/main/docs/model-contract.md',
  privacy: 'https://github.com/Synapsr/Komz/blob/main/docs/privacy.md',
  contributing: 'https://github.com/Synapsr/Komz/blob/main/CONTRIBUTING.md',
} as const;

export const translations = {
  fr: {
    'meta.title': 'Komz — Transcription vocale bretonne, hors ligne et open source',
    'meta.description':
      'Parlez, votre texte apparaît, 100 % hors ligne sur iPhone, Android, Mac, Windows et Linux. Gratuit, open source Apache-2.0, sans compte ni cloud. Créé à Brest par Synapsr.',

    'nav.download': 'Télécharger',
    'nav.openSource': 'Code libre',
    'nav.about': 'Qui sommes-nous',
    'nav.toggleThemeToDark': 'Passer en thème sombre',
    'nav.toggleThemeToLight': 'Passer en thème clair',
    'nav.switchLang': 'Changer la langue',

    'hero.titleBefore': 'Parlez. Votre texte apparaît, ',
    'hero.titleHighlight': 'hors ligne',
    'hero.titleAfter': '.',
    'hero.subtitle':
      'Transcription vocale bretonne 100 % locale sur iPhone, Android, Mac, Windows et Linux. Gratuit, sans compte, sans cloud.',
    'hero.ctaDownloadDefault': 'Télécharger Komz',
    'hero.ctaDownloadPlatform': 'Télécharger pour {platform}',
    'hero.ctaSource': 'Voir le code (Apache-2.0)',
    'hero.facts': 'Gratuit · Open source Apache-2.0 · 100 % sur l’appareil · Zéro compte',

    'platform.ios': 'iPhone',
    'platform.android': 'Android',
    'platform.macos': 'macOS',
    'platform.windows': 'Windows',
    'platform.linux': 'Linux',

    'preview.modeDesktop': 'Bureau',
    'preview.modeIphone': 'iPhone',
    'preview.navRecord': 'Enregistrer',
    'preview.navHistory': 'Historique',
    'preview.navSettings': 'Réglages',
    'preview.statusLive': 'En direct · Hors ligne',
    'preview.packLabel': 'Modèle local · sherpa-onnx',
    'preview.committed1': 'Bonjour, je viens d’arriver au port de Brest. ',
    'preview.committed2': 'Le temps est calme ce matin sur la rade',
    'preview.provisional': ' et la mer remonte doucement…',
    'preview.copyLabel': 'Copier',
    'preview.ariaLabel': 'Aperçu de l’interface Komz en cours de dictée',

    'simplicity.eyebrow': 'Simplicité & confidentialité',
    'simplicity.title': 'Juste votre voix et vos mots.',
    'simplicity.p1.title': 'Ouvrez, parlez, copiez',
    'simplicity.p1.body':
      'Une interface minimaliste pensée pour aller à l’essentiel : dictez au micro ou importez un fichier audio, avec affichage progressif en direct.',
    'simplicity.p2.title': '100 % hors ligne sur l’appareil',
    'simplicity.p2.body':
      'Moteur sherpa-onnx et Silero VAD embarqués. Aucune voix n’est envoyée sur un serveur, aucun compte requis et zéro télémétrie.',
    'simplicity.p3.title': 'Conçu pour le breton, amélioré ensemble',
    'simplicity.p3.body':
      'Créé à Brest par Synapsr. Le modèle breton ouvert est en cours d’entraînement ; des modèles français temporaires permettent déjà de tester Komz aujourd’hui, et chaque retour consenti (case décochée par défaut) aide à entraîner le modèle libre.',

    'download.eyebrow': 'Télécharger',
    'download.title': 'Disponible sur tous vos appareils.',
    'download.subtitle':
      'Choisissez votre plateforme. Un seul téléchargement du modèle au premier lancement, puis tout fonctionne sans Internet.',
    'download.detectedBadge': 'Votre appareil',

    'download.ios.name': 'iPhone (iOS)',
    'download.ios.stack': 'App native SwiftUI',
    'download.ios.status': 'Bêta privée TestFlight (App Store bientôt)',
    'download.ios.description':
      'Conçue pour iOS avec transcription locale rapide et interface épurée.',
    'download.ios.primaryCta': 'Voir l’app iOS sur GitHub',

    'download.android.name': 'Android',
    'download.android.stack': 'App native Kotlin',
    'download.android.status': 'Test interne Google Play disponible',
    'download.android.description':
      'Dictée en direct et import audio hors ligne avec Jetpack Compose.',
    'download.android.primaryCta': 'Rejoindre le test Google Play',
    'download.android.secondaryCta': 'GitHub Releases',

    'download.desktop.name': 'Mac, Windows & Linux',
    'download.desktop.stack': 'App de bureau (Tauri 2) + CLI komz-cli',
    'download.desktop.status': 'Releases GitHub & compilation locale',
    'download.desktop.description':
      'Raccourci Espace pour dicter, glisser-déposer de fichiers audio et outil en ligne de commande.',
    'download.desktop.primaryCta': 'Télécharger les Releases',
    'download.desktop.secondaryCta': 'Instructions de compilation',

    'download.transparencyTitle': 'À propos du modèle vocal actuel',
    'download.transparencyBody':
      'Les builds actuels embarquent des modèles français temporaires afin de tester l’application dès aujourd’hui. Le modèle breton ouvert arrive prochainement : grâce au contrat de modèle ouvert, il suffira d’un simple échange de pack, sans mise à jour du code.',

    'openSource.eyebrow': 'Code libre',
    'openSource.title': 'Ouvert par nature. Licence Apache-2.0.',
    'openSource.body':
      'Tout le code de Komz — applications iOS, Android, bureau, CLI et contrat de modèle — est public sur GitHub. Les locuteurs bretons natifs sont chaleureusement invités à contribuer la traduction bretonne (br) de l’interface.',
    'openSource.badge': 'Apache-2.0 · 100 % public',
    'openSource.link1.title': 'Code source',
    'openSource.link1.meta': 'Synapsr/Komz sur GitHub',
    'openSource.link2.title': 'Contrat de modèle ouvert',
    'openSource.link2.meta': 'docs/model-contract.md',
    'openSource.link3.title': 'Confidentialité',
    'openSource.link3.meta': 'docs/privacy.md',
    'openSource.link4.title': 'Contribuer & traduction bretonne',
    'openSource.link4.meta': 'CONTRIBUTING.md',

    'about.eyebrow': 'Qui sommes-nous',
    'about.title': 'Porté par Synapsr et Lumy, à Brest.',
    'about.subtitle':
      'Une même équipe brestoise réunie autour de l’open source, de l’IA éthique et du souverain pour préserver et faire vivre la langue bretonne.',
    'about.synapsr.name': 'Synapsr',
    'about.synapsr.domain': 'synapsr.io',
    'about.synapsr.badge': 'Brest · Open source & IA éthique',
    'about.synapsr.description':
      'Laboratoire tech et collectif open source à Brest dédié aux produits libres et à une IA éthique et collaborative, développés publiquement avec la communauté.',
    'about.synapsr.github': 'GitHub Synapsr',
    'about.lumy.name': 'Lumy',
    'about.lumy.domain': 'lumy.bzh',
    'about.lumy.badge': 'Brest · Agence web, SaaS & cloud',
    'about.lumy.description':
      'Agence technique brestoise dédiée aux plateformes web et SaaS complexes, créatrice de LumyRadio (20+ radios associatives bretonnes) et LumyCloud (cloud souverain français).',
    'about.lumy.radio': 'LumyRadio',
    'about.lumy.cloud': 'LumyCloud',
    'about.initiative.title': 'Issu du projet d’IA bretonne open source',
    'about.initiative.body':
      'Grâce aux ~27 000 heures d’audio en breton de 20+ radios associatives partenaires (LumyRadio) et aux annotations collaboratives sur Selaou, l’équipe entraîne des modèles bretons libres — que Komz met dans votre poche, 100 % hors ligne.',
    'about.initiative.synapseCta': 'Découvrir synapse.radios.bzh',
    'about.initiative.selaouCta': 'Annoter sur Selaou',

    'footer.titleBefore': 'Votre voix, votre appareil, ',
    'footer.titleHighlight': 'en toute liberté',
    'footer.titleAfter': '.',
    'footer.subtitle':
      'Gratuit, hors ligne et open source — construit à Brest pour faire vivre le breton au quotidien.',
    'footer.ctaDownload': 'Télécharger Komz',
    'footer.ctaGithub': 'GitHub',
    'footer.linkAbout': 'Qui sommes-nous',
    'footer.linkGithub': 'GitHub',
    'footer.linkPrivacy': 'Confidentialité',
    'footer.linkContributing': 'Contribuer',
    'footer.madeBy': 'Synapsr & Lumy — Brest',
  },
  en: {
    'meta.title': 'Komz — Offline, open-source Breton speech-to-text',
    'meta.description':
      'Speak, your text appears, 100% offline on iPhone, Android, Mac, Windows, and Linux. Free, Apache-2.0 open source, no account or cloud. Built in Brest by Synapsr.',

    'nav.download': 'Download',
    'nav.openSource': 'Open source',
    'nav.about': 'About',
    'nav.toggleThemeToDark': 'Switch to dark theme',
    'nav.toggleThemeToLight': 'Switch to light theme',
    'nav.switchLang': 'Switch language',

    'hero.titleBefore': 'Speak. Your text appears, ',
    'hero.titleHighlight': 'offline',
    'hero.titleAfter': '.',
    'hero.subtitle':
      '100% local Breton speech-to-text on iPhone, Android, Mac, Windows, and Linux. Free, no account, no cloud.',
    'hero.ctaDownloadDefault': 'Download Komz',
    'hero.ctaDownloadPlatform': 'Download for {platform}',
    'hero.ctaSource': 'View source (Apache-2.0)',
    'hero.facts': 'Free · Open source Apache-2.0 · 100% on-device · Zero accounts',

    'platform.ios': 'iPhone',
    'platform.android': 'Android',
    'platform.macos': 'macOS',
    'platform.windows': 'Windows',
    'platform.linux': 'Linux',

    'preview.modeDesktop': 'Desktop',
    'preview.modeIphone': 'iPhone',
    'preview.navRecord': 'Record',
    'preview.navHistory': 'History',
    'preview.navSettings': 'Settings',
    'preview.statusLive': 'Live · Offline',
    'preview.packLabel': 'Local model · sherpa-onnx',
    'preview.committed1': 'Good morning from Brest harbor. ',
    'preview.committed2': 'The sea is calm across the bay today',
    'preview.provisional': ' and the tide is rising gently…',
    'preview.copyLabel': 'Copy',
    'preview.ariaLabel': 'Live preview of the Komz dictation interface',

    'simplicity.eyebrow': 'Simplicity & privacy',
    'simplicity.title': 'Just your voice and your words.',
    'simplicity.p1.title': 'Open, speak, copy',
    'simplicity.p1.body':
      'A calm, focused interface built around one action: dictate from your microphone or import an audio file, with live progressive text.',
    'simplicity.p2.title': '100% offline on your device',
    'simplicity.p2.body':
      'Powered by embedded sherpa-onnx and Silero VAD. Your voice never touches a server — no accounts, no cloud, no telemetry.',
    'simplicity.p3.title': 'Built for Breton, improved together',
    'simplicity.p3.body':
      'Created in Brest by Synapsr. The open Breton model is being trained; temporary French models let you try Komz today, and optional opted-in feedback (unchecked by default) helps train the open model.',

    'download.eyebrow': 'Download',
    'download.title': 'Ready on all your devices.',
    'download.subtitle':
      'Pick your platform. Download a voice model once on first launch, then everything runs completely offline.',
    'download.detectedBadge': 'Your device',

    'download.ios.name': 'iPhone (iOS)',
    'download.ios.stack': 'Native SwiftUI app',
    'download.ios.status': 'Private TestFlight beta (App Store soon)',
    'download.ios.description':
      'Built natively for iOS with fast local transcription and a calm interface.',
    'download.ios.primaryCta': 'View iOS app on GitHub',

    'download.android.name': 'Android',
    'download.android.stack': 'Native Kotlin app',
    'download.android.status': 'Google Play internal testing open',
    'download.android.description':
      'Live dictation and offline audio file import with Jetpack Compose.',
    'download.android.primaryCta': 'Join Google Play test',
    'download.android.secondaryCta': 'GitHub Releases',

    'download.desktop.name': 'Mac, Windows & Linux',
    'download.desktop.stack': 'Desktop app (Tauri 2) + komz-cli',
    'download.desktop.status': 'GitHub Releases & build from source',
    'download.desktop.description':
      'Press Space to dictate, drag and drop audio files, or transcribe from the command line.',
    'download.desktop.primaryCta': 'Download GitHub Releases',
    'download.desktop.secondaryCta': 'Build instructions',

    'download.transparencyTitle': 'About the current voice model',
    'download.transparencyBody':
      'Current builds ship with temporary French models so you can test the apps today. The open Breton model is coming soon — thanks to the open model contract, switching will be a drop-in pack swap with zero code changes.',

    'openSource.eyebrow': 'Open source',
    'openSource.title': 'Open by design. Apache-2.0 licensed.',
    'openSource.body':
      'Every part of Komz — iOS, Android, desktop apps, CLI, and model contract — is developed in the open on GitHub. Native Breton speakers are warmly welcome to contribute the Breton (br) UI translation.',
    'openSource.badge': 'Apache-2.0 · 100% public',
    'openSource.link1.title': 'Source code',
    'openSource.link1.meta': 'Synapsr/Komz on GitHub',
    'openSource.link2.title': 'Open model contract',
    'openSource.link2.meta': 'docs/model-contract.md',
    'openSource.link3.title': 'Privacy notice',
    'openSource.link3.meta': 'docs/privacy.md',
    'openSource.link4.title': 'Contribute & Breton translation',
    'openSource.link4.meta': 'CONTRIBUTING.md',

    'about.eyebrow': 'Who we are',
    'about.title': 'Built by Synapsr and Lumy, in Brest.',
    'about.subtitle':
      'One Brest-based team united around open source, ethical AI, and digital sovereignty to preserve and support the Breton language.',
    'about.synapsr.name': 'Synapsr',
    'about.synapsr.domain': 'synapsr.io',
    'about.synapsr.badge': 'Brest · Open source & ethical AI',
    'about.synapsr.description':
      'A Brest-based tech lab and open-source collective building free software and ethical, collaborative AI openly with the community.',
    'about.synapsr.github': 'Synapsr on GitHub',
    'about.lumy.name': 'Lumy',
    'about.lumy.domain': 'lumy.bzh',
    'about.lumy.badge': 'Brest · Web, SaaS & sovereign cloud',
    'about.lumy.description':
      'A Brest technical agency building complex web and SaaS platforms, and creator of LumyRadio (used by 20+ Breton community radios) and LumyCloud (French sovereign cloud).',
    'about.lumy.radio': 'LumyRadio',
    'about.lumy.cloud': 'LumyCloud',
    'about.initiative.title': 'Part of the open-source Breton AI initiative',
    'about.initiative.body':
      'Powered by ~27,000 hours of Breton audio from over 20 community radio partners (LumyRadio) and collaborative speaker annotations on Selaou, the team trains open Breton transcription models — which Komz puts in your pocket, 100% offline.',
    'about.initiative.synapseCta': 'Explore synapse.radios.bzh',
    'about.initiative.selaouCta': 'Annotate on Selaou',

    'footer.titleBefore': 'Your voice, your device, ',
    'footer.titleHighlight': 'completely free',
    'footer.titleAfter': '.',
    'footer.subtitle':
      'Free, offline, and open source — built in Brest to bring Breton speech-to-text to everyday life.',
    'footer.ctaDownload': 'Download Komz',
    'footer.ctaGithub': 'GitHub',
    'footer.linkAbout': 'About',
    'footer.linkGithub': 'GitHub',
    'footer.linkPrivacy': 'Privacy',
    'footer.linkContributing': 'Contribute',
    'footer.madeBy': 'Synapsr & Lumy — Brest',
  },
} as const;

export type TranslationKey = keyof typeof translations.fr;

export function t(
  locale: Locale,
  key: TranslationKey,
  params?: Record<string, string>
): string {
  const value: string = translations[locale][key];
  if (!params) return value;
  return Object.entries(params).reduce(
    (acc, [paramKey, paramValue]) => acc.replaceAll(`{${paramKey}}`, paramValue),
    value
  );
}

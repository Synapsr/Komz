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
      'La dictée vocale bretonne, directement sur votre iPhone, Android ou ordinateur. Gratuit, sans compte et sans Internet.',
    'hero.ctaDownloadDefault': 'Télécharger Komz',
    'hero.ctaDownloadPlatform': 'Télécharger pour {platform}',
    'hero.ctaSource': 'Voir le code (Apache-2.0)',
    'hero.facts': 'Gratuit · Open source Apache-2.0 · 100 % sur l’appareil · Zéro compte',

    'platform.ios': 'iPhone',
    'platform.android': 'Android',
    'platform.macos': 'macOS',
    'platform.windows': 'Windows',
    'platform.linux': 'Linux',

    'preview.modeDesktop': 'Ordinateur',
    'preview.modePhone': 'Téléphone',
    'preview.navRecord': 'Enregistrer',
    'preview.navHistory': 'Historique',
    'preview.history1.title': 'Liste du marché',
    'preview.history1.time': 'Hier',
    'preview.history2.title': 'Message à Yann',
    'preview.history2.time': 'Mar.',
    'preview.history3.title': 'Recette de far',
    'preview.history3.time': 'Lun.',
    'preview.offlineBadge': 'Sans Internet',
    'preview.offlineFull': '100 % hors ligne · Sans Internet',
    'preview.phoneStatusOffline': 'Hors ligne',
    'preview.statusRecording': 'Enregistrement en cours',
    'preview.statusReady': 'Texte prêt',
    'preview.sample1':
      'Demat ! Je passe au marché de Brest ce matin, je prends du pain frais et je rentre pour midi.',
    'preview.sample2':
      'Pense à prendre un ciré, le vent se lève sur la rade et la marée monte vite cet après-midi.',
    'preview.actionStop': 'Arrêter',
    'preview.actionSpeak': 'Parler',
    'preview.actionCopyDesktop': 'Copier le texte',
    'preview.actionCopyMobile': 'Copier',
    'preview.actionCopied': 'Copié !',
    'preview.actionImportDesktop': 'Importer un audio',
    'preview.actionImportMobile': 'Audio',
    'preview.actionShare': 'Partager',
    'preview.hintStop': 'Appuyer pour arrêter',
    'preview.hintSpeak': 'Appuyer pour parler',
    'preview.demoImportNotice':
      'Dans l’application, choisissez un fichier audio pour obtenir tout le texte.',
    'preview.demoShareNotice':
      'Dans l’application, envoyez votre texte par message ou par e-mail en un geste.',
    'preview.ariaLabel': 'Aperçu interactif de l’application Komz',

    'simplicity.eyebrow': 'Simplicité & confidentialité',
    'simplicity.title': 'Juste votre voix et vos mots.',
    'simplicity.p1.title': 'Ouvrez, parlez, copiez',
    'simplicity.p1.body':
      'Une interface minimaliste pensée pour aller à l’essentiel : dictez au micro ou importez un fichier audio, avec affichage progressif en direct.',
    'simplicity.p2.title': '100 % hors ligne sur l’appareil',
    'simplicity.p2.body':
      'Tout reste sur votre téléphone ou votre ordinateur. Votre voix n’est jamais envoyée sur Internet, il n’y a ni compte à créer ni suivi publicitaire.',
    'simplicity.p3.title': 'Conçu pour le breton, amélioré ensemble',
    'simplicity.p3.body':
      'Créé à Brest par Synapsr. La voix bretonne est en cours d’apprentissage ; vous pouvez déjà essayer Komz en français aujourd’hui, et si vous le souhaitez, envoyer une correction pour aider à améliorer le breton (rien ne part sans votre accord).',

    'download.eyebrow': 'Télécharger',
    'download.title': 'Disponible sur tous vos appareils.',
    'download.subtitle':
      'Choisissez votre appareil. L’application télécharge la voix une seule fois au premier lancement, puis tout fonctionne sans Internet.',
    'download.detectedBadge': 'Votre appareil',

    'download.ios.name': 'iPhone',
    'download.ios.subtitle': 'Téléphone Apple',
    'download.ios.status': 'Bientôt sur l’App Store',
    'download.ios.description':
      'Parlez dans votre téléphone ou importez un enregistrement : le texte s’affiche aussitôt, même sans réseau.',
    'download.ios.primaryCta': 'Suivre la sortie iPhone',

    'download.android.name': 'Android',
    'download.android.subtitle': 'Samsung, Google, Xiaomi…',
    'download.android.status': 'Disponible en avant-première',
    'download.android.description':
      'Dictez en direct ou transformez un fichier audio en texte, directement sur votre téléphone et sans connexion.',
    'download.android.primaryCta': 'Installer sur Google Play',
    'download.android.secondaryCta': 'Fichiers de téléchargement',

    'download.desktop.name': 'Ordinateur',
    'download.desktop.subtitle': 'Mac, Windows et Linux',
    'download.desktop.status': 'Gratuit · Sans inscription',
    'download.desktop.description':
      'Appuyez sur la barre Espace pour parler, ou glissez un fichier audio dans la fenêtre pour récupérer tout le texte.',
    'download.desktop.primaryCta': 'Télécharger pour ordinateur',
    'download.desktop.secondaryCta': 'Aide à l’installation',

    'download.transparencyTitle': 'Et la voix en breton ?',
    'download.transparencyBody':
      'La reconnaissance du breton est encore en cours d’apprentissage. En attendant, Komz fonctionne déjà en français pour vous permettre d’essayer l’application dès aujourd’hui : dès que le breton sera prêt, il s’ajoutera simplement depuis l’application.',

    'openSource.eyebrow': 'Code libre',
    'openSource.title': 'Ouvert par nature. Licence Apache-2.0.',
    'openSource.body':
      'Tout le code de Komz — applications téléphone et ordinateur — est public et open source sur GitHub. Les locuteurs bretons sont chaleureusement invités à contribuer à la traduction en breton de l’application.',
    'openSource.badge': 'Apache-2.0 · 100 % public',
    'openSource.link1.title': 'Code source',
    'openSource.link1.meta': 'Synapsr/Komz sur GitHub',
    'openSource.link2.title': 'Fonctionnement des voix',
    'openSource.link2.meta': 'docs/model-contract.md',
    'openSource.link3.title': 'Respect de la vie privée',
    'openSource.link3.meta': 'docs/privacy.md',
    'openSource.link4.title': 'Contribuer & traduction bretonne',
    'openSource.link4.meta': 'CONTRIBUTING.md',

    'about.eyebrow': 'Qui sommes-nous',
    'about.title': 'Porté par Synapsr et Lumy, à Brest.',
    'about.subtitle':
      'Une même équipe brestoise réunie autour du logiciel libre et d’une IA éthique et souveraine pour préserver et faire vivre la langue bretonne.',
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
      'Breton voice-to-text, right on your iPhone, Android phone, or computer. Free, no account, and no Internet required.',
    'hero.ctaDownloadDefault': 'Download Komz',
    'hero.ctaDownloadPlatform': 'Download for {platform}',
    'hero.ctaSource': 'View source (Apache-2.0)',
    'hero.facts': 'Free · Open source Apache-2.0 · 100% on-device · Zero accounts',

    'platform.ios': 'iPhone',
    'platform.android': 'Android',
    'platform.macos': 'macOS',
    'platform.windows': 'Windows',
    'platform.linux': 'Linux',

    'preview.modeDesktop': 'Computer',
    'preview.modePhone': 'Phone',
    'preview.navRecord': 'Record',
    'preview.navHistory': 'History',
    'preview.history1.title': 'Market list',
    'preview.history1.time': 'Yesterday',
    'preview.history2.title': 'Note to Yann',
    'preview.history2.time': 'Tue',
    'preview.history3.title': 'Far breton recipe',
    'preview.history3.time': 'Mon',
    'preview.offlineBadge': 'No Internet',
    'preview.offlineFull': '100% offline · No Internet',
    'preview.phoneStatusOffline': 'Offline',
    'preview.statusRecording': 'Recording',
    'preview.statusReady': 'Text ready',
    'preview.sample1':
      'Demat! I am heading to the Brest market this morning, picking up fresh bread and coming home for lunch.',
    'preview.sample2':
      'Remember to bring a raincoat, the wind is picking up across the bay and the tide is rising fast.',
    'preview.actionStop': 'Stop',
    'preview.actionSpeak': 'Speak',
    'preview.actionCopyDesktop': 'Copy text',
    'preview.actionCopyMobile': 'Copy',
    'preview.actionCopied': 'Copied!',
    'preview.actionImportDesktop': 'Import audio',
    'preview.actionImportMobile': 'Audio',
    'preview.actionShare': 'Share',
    'preview.hintStop': 'Tap to stop',
    'preview.hintSpeak': 'Tap to speak',
    'preview.demoImportNotice':
      'In the app, pick any audio recording to turn it into text.',
    'preview.demoShareNotice':
      'In the app, send your text by message or email in one tap.',
    'preview.ariaLabel': 'Interactive preview of the Komz app',

    'simplicity.eyebrow': 'Simplicity & privacy',
    'simplicity.title': 'Just your voice and your words.',
    'simplicity.p1.title': 'Open, speak, copy',
    'simplicity.p1.body':
      'A calm, focused interface built around one action: dictate from your microphone or import an audio file, with live progressive text.',
    'simplicity.p2.title': '100% offline on your device',
    'simplicity.p2.body':
      'Everything stays on your phone or computer. Your voice is never sent over the Internet, with no account to create and no tracking.',
    'simplicity.p3.title': 'Built for Breton, improved together',
    'simplicity.p3.body':
      'Created in Brest by Synapsr. The Breton voice is currently being trained; you can already try Komz in French today, and if you choose to, share a correction to help improve Breton (nothing is ever sent without your consent).',

    'download.eyebrow': 'Download',
    'download.title': 'Ready on all your devices.',
    'download.subtitle':
      'Choose your device. The app downloads the voice once on first launch, then everything works without Internet.',
    'download.detectedBadge': 'Your device',

    'download.ios.name': 'iPhone',
    'download.ios.subtitle': 'Apple phone',
    'download.ios.status': 'Coming soon to the App Store',
    'download.ios.description':
      'Speak into your phone or open an audio recording: your text appears right away, even without signal.',
    'download.ios.primaryCta': 'Follow the iPhone release',

    'download.android.name': 'Android',
    'download.android.subtitle': 'Samsung, Google, Pixel…',
    'download.android.status': 'Early access available',
    'download.android.description':
      'Dictate live or turn an audio recording into text, right on your phone with no Internet connection.',
    'download.android.primaryCta': 'Install from Google Play',
    'download.android.secondaryCta': 'Direct downloads',

    'download.desktop.name': 'Computer',
    'download.desktop.subtitle': 'Mac, Windows & Linux',
    'download.desktop.status': 'Free · No account needed',
    'download.desktop.description':
      'Press the Space bar to speak, or drop an audio file into the window to get the full text.',
    'download.desktop.primaryCta': 'Download for computer',
    'download.desktop.secondaryCta': 'Installation help',

    'download.transparencyTitle': 'What about Breton?',
    'download.transparencyBody':
      'The Breton voice model is still being trained. In the meantime, Komz already works in French so you can try the app today — as soon as Breton is ready, you will be able to add it straight from the app.',

    'openSource.eyebrow': 'Open source',
    'openSource.title': 'Open by design. Apache-2.0 licensed.',
    'openSource.body':
      'Every part of Komz — phone and computer apps — is open source and public on GitHub. Native Breton speakers are warmly welcome to contribute the Breton translation of the app.',
    'openSource.badge': 'Apache-2.0 · 100% public',
    'openSource.link1.title': 'Source code',
    'openSource.link1.meta': 'Synapsr/Komz on GitHub',
    'openSource.link2.title': 'How voice models work',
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

export type Locale = 'fr' | 'en';

export const SUPPORTED_LOCALES: readonly Locale[] = ['fr', 'en'] as const;

export function isLocale(value: string): value is Locale {
  return value === 'fr' || value === 'en';
}

export const APP_LINKS = {
  appStore: 'https://apps.apple.com/fr/app/komz/id6842422971',
  googlePlay: 'https://play.google.com/store/apps/details?id=io.synapsr.komz',
  desktopRelease: 'https://github.com/Synapsr/Komz/releases/latest',
} as const;

const fr = {
  // Header & Navigation
  'nav.try': 'Tester',
  'nav.app': 'L’application',
  'nav.study': 'Étude CNRS',
  'nav.homeAria': 'Retour à l’accueil Komz',
  'nav.themeLight': 'Passer en mode clair',
  'nav.themeDark': 'Passer en mode sombre',
  'nav.langLabel': 'Choisir la langue',

  // Hero & STT Tester
  'hero.badge': 'Étude scientifique CNRS · Transcription vocale du breton',
  'hero.title': 'Testez la transcription vocale du breton',
  'hero.subtitle':
    'Parlez au micro ou importez un extrait audio pour essayer l’outil en direct, puis partagez librement votre point de vue dans le cadre de l’étude scientifique.',
  'tester.modeMic': 'Parler au micro',
  'tester.modeFile': 'Envoyer un fichier audio',
  'tester.langLabel': 'Langue parlée',
  'tester.langBr': 'Breton',
  'tester.langFr': 'Français',
  'tester.micStart': 'Appuyez pour parler',
  'tester.micStop': 'Arrêter et transcrire',
  'tester.micHint': 'Jusqu’à 2 minutes · Traitement immédiat sans compte',
  'tester.recording': 'Enregistrement en cours…',
  'tester.fileTitle': 'Glissez un fichier audio ici ou cliquez pour choisir',
  'tester.fileHint': 'WAV, MP3, M4A, OGG, WebM ou FLAC · 15 Mo max · 2 min max',
  'tester.fileButton': 'Choisir un fichier',
  'tester.transcribing': 'Transcription en cours…',
  'tester.transcribingSub': 'Analyse de votre extrait audio en direct.',
  'tester.resultLabel': 'Texte transcrit',
  'tester.resultEmpty': 'Aucun texte n’a pu être détecté dans cet extrait audio.',
  'tester.copy': 'Copier',
  'tester.copied': 'Copié',
  'tester.retry': 'Nouvel essai',
  'tester.studyCta': 'Vous avez testé ? Donnez votre avis pour l’étude CNRS',
  'tester.privacyNote':
    'Aucun compte requis. Votre enregistrement audio n’est pas conservé après transcription.',
  'tester.errMicDenied':
    'L’accès au microphone a été refusé. Autorisez le micro dans votre navigateur ou importez un fichier audio.',
  'tester.errMicUnsupported':
    'L’enregistrement au microphone n’est pas disponible sur ce navigateur. Vous pouvez importer un fichier audio.',
  'tester.errFileTooLarge': 'Ce fichier dépasse la limite de 15 Mo.',
  'tester.errAudioTooLong': 'L’extrait audio dépasse la durée maximale de 2 minutes.',
  'tester.errRateLimit':
    'Trop d’essais sur une courte période. Patientez un instant ou installez l’application hors ligne ci-dessous.',
  'tester.errGeneric':
    'La transcription n’a pas pu aboutir pour le moment. Réessayez dans quelques instants.',

  // Section "Aller plus loin" — Application
  'app.eyebrow': 'L’application Komz',
  'app.title': 'Vous voulez aller plus loin ?',
  'app.subtitle':
    'Pour dicter au quotidien sans limite de durée ni connexion Internet, Komz existe aussi en application gratuite sur téléphone et ordinateur.',
  'app.point1': 'Installez Komz sur votre téléphone ou votre ordinateur.',
  'app.point2': 'Fonctionne directement sur votre appareil : hors ligne, votre voix reste chez vous.',
  'app.point3': 'Gratuit, sans compte et ouvert.',
  'app.iosTitle': 'iPhone & iPad',
  'app.iosDesc': 'Disponible gratuitement sur l’App Store.',
  'app.iosCta': 'Ouvrir l’App Store',
  'app.androidTitle': 'Android',
  'app.androidDesc': 'Disponible gratuitement sur Google Play.',
  'app.androidCta': 'Ouvrir Google Play',
  'app.desktopTitle': 'Ordinateur',
  'app.desktopDesc': 'macOS, Windows et Linux.',
  'app.desktopCta': 'Télécharger',

  // Section Étude CNRS
  'study.eyebrow': 'Recherche scientifique · CNRS',
  'study.pilotNote':
    'Étude qualitative pilotée par Mélanie Jouitteau (CNRS) — enseignement en maternelle/école, médias, recherche, développement, locuteur·rices… Il ne s’agit pas de noter l’outil, mais de recueillir librement vos observations, bénéfices envisagés et points de vigilance.',
  'study.dedicatedLink': 'Ouvrir la page dédiée au questionnaire',
  'study.backHome': 'Retour au test de transcription',
  'study.loading': 'Chargement du questionnaire…',
  'study.fallbackNotice':
    'Le serveur de l’étude est momentanément injoignable : le questionnaire s’affiche en mode hors ligne.',
  'study.closedTitle': 'Le questionnaire est actuellement fermé',
  'study.closedBody':
    'La collecte de réponses est temporairement clôturée par l’équipe de recherche. Merci pour votre intérêt.',
  'study.requiredBadge': 'Requis',
  'study.optionalBadge': 'Facultatif',
  'study.shortPlaceholder': 'Votre réponse…',
  'study.longPlaceholder': 'Partagez librement votre point de vue, vos exemples ou vos réserves…',
  'study.emailLabel': 'Adresse e-mail (facultatif)',
  'study.emailHelp':
    'Uniquement si vous souhaitez être informé·e de la publication des résultats de l’étude.',
  'study.emailPlaceholder': 'nom@exemple.fr',
  'study.submit': 'Envoyer mes réponses',
  'study.submitting': 'Envoi en cours…',
  'study.errConsent': 'Merci de cocher la case de consentement avant d’envoyer vos réponses.',
  'study.errRequired': 'Merci de répondre à toutes les questions obligatoires.',
  'study.errEmail': 'Veuillez saisir une adresse e-mail valide ou laisser le champ vide.',
  'study.errRateLimit': 'Plusieurs envois ont déjà été enregistrés récemment. Réessayez plus tard.',
  'study.errSubmit': 'Impossible d’enregistrer vos réponses pour le moment. Réessayez dans un instant.',
  'study.successTitle': 'Merci beaucoup pour votre contribution',
  'study.successBody':
    'Vos réponses ont bien été enregistrées pour l’étude scientifique CNRS. Elles seront analysées de manière anonymisée.',
  'study.successAnother': 'Envoyer une autre réponse',
  'study.testedPill': 'Essai de transcription effectué sur cette page',

  // Admin page
  'admin.eyebrow': 'Administration de l’étude CNRS',
  'admin.title': 'Espace chercheuse',
  'admin.loginSubtitle':
    'Saisissez votre clé d’accès pour modifier les questions du questionnaire et exporter les réponses.',
  'admin.tokenLabel': 'Clé d’accès',
  'admin.tokenPlaceholder': 'Collez la clé d’administration…',
  'admin.loginButton': 'Se connecter',
  'admin.loggingIn': 'Vérification…',
  'admin.errUnauthorized': 'Clé d’accès invalide. Vérifiez la clé saisie et réessayez.',
  'admin.errUnavailable': 'Impossible de joindre le serveur de l’étude.',
  'admin.logout': 'Déconnexion',
  'admin.tabQuestions': 'Questions & Texte',
  'admin.tabResponses': 'Réponses',
  'admin.statusOpen': 'Questionnaire ouvert aux réponses',
  'admin.statusClosed': 'Questionnaire fermé',
  'admin.studyTextsHeading': 'Textes d’introduction et consentement',
  'admin.titleFr': 'Titre (FR)',
  'admin.titleEn': 'Titre (EN)',
  'admin.introFr': 'Introduction (FR)',
  'admin.introEn': 'Introduction (EN)',
  'admin.consentFr': 'Texte de consentement (FR)',
  'admin.consentEn': 'Texte de consentement (EN)',
  'admin.questionsHeading': 'Questions du questionnaire',
  'admin.addQuestion': 'Ajouter une question',
  'admin.saveConfig': 'Enregistrer les modifications',
  'admin.saving': 'Enregistrement…',
  'admin.savedSuccess': 'Configuration enregistrée et publiée sur komz.bzh.',
  'admin.saveError': 'Erreur lors de l’enregistrement.',
  'admin.qId': 'Identifiant (colonne CSV)',
  'admin.qType': 'Type de champ',
  'admin.qRequired': 'Obligatoire',
  'admin.qLabelFr': 'Libellé (FR)',
  'admin.qLabelEn': 'Libellé (EN)',
  'admin.qHelpFr': 'Texte d’aide (FR, facultatif)',
  'admin.qHelpEn': 'Texte d’aide (EN, facultatif)',
  'admin.qOptions': 'Options de réponse',
  'admin.addOption': 'Ajouter une option',
  'admin.optValue': 'Code',
  'admin.optFr': 'Libellé FR',
  'admin.optEn': 'Libellé EN',
  'admin.typeShortText': 'Texte court',
  'admin.typeLongText': 'Texte long',
  'admin.typeSingleChoice': 'Choix unique',
  'admin.typeMultiChoice': 'Choix multiple',
  'admin.moveUp': 'Monter',
  'admin.moveDown': 'Descendre',
  'admin.deleteQuestion': 'Supprimer',
  'admin.responsesCount': 'réponses enregistrées',
  'admin.responseSingle': 'réponse enregistrée',
  'admin.refresh': 'Actualiser',
  'admin.exportCsv': 'Exporter en CSV',
  'admin.exportJson': 'Exporter en JSON',
  'admin.noResponses': 'Aucune réponse enregistrée pour le moment.',
  'admin.deleteResponse': 'Supprimer cette réponse',
  'admin.confirmDelete': 'Supprimer définitivement cette réponse ?',
  'admin.testedYes': 'A testé la transcription',
  'admin.testedNo': 'N’a pas testé sur la page',

  // Footer
  'footer.tagline': 'Komz — Transcription vocale du breton · Étude scientifique CNRS',
  'footer.privacy': 'Confidentialité : les extraits audio testés sur cette page ne sont jamais conservés.',
  'footer.studyLink': 'Questionnaire CNRS',
  'footer.adminLink': 'Accès chercheuse',
} as const;

export type TranslationKey = keyof typeof fr;

const en: Record<TranslationKey, string> = {
  // Header & Navigation
  'nav.try': 'Try it',
  'nav.app': 'The app',
  'nav.study': 'CNRS Study',
  'nav.homeAria': 'Back to Komz home',
  'nav.themeLight': 'Switch to light mode',
  'nav.themeDark': 'Switch to dark mode',
  'nav.langLabel': 'Select language',

  // Hero & STT Tester
  'hero.badge': 'CNRS Scientific Study · Breton Speech-to-Text',
  'hero.title': 'Try Breton speech-to-text',
  'hero.subtitle':
    'Speak into your microphone or upload an audio clip to try speech-to-text live, then freely share your perspective for the CNRS scientific study.',
  'tester.modeMic': 'Speak into microphone',
  'tester.modeFile': 'Upload an audio file',
  'tester.langLabel': 'Spoken language',
  'tester.langBr': 'Breton',
  'tester.langFr': 'French',
  'tester.micStart': 'Click to speak',
  'tester.micStop': 'Stop & transcribe',
  'tester.micHint': 'Up to 2 minutes · Instant transcription, no account needed',
  'tester.recording': 'Recording…',
  'tester.fileTitle': 'Drop an audio file here or click to browse',
  'tester.fileHint': 'WAV, MP3, M4A, OGG, WebM, or FLAC · 15 MB max · 2 min max',
  'tester.fileButton': 'Choose a file',
  'tester.transcribing': 'Transcribing…',
  'tester.transcribingSub': 'Processing your audio clip live.',
  'tester.resultLabel': 'Transcribed text',
  'tester.resultEmpty': 'No speech was detected in this audio clip.',
  'tester.copy': 'Copy',
  'tester.copied': 'Copied',
  'tester.retry': 'Try again',
  'tester.studyCta': 'Tried it out? Share your perspective for the CNRS study',
  'tester.privacyNote':
    'No account required. Your audio recording is never stored after transcription.',
  'tester.errMicDenied':
    'Microphone permission was denied. Allow microphone access in your browser or upload an audio file instead.',
  'tester.errMicUnsupported':
    'Microphone recording is not supported in this browser. You can upload an audio file instead.',
  'tester.errFileTooLarge': 'This file exceeds the 15 MB size limit.',
  'tester.errAudioTooLong': 'This audio clip exceeds the 2-minute duration limit.',
  'tester.errRateLimit':
    'Too many attempts in a short time. Please wait a moment or install the offline app below.',
  'tester.errGeneric': 'Transcription could not be completed right now. Please try again shortly.',

  // Section "Want to go further?" — App
  'app.eyebrow': 'The Komz app',
  'app.title': 'Want to go further?',
  'app.subtitle':
    'For everyday dictation with no time limit and no internet connection required, Komz is also available as a free app for phone and computer.',
  'app.point1': 'Install Komz on your phone or computer.',
  'app.point2': 'Runs directly on your device: offline, your voice stays with you.',
  'app.point3': 'Free, no account required, and open.',
  'app.iosTitle': 'iPhone & iPad',
  'app.iosDesc': 'Free on the App Store.',
  'app.iosCta': 'Open App Store',
  'app.androidTitle': 'Android',
  'app.androidDesc': 'Free on Google Play.',
  'app.androidCta': 'Open Google Play',
  'app.desktopTitle': 'Computer',
  'app.desktopDesc': 'macOS, Windows, and Linux.',
  'app.desktopCta': 'Download',

  // Section CNRS Study
  'study.eyebrow': 'Scientific Research · CNRS',
  'study.pilotNote':
    'Qualitative study led by Mélanie Jouitteau (CNRS) — preschool & school teaching, media, research, software development, speakers… This is not about rating the tool, but gathering open observations, envisioned benefits, and concerns.',
  'study.dedicatedLink': 'Open standalone questionnaire page',
  'study.backHome': 'Back to speech-to-text test',
  'study.loading': 'Loading questionnaire…',
  'study.fallbackNotice':
    'The study server is temporarily unreachable: showing the questionnaire in offline fallback mode.',
  'study.closedTitle': 'The questionnaire is currently closed',
  'study.closedBody':
    'Response collection is temporarily closed by the research team. Thank you for your interest.',
  'study.requiredBadge': 'Required',
  'study.optionalBadge': 'Optional',
  'study.shortPlaceholder': 'Your answer…',
  'study.longPlaceholder': 'Freely share your thoughts, examples, or concerns…',
  'study.emailLabel': 'Email address (optional)',
  'study.emailHelp': 'Only if you would like to be notified when the study results are published.',
  'study.emailPlaceholder': 'name@example.com',
  'study.submit': 'Submit my responses',
  'study.submitting': 'Submitting…',
  'study.errConsent': 'Please check the research consent box before submitting.',
  'study.errRequired': 'Please answer all required questions.',
  'study.errEmail': 'Please enter a valid email address or leave the field blank.',
  'study.errRateLimit': 'Several submissions were recently recorded from your connection. Please try again later.',
  'study.errSubmit': 'Unable to record your responses right now. Please try again shortly.',
  'study.successTitle': 'Thank you very much for participating',
  'study.successBody':
    'Your responses have been recorded for the CNRS scientific study and will be analyzed anonymously.',
  'study.successAnother': 'Submit another response',
  'study.testedPill': 'Speech-to-text test completed on this page',

  // Admin page
  'admin.eyebrow': 'CNRS Study Administration',
  'admin.title': 'Researcher workspace',
  'admin.loginSubtitle':
    'Enter your access key to edit the study questions and export participant responses.',
  'admin.tokenLabel': 'Access key',
  'admin.tokenPlaceholder': 'Paste the administration key…',
  'admin.loginButton': 'Sign in',
  'admin.loggingIn': 'Verifying…',
  'admin.errUnauthorized': 'Invalid access key. Please check your key and try again.',
  'admin.errUnavailable': 'Unable to reach the study server.',
  'admin.logout': 'Sign out',
  'admin.tabQuestions': 'Questions & Copy',
  'admin.tabResponses': 'Responses',
  'admin.statusOpen': 'Questionnaire open to responses',
  'admin.statusClosed': 'Questionnaire closed',
  'admin.studyTextsHeading': 'Introduction and consent copy',
  'admin.titleFr': 'Title (FR)',
  'admin.titleEn': 'Title (EN)',
  'admin.introFr': 'Introduction (FR)',
  'admin.introEn': 'Introduction (EN)',
  'admin.consentFr': 'Consent text (FR)',
  'admin.consentEn': 'Consent text (EN)',
  'admin.questionsHeading': 'Questionnaire items',
  'admin.addQuestion': 'Add question',
  'admin.saveConfig': 'Save changes',
  'admin.saving': 'Saving…',
  'admin.savedSuccess': 'Configuration saved and published on komz.bzh.',
  'admin.saveError': 'Error saving configuration.',
  'admin.qId': 'Identifier (CSV column)',
  'admin.qType': 'Field type',
  'admin.qRequired': 'Required',
  'admin.qLabelFr': 'Label (FR)',
  'admin.qLabelEn': 'Label (EN)',
  'admin.qHelpFr': 'Help text (FR, optional)',
  'admin.qHelpEn': 'Help text (EN, optional)',
  'admin.qOptions': 'Choice options',
  'admin.addOption': 'Add option',
  'admin.optValue': 'Code',
  'admin.optFr': 'Label FR',
  'admin.optEn': 'Label EN',
  'admin.typeShortText': 'Short text',
  'admin.typeLongText': 'Long text',
  'admin.typeSingleChoice': 'Single choice',
  'admin.typeMultiChoice': 'Multiple choice',
  'admin.moveUp': 'Move up',
  'admin.moveDown': 'Move down',
  'admin.deleteQuestion': 'Delete',
  'admin.responsesCount': 'recorded responses',
  'admin.responseSingle': 'recorded response',
  'admin.refresh': 'Refresh',
  'admin.exportCsv': 'Export CSV',
  'admin.exportJson': 'Export JSON',
  'admin.noResponses': 'No responses recorded yet.',
  'admin.deleteResponse': 'Delete this response',
  'admin.confirmDelete': 'Permanently delete this response?',
  'admin.testedYes': 'Tested transcription on page',
  'admin.testedNo': 'Did not test on page',

  // Footer
  'footer.tagline': 'Komz — Breton Speech-to-Text · CNRS Scientific Study',
  'footer.privacy': 'Privacy: audio clips tested on this page are never stored.',
  'footer.studyLink': 'CNRS Questionnaire',
  'footer.adminLink': 'Researcher access',
};

const DICTIONARIES: Record<Locale, Record<TranslationKey, string>> = { fr, en };

export function t(locale: Locale, key: TranslationKey): string {
  return DICTIONARIES[locale][key] ?? DICTIONARIES.fr[key];
}

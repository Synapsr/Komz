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
    'nav.models': 'Nos modèles',
    'nav.modelsShort': 'Modèles',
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
    'download.modelsCta': 'Découvrir nos modèles',

    'openSource.eyebrow': 'Code libre',
    'openSource.title': 'Ouvert par nature. Licence Apache-2.0.',
    'openSource.body':
      'Tout le code de Komz — applications téléphone et ordinateur — est public et open source sur GitHub. Les locuteurs bretons sont chaleureusement invités à contribuer à la traduction en breton de l’application.',
    'openSource.badge': 'Apache-2.0 · 100 % public',
    'openSource.modelsCta': 'Découvrir nos modèles',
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
    'footer.linkModels': 'Nos modèles',
    'footer.linkAbout': 'Qui sommes-nous',
    'footer.linkGithub': 'GitHub',
    'footer.linkPrivacy': 'Confidentialité',
    'footer.linkContributing': 'Contribuer',
    'footer.madeBy': 'Synapsr & Lumy — Brest',

    'models.meta.title': 'Nos modèles — Gamme vocale ouverte Komz (Mini, Pro, Max)',
    'models.meta.description':
      'Découvrez la gamme de modèles vocaux open source Komz (Komz Mini v3, Komz Pro v3, Komz Max v4) : 12× plus légers, 33× plus rapides sur CPU, zéro hallucination, bilingues breton-français.',

    'models.hero.eyebrow': 'MODÈLES OUVERTS · GAMME KOMZ',
    'models.hero.titleBefore': 'Trois modèles ouverts, pensés pour ',
    'models.hero.titleHighlight': 'le breton',
    'models.hero.titleAfter': '.',
    'models.hero.subtitle':
      'Du téléphone 100 % hors ligne au serveur haute précision : ultra-rapides, zéro hallucination, bilingues breton-français et entièrement open source.',
    'models.hero.stat1.value': '12× plus léger',
    'models.hero.stat1.detail': '136,5 Mo vs 1,6 Go (Whisper)',
    'models.hero.stat2.value': '33× plus rapide',
    'models.hero.stat2.detail': '86× temps réel sur CPU',
    'models.hero.stat3.value': '0 hallucination',
    'models.hero.stat3.detail': 'Vérifié sur silence & musique',

    'models.lineup.eyebrow': 'La gamme Komz',
    'models.lineup.title': 'Trois niveaux de puissance, un même standard ouvert.',
    'models.lineup.subtitle':
      'Chaque modèle répond à un usage précis : mobile hors ligne, desktop multilingue ou serveur haute précision.',
    'models.lineup.formatsLabel': 'Formats supportés',

    'models.mini.name': 'Komz Mini v3',
    'models.mini.badge': 'Recommandé · Mobile & CPU',
    'models.mini.status': 'Stable',
    'models.mini.meta': '115M paramètres · INT8',
    'models.mini.summary':
      'Notre modèle phare pour téléphone et ordinateur sans GPU : 12× plus léger et 33× plus rapide sur CPU que la référence Whisper.',
    'models.mini.kpi1.value': '136,5 Mo',
    'models.mini.kpi1.label': 'Poids INT8',
    'models.mini.kpi2.value': '86× RT',
    'models.mini.kpi2.label': 'CPU 4 cœurs',
    'models.mini.kpi3.value': '1 459× RT',
    'models.mini.kpi3.label': 'GPU',
    'models.mini.p1': '100 % hors ligne sur téléphone et ordinateur',
    'models.mini.p2': 'Bilingue breton + français (10,71 % WER FR radio)',
    'models.mini.p3': '0 boucle d’hallucination (10 s silence & 10 s musique)',
    'models.mini.p4': 'Bat la référence Whisper de -6,2 pts sur les dialectes (46,00 %)',

    'models.pro.name': 'Komz Pro v3',
    'models.pro.badge': 'Multilingue · 25 langues + breton',
    'models.pro.status': 'Stable',
    'models.pro.meta': '627M paramètres · NVIDIA Parakeet-TDT',
    'models.pro.summary':
      'Architecture moderne haute précision pour 25 langues européennes et le breton, rapide sur CPU et ultra-rapide sur GPU.',
    'models.pro.kpi1.value': '670,6 Mo',
    'models.pro.kpi1.label': 'Poids INT8',
    'models.pro.kpi2.value': '23× RT',
    'models.pro.kpi2.label': 'CPU 4 cœurs',
    'models.pro.kpi3.value': '540× RT',
    'models.pro.kpi3.label': 'GPU',
    'models.pro.p1': '25 langues européennes + breton dans un seul modèle',
    'models.pro.p2': 'Meilleur CER sur les dialectes Public Gold (24,14 %)',
    'models.pro.p3': '0 boucle d’hallucination · code-switching FR radio ~11 % WER',
    'models.pro.p4': 'Desktop & serveur rapide · bat le CER Whisper sur CV22 (10,74 %)',

    'models.max.name': 'Komz Max v4',
    'models.max.badge': 'Précision serveur maximale',
    'models.max.status': 'En entraînement GPU',
    'models.max.meta': '809M paramètres · Whisper-Large-v3-Turbo',
    'models.max.summary':
      'Fine-tuné sur le corpus v4 Super-Gold pour dépasser la référence externe partout et servir de modèle professeur aux futurs v4.',
    'models.max.kpi1.value': '~830 Mo',
    'models.max.kpi1.label': 'Poids INT8',
    'models.max.kpi2.value': '1,6 Go',
    'models.max.kpi2.label': 'Poids FP16',
    'models.max.kpi3.value': '809M',
    'models.max.kpi3.label': 'Paramètres',
    'models.max.p1': 'Entraîné sur 76,2 h de Gold humain + 220 h Tier-1 Platinum',
    'models.max.p2': 'Remplacement direct faster-whisper / CTranslate2',
    'models.max.p3': 'Cible : < 12–13 % Selaou · < 40 % Public Gold · < 14 % CV22',
    'models.max.p4': 'Modèle professeur (auto-distillation) pour Mini v4 & Pro v4',

    'models.benchmarks.eyebrow': 'Benchmarks transparents',
    'models.benchmarks.title': 'Mesurés sur de vraies voix bretonnes.',
    'models.benchmarks.explain':
      'Plus le taux d’erreur (WER / CER) est bas, meilleure est la transcription. Plus le facteur × RT est élevé, plus le modèle est rapide.',
    'models.benchmarks.chart1.title': 'Vitesse sur CPU',
    'models.benchmarks.chart1.hint': 'Plus haut = mieux',
    'models.benchmarks.chart1.highlight': '33× plus rapide',
    'models.benchmarks.chart2.title': 'Poids du modèle',
    'models.benchmarks.chart2.hint': 'Plus bas = mieux',
    'models.benchmarks.chart2.highlight': '12× plus léger',
    'models.benchmarks.chart3.title': 'Public Gold (WER)',
    'models.benchmarks.chart3.hint': 'Dialectes · plus bas = mieux',
    'models.benchmarks.chart3.highlight': '-6,2 pts vs Whisper',
    'models.benchmarks.baselineTag': 'Référence externe · CTranslate2',
    'models.benchmarks.recommendedTag': 'Recommandé',
    'models.benchmarks.cpu4Cores': '4 cœurs',
    'models.benchmarks.cpu8Cores': '8 cœurs',
    'models.benchmarks.bestCerNote': 'Meilleur CER : 24,14 %',
    'models.benchmarks.scrollHint': 'Faites glisser horizontalement pour voir toutes les colonnes',

    'models.table.model': 'Modèle',
    'models.table.paramsSize': 'Paramètres & taille',
    'models.table.cpuSpeed': 'CPU',
    'models.table.gpuSpeed': 'GPU',
    'models.table.selaouGold': 'Selaou Gold',
    'models.table.selaouGoldSub': 'radio réelle · WER',
    'models.table.publicGold': 'Public Gold',
    'models.table.publicGoldSub': 'dialectes · zéro biais',
    'models.table.cv22': 'Common Voice 22',
    'models.table.cv22Sub': 'WER / CER',
    'models.table.radioFr': 'Radio FR',
    'models.table.radioFrSub': 'code-switching',
    'models.table.hallucinations': 'Hallucinations',
    'models.table.hallucinationsZero': '0 boucle',
    'models.table.bf16Prefix': 'BF16 :',
    'models.table.cerPrefix': 'CER :',
    'models.table.tableCaption': 'Comparaison complète des modèles Komz face à la référence externe',

    'models.archives.toggle': 'Voir les versions archivées (Komz Mini v1, Komz Pro v2)',
    'models.archives.subtitle':
      'Premières générations entraînées sur le corpus initial 4 radios (167 h radio + 29 h Gold humain), conservées pour mesurer la progression vers v3.',

    'models.corpus.eyebrow': 'Corpus & fiabilité',
    'models.corpus.title': 'Entraîné sur tous les bretons.',
    'models.corpus.subtitle':
      'Des données issues des radios associatives bretonnes et de l’annotation humaine, conçues pour refléter la langue parlée au quotidien.',

    'models.corpus.dialects.title': '6 radios bretonnes, tous les dialectes',
    'models.corpus.dialects.body':
      'La gamme Komz apprend la diversité réelle du breton sur l’ensemble du territoire, sans se limiter à un seul accent ou parler.',
    'models.corpus.dialect.leon': 'Léon',
    'models.corpus.dialect.cornouaille': 'Cornouaille',
    'models.corpus.dialect.tregor': 'Trégor',
    'models.corpus.dialect.vannetais': 'Vannetais',
    'models.corpus.dialect.centre': 'Centre-Bretagne',
    'models.corpus.dialect.nantais': 'Pays Nantais',
    'models.corpus.evolutionTitle': 'Progression du corpus (v1 → v4)',
    'models.corpus.v1.label': 'v1 / v2',
    'models.corpus.v1.tag': 'Archives',
    'models.corpus.v1.detail': '4 radios · 167 h radio + 29 h Gold humain (Komz Mini v1, Komz Pro v2)',
    'models.corpus.v3.label': 'v3',
    'models.corpus.v3.tag': 'Stable actuel',
    'models.corpus.v3.detail': '6 radios bi-consensus · 452 h radio + 29 h Gold humain',
    'models.corpus.v4.label': 'v4',
    'models.corpus.v4.tag': 'En cours',
    'models.corpus.v4.detail':
      'Super-Gold : 76,2 h Gold humain pur (×2,7 dont audio-breton-corpus & Common Voice 22 validated) + ~670 h de 6 radios (segments longs 4–24 s) + auto-distillation',

    'models.corpus.reallife.title': 'Pensé pour la vraie vie',
    'models.corpus.reallife.body':
      'La parole réelle mêle silences, musique de fond, jingles radio et mots français au milieu d’une phrase bretonne.',
    'models.corpus.bilingual.badge': '10,71 % WER FR radio',
    'models.corpus.bilingual.title': 'Bilingue breton + français naturel',
    'models.corpus.bilingual.body':
      'Komz Mini v3 gère le code-switching breton/français sans changer de modèle ni couper la phrase — indispensable pour les conversations et radios réelles.',
    'models.corpus.hallucination.badge': '0 hallucination',
    'models.corpus.hallucination.title': 'Zéro boucle sur le silence et la musique',
    'models.corpus.hallucination.body':
      'Testé sur 10 s de silence pur et 10 s de musique : 0 mot inventé et 0 répétition en boucle, là où les modèles autorégressifs dérapent fréquemment.',

    'models.roadmap.eyebrow': 'Feuille de route v4',
    'models.roadmap.title': 'La génération v4 arrive, portée par le corpus Super-Gold.',
    'models.roadmap.subtitle':
      'Un entraînement en trois temps : d’abord un modèle serveur super-professeur, puis l’auto-distillation vers Mini v4 et Pro v4.',
    'models.roadmap.step1.title': 'Komz Max v4',
    'models.roadmap.step1.status': 'En entraînement GPU',
    'models.roadmap.step1.spec': '809M · ~830 Mo INT8 / 1,6 Go FP16',
    'models.roadmap.step1.body':
      'Précision serveur maximale (< 12–13 % Selaou Gold, < 40 % Public Gold, < 14 % CV22) et super-teacher pour distiller les modèles légers.',
    'models.roadmap.step2.title': 'Komz Mini v4',
    'models.roadmap.step2.status': 'Prochaine étape',
    'models.roadmap.step2.spec': '115M · 136,5 Mo INT8 · sherpa-onnx + onnx-asr',
    'models.roadmap.step2.body':
      'Vocabulaire breton dédié (1 024 tokens) sur ~750 h + option modèle de langue breton 5-gram. Objectif : précision proche serveur dans 136 Mo à 86× RT CPU.',
    'models.roadmap.step3.title': 'Komz Pro v4',
    'models.roadmap.step3.status': 'Planifié après Mini v4',
    'models.roadmap.step3.spec': '627M · ~640 Mo INT8 · sherpa-onnx + onnx-asr · 0 boucle',
    'models.roadmap.step3.body':
      'Vocabulaire breton dédié (2 048 tokens). Objectif : alternative moderne serveur & desktop à Whisper, ~25× RT CPU et 500× RT GPU.',

    'models.contribute.title': 'Aidez à faire progresser le breton open source',
    'models.contribute.body':
      'Chaque phrase annotée sur Selaou enrichit directement le corpus Gold humain des prochains modèles Komz. Le code et le contrat technique des modèles sont publics sur GitHub.',
    'models.contribute.selaouCta': 'Annoter sur Selaou',
    'models.contribute.githubCta': 'Voir sur GitHub',
    'models.contribute.contractCta': 'Contrat des modèles (docs/model-contract.md)',
  },
  en: {
    'meta.title': 'Komz — Offline, open-source Breton speech-to-text',
    'meta.description':
      'Speak, your text appears, 100% offline on iPhone, Android, Mac, Windows, and Linux. Free, Apache-2.0 open source, no account or cloud. Built in Brest by Synapsr.',

    'nav.download': 'Download',
    'nav.models': 'Models',
    'nav.modelsShort': 'Models',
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
    'download.modelsCta': 'Explore our models',

    'openSource.eyebrow': 'Open source',
    'openSource.title': 'Open by design. Apache-2.0 licensed.',
    'openSource.body':
      'Every part of Komz — phone and computer apps — is open source and public on GitHub. Native Breton speakers are warmly welcome to contribute the Breton translation of the app.',
    'openSource.badge': 'Apache-2.0 · 100% public',
    'openSource.modelsCta': 'Explore our models',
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
    'footer.linkModels': 'Models',
    'footer.linkAbout': 'About',
    'footer.linkGithub': 'GitHub',
    'footer.linkPrivacy': 'Privacy',
    'footer.linkContributing': 'Contribute',
    'footer.madeBy': 'Synapsr & Lumy — Brest',

    'models.meta.title': 'Models — Komz open voice model family (Mini, Pro, Max)',
    'models.meta.description':
      'Explore the Komz open-source speech model family (Komz Mini v3, Komz Pro v3, Komz Max v4): 12× lighter, 33× faster on CPU, zero hallucinations, bilingual Breton-French.',

    'models.hero.eyebrow': 'OPEN MODELS · KOMZ FAMILY',
    'models.hero.titleBefore': 'Three open models, built for ',
    'models.hero.titleHighlight': 'Breton',
    'models.hero.titleAfter': '.',
    'models.hero.subtitle':
      'From 100% offline phones to high-precision servers: ultra-fast, zero hallucinations, bilingual Breton-French, and completely open source.',
    'models.hero.stat1.value': '12× lighter',
    'models.hero.stat1.detail': '136.5 MB vs 1.6 GB (Whisper)',
    'models.hero.stat2.value': '33× faster',
    'models.hero.stat2.detail': '86× real-time on CPU',
    'models.hero.stat3.value': '0 hallucinations',
    'models.hero.stat3.detail': 'Verified on silence & music',

    'models.lineup.eyebrow': 'The Komz family',
    'models.lineup.title': 'Three tiers of power, one open standard.',
    'models.lineup.subtitle':
      'Each model targets a distinct workload: offline mobile devices, multilingual desktops, or maximum-precision servers.',
    'models.lineup.formatsLabel': 'Supported formats',

    'models.mini.name': 'Komz Mini v3',
    'models.mini.badge': 'Recommended · Mobile & CPU',
    'models.mini.status': 'Stable',
    'models.mini.meta': '115M parameters · INT8',
    'models.mini.summary':
      'Our flagship model for phones and CPU-only computers: 12× lighter and 33× faster on CPU than the Whisper reference.',
    'models.mini.kpi1.value': '136.5 MB',
    'models.mini.kpi1.label': 'INT8 size',
    'models.mini.kpi2.value': '86× RT',
    'models.mini.kpi2.label': 'CPU 4 cores',
    'models.mini.kpi3.value': '1,459× RT',
    'models.mini.kpi3.label': 'GPU',
    'models.mini.p1': '100% offline on phones and computers',
    'models.mini.p2': 'Bilingual Breton + French (10.71% radio FR WER)',
    'models.mini.p3': '0 hallucination loops (10 s silence & 10 s music)',
    'models.mini.p4': 'Beats the Whisper reference by -6.2 pts on dialects (46.00%)',

    'models.pro.name': 'Komz Pro v3',
    'models.pro.badge': 'Multilingual · 25 languages + Breton',
    'models.pro.status': 'Stable',
    'models.pro.meta': '627M parameters · NVIDIA Parakeet-TDT',
    'models.pro.summary':
      'Modern high-precision architecture covering 25 European languages plus Breton — fast on CPU and blazingly fast on GPU.',
    'models.pro.kpi1.value': '670.6 MB',
    'models.pro.kpi1.label': 'INT8 size',
    'models.pro.kpi2.value': '23× RT',
    'models.pro.kpi2.label': 'CPU 4 cores',
    'models.pro.kpi3.value': '540× RT',
    'models.pro.kpi3.label': 'GPU',
    'models.pro.p1': '25 European languages + Breton in a single model',
    'models.pro.p2': 'Best CER on Public Gold dialects (24.14%)',
    'models.pro.p3': '0 hallucination loops · ~11% radio FR code-switching WER',
    'models.pro.p4': 'Fast desktop & server · beats Whisper CER on CV22 (10.74%)',

    'models.max.name': 'Komz Max v4',
    'models.max.badge': 'Maximum server accuracy',
    'models.max.status': 'Training on GPU',
    'models.max.meta': '809M parameters · Whisper-Large-v3-Turbo',
    'models.max.summary':
      'Fine-tuned on the v4 Super-Gold corpus to beat the external baseline across every benchmark and act as teacher for upcoming v4 models.',
    'models.max.kpi1.value': '~830 MB',
    'models.max.kpi1.label': 'INT8 size',
    'models.max.kpi2.value': '1.6 GB',
    'models.max.kpi2.label': 'FP16 size',
    'models.max.kpi3.value': '809M',
    'models.max.kpi3.label': 'Parameters',
    'models.max.p1': 'Trained on 76.2 h human Gold + 220 h Tier-1 Platinum',
    'models.max.p2': 'Drop-in faster-whisper / CTranslate2 replacement',
    'models.max.p3': 'Target: < 12–13% Selaou · < 40% Public Gold · < 14% CV22',
    'models.max.p4': 'Teacher model (self-distillation) for Mini v4 & Pro v4',

    'models.benchmarks.eyebrow': 'Transparent benchmarks',
    'models.benchmarks.title': 'Measured on real Breton speech.',
    'models.benchmarks.explain':
      'The lower the error rate (WER / CER), the better the transcription. The higher the × RT factor, the faster the model runs.',
    'models.benchmarks.chart1.title': 'CPU speed',
    'models.benchmarks.chart1.hint': 'Higher is better',
    'models.benchmarks.chart1.highlight': '33× faster',
    'models.benchmarks.chart2.title': 'Model size',
    'models.benchmarks.chart2.hint': 'Lower is better',
    'models.benchmarks.chart2.highlight': '12× lighter',
    'models.benchmarks.chart3.title': 'Public Gold (WER)',
    'models.benchmarks.chart3.hint': 'Dialects · lower is better',
    'models.benchmarks.chart3.highlight': '-6.2 pts vs Whisper',
    'models.benchmarks.baselineTag': 'External baseline · CTranslate2',
    'models.benchmarks.recommendedTag': 'Recommended',
    'models.benchmarks.cpu4Cores': '4 cores',
    'models.benchmarks.cpu8Cores': '8 cores',
    'models.benchmarks.bestCerNote': 'Best CER: 24.14%',
    'models.benchmarks.scrollHint': 'Scroll horizontally to view all benchmark columns',

    'models.table.model': 'Model',
    'models.table.paramsSize': 'Params & size',
    'models.table.cpuSpeed': 'CPU',
    'models.table.gpuSpeed': 'GPU',
    'models.table.selaouGold': 'Selaou Gold',
    'models.table.selaouGoldSub': 'real radio · WER',
    'models.table.publicGold': 'Public Gold',
    'models.table.publicGoldSub': 'dialects · zero bias',
    'models.table.cv22': 'Common Voice 22',
    'models.table.cv22Sub': 'WER / CER',
    'models.table.radioFr': 'Radio FR',
    'models.table.radioFrSub': 'code-switching',
    'models.table.hallucinations': 'Hallucinations',
    'models.table.hallucinationsZero': '0 loops',
    'models.table.bf16Prefix': 'BF16:',
    'models.table.cerPrefix': 'CER:',
    'models.table.tableCaption': 'Complete benchmark comparison of Komz models against the external reference',

    'models.archives.toggle': 'View archived versions (Komz Mini v1, Komz Pro v2)',
    'models.archives.subtitle':
      'Earlier generations trained on the initial 4-radio corpus (167 h radio + 29 h human Gold), kept for transparent v1 → v3 progress tracking.',

    'models.corpus.eyebrow': 'Corpus & reliability',
    'models.corpus.title': 'Trained on every dialect of Breton.',
    'models.corpus.subtitle':
      'Built from Breton community radio archives and human annotations to capture the living language as people actually speak it.',

    'models.corpus.dialects.title': '6 Breton radios, every regional dialect',
    'models.corpus.dialects.body':
      'The Komz family learns the real geographic diversity of Breton across Brittany rather than overfitting to a single accent.',
    'models.corpus.dialect.leon': 'Léon',
    'models.corpus.dialect.cornouaille': 'Cornouaille',
    'models.corpus.dialect.tregor': 'Trégor',
    'models.corpus.dialect.vannetais': 'Vannetais',
    'models.corpus.dialect.centre': 'Central Brittany',
    'models.corpus.dialect.nantais': 'Pays Nantais',
    'models.corpus.evolutionTitle': 'Corpus progression (v1 → v4)',
    'models.corpus.v1.label': 'v1 / v2',
    'models.corpus.v1.tag': 'Archives',
    'models.corpus.v1.detail': '4 radios · 167 h radio + 29 h human Gold (Komz Mini v1, Komz Pro v2)',
    'models.corpus.v3.label': 'v3',
    'models.corpus.v3.tag': 'Current stable',
    'models.corpus.v3.detail': '6 bi-consensus radios · 452 h radio + 29 h human Gold',
    'models.corpus.v4.label': 'v4',
    'models.corpus.v4.tag': 'In progress',
    'models.corpus.v4.detail':
      'Super-Gold: 76.2 h pure human Gold (2.7×, including audio-breton-corpus & Common Voice 22 validated) + ~670 h across 6 radios (4–24 s long segments) + self-distillation',

    'models.corpus.reallife.title': 'Built for real-world audio',
    'models.corpus.reallife.body':
      'Everyday speech mixes pauses, background music, radio jingles, and French words inside Breton sentences.',
    'models.corpus.bilingual.badge': '10.71% radio FR WER',
    'models.corpus.bilingual.title': 'Natural Breton + French bilingualism',
    'models.corpus.bilingual.body':
      'Komz Mini v3 handles Breton/French code-switching seamlessly without switching models or cutting sentences — essential for real conversations and broadcasts.',
    'models.corpus.hallucination.badge': '0 hallucinations',
    'models.corpus.hallucination.title': 'Zero loops on silence and music',
    'models.corpus.hallucination.body':
      'Verified on 10 s of pure silence and 10 s of music: 0 invented words and 0 repetition loops, where autoregressive models frequently drift.',

    'models.roadmap.eyebrow': 'v4 roadmap',
    'models.roadmap.title': 'The v4 generation is coming, powered by Super-Gold.',
    'models.roadmap.subtitle':
      'A three-stage training pipeline: first a server-grade super-teacher, then self-distillation down to Mini v4 and Pro v4.',
    'models.roadmap.step1.title': 'Komz Max v4',
    'models.roadmap.step1.status': 'Training on GPU',
    'models.roadmap.step1.spec': '809M · ~830 MB INT8 / 1.6 GB FP16',
    'models.roadmap.step1.body':
      'Maximum server accuracy (< 12–13% Selaou Gold, < 40% Public Gold, < 14% CV22) and super-teacher to distill lightweight models.',
    'models.roadmap.step2.title': 'Komz Mini v4',
    'models.roadmap.step2.status': 'Next milestone',
    'models.roadmap.step2.spec': '115M · 136.5 MB INT8 · sherpa-onnx + onnx-asr',
    'models.roadmap.step2.body':
      'Dedicated Breton vocabulary (1,024 tokens) trained on ~750 h + optional 5-gram Breton language model. Goal: near-server accuracy in 136 MB at 86× CPU RT.',
    'models.roadmap.step3.title': 'Komz Pro v4',
    'models.roadmap.step3.status': 'Planned after Mini v4',
    'models.roadmap.step3.spec': '627M · ~640 MB INT8 · sherpa-onnx + onnx-asr · 0 loops',
    'models.roadmap.step3.body':
      'Dedicated Breton vocabulary (2,048 tokens). Goal: modern server & desktop alternative to Whisper at ~25× CPU RT and 500× GPU RT.',

    'models.contribute.title': 'Help advance open-source Breton speech AI',
    'models.contribute.body':
      'Every sentence annotated on Selaou directly grows the human Gold corpus powering upcoming Komz models. The code and technical model contract are public on GitHub.',
    'models.contribute.selaouCta': 'Annotate on Selaou',
    'models.contribute.githubCta': 'View on GitHub',
    'models.contribute.contractCta': 'Model contract (docs/model-contract.md)',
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

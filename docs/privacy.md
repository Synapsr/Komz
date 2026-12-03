# Politique de confidentialité / Privacy Notice — Komz

> **Brouillon — à relire avant publication publique**  
> **Draft — to be reviewed before public release**
>
> *Version du texte de consentement / Consent version: `2026-12-01`*

---

## Français

### 1. En résumé : hors ligne par défaut

**Komz** est une application de transcription vocale **hors ligne** développée par **Synapsr** (Brest, France).

- La reconnaissance vocale s'exécute **entièrement sur votre appareil**.
- Komz ne demande **aucun compte**, ne contient **aucun traceur publicitaire**, **aucune mesure d'audience (analytics)** et **aucune télémétrie**.
- L'application n'utilise le réseau que dans deux cas :
  1. Pour télécharger les packs de modèles vocaux que vous choisissez d'installer.
  2. Pour envoyer un retour d'évaluation (**feedback**) **uniquement si vous cochez explicitement la case de consentement** lors de cet envoi.

Si vous ne cochez pas la case de consentement, **rien ne quitte votre appareil** (votre appréciation 👍 / 👎 reste uniquement locale).

### 2. Quelles données sont envoyées lorsque vous donnez votre consentement ?

Pour chaque retour envoyé avec votre accord explicite, l'application transmet au serveur de retours Komz :

- **L'enregistrement audio** au format WAV (16 kHz, mono, 16 bits, 13 minutes maximum) correspondant à la transcription évaluée.
- **La transcription produite par le modèle** et, si vous l'avez saisie, **votre texte corrigé**.
- **Des métadonnées techniques** : votre appréciation (`good` / `bad`), l'identifiant et la version du modèle utilisé, la source (`mic` ou `import`), la durée de l'audio, la langue de l'interface, la plateforme et la version de l'application, ainsi que la date et la version de votre consentement.
- **Un identifiant aléatoire d'installation (`clientId`)** généré localement sur votre appareil. Il n'est lié à aucun nom, courriel, numéro de téléphone ou identifiant matériel. Il sert uniquement à limiter les abus et à vous permettre de demander la suppression de vos contributions.

**Ce que nous ne conservons PAS :** le serveur Komz est conçu pour **ne jamais enregistrer votre adresse IP ni l'en-tête `User-Agent`** dans sa base de données, son stockage ou ses journaux (logs). L'adresse IP n'est utilisée qu'en mémoire vive, de manière hachée et éphémère, pour la protection contre le spam (limitation de débit).

### 3. Pourquoi ces données sont-elles collectées et publiées en jeu de données ouvert ?

Vos contributions volontaires servent à **entraîner, corriger et évaluer le modèle ouvert de reconnaissance vocale du breton** porté par le projet Komz et la communauté.

En cochant la case de consentement, vous acceptez que votre enregistrement audio et sa transcription (ainsi que votre correction) puissent être **inclus et publiés dans un jeu de données ouvert (open dataset)** (par exemple sous licence ouverte sur Hugging Face) afin de faire progresser les technologies libres pour la langue bretonne.

- L'identifiant `clientId` **n'est jamais inclus** dans les exports ni dans le jeu de données ouvert.
- Avant d'envoyer un enregistrement, évitez d'y mentionner des informations personnelles sensibles (noms complets, adresses, numéros de téléphone, données de santé, etc.) vous concernant ou concernant des tiers.

### 4. Durée de conservation

Les retours reçus sur le serveur sont conservés le temps nécessaire à la préparation, au nettoyage et à l'évaluation des jeux de données et modèles ouverts du projet Komz, puis archivés ou supprimés dès qu'ils ne sont plus nécessaires, ou immédiatement en cas de demande de suppression de votre part.

> **Remarque importante concernant les jeux de données ouverts déjà publiés :** une fois qu'une version d'un jeu de données ouvert a été publiée publiquement et téléchargée par des tiers, il n'est techniquement plus possible de retirer l'enregistrement des copies déjà diffusées. Votre demande de suppression effacera toutefois immédiatement toutes vos données de nos serveurs et les exclura de toute publication future.

### 5. Vos droits et comment demander la suppression (RGPD)

Conformément au Règlement général sur la protection des données (RGPD), vous disposez d'un droit d'accès, de rectification, de retrait de votre consentement et d'effacement de vos données.

Pour demander la suppression de tous les retours envoyés depuis votre appareil :

1. Ouvrez **Komz → Paramètres → Confidentialité** et copiez votre identifiant anonyme **`clientId`**.
2. Envoyez une demande de suppression en indiquant ce `clientId` à :
   - **Responsable de traitement** : Synapsr (Brest, France) — *[adresse e-mail de contact confidentialité à compléter avant publication publique]*

Toutes les entrées associées à ce `clientId` (index SQLite, fichiers audio et fichiers JSON) seront supprimées définitivement de nos serveurs.

---

## English

### 1. Summary: Offline by Default

**Komz** is an **offline** speech-to-text application built by **Synapsr** (Brest, France).

- Speech recognition runs **100% locally on your device**.
- Komz requires **no account**, contains **no ads**, **no analytics**, and **no telemetry**.
- The app only uses the network in two situations:
  1. To download the speech model packs you choose to install.
  2. To upload transcription feedback **only when you explicitly check the consent box** for that submission.

If you do not check the consent box, **nothing leaves your device** (your 👍 / 👎 rating stays local only).

### 2. What Data Is Collected When You Give Consent?

For each feedback submission you explicitly consent to send, the app uploads to the Komz feedback server:

- **The audio recording** in WAV format (16 kHz, mono, 16-bit PCM, max 13 minutes) corresponding to the rated transcription.
- **The model transcript** and, if you edited it, **your corrected text**.
- **Technical metadata**: your rating (`good` / `bad`), model ID and version, audio source (`mic` or `import`), duration, app locale, app platform and version, and the consent version and timestamp.
- **A random per-install identifier (`clientId`)** generated locally on your device. It is not linked to your name, email, phone number, or hardware ID. It is used solely for abuse prevention and to let you request deletion of your submissions.

**What we do NOT store:** the Komz server is designed to **never store IP addresses or `User-Agent` headers** in its database, object storage, or logs. IP addresses are used only ephemerally in memory (HMAC-hashed) for rate limiting.

### 3. Why We Collect It & Open Dataset Publication

Voluntary feedback is used to **train, improve, and evaluate the open Breton speech recognition model** for the Komz project and community.

By checking the consent box, you agree that your audio recording and its transcription/correction may be **published in an open dataset** (for example on Hugging Face under an open license) to advance open-source speech technology for the Breton language.

- Your `clientId` is **never included** in dataset exports or open dataset releases.
- Before submitting a recording, please avoid speaking sensitive personal information (full names, addresses, phone numbers, medical details, etc.) about yourself or others.

### 4. Retention

Feedback stored on the Komz server is kept only for as long as needed to prepare, curate, and evaluate open datasets and models for Komz, or until you request its deletion.

> **Important note on published open datasets:** once a snapshot of an open dataset has been publicly released and downloaded by third parties, we cannot technically remove entries from copies already distributed. However, a deletion request will immediately erase all of your recordings and metadata from our servers and exclude them from all future exports and releases.

### 5. Your Rights & How to Request Deletion (GDPR)

Under the EU General Data Protection Regulation (GDPR), you have the right to access, rectify, withdraw consent, and erase your data.

To request erasure of all feedback sent from your installation:

1. Open **Komz → Settings → Privacy** and copy your anonymous **`clientId`**.
2. Send a deletion request with that `clientId` to:
   - **Data controller**: Synapsr (Brest, France) — *[privacy contact email to be added before public release]*

All records, audio files, and metadata associated with your `clientId` will be permanently deleted from our servers.

"""Default bilingual (FR/EN) provisional working draft configuration for the study mockup."""

from __future__ import annotations

from copy import deepcopy
from typing import Any

DEFAULT_STUDY_CONFIG: dict[str, Any] = {
    "title_fr": (
        "Proposition de présentation — Usages et effets de la transcription vocale du breton "
        "(maquette provisoire)"
    ),
    "title_en": (
        "Presentation proposal — Uses and impacts of Breton speech-to-text (working draft)"
    ),
    "intro_fr": (
        "Document interne de travail très intermédiaire - proposition de présentation. "
        "Ce questionnaire est une maquette provisoire non validée, en attente de rédaction "
        "et de validation : les textes et questions ci-dessous sont présentés uniquement "
        "comme support de travail."
    ),
    "intro_en": (
        "Document interne de travail très intermédiaire - proposition de présentation. "
        "This questionnaire is an unvalidated provisional working draft awaiting drafting "
        "and validation: the texts and questions below are shared solely as a layout proposal."
    ),
    "consent_fr": (
        "Je comprends que ce formulaire est une maquette provisoire de travail non validée "
        "et j’accepte que mes réponses de test soient enregistrées de manière anonymisée."
    ),
    "consent_en": (
        "I understand that this form is an unvalidated provisional working draft and agree "
        "that my test responses may be recorded anonymously."
    ),
    "is_open": True,
    "questions": [
        {
            "id": "role",
            "type": "single_choice",
            "required": True,
            "label_fr": "Votre profil / métier principal",
            "label_en": "Your main role / profession",
            "help_fr": "Choisissez la catégorie la plus proche de votre activité principale.",
            "help_en": "Choose the category closest to your primary activity.",
            "options": [
                {
                    "value": "teacher",
                    "label_fr": "Enseignant·e de breton (maternelle, primaire ou secondaire)",
                    "label_en": "Breton teacher (preschool, primary, or secondary)",
                },
                {
                    "value": "researcher",
                    "label_fr": "Chercheur·euse / linguiste",
                    "label_en": "Researcher / linguist",
                },
                {
                    "value": "journalist",
                    "label_fr": "Journaliste / média / radio",
                    "label_en": "Journalist / media / radio",
                },
                {
                    "value": "translator",
                    "label_fr": "Traducteur·rice / rédacteur·rice",
                    "label_en": "Translator / writer / editor",
                },
                {
                    "value": "developer",
                    "label_fr": "Développeur·euse / recherche IA & TAL",
                    "label_en": "Developer / AI & NLP researcher",
                },
                {
                    "value": "speaker",
                    "label_fr": "Locuteur·rice / apprenant·e / milieu associatif",
                    "label_en": "Speaker / learner / community & association",
                },
                {
                    "value": "other",
                    "label_fr": "Autre",
                    "label_en": "Other",
                },
            ],
        },
        {
            "id": "role_detail",
            "type": "short_text",
            "required": False,
            "label_fr": "Précisez votre métier ou votre contexte d’usage du breton",
            "label_en": "Specify your profession or context of Breton use",
            "help_fr": (
                "Ex. : classe maternelle bilingue, radio locale, thèse, collectif associatif…"
            ),
            "help_en": (
                "E.g. bilingual preschool class, local radio, PhD research, community group…"
            ),
        },
        {
            "id": "breton_usage",
            "type": "single_choice",
            "required": True,
            "label_fr": "Votre lien actuel avec la langue bretonne",
            "label_en": "Your current relationship with the Breton language",
            "options": [
                {
                    "value": "native_or_daily",
                    "label_fr": "Locuteur·rice natif·ve ou quotidien·ne",
                    "label_en": "Native or daily speaker",
                },
                {
                    "value": "professional",
                    "label_fr": "Usage professionnel",
                    "label_en": "Professional use",
                },
                {
                    "value": "learner",
                    "label_fr": "Apprenant·e",
                    "label_en": "Learner",
                },
                {
                    "value": "non_speaker_or_other",
                    "label_fr": "Non-locuteur·rice / autre",
                    "label_en": "Non-speaker / other",
                },
            ],
        },
        {
            "id": "tested_tool",
            "type": "single_choice",
            "required": True,
            "label_fr": "Avez-vous testé la transcription ci-dessus ou dans l’application ?",
            "label_en": "Have you tested speech-to-text above or in the app?",
            "options": [
                {
                    "value": "voice_web",
                    "label_fr": "Oui, avec ma voix",
                    "label_en": "Yes, with my voice",
                },
                {
                    "value": "file_web",
                    "label_fr": "Oui, avec un fichier audio",
                    "label_en": "Yes, with an audio file",
                },
                {
                    "value": "app",
                    "label_fr": "Oui, dans l’application mobile ou ordinateur",
                    "label_en": "Yes, in the mobile or desktop app",
                },
                {
                    "value": "not_yet",
                    "label_fr": "Pas encore",
                    "label_en": "Not yet",
                },
            ],
        },
        {
            "id": "positive_impacts",
            "type": "long_text",
            "required": True,
            "label_fr": (
                "Quels apports positifs imaginez-vous avec l’arrivée d’une transcription vocale "
                "du breton dans votre métier ou vos pratiques ?"
            ),
            "label_en": (
                "What positive contributions do you envision from Breton speech-to-text "
                "in your profession or daily practice?"
            ),
        },
        {
            "id": "negative_risks",
            "type": "long_text",
            "required": True,
            "label_fr": (
                "Quels effets potentiellement néfastes, risques ou craintes identifiez-vous ?"
            ),
            "label_en": (
                "What potentially harmful effects, risks, or concerns do you identify?"
            ),
            "help_fr": (
                "Pour votre métier, la transmission, la qualité ou la diversité du breton, "
                "les données, la dépendance aux outils…"
            ),
            "help_en": (
                "For your profession, language transmission, quality or dialectal diversity of "
                "Breton, data privacy, tool dependency…"
            ),
        },
        {
            "id": "profession_changes",
            "type": "long_text",
            "required": False,
            "label_fr": (
                "En quoi cet outil pourrait-il modifier votre travail quotidien ou celui de "
                "vos collègues ?"
            ),
            "label_en": (
                "How could this tool change your daily work or that of your colleagues?"
            ),
        },
        {
            "id": "dialect_and_limits",
            "type": "long_text",
            "required": False,
            "label_fr": (
                "Qu’avez-vous remarqué lors de votre essai (dialectes, vocabulaire, erreurs, "
                "cas où l’outil ne convient pas) ?"
            ),
            "label_en": (
                "What did you notice during your test (dialects, vocabulary, errors, "
                "situations where the tool is unsuitable)?"
            ),
        },
        {
            "id": "safeguards",
            "type": "long_text",
            "required": False,
            "label_fr": (
                "Quelles garanties ou conditions vous sembleraient nécessaires pour qu’un tel "
                "outil reste bénéfique à la communauté bretonnante ?"
            ),
            "label_en": (
                "What safeguards or conditions would seem necessary for such a tool to remain "
                "beneficial to the Breton-speaking community?"
            ),
        },
        {
            "id": "free_comment",
            "type": "long_text",
            "required": False,
            "label_fr": "Souhaitez-vous ajouter autre chose pour l’équipe de recherche ?",
            "label_en": "Would you like to add anything else for the research team?",
        },
    ],
}


def get_default_study_config() -> dict[str, Any]:
    """Return a deep copy of the default CNRS study configuration."""
    return deepcopy(DEFAULT_STUDY_CONFIG)

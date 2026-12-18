import type { Locale } from '../i18n/translations';

export const API_BASE_URL: string = (
  import.meta.env.VITE_API_BASE_URL || 'https://api.komz.bzh'
).replace(/\/+$/, '');

export type StudyQuestionType = 'short_text' | 'long_text' | 'single_choice' | 'multi_choice';

export interface StudyOption {
  value: string;
  label_fr: string;
  label_en: string;
}

export interface StudyQuestion {
  id: string;
  type: StudyQuestionType;
  required: boolean;
  label_fr: string;
  label_en: string;
  help_fr?: string | null;
  help_en?: string | null;
  options?: StudyOption[] | null;
}

export interface StudyConfig {
  title_fr: string;
  title_en: string;
  intro_fr: string;
  intro_en: string;
  consent_fr: string;
  consent_en: string;
  is_open: boolean;
  questions: StudyQuestion[];
  updated_at?: string;
  response_count?: number;
}

export interface StudyResponseItem {
  id: string;
  created_at: string;
  locale: Locale;
  answers: Record<string, string | string[]>;
  tested_stt: boolean;
  consent_accepted: boolean;
  contact_email: string | null;
}

export interface PublicTranscribeModel {
  id: string;
  label: string;
  short_description_fr: string;
  short_description_en: string;
  tier: string;
  languages: Array<'br' | 'fr'>;
  default_language: 'br' | 'fr';
}

export interface PublicTranscribeModelsResponse {
  default_model: string;
  gpu_ready: boolean;
  models: PublicTranscribeModel[];
}

export const DEFAULT_PUBLIC_TRANSCRIBE_MODELS: PublicTranscribeModel[] = [
  {
    id: 'komz-max-v1',
    label: 'Komz Max',
    short_description_fr: 'Le plus précis · Breton & Français',
    short_description_en: 'Most accurate · Breton & French',
    tier: 'max',
    languages: ['br', 'fr'],
    default_language: 'br',
  },
  {
    id: 'komz-pro-v0.5',
    label: 'Komz Pro',
    short_description_fr: 'Équilibré · Breton & Français',
    short_description_en: 'Balanced · Breton & French',
    tier: 'pro',
    languages: ['br', 'fr'],
    default_language: 'br',
  },
  {
    id: 'komz-mini-v0.5',
    label: 'Komz Mini',
    short_description_fr: 'Rapide · Breton uniquement',
    short_description_en: 'Fast · Breton only',
    tier: 'mini',
    languages: ['br'],
    default_language: 'br',
  },
];

export interface PublicTranscribeResult {
  text: string;
  model?: string;
  language: 'br' | 'fr';
  duration_seconds: number;
  latency_ms: number;
}

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
  }
}

export const DEFAULT_STUDY_CONFIG: StudyConfig = {
  title_fr: 'Étude CNRS — Usages et effets de la transcription vocale du breton',
  title_en: 'CNRS Study — Uses and impacts of Breton speech-to-text',
  intro_fr:
    'Cette étude qualitative est menée dans le cadre d’une recherche scientifique au CNRS pilotée par Mélanie Jouitteau. Elle vise à comprendre les usages, les apports et les effets potentiellement néfastes de l’arrivée d’un outil de transcription vocale du breton dans différents métiers et pratiques (enseignement en maternelle et à l’école, médias, recherche, développement, locuteur·rices…). Il ne s’agit pas de noter l’outil : tous les points de vue libres et nuancés sont précieux.',
  intro_en:
    'This qualitative study is part of a CNRS scientific research project led by Mélanie Jouitteau. It explores the uses, benefits, and potentially harmful effects of introducing Breton speech-to-text tools across professions and practices (preschool and school teaching, media, research, software development, speakers…). This is not a rating survey: every open, nuanced perspective is valuable.',
  consent_fr:
    'J’accepte que mes réponses soient analysées de manière anonymisée dans le cadre de cette étude scientifique CNRS.',
  consent_en:
    'I agree that my responses may be analyzed anonymously as part of this CNRS scientific study.',
  is_open: true,
  questions: [
    {
      id: 'role',
      type: 'single_choice',
      required: true,
      label_fr: 'Votre profil / métier principal',
      label_en: 'Your main role / profession',
      help_fr: 'Choisissez la catégorie la plus proche de votre activité principale.',
      help_en: 'Choose the category closest to your primary activity.',
      options: [
        {
          value: 'teacher',
          label_fr: 'Enseignant·e de breton (maternelle, primaire ou secondaire)',
          label_en: 'Breton teacher (preschool, primary, or secondary)',
        },
        {
          value: 'researcher',
          label_fr: 'Chercheur·euse / linguiste',
          label_en: 'Researcher / linguist',
        },
        {
          value: 'journalist',
          label_fr: 'Journaliste / média / radio',
          label_en: 'Journalist / media / radio',
        },
        {
          value: 'translator',
          label_fr: 'Traducteur·rice / rédacteur·rice',
          label_en: 'Translator / writer / editor',
        },
        {
          value: 'developer',
          label_fr: 'Développeur·euse / recherche IA & TAL',
          label_en: 'Developer / AI & NLP researcher',
        },
        {
          value: 'speaker',
          label_fr: 'Locuteur·rice / apprenant·e / milieu associatif',
          label_en: 'Speaker / learner / community & association',
        },
        {
          value: 'other',
          label_fr: 'Autre',
          label_en: 'Other',
        },
      ],
    },
    {
      id: 'role_detail',
      type: 'short_text',
      required: false,
      label_fr: 'Précisez votre métier ou votre contexte d’usage du breton',
      label_en: 'Specify your profession or context of Breton use',
      help_fr: 'Ex. : classe maternelle bilingue, radio locale, thèse, collectif associatif…',
      help_en: 'E.g. bilingual preschool class, local radio, PhD research, community group…',
    },
    {
      id: 'breton_usage',
      type: 'single_choice',
      required: true,
      label_fr: 'Votre lien actuel avec la langue bretonne',
      label_en: 'Your current relationship with the Breton language',
      options: [
        {
          value: 'native_or_daily',
          label_fr: 'Locuteur·rice natif·ve ou quotidien·ne',
          label_en: 'Native or daily speaker',
        },
        {
          value: 'professional',
          label_fr: 'Usage professionnel',
          label_en: 'Professional use',
        },
        {
          value: 'learner',
          label_fr: 'Apprenant·e',
          label_en: 'Learner',
        },
        {
          value: 'non_speaker_or_other',
          label_fr: 'Non-locuteur·rice / autre',
          label_en: 'Non-speaker / other',
        },
      ],
    },
    {
      id: 'tested_tool',
      type: 'single_choice',
      required: true,
      label_fr: 'Avez-vous testé la transcription ci-dessus ou dans l’application ?',
      label_en: 'Have you tested speech-to-text above or in the app?',
      options: [
        {
          value: 'voice_web',
          label_fr: 'Oui, avec ma voix',
          label_en: 'Yes, with my voice',
        },
        {
          value: 'file_web',
          label_fr: 'Oui, avec un fichier audio',
          label_en: 'Yes, with an audio file',
        },
        {
          value: 'app',
          label_fr: 'Oui, dans l’application mobile ou ordinateur',
          label_en: 'Yes, in the mobile or desktop app',
        },
        {
          value: 'not_yet',
          label_fr: 'Pas encore',
          label_en: 'Not yet',
        },
      ],
    },
    {
      id: 'positive_impacts',
      type: 'long_text',
      required: true,
      label_fr:
        'Quels apports positifs imaginez-vous avec l’arrivée d’une transcription vocale du breton dans votre métier ou vos pratiques ?',
      label_en:
        'What positive contributions do you envision from Breton speech-to-text in your profession or daily practice?',
    },
    {
      id: 'negative_risks',
      type: 'long_text',
      required: true,
      label_fr: 'Quels effets potentiellement néfastes, risques ou craintes identifiez-vous ?',
      label_en: 'What potentially harmful effects, risks, or concerns do you identify?',
      help_fr:
        'Pour votre métier, la transmission, la qualité ou la diversité du breton, les données, la dépendance aux outils…',
      help_en:
        'For your profession, language transmission, quality or dialectal diversity of Breton, data privacy, tool dependency…',
    },
    {
      id: 'profession_changes',
      type: 'long_text',
      required: false,
      label_fr:
        'En quoi cet outil pourrait-il modifier votre travail quotidien ou celui de vos collègues ?',
      label_en: 'How could this tool change your daily work or that of your colleagues?',
    },
    {
      id: 'dialect_and_limits',
      type: 'long_text',
      required: false,
      label_fr:
        'Qu’avez-vous remarqué lors de votre essai (dialectes, vocabulaire, erreurs, cas où l’outil ne convient pas) ?',
      label_en:
        'What did you notice during your test (dialects, vocabulary, errors, situations where the tool is unsuitable)?',
    },
    {
      id: 'safeguards',
      type: 'long_text',
      required: false,
      label_fr:
        'Quelles garanties ou conditions vous sembleraient nécessaires pour qu’un tel outil reste bénéfique à la communauté bretonnante ?',
      label_en:
        'What safeguards or conditions would seem necessary for such a tool to remain beneficial to the Breton-speaking community?',
    },
    {
      id: 'free_comment',
      type: 'long_text',
      required: false,
      label_fr: 'Souhaitez-vous ajouter autre chose pour l’équipe de recherche ?',
      label_en: 'Would you like to add anything else for the research team?',
    },
  ],
};

async function parseError(response: Response): Promise<ApiClientError> {
  let code = `http_${response.status}`;
  let message = response.statusText || 'Request failed';
  try {
    const payload = (await response.json()) as {
      error?: { code?: string; message?: string };
      detail?: string;
    };
    if (payload?.error?.code) code = payload.error.code;
    if (payload?.error?.message) message = payload.error.message;
    else if (typeof payload?.detail === 'string') message = payload.detail;
  } catch {
    // Ignore JSON parse errors on non-JSON error bodies
  }
  return new ApiClientError(response.status, code, message);
}

export async function fetchPublicTranscribeModels(): Promise<PublicTranscribeModelsResponse> {
  const response = await fetch(`${API_BASE_URL}/v1/public/transcribe/models`, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw await parseError(response);
  }
  return (await response.json()) as PublicTranscribeModelsResponse;
}

export async function transcribePublicAudio(
  audioFile: File | Blob,
  filename: string,
  language: 'br' | 'fr' = 'br',
  modelId?: string
): Promise<PublicTranscribeResult> {
  const form = new FormData();
  form.append('file', audioFile, filename);
  form.append('language', language);
  if (modelId) {
    form.append('model', modelId);
  }

  const response = await fetch(`${API_BASE_URL}/v1/public/transcribe`, {
    method: 'POST',
    body: form,
  });
  if (!response.ok) {
    throw await parseError(response);
  }
  return (await response.json()) as PublicTranscribeResult;
}

export async function fetchPublicStudy(): Promise<StudyConfig> {
  const response = await fetch(`${API_BASE_URL}/v1/public/study`, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw await parseError(response);
  }
  return (await response.json()) as StudyConfig;
}

export async function submitStudyResponse(payload: {
  locale: Locale;
  answers: Record<string, string | string[]>;
  tested_stt: boolean;
  consent_accepted: boolean;
  contact_email?: string | null;
}): Promise<{ id: string; created_at: string; status: string }> {
  const response = await fetch(`${API_BASE_URL}/v1/public/study/responses`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw await parseError(response);
  }
  return (await response.json()) as { id: string; created_at: string; status: string };
}

function adminHeaders(token: string): Record<string, string> {
  return {
    'X-Study-Token': token,
    Accept: 'application/json',
  };
}

export async function fetchAdminStudyConfig(token: string): Promise<StudyConfig> {
  const response = await fetch(`${API_BASE_URL}/v1/admin/study/config`, {
    headers: adminHeaders(token),
  });
  if (!response.ok) {
    throw await parseError(response);
  }
  return (await response.json()) as StudyConfig;
}

export async function saveAdminStudyConfig(
  token: string,
  config: Omit<StudyConfig, 'updated_at' | 'response_count'>
): Promise<StudyConfig> {
  const response = await fetch(`${API_BASE_URL}/v1/admin/study/config`, {
    method: 'PUT',
    headers: {
      ...adminHeaders(token),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(config),
  });
  if (!response.ok) {
    throw await parseError(response);
  }
  return (await response.json()) as StudyConfig;
}

export async function fetchAdminStudyResponses(token: string): Promise<{
  total: number;
  responses: StudyResponseItem[];
}> {
  const response = await fetch(`${API_BASE_URL}/v1/admin/study/responses`, {
    headers: adminHeaders(token),
  });
  if (!response.ok) {
    throw await parseError(response);
  }
  return (await response.json()) as { total: number; responses: StudyResponseItem[] };
}

export async function deleteAdminStudyResponse(
  token: string,
  responseId: string
): Promise<{ id: string; deleted: boolean }> {
  const response = await fetch(
    `${API_BASE_URL}/v1/admin/study/responses/${encodeURIComponent(responseId)}`,
    {
      method: 'DELETE',
      headers: adminHeaders(token),
    }
  );
  if (!response.ok) {
    throw await parseError(response);
  }
  return (await response.json()) as { id: string; deleted: boolean };
}

export async function downloadAdminStudyExport(
  token: string,
  format: 'csv' | 'json'
): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/v1/admin/study/export.${format}`, {
    headers: { 'X-Study-Token': token },
  });
  if (!response.ok) {
    throw await parseError(response);
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download =
    format === 'csv' ? 'komz-cnrs-study-responses.csv' : 'komz-cnrs-study-export.json';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

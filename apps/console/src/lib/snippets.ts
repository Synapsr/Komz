import { KOMZ_CONTACT_EMAIL, getKomzApiUrl } from './config';
import type {
  AccessRequestCreateInput,
  TranscriptionLanguageOption,
  TranscriptionResponseFormat,
  TranslationLanguageCode,
  TtsFormatOption,
} from './types';

export type SnippetLang = 'curl' | 'python' | 'javascript';

export function buildSttSnippet(
  lang: SnippetLang,
  options: {
    model: string;
    language: TranscriptionLanguageOption;
    responseFormat: TranscriptionResponseFormat;
    apiUrl?: string;
  }
): string {
  const apiBase = (options.apiUrl || getKomzApiUrl()).replace(/\/+$/, '');
  const v1Base = `${apiBase}/v1`;
  const languageLineCurl =
    options.language !== 'auto' ? ` \\\n  -F language="${options.language}"` : '';
  const languageLinePy =
    options.language !== 'auto' ? `\n    language="${options.language}",` : '';
  const languageLineJs =
    options.language !== 'auto' ? `\n  language: '${options.language}',` : '';

  if (lang === 'curl') {
    return `curl -X POST "${v1Base}/audio/transcriptions" \\
  -H "Authorization: Bearer $KOMZ_API_KEY" \\
  -F file="@enregistrement.wav" \\
  -F model="${options.model}"${languageLineCurl} \\
  -F response_format="${options.responseFormat}"`;
  }

  if (lang === 'python') {
    return `import os
from openai import OpenAI

client = OpenAI(
    api_key=os.environ["KOMZ_API_KEY"],
    base_url="${v1Base}",
)

with open("enregistrement.wav", "rb") as audio_file:
    transcript = client.audio.transcriptions.create(
        model="${options.model}",
        file=audio_file,${languageLinePy}
        response_format="${options.responseFormat}",
    )

print(transcript)`;
  }

  return `import fs from 'node:fs';
import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: process.env.KOMZ_API_KEY,
  baseURL: '${v1Base}',
});

const transcript = await client.audio.transcriptions.create({
  file: fs.createReadStream('enregistrement.wav'),
  model: '${options.model}',${languageLineJs}
  response_format: '${options.responseFormat}',
});

console.log(transcript);`;
}

export function buildTtsSnippet(
  lang: SnippetLang,
  options: {
    model?: string;
    text: string;
    voice: string;
    format: TtsFormatOption;
    speed: number;
    apiUrl?: string;
  }
): string {
  const apiBase = (options.apiUrl || getKomzApiUrl()).replace(/\/+$/, '');
  const v1Base = `${apiBase}/v1`;
  const modelId = options.model?.trim() || 'komz-tts-max-v1';
  const cleanText = (options.text.trim() || "Demat deoc'h, penaos emañ ar bed ?").replace(
    /\s+/g,
    ' '
  );
  const escapedJson = JSON.stringify(cleanText);
  const speedRounded = Number(options.speed.toFixed(2));

  if (lang === 'curl') {
    return `curl -X POST "${v1Base}/audio/speech" \\
  -H "Authorization: Bearer $KOMZ_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "${modelId}",
    "voice": "${options.voice}",
    "input": ${escapedJson},
    "response_format": "${options.format}",
    "speed": ${speedRounded}
  }' \\
  --output komz-breton.${options.format}`;
  }

  if (lang === 'python') {
    return `import os
from openai import OpenAI

client = OpenAI(
    api_key=os.environ["KOMZ_API_KEY"],
    base_url="${v1Base}",
)

response = client.audio.speech.create(
    model="${modelId}",
    voice="${options.voice}",
    input=${escapedJson},
    response_format="${options.format}",
    speed=${speedRounded},
)

response.stream_to_file("komz-breton.${options.format}")`;
  }

  return `import fs from 'node:fs';
import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: process.env.KOMZ_API_KEY,
  baseURL: '${v1Base}',
});

const speech = await client.audio.speech.create({
  model: '${modelId}',
  voice: '${options.voice}',
  input: ${escapedJson},
  response_format: '${options.format}',
  speed: ${speedRounded},
});

const buffer = Buffer.from(await speech.arrayBuffer());
fs.writeFileSync('komz-breton.${options.format}', buffer);`;
}

export function buildTranslateSnippet(
  lang: SnippetLang,
  options: {
    text: string;
    sourceLang: TranslationLanguageCode;
    targetLang: TranslationLanguageCode;
    model?: string;
    glossary?: string;
    apiUrl?: string;
  }
): string {
  const apiBase = (options.apiUrl || getKomzApiUrl()).replace(/\/+$/, '');
  const endpoint = `${apiBase}/v1/translate`;
  const modelId = options.model?.trim() || 'troer-mini-v2';
  const cleanText =
    options.text.trim() || "Demat deoc'h holl, setu keloù an deiz e Breizh.";
  const payloadObj: Record<string, string> = {
    text: cleanText,
    source_lang: options.sourceLang,
    target_lang: options.targetLang,
    model: modelId,
  };
  if (options.glossary?.trim()) {
    payloadObj.glossary = options.glossary.trim();
  }
  const jsonPretty = JSON.stringify(payloadObj, null, 2);

  if (lang === 'curl') {
    const escapedSingle = jsonPretty.replace(/'/g, "'\\''");
    return `curl -X POST "${endpoint}" \\
  -H "Authorization: Bearer $KOMZ_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '${escapedSingle}'`;
  }

  if (lang === 'python') {
    const glossLine = options.glossary?.trim()
      ? `\n        "glossary": ${JSON.stringify(options.glossary.trim())},`
      : '';
    return `import os
import requests

response = requests.post(
    "${endpoint}",
    headers={"Authorization": f"Bearer {os.environ['KOMZ_API_KEY']}"},
    json={
        "text": ${JSON.stringify(cleanText)},
        "source_lang": ${JSON.stringify(options.sourceLang)},
        "target_lang": ${JSON.stringify(options.targetLang)},
        "model": ${JSON.stringify(modelId)},${glossLine}
    },
    timeout=30,
)
response.raise_for_status()
data = response.json()
print(data["text"])`;
  }

  const glossJs = options.glossary?.trim()
    ? `\n    glossary: ${JSON.stringify(options.glossary.trim())},`
    : '';
  return `const response = await fetch('${endpoint}', {
  method: 'POST',
  headers: {
    Authorization: \`Bearer \${process.env.KOMZ_API_KEY}\`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    text: ${JSON.stringify(cleanText)},
    source_lang: ${JSON.stringify(options.sourceLang)},
    target_lang: ${JSON.stringify(options.targetLang)},
    model: ${JSON.stringify(modelId)},${glossJs}
  }),
});

if (!response.ok) {
  throw new Error(\`HTTP \${response.status}: \${await response.text()}\`);
}

const data = await response.json();
console.log(data.text);`;
}

export function buildAccessRequestMailto(payload: Partial<AccessRequestCreateInput>): string {
  const subject = `[Komz Cloud] Demande d'accès API (${payload.usage_type ?? 'open_source'})`;
  const lines = [
    `Nom : ${payload.name ?? ''}`,
    `Email : ${payload.email ?? ''}`,
    `Organisation : ${payload.organization ?? ''}`,
    `Projet / URL : ${payload.project_url ?? ''}`,
    `Offre : ${payload.usage_type ?? 'open_source'}`,
    `Modèles : ${(payload.models ?? []).join(', ')}`,
    `Volume estimé (min/mois) : ${payload.expected_monthly_minutes ?? ''}`,
    '',
    payload.notes ?? '',
  ];
  return `mailto:${KOMZ_CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`;
}

export function maskApiKey(rawKey: string): string {
  const trimmed = rawKey.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 12) return `${trimmed.slice(0, 4)}••••`;
  return `${trimmed.slice(0, 12)}••••${trimmed.slice(-4)}`;
}

export function formatSecondsToTimer(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatTimestampCompact(seconds: number): string {
  const clamped = Math.max(0, seconds);
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${secs.toFixed(1).padStart(4, '0')}`;
}

export function formatMinutesFromSeconds(seconds: number): string {
  const mins = seconds / 60;
  if (mins === 0) return '0';
  if (mins < 10) return mins.toFixed(1);
  return Math.round(mins).toLocaleString('fr-FR');
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getDownloadMetaForFormat(format: TranscriptionResponseFormat): {
  extension: string;
  mimeType: string;
} {
  switch (format) {
    case 'json':
    case 'verbose_json':
      return { extension: 'json', mimeType: 'application/json;charset=utf-8' };
    case 'srt':
      return { extension: 'srt', mimeType: 'text/plain;charset=utf-8' };
    case 'vtt':
      return { extension: 'vtt', mimeType: 'text/vtt;charset=utf-8' };
    case 'text':
    default:
      return { extension: 'txt', mimeType: 'text/plain;charset=utf-8' };
  }
}

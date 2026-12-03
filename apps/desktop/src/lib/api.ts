import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { open, save } from "@tauri-apps/plugin-dialog";
import type {
  AppBootstrapState,
  AppSettings,
  AudioDeviceInfo,
  AudioLevelEvent,
  Catalog,
  DownloadProgress,
  FeedbackQueueEvent,
  FeedbackRating,
  FeedbackSubmitResponse,
  HistoryItem,
  ImportProgressEvent,
  InstalledPack,
  LiveTranscriptEvent,
  QueueFlushReport,
  SegmentEvent,
  SettingsPatch,
} from "./types";

export const SUPPORTED_AUDIO_EXTENSIONS = [
  "wav",
  "mp3",
  "m4a",
  "aac",
  "mp4",
  "flac",
  "ogg",
];

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export async function getAppState(): Promise<AppBootstrapState> {
  return invoke<AppBootstrapState>("get_app_state");
}

export async function refreshCatalog(): Promise<Catalog> {
  return invoke<Catalog>("refresh_catalog");
}

export async function checkDiskSpace(): Promise<number> {
  return invoke<number>("check_disk_space");
}

export async function listInputDevices(): Promise<AudioDeviceInfo[]> {
  return invoke<AudioDeviceInfo[]>("list_input_devices");
}

export async function downloadPack(packId: string): Promise<InstalledPack> {
  return invoke<InstalledPack>("download_pack", { packId });
}

export async function cancelDownload(packId: string): Promise<void> {
  return invoke<void>("cancel_download", { packId });
}

export async function deletePack(packId: string): Promise<InstalledPack[]> {
  return invoke<InstalledPack[]>("delete_pack", { packId });
}

export async function setActivePack(packId: string): Promise<AppSettings> {
  return invoke<AppSettings>("set_active_pack", { packId });
}

export async function importModelFolder(folderPath: string): Promise<InstalledPack> {
  return invoke<InstalledPack>("import_model_folder", { folderPath });
}

export async function startRecording(): Promise<void> {
  return invoke<void>("start_recording");
}

export async function stopRecording(): Promise<HistoryItem> {
  return invoke<HistoryItem>("stop_recording");
}

export async function importAudioFile(filePath: string): Promise<HistoryItem> {
  return invoke<HistoryItem>("import_audio_file", { filePath });
}

export async function submitFeedback(params: {
  historyId: string;
  rating: FeedbackRating;
  correctedText: string | null;
  consentAccepted: boolean;
  locale: string;
}): Promise<FeedbackSubmitResponse> {
  return invoke<FeedbackSubmitResponse>("submit_feedback", params);
}

export async function retryFeedbackQueue(): Promise<QueueFlushReport> {
  return invoke<QueueFlushReport>("retry_feedback_queue");
}

export async function checkFeedbackHealth(url: string): Promise<boolean> {
  return invoke<boolean>("check_feedback_health", { url });
}

export async function getHistory(): Promise<HistoryItem[]> {
  return invoke<HistoryItem[]>("get_history");
}

export async function deleteHistoryItem(id: string): Promise<HistoryItem[]> {
  return invoke<HistoryItem[]>("delete_history_item", { id });
}

export async function clearHistory(): Promise<void> {
  return invoke<void>("clear_history");
}

export async function updateSettings(patch: SettingsPatch): Promise<AppSettings> {
  return invoke<AppSettings>("update_settings", { patch });
}

export async function exportTranscriptFile(filePath: string, text: string): Promise<void> {
  return invoke<void>("export_transcript_file", { filePath, text });
}

export async function pickAudioFileDialog(filterName: string): Promise<string | null> {
  const selected = await open({
    multiple: false,
    directory: false,
    filters: [{ name: filterName, extensions: SUPPORTED_AUDIO_EXTENSIONS }],
  });
  return typeof selected === "string" ? selected : null;
}

export async function pickModelFolderDialog(): Promise<string | null> {
  const selected = await open({
    multiple: false,
    directory: true,
  });
  return typeof selected === "string" ? selected : null;
}

export async function pickSaveTextDialog(defaultFilename: string): Promise<string | null> {
  const selected = await save({
    defaultPath: defaultFilename,
    filters: [{ name: "Text", extensions: ["txt"] }],
  });
  return typeof selected === "string" ? selected : null;
}

export async function onAudioLevel(
  cb: (event: AudioLevelEvent) => void,
): Promise<UnlistenFn> {
  return listen<AudioLevelEvent>("audio:level", (e) => cb(e.payload));
}

export async function onTranscriptSegment(
  cb: (event: SegmentEvent) => void,
): Promise<UnlistenFn> {
  return listen<SegmentEvent>("transcription:segment", (e) => cb(e.payload));
}

export async function onLiveTranscript(
  cb: (event: LiveTranscriptEvent) => void,
): Promise<UnlistenFn> {
  return listen<LiveTranscriptEvent>("transcription:live", (e) => cb(e.payload));
}

export async function onImportProgress(
  cb: (event: ImportProgressEvent) => void,
): Promise<UnlistenFn> {
  return listen<ImportProgressEvent>("import:progress", (e) => cb(e.payload));
}

export async function onDownloadProgress(
  cb: (event: DownloadProgress) => void,
): Promise<UnlistenFn> {
  return listen<DownloadProgress>("download:progress", (e) => cb(e.payload));
}

export async function onFeedbackQueueUpdated(
  cb: (event: FeedbackQueueEvent) => void,
): Promise<UnlistenFn> {
  return listen<FeedbackQueueEvent>("feedback:queue_updated", (e) => cb(e.payload));
}

export async function onWindowFileDrop(handlers: {
  onHover: (hovering: boolean) => void;
  onDrop: (paths: string[]) => void;
}): Promise<UnlistenFn> {
  return getCurrentWebview().onDragDropEvent((event) => {
    if (event.payload.type === "over" || event.payload.type === "enter") {
      handlers.onHover(true);
    } else if (event.payload.type === "leave") {
      handlers.onHover(false);
    } else if (event.payload.type === "drop") {
      handlers.onHover(false);
      if (event.payload.paths.length > 0) {
        handlers.onDrop(event.payload.paths);
      }
    }
  });
}

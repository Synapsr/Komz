use anyhow::{Context, Result};
use clap::{Parser, Subcommand};
use komz_core::asr::{
    transcribe_samples_with_vad, AsrEngine, TranscriptionResult, VadSettings,
};
use komz_core::audio::decode_audio_file_to_16k;
use komz_core::catalog::{Catalog, DEFAULT_PACK_ID};
use komz_core::installer::install_pack;
use std::path::{Path, PathBuf};
use tokio_util::sync::CancellationToken;

#[derive(Parser, Debug)]
#[command(
    name = "komz-cli",
    version,
    about = "Komz offline speech-to-text CLI (sherpa-onnx NeMo Transducer + Silero VAD)"
)]
struct Cli {
    #[command(subcommand)]
    command: Commands,
}

#[derive(Subcommand, Debug)]
enum Commands {
    /// Transcribe an audio file (WAV, MP3, M4A/AAC, FLAC, OGG) using a local model directory.
    Transcribe {
        /// Path to the input audio file.
        audio_file: PathBuf,

        /// Path to a Komz model directory containing encoder/decoder/joiner/tokens.txt (+ optional config.json).
        #[arg(long = "model-dir")]
        model_dir: PathBuf,

        /// Path to silero_vad.onnx (auto-detected if omitted).
        #[arg(long = "vad")]
        vad: Option<PathBuf>,

        /// Skip Silero VAD and transcribe the full audio clip directly.
        #[arg(long = "no-vad", default_value_t = false)]
        no_vad: bool,

        /// Number of CPU threads for ONNX Runtime (overrides config.json).
        #[arg(long = "threads")]
        threads: Option<i32>,

        /// Output structured JSON (including segment timestamps) instead of plain transcript text.
        #[arg(long = "json", default_value_t = false)]
        json: bool,
    },

    /// List model packs available in the embedded (or remote) catalog.
    ListPacks {
        /// Optional remote catalog URL overriding the embedded catalog.
        #[arg(long = "catalog-url")]
        catalog_url: Option<String>,
    },

    /// Download, verify, and install a model pack into a local directory.
    InstallPack {
        /// Catalog pack id (defaults to komz-mini-v4).
        #[arg(default_value = DEFAULT_PACK_ID)]
        pack_id: String,

        /// Destination root folder where `<pack_id>/` will be installed.
        #[arg(long = "dest")]
        dest: PathBuf,

        /// Optional remote catalog URL overriding the default OTA catalog.
        #[arg(long = "catalog-url")]
        catalog_url: Option<String>,
    },
}

fn locate_default_vad(model_dir: &Path) -> Option<PathBuf> {
    let mut candidates = vec![
        model_dir.join("silero_vad.onnx"),
        PathBuf::from("silero_vad.onnx"),
        PathBuf::from("src-tauri/resources/silero_vad.onnx"),
        PathBuf::from("apps/desktop/src-tauri/resources/silero_vad.onnx"),
    ];

    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            candidates.push(dir.join("silero_vad.onnx"));
            candidates.push(dir.join("resources").join("silero_vad.onnx"));
        }
    }

    // Compile-time fallback for running from the repository checkout.
    let manifest_vad = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("../../src-tauri/resources/silero_vad.onnx");
    candidates.push(manifest_vad);

    candidates.into_iter().find(|p| p.is_file())
}

#[tokio::main]
async fn main() -> Result<()> {
    let cli = Cli::parse();

    match cli.command {
        Commands::Transcribe {
            audio_file,
            model_dir,
            vad,
            no_vad,
            threads,
            json,
        } => {
            let decoded = decode_audio_file_to_16k(&audio_file)
                .with_context(|| format!("failed to decode audio file {}", audio_file.display()))?;
            let engine = AsrEngine::load(&model_dir, threads)
                .with_context(|| format!("failed to load model from {}", model_dir.display()))?;

            let result = if no_vad {
                let text = engine.transcribe_segment(&decoded.samples)?;
                TranscriptionResult {
                    text,
                    segments: Vec::new(),
                    duration_ms: decoded.duration_ms,
                }
            } else {
                let vad_path = vad
                    .or_else(|| locate_default_vad(&model_dir))
                    .context("silero_vad.onnx not found; pass --vad <path> or --no-vad")?;
                transcribe_samples_with_vad(
                    &engine,
                    &vad_path,
                    &decoded.samples,
                    VadSettings::default(),
                    |_| {},
                    |_| {},
                )?
            };

            if json {
                println!("{}", serde_json::to_string_pretty(&result)?);
            } else {
                // Output exact UTF-8 transcript without modifying model text.
                println!("{}", result.text);
            }
        }
        Commands::ListPacks { catalog_url } => {
            let (catalog, from_remote) = Catalog::load_or_embedded(catalog_url.as_deref()).await;
            eprintln!(
                "Catalog v{} ({})",
                catalog.version,
                if from_remote { "remote" } else { "embedded" }
            );
            for pack in &catalog.packs {
                let mb = pack.download_size as f64 / (1024.0 * 1024.0);
                println!(
                    "{:<34} {:<4} featDim={:<3} {:>6.1} MB  {}",
                    pack.id, pack.language, pack.feature_dim, mb, pack.name
                );
            }
        }
        Commands::InstallPack {
            pack_id,
            dest,
            catalog_url,
        } => {
            let (catalog, _) = Catalog::load_or_embedded(catalog_url.as_deref()).await;
            let pack = catalog
                .find_pack(&pack_id)
                .with_context(|| format!("pack '{pack_id}' not found in catalog"))?;
            let cancel = CancellationToken::new();
            let installed = install_pack(&dest, pack, cancel, |p| {
                eprint!(
                    "\r[{:?}] {} {:.1}% ({}/{})",
                    p.phase, p.current_file, p.percent, p.downloaded_bytes, p.total_bytes
                );
            })
            .await?;
            eprintln!();
            println!("Installed {} at {}", installed.id, installed.path);
        }
    }

    Ok(())
}

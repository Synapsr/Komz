use thiserror::Error;

pub type KomzResult<T> = Result<T, KomzError>;

#[derive(Debug, Error)]
pub enum KomzError {
    #[error("I/O error: {0}")]
    Io(#[from] std::io::Error),

    #[error("JSON error: {0}")]
    Json(#[from] serde_json::Error),

    #[error("HTTP error: {0}")]
    Http(#[from] reqwest::Error),

    #[error("Invalid model directory: {0}")]
    InvalidModelDir(String),

    #[error("Invalid catalog: {0}")]
    InvalidCatalog(String),

    #[error("Model pack not found: {0}")]
    PackNotFound(String),

    #[error("Download cancelled")]
    Cancelled,

    #[error("Verification failed: {0}")]
    VerificationFailed(String),

    #[error("Insufficient disk space: need {required_bytes} bytes, available {available_bytes} bytes")]
    InsufficientDiskSpace {
        required_bytes: u64,
        available_bytes: u64,
    },

    #[error("Audio decode error: {0}")]
    AudioDecode(String),

    #[error("Audio resample error: {0}")]
    AudioResample(String),

    #[error("ASR engine error: {0}")]
    Asr(String),

    #[error("VAD error: {0}")]
    Vad(String),

    #[error("Feedback error: {0}")]
    Feedback(String),
}

use std::sync::Arc;

use axum::extract::State;
use axum::routing::get;
use axum::{Json, Router};

use crate::models::SandboxTemplateCard;
use crate::routes::AppState;

pub fn router(state: Arc<AppState>) -> Router {
    Router::new()
        .route("/", get(list_templates))
        .with_state(state)
}

async fn list_templates(
    State(_state): State<Arc<AppState>>,
) -> Json<Vec<SandboxTemplateCard>> {
    let templates = vec![
        SandboxTemplateCard {
            id: "base".to_string(),
            name: "Base".to_string(),
            description: "Minimal sandbox with default settings".to_string(),
            image: None,
            providers: vec![],
            gpu: false,
        },
        SandboxTemplateCard {
            id: "openclaw".to_string(),
            name: "OpenClaw".to_string(),
            description: "OpenClaw agent sandbox with standard providers".to_string(),
            image: None,
            providers: vec!["claude".to_string()],
            gpu: false,
        },
        SandboxTemplateCard {
            id: "openclaw-nvidia".to_string(),
            name: "OpenClaw NVIDIA".to_string(),
            description: "OpenClaw sandbox with NVIDIA NIM inference".to_string(),
            image: None,
            providers: vec!["nim".to_string()],
            gpu: true,
        },
        SandboxTemplateCard {
            id: "droid".to_string(),
            name: "Droid".to_string(),
            description: "Droid agent sandbox".to_string(),
            image: None,
            providers: vec![],
            gpu: false,
        },
        SandboxTemplateCard {
            id: "gemini".to_string(),
            name: "Gemini".to_string(),
            description: "Sandbox pre-configured for Google Gemini".to_string(),
            image: None,
            providers: vec!["gemini".to_string()],
            gpu: false,
        },
        SandboxTemplateCard {
            id: "ollama".to_string(),
            name: "Ollama".to_string(),
            description: "Local Ollama inference sandbox".to_string(),
            image: None,
            providers: vec!["ollama".to_string()],
            gpu: true,
        },
    ];

    Json(templates)
}

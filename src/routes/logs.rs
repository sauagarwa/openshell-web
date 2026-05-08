use std::sync::Arc;

use axum::extract::{Path, Query, State};
use axum::routing::get;
use axum::{Json, Router};

use crate::error::AppError;
use crate::models::*;
use crate::proto::openshell::v1::{self as pb};
use crate::routes::AppState;

pub fn router(state: Arc<AppState>) -> Router {
    Router::new()
        .route("/{sandbox_id}", get(get_logs))
        .with_state(state)
}

async fn get_logs(
    State(state): State<Arc<AppState>>,
    Path(sandbox_id): Path<String>,
    Query(q): Query<LogQuery>,
) -> Result<Json<serde_json::Value>, AppError> {
    let sources: Vec<String> = q
        .sources
        .as_deref()
        .unwrap_or("")
        .split(',')
        .filter(|s| !s.is_empty())
        .map(String::from)
        .collect();

    let req = pb::GetSandboxLogsRequest {
        sandbox_id,
        lines: q.lines.unwrap_or(200),
        since_ms: q.since_ms.unwrap_or(0),
        sources,
        min_level: q.min_level.unwrap_or_default(),
    };

    let resp = state
        .client
        .openshell
        .clone()
        .get_sandbox_logs(req)
        .await?
        .into_inner();

    let logs: Vec<LogLine> = resp
        .logs
        .iter()
        .map(|l| LogLine {
            sandbox_id: l.sandbox_id.clone(),
            timestamp_ms: l.timestamp_ms,
            level: l.level.clone(),
            target: l.target.clone(),
            message: l.message.clone(),
            source: l.source.clone(),
            fields: l.fields.clone(),
        })
        .collect();

    Ok(Json(serde_json::json!({
        "logs": logs,
        "buffer_total": resp.buffer_total,
    })))
}

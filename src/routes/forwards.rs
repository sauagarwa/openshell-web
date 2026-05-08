use std::sync::Arc;

use axum::extract::State;
use axum::routing::get;
use axum::{Json, Router};

use crate::models::ForwardEntry;
use crate::routes::AppState;

pub fn router(state: Arc<AppState>) -> Router {
    Router::new()
        .route("/", get(list_forwards))
        .with_state(state)
}

async fn list_forwards(
    State(_state): State<Arc<AppState>>,
) -> Json<Vec<ForwardEntry>> {
    // Port forwarding is managed client-side; this endpoint is a placeholder
    // for future server-managed forwards.
    Json(vec![])
}

use std::sync::Arc;

use axum::Router;

use crate::routes::AppState;

pub mod exec;
pub mod logs;
pub mod watch;

pub fn ws_router(state: Arc<AppState>) -> Router {
    Router::new()
        .route("/logs/{name}", axum::routing::get(logs::ws_logs))
        .route("/exec/{name}", axum::routing::get(exec::ws_exec))
        .route("/watch/{name}", axum::routing::get(watch::ws_watch))
        .with_state(state)
}

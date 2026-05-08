use std::sync::Arc;

use axum::Router;

use crate::config::WebConfig;
use crate::grpc_client::GatewayClient;

pub mod forwards;
pub mod gateways;
pub mod health;
pub mod inference;
pub mod logs;
pub mod policies;
pub mod providers;
pub mod sandboxes;
pub mod settings;
pub mod templates;

#[allow(dead_code)]
pub struct AppState {
    pub client: GatewayClient,
    pub config: WebConfig,
}

pub fn api_router(state: Arc<AppState>) -> Router {
    Router::new()
        .nest("/sandboxes", sandboxes::router(state.clone()))
        .nest("/templates", templates::router(state.clone()))
        .nest("/providers", providers::router(state.clone()))
        .nest("/gateways", gateways::router(state.clone()))
        .nest("/policies", policies::router(state.clone()))
        .nest("/settings", settings::router(state.clone()))
        .nest("/inference", inference::router(state.clone()))
        .nest("/logs", logs::router(state.clone()))
        .nest("/forwards", forwards::router(state.clone()))
        .merge(gateways::status_router(state.clone()))
        .merge(health::router(state))
}

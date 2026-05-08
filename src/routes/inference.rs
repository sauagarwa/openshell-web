use std::sync::Arc;

use axum::extract::State;
use axum::routing::get;
use axum::{Json, Router};

use crate::error::AppError;
use crate::models::*;
use crate::proto::openshell::inference::v1 as inf;
use crate::routes::AppState;

pub fn router(state: Arc<AppState>) -> Router {
    Router::new()
        .route("/", get(get_inference_config).put(set_inference_config))
        .with_state(state)
}

async fn get_inference_config(
    State(state): State<Arc<AppState>>,
) -> Result<Json<InferenceConfigResponse>, AppError> {
    let resp = state
        .client
        .inference
        .clone()
        .get_cluster_inference(inf::GetClusterInferenceRequest {
            route_name: String::new(),
        })
        .await?
        .into_inner();

    Ok(Json(InferenceConfigResponse {
        provider_name: resp.provider_name,
        model_id: resp.model_id,
        version: resp.version,
        route_name: resp.route_name,
        timeout_secs: resp.timeout_secs,
    }))
}

async fn set_inference_config(
    State(state): State<Arc<AppState>>,
    Json(body): Json<InferenceConfigBody>,
) -> Result<Json<serde_json::Value>, AppError> {
    let resp = state
        .client
        .inference
        .clone()
        .set_cluster_inference(inf::SetClusterInferenceRequest {
            provider_name: body.provider_name,
            model_id: body.model_id,
            route_name: body.route_name,
            verify: body.verify,
            no_verify: body.no_verify,
            timeout_secs: body.timeout_secs,
        })
        .await?
        .into_inner();

    Ok(Json(serde_json::json!({
        "provider_name": resp.provider_name,
        "model_id": resp.model_id,
        "version": resp.version,
        "route_name": resp.route_name,
        "validation_performed": resp.validation_performed,
        "timeout_secs": resp.timeout_secs,
    })))
}

use std::sync::Arc;

use axum::extract::State;
use axum::routing::get;
use axum::{Json, Router};

use crate::error::AppError;
use crate::models::*;
use crate::proto::openshell::v1::{self as pb};
use crate::routes::AppState;

pub fn router(state: Arc<AppState>) -> Router {
    Router::new()
        .route("/", get(list_gateways))
        .route("/status", get(gateway_status_handler))
        .route("/doctor", get(doctor_check))
        .with_state(state)
}

pub fn status_router(state: Arc<AppState>) -> Router {
    Router::new()
        .route("/status", get(gateway_status_handler))
        .with_state(state)
}

async fn list_gateways(
    State(state): State<Arc<AppState>>,
) -> Json<Vec<GatewayInfoResponse>> {
    let status = match state
        .client
        .openshell
        .clone()
        .health(pb::HealthRequest {})
        .await
    {
        Ok(resp) => {
            let inner = resp.into_inner();
            let status_str = match inner.status {
                1 => "HEALTHY",
                2 => "DEGRADED",
                3 => "UNHEALTHY",
                _ => "UNKNOWN",
            };
            Some(GatewayStatusResponse {
                status: status_str.to_string(),
                version: inner.version,
            })
        }
        Err(_) => None,
    };

    let auth_mode = if state.config.gateway_tls_cert.is_some() {
        "mTLS"
    } else {
        "none"
    };

    Json(vec![GatewayInfoResponse {
        name: "default".to_string(),
        endpoint: state.config.gateway_endpoint.clone(),
        auth_mode: auth_mode.to_string(),
        active: true,
        status,
    }])
}

pub async fn gateway_status_handler(
    State(state): State<Arc<AppState>>,
) -> Result<Json<GatewayStatusResponse>, AppError> {
    let resp = state
        .client
        .openshell
        .clone()
        .health(pb::HealthRequest {})
        .await?
        .into_inner();

    let status_str = match resp.status {
        1 => "HEALTHY",
        2 => "DEGRADED",
        3 => "UNHEALTHY",
        _ => "UNKNOWN",
    };

    Ok(Json(GatewayStatusResponse {
        status: status_str.to_string(),
        version: resp.version,
    }))
}

async fn doctor_check(
    State(state): State<Arc<AppState>>,
) -> Json<DoctorCheckResponse> {
    match state
        .client
        .openshell
        .clone()
        .health(pb::HealthRequest {})
        .await
    {
        Ok(resp) => {
            let inner = resp.into_inner();
            let status_str = match inner.status {
                1 => "HEALTHY",
                2 => "DEGRADED",
                3 => "UNHEALTHY",
                _ => "UNKNOWN",
            };
            Json(DoctorCheckResponse {
                gateway_reachable: true,
                gateway_status: Some(status_str.to_string()),
                gateway_version: Some(inner.version),
                error: None,
            })
        }
        Err(e) => Json(DoctorCheckResponse {
            gateway_reachable: false,
            gateway_status: None,
            gateway_version: None,
            error: Some(e.message().to_string()),
        }),
    }
}

use std::sync::Arc;

use axum::extract::{Path, Query, State};
use axum::routing::{get, post};
use axum::{Json, Router};
use serde::Deserialize;

use crate::error::AppError;
use crate::models::*;
use crate::proto::openshell::datamodel::v1 as dm;
use crate::proto::openshell::v1::{self as pb};
use crate::routes::AppState;

pub fn router(state: Arc<AppState>) -> Router {
    Router::new()
        .route("/", get(list_providers).post(create_provider))
        .route("/{name}", get(get_provider).put(update_provider).delete(delete_provider))
        .route("/profiles", get(list_profiles))
        .route("/profiles/{id}", get(get_profile).delete(delete_profile))
        .route("/profiles/import", post(import_profiles))
        .route("/profiles/lint", post(lint_profiles))
        .with_state(state)
}

#[derive(Debug, Deserialize)]
pub struct ListQuery {
    pub limit: Option<u32>,
    pub offset: Option<u32>,
}

fn provider_to_dto(p: &dm::Provider) -> ProviderSummary {
    let meta = p.metadata.as_ref();
    ProviderSummary {
        metadata: ObjectMetaDto {
            id: meta.map(|m| m.id.clone()).unwrap_or_default(),
            name: meta.map(|m| m.name.clone()).unwrap_or_default(),
            created_at_ms: meta.map(|m| m.created_at_ms).unwrap_or_default(),
            labels: meta.map(|m| m.labels.clone()).unwrap_or_default(),
        },
        provider_type: p.r#type.clone(),
        config: p.config.clone(),
        credentials: p
            .credentials
            .keys()
            .map(|k| (k.clone(), "***".to_string()))
            .collect(),
    }
}

fn profile_to_dto(p: &pb::ProviderProfile) -> ProviderProfileDto {
    ProviderProfileDto {
        id: p.id.clone(),
        display_name: p.display_name.clone(),
        description: p.description.clone(),
        category: p.category,
        credentials: p
            .credentials
            .iter()
            .map(|c| ProviderProfileCredentialDto {
                name: c.name.clone(),
                description: c.description.clone(),
                env_vars: c.env_vars.clone(),
                required: c.required,
                auth_style: c.auth_style.clone(),
                header_name: c.header_name.clone(),
                query_param: c.query_param.clone(),
            })
            .collect(),
        endpoints: p
            .endpoints
            .iter()
            .filter_map(|e| serde_json::to_value(e).ok())
            .collect(),
        binaries: p
            .binaries
            .iter()
            .filter_map(|b| serde_json::to_value(b).ok())
            .collect(),
        inference_capable: p.inference_capable,
    }
}

async fn list_providers(
    State(state): State<Arc<AppState>>,
    Query(q): Query<ListQuery>,
) -> Result<Json<Vec<ProviderSummary>>, AppError> {
    let req = pb::ListProvidersRequest {
        limit: q.limit.unwrap_or(100),
        offset: q.offset.unwrap_or(0),
    };

    let resp = state
        .client
        .openshell
        .clone()
        .list_providers(req)
        .await?
        .into_inner();

    let providers: Vec<ProviderSummary> = resp.providers.iter().map(provider_to_dto).collect();
    Ok(Json(providers))
}

async fn get_provider(
    State(state): State<Arc<AppState>>,
    Path(name): Path<String>,
) -> Result<Json<ProviderSummary>, AppError> {
    let resp = state
        .client
        .openshell
        .clone()
        .get_provider(pb::GetProviderRequest { name })
        .await?
        .into_inner();

    let provider = resp
        .provider
        .ok_or_else(|| AppError::Internal("empty provider response".into()))?;

    Ok(Json(provider_to_dto(&provider)))
}

async fn create_provider(
    State(state): State<Arc<AppState>>,
    Json(body): Json<CreateProviderBody>,
) -> Result<Json<ProviderSummary>, AppError> {
    let provider = dm::Provider {
        metadata: Some(dm::ObjectMeta {
            id: String::new(),
            name: body.name,
            created_at_ms: 0,
            labels: Default::default(),
        }),
        r#type: body.provider_type,
        credentials: body.credentials,
        config: body.config,
    };

    let resp = state
        .client
        .openshell
        .clone()
        .create_provider(pb::CreateProviderRequest {
            provider: Some(provider),
        })
        .await?
        .into_inner();

    let provider = resp
        .provider
        .ok_or_else(|| AppError::Internal("empty provider response".into()))?;

    Ok(Json(provider_to_dto(&provider)))
}

async fn update_provider(
    State(state): State<Arc<AppState>>,
    Path(name): Path<String>,
    Json(body): Json<UpdateProviderBody>,
) -> Result<Json<ProviderSummary>, AppError> {
    // First get the existing provider to preserve fields not being updated.
    let existing_resp = state
        .client
        .openshell
        .clone()
        .get_provider(pb::GetProviderRequest { name: name.clone() })
        .await?
        .into_inner();

    let mut provider = existing_resp
        .provider
        .ok_or_else(|| AppError::Internal("provider not found".into()))?;

    if let Some(t) = body.provider_type {
        provider.r#type = t;
    }
    if !body.credentials.is_empty() {
        provider.credentials = body.credentials;
    }
    if !body.config.is_empty() {
        provider.config = body.config;
    }

    let resp = state
        .client
        .openshell
        .clone()
        .update_provider(pb::UpdateProviderRequest {
            provider: Some(provider),
        })
        .await?
        .into_inner();

    let provider = resp
        .provider
        .ok_or_else(|| AppError::Internal("empty provider response".into()))?;

    Ok(Json(provider_to_dto(&provider)))
}

async fn delete_provider(
    State(state): State<Arc<AppState>>,
    Path(name): Path<String>,
) -> Result<Json<serde_json::Value>, AppError> {
    let resp = state
        .client
        .openshell
        .clone()
        .delete_provider(pb::DeleteProviderRequest { name })
        .await?
        .into_inner();

    Ok(Json(serde_json::json!({ "deleted": resp.deleted })))
}

async fn list_profiles(
    State(state): State<Arc<AppState>>,
    Query(q): Query<ListQuery>,
) -> Result<Json<Vec<ProviderProfileDto>>, AppError> {
    let resp = state
        .client
        .openshell
        .clone()
        .list_provider_profiles(pb::ListProviderProfilesRequest {
            limit: q.limit.unwrap_or(100),
            offset: q.offset.unwrap_or(0),
        })
        .await?
        .into_inner();

    let profiles: Vec<ProviderProfileDto> = resp.profiles.iter().map(profile_to_dto).collect();
    Ok(Json(profiles))
}

async fn get_profile(
    State(state): State<Arc<AppState>>,
    Path(id): Path<String>,
) -> Result<Json<ProviderProfileDto>, AppError> {
    let resp = state
        .client
        .openshell
        .clone()
        .get_provider_profile(pb::GetProviderProfileRequest { id })
        .await?
        .into_inner();

    let profile = resp
        .profile
        .ok_or_else(|| AppError::Internal("empty profile response".into()))?;

    Ok(Json(profile_to_dto(&profile)))
}

async fn delete_profile(
    State(state): State<Arc<AppState>>,
    Path(id): Path<String>,
) -> Result<Json<serde_json::Value>, AppError> {
    let resp = state
        .client
        .openshell
        .clone()
        .delete_provider_profile(pb::DeleteProviderProfileRequest { id })
        .await?
        .into_inner();

    Ok(Json(serde_json::json!({ "deleted": resp.deleted })))
}

async fn import_profiles(
    State(state): State<Arc<AppState>>,
    Json(body): Json<ImportProviderProfilesBody>,
) -> Result<Json<serde_json::Value>, AppError> {
    let items: Vec<pb::ProviderProfileImportItem> = body
        .profiles
        .iter()
        .filter_map(|v| {
            let profile: pb::ProviderProfile = serde_json::from_value(
                v.get("profile").cloned().unwrap_or(v.clone()),
            )
            .ok()?;
            let source = v
                .get("source")
                .and_then(|s| s.as_str())
                .unwrap_or("")
                .to_string();
            Some(pb::ProviderProfileImportItem {
                profile: Some(profile),
                source,
            })
        })
        .collect();

    let resp = state
        .client
        .openshell
        .clone()
        .import_provider_profiles(pb::ImportProviderProfilesRequest { profiles: items })
        .await?
        .into_inner();

    Ok(Json(serde_json::json!({
        "imported": resp.imported,
        "profiles": resp.profiles.iter().map(profile_to_dto).collect::<Vec<_>>(),
        "diagnostics": resp.diagnostics.iter().map(|d| serde_json::json!({
            "source": d.source,
            "profile_id": d.profile_id,
            "field": d.field,
            "message": d.message,
            "severity": d.severity,
        })).collect::<Vec<_>>(),
    })))
}

async fn lint_profiles(
    State(state): State<Arc<AppState>>,
    Json(body): Json<LintProviderProfilesBody>,
) -> Result<Json<serde_json::Value>, AppError> {
    let items: Vec<pb::ProviderProfileImportItem> = body
        .profiles
        .iter()
        .filter_map(|v| {
            let profile: pb::ProviderProfile = serde_json::from_value(
                v.get("profile").cloned().unwrap_or(v.clone()),
            )
            .ok()?;
            let source = v
                .get("source")
                .and_then(|s| s.as_str())
                .unwrap_or("")
                .to_string();
            Some(pb::ProviderProfileImportItem {
                profile: Some(profile),
                source,
            })
        })
        .collect();

    let resp = state
        .client
        .openshell
        .clone()
        .lint_provider_profiles(pb::LintProviderProfilesRequest { profiles: items })
        .await?
        .into_inner();

    Ok(Json(serde_json::json!({
        "valid": resp.valid,
        "diagnostics": resp.diagnostics.iter().map(|d| serde_json::json!({
            "source": d.source,
            "profile_id": d.profile_id,
            "field": d.field,
            "message": d.message,
            "severity": d.severity,
        })).collect::<Vec<_>>(),
    })))
}

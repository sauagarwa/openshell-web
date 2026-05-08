use std::sync::Arc;

use axum::extract::{Path, Query, State};
use axum::routing::{get, post};
use axum::{Json, Router};
use serde::Deserialize;

use crate::error::AppError;
use crate::models::*;
use crate::proto::openshell::v1::{self as pb};
use crate::routes::AppState;

pub fn router(state: Arc<AppState>) -> Router {
    Router::new()
        // Sandbox-scoped policy
        .route(
            "/sandbox/{name}",
            get(get_policy).put(set_policy).patch(update_policy),
        )
        .route("/sandbox/{name}/history", get(policy_history))
        // Global policy
        .route(
            "/global",
            get(get_global_policy)
                .put(set_global_policy)
                .delete(delete_global_policy),
        )
        .route("/global/history", get(global_policy_history))
        // Drafts
        .route("/sandbox/{name}/drafts", get(get_drafts))
        .route("/sandbox/{name}/drafts/approve", post(approve_draft_chunk))
        .route("/sandbox/{name}/drafts/reject", post(reject_draft_chunk))
        .route(
            "/sandbox/{name}/drafts/approve-all",
            post(approve_all_drafts),
        )
        .route("/sandbox/{name}/drafts/clear", post(clear_drafts))
        .route("/sandbox/{name}/drafts/history", get(draft_history))
        .route("/sandbox/{name}/drafts/edit", post(edit_draft_chunk))
        .route("/sandbox/{name}/drafts/undo", post(undo_draft_chunk))
        .with_state(state)
}

#[derive(Debug, Deserialize)]
pub struct HistoryQuery {
    pub limit: Option<u32>,
    pub offset: Option<u32>,
}

#[derive(Debug, Deserialize)]
pub struct DraftFilterQuery {
    pub status_filter: Option<String>,
}

fn policy_status_str(status: i32) -> String {
    match status {
        1 => "PENDING".to_string(),
        2 => "LOADED".to_string(),
        3 => "FAILED".to_string(),
        4 => "SUPERSEDED".to_string(),
        _ => "UNSPECIFIED".to_string(),
    }
}

fn revision_to_dto(r: &pb::SandboxPolicyRevision) -> PolicyRevisionDto {
    PolicyRevisionDto {
        version: r.version,
        policy_hash: r.policy_hash.clone(),
        status: policy_status_str(r.status),
        load_error: r.load_error.clone(),
        created_at_ms: r.created_at_ms,
        loaded_at_ms: r.loaded_at_ms,
        policy: r
            .policy
            .as_ref()
            .and_then(|p| serde_json::to_value(p).ok()),
    }
}

fn chunk_to_dto(c: &pb::PolicyChunk) -> PolicyChunkDto {
    PolicyChunkDto {
        id: c.id.clone(),
        status: c.status.clone(),
        rule_name: c.rule_name.clone(),
        proposed_rule: c
            .proposed_rule
            .as_ref()
            .and_then(|r| serde_json::to_value(r).ok()),
        rationale: c.rationale.clone(),
        security_notes: c.security_notes.clone(),
        confidence: c.confidence,
        denial_summary_ids: c.denial_summary_ids.clone(),
        created_at_ms: c.created_at_ms,
        decided_at_ms: c.decided_at_ms,
        stage: c.stage.clone(),
        supersedes_chunk_id: c.supersedes_chunk_id.clone(),
        hit_count: c.hit_count,
        first_seen_ms: c.first_seen_ms,
        last_seen_ms: c.last_seen_ms,
        binary: c.binary.clone(),
    }
}

async fn get_policy(
    State(state): State<Arc<AppState>>,
    Path(name): Path<String>,
) -> Result<Json<serde_json::Value>, AppError> {
    let resp = state
        .client
        .openshell
        .clone()
        .get_sandbox_policy_status(pb::GetSandboxPolicyStatusRequest {
            name: name.clone(),
            version: 0,
            global: false,
        })
        .await?
        .into_inner();

    let revision = resp.revision.as_ref().map(revision_to_dto);

    Ok(Json(serde_json::json!({
        "revision": revision,
        "active_version": resp.active_version,
    })))
}

async fn set_policy(
    State(state): State<Arc<AppState>>,
    Path(name): Path<String>,
    Json(body): Json<PolicyBody>,
) -> Result<Json<serde_json::Value>, AppError> {
    let policy = crate::routes::sandboxes::json_to_sandbox_policy(&body.policy)
        .ok_or_else(|| AppError::BadRequest("invalid policy JSON".into()))?;

    let resp = state
        .client
        .openshell
        .clone()
        .update_config(pb::UpdateConfigRequest {
            name,
            policy: Some(policy),
            setting_key: String::new(),
            setting_value: None,
            delete_setting: false,
            global: false,
            merge_operations: vec![],
        })
        .await?
        .into_inner();

    Ok(Json(serde_json::json!({
        "version": resp.version,
        "policy_hash": resp.policy_hash,
    })))
}

async fn update_policy(
    State(state): State<Arc<AppState>>,
    Path(name): Path<String>,
    Json(body): Json<PolicyUpdateBody>,
) -> Result<Json<serde_json::Value>, AppError> {
    let merge_operations: Vec<pb::PolicyMergeOperation> = body
        .merge_operations
        .iter()
        .filter_map(|v| serde_json::from_value(v.clone()).ok())
        .collect();

    let resp = state
        .client
        .openshell
        .clone()
        .update_config(pb::UpdateConfigRequest {
            name,
            policy: None,
            setting_key: String::new(),
            setting_value: None,
            delete_setting: false,
            global: false,
            merge_operations,
        })
        .await?
        .into_inner();

    Ok(Json(serde_json::json!({
        "version": resp.version,
        "policy_hash": resp.policy_hash,
    })))
}

async fn policy_history(
    State(state): State<Arc<AppState>>,
    Path(name): Path<String>,
    Query(q): Query<HistoryQuery>,
) -> Result<Json<Vec<PolicyRevisionDto>>, AppError> {
    let resp = state
        .client
        .openshell
        .clone()
        .list_sandbox_policies(pb::ListSandboxPoliciesRequest {
            name,
            limit: q.limit.unwrap_or(50),
            offset: q.offset.unwrap_or(0),
            global: false,
        })
        .await?
        .into_inner();

    let revisions: Vec<PolicyRevisionDto> = resp.revisions.iter().map(revision_to_dto).collect();
    Ok(Json(revisions))
}

async fn get_global_policy(
    State(state): State<Arc<AppState>>,
) -> Result<Json<serde_json::Value>, AppError> {
    let resp = state
        .client
        .openshell
        .clone()
        .get_sandbox_policy_status(pb::GetSandboxPolicyStatusRequest {
            name: String::new(),
            version: 0,
            global: true,
        })
        .await?
        .into_inner();

    let revision = resp.revision.as_ref().map(revision_to_dto);

    Ok(Json(serde_json::json!({
        "revision": revision,
        "active_version": resp.active_version,
    })))
}

async fn set_global_policy(
    State(state): State<Arc<AppState>>,
    Json(body): Json<PolicyBody>,
) -> Result<Json<serde_json::Value>, AppError> {
    let policy = crate::routes::sandboxes::json_to_sandbox_policy(&body.policy)
        .ok_or_else(|| AppError::BadRequest("invalid policy JSON".into()))?;

    let resp = state
        .client
        .openshell
        .clone()
        .update_config(pb::UpdateConfigRequest {
            name: String::new(),
            policy: Some(policy),
            setting_key: String::new(),
            setting_value: None,
            delete_setting: false,
            global: true,
            merge_operations: vec![],
        })
        .await?
        .into_inner();

    Ok(Json(serde_json::json!({
        "version": resp.version,
        "policy_hash": resp.policy_hash,
    })))
}

async fn delete_global_policy(
    State(state): State<Arc<AppState>>,
) -> Result<Json<serde_json::Value>, AppError> {
    // Deleting global policy means setting an empty one.
    let resp = state
        .client
        .openshell
        .clone()
        .update_config(pb::UpdateConfigRequest {
            name: String::new(),
            policy: Some(crate::proto::openshell::sandbox::v1::SandboxPolicy::default()),
            setting_key: String::new(),
            setting_value: None,
            delete_setting: false,
            global: true,
            merge_operations: vec![],
        })
        .await?
        .into_inner();

    Ok(Json(serde_json::json!({
        "version": resp.version,
        "deleted": true,
    })))
}

async fn global_policy_history(
    State(state): State<Arc<AppState>>,
    Query(q): Query<HistoryQuery>,
) -> Result<Json<Vec<PolicyRevisionDto>>, AppError> {
    let resp = state
        .client
        .openshell
        .clone()
        .list_sandbox_policies(pb::ListSandboxPoliciesRequest {
            name: String::new(),
            limit: q.limit.unwrap_or(50),
            offset: q.offset.unwrap_or(0),
            global: true,
        })
        .await?
        .into_inner();

    let revisions: Vec<PolicyRevisionDto> = resp.revisions.iter().map(revision_to_dto).collect();
    Ok(Json(revisions))
}

// ---------------------------------------------------------------------------
// Draft policy endpoints
// ---------------------------------------------------------------------------

async fn get_drafts(
    State(state): State<Arc<AppState>>,
    Path(name): Path<String>,
    Query(q): Query<DraftFilterQuery>,
) -> Result<Json<DraftPolicyResponse>, AppError> {
    let resp = state
        .client
        .openshell
        .clone()
        .get_draft_policy(pb::GetDraftPolicyRequest {
            name,
            status_filter: q.status_filter.unwrap_or_default(),
        })
        .await?
        .into_inner();

    Ok(Json(DraftPolicyResponse {
        chunks: resp.chunks.iter().map(chunk_to_dto).collect(),
        rolling_summary: resp.rolling_summary,
        draft_version: resp.draft_version,
        last_analyzed_at_ms: resp.last_analyzed_at_ms,
    }))
}

async fn approve_draft_chunk(
    State(state): State<Arc<AppState>>,
    Path(name): Path<String>,
    Json(body): Json<ApproveDraftChunkBody>,
) -> Result<Json<serde_json::Value>, AppError> {
    let resp = state
        .client
        .openshell
        .clone()
        .approve_draft_chunk(pb::ApproveDraftChunkRequest {
            name,
            chunk_id: body.chunk_id,
        })
        .await?
        .into_inner();

    Ok(Json(serde_json::json!({
        "policy_version": resp.policy_version,
        "policy_hash": resp.policy_hash,
    })))
}

async fn reject_draft_chunk(
    State(state): State<Arc<AppState>>,
    Path(name): Path<String>,
    Json(body): Json<RejectDraftChunkBody>,
) -> Result<Json<serde_json::Value>, AppError> {
    state
        .client
        .openshell
        .clone()
        .reject_draft_chunk(pb::RejectDraftChunkRequest {
            name,
            chunk_id: body.chunk_id,
            reason: body.reason,
        })
        .await?;

    Ok(Json(serde_json::json!({ "ok": true })))
}

async fn approve_all_drafts(
    State(state): State<Arc<AppState>>,
    Path(name): Path<String>,
    Json(body): Json<ApproveAllDraftsBody>,
) -> Result<Json<serde_json::Value>, AppError> {
    let resp = state
        .client
        .openshell
        .clone()
        .approve_all_draft_chunks(pb::ApproveAllDraftChunksRequest {
            name,
            include_security_flagged: body.include_security_flagged,
        })
        .await?
        .into_inner();

    Ok(Json(serde_json::json!({
        "policy_version": resp.policy_version,
        "policy_hash": resp.policy_hash,
        "chunks_approved": resp.chunks_approved,
        "chunks_skipped": resp.chunks_skipped,
    })))
}

async fn clear_drafts(
    State(state): State<Arc<AppState>>,
    Path(name): Path<String>,
) -> Result<Json<serde_json::Value>, AppError> {
    let resp = state
        .client
        .openshell
        .clone()
        .clear_draft_chunks(pb::ClearDraftChunksRequest { name })
        .await?
        .into_inner();

    Ok(Json(serde_json::json!({
        "chunks_cleared": resp.chunks_cleared,
    })))
}

async fn draft_history(
    State(state): State<Arc<AppState>>,
    Path(name): Path<String>,
) -> Result<Json<Vec<DraftHistoryEntryDto>>, AppError> {
    let resp = state
        .client
        .openshell
        .clone()
        .get_draft_history(pb::GetDraftHistoryRequest { name })
        .await?
        .into_inner();

    let entries: Vec<DraftHistoryEntryDto> = resp
        .entries
        .iter()
        .map(|e| DraftHistoryEntryDto {
            timestamp_ms: e.timestamp_ms,
            event_type: e.event_type.clone(),
            description: e.description.clone(),
            chunk_id: e.chunk_id.clone(),
        })
        .collect();

    Ok(Json(entries))
}

async fn edit_draft_chunk(
    State(state): State<Arc<AppState>>,
    Path(name): Path<String>,
    Json(body): Json<EditDraftChunkBody>,
) -> Result<Json<serde_json::Value>, AppError> {
    let proposed_rule: crate::proto::openshell::sandbox::v1::NetworkPolicyRule =
        serde_json::from_value(body.proposed_rule)
            .map_err(|e| AppError::BadRequest(format!("invalid proposed_rule: {e}")))?;

    state
        .client
        .openshell
        .clone()
        .edit_draft_chunk(pb::EditDraftChunkRequest {
            name,
            chunk_id: body.chunk_id,
            proposed_rule: Some(proposed_rule),
        })
        .await?;

    Ok(Json(serde_json::json!({ "ok": true })))
}

async fn undo_draft_chunk(
    State(state): State<Arc<AppState>>,
    Path(name): Path<String>,
    Json(body): Json<UndoDraftChunkBody>,
) -> Result<Json<serde_json::Value>, AppError> {
    let resp = state
        .client
        .openshell
        .clone()
        .undo_draft_chunk(pb::UndoDraftChunkRequest {
            name,
            chunk_id: body.chunk_id,
        })
        .await?
        .into_inner();

    Ok(Json(serde_json::json!({
        "policy_version": resp.policy_version,
        "policy_hash": resp.policy_hash,
    })))
}

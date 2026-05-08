use std::sync::Arc;

use axum::extract::{Path, State};
use axum::routing::{get, put};
use axum::{Json, Router};

use crate::error::AppError;
use crate::models::*;
use crate::proto::openshell::sandbox::v1 as sbv1;
use crate::proto::openshell::v1::{self as pb};
use crate::routes::AppState;

pub fn router(state: Arc<AppState>) -> Router {
    Router::new()
        // Sandbox-scoped settings
        .route("/sandbox/{name}", get(get_sandbox_settings))
        .route(
            "/sandbox/{name}/key",
            put(set_sandbox_setting).delete(delete_sandbox_setting),
        )
        // Global settings
        .route("/global", get(get_global_settings))
        .route(
            "/global/key",
            put(set_global_setting).delete(delete_global_setting),
        )
        .with_state(state)
}

fn setting_value_to_json(sv: &sbv1::SettingValue) -> serde_json::Value {
    use sbv1::setting_value::Value;
    match &sv.value {
        Some(Value::StringValue(s)) => serde_json::Value::String(s.clone()),
        Some(Value::BoolValue(b)) => serde_json::Value::Bool(*b),
        Some(Value::IntValue(i)) => serde_json::json!(i),
        Some(Value::BytesValue(b)) => {
            serde_json::Value::String(base64_encode(b))
        }
        None => serde_json::Value::Null,
    }
}

fn base64_encode(data: &[u8]) -> String {
    use std::fmt::Write;
    let mut s = String::with_capacity(data.len() * 4 / 3 + 4);
    const CHARS: &[u8] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    for chunk in data.chunks(3) {
        let b0 = chunk[0] as usize;
        let b1 = if chunk.len() > 1 { chunk[1] as usize } else { 0 };
        let b2 = if chunk.len() > 2 { chunk[2] as usize } else { 0 };
        let _ = write!(s, "{}", CHARS[(b0 >> 2) & 0x3f] as char);
        let _ = write!(s, "{}", CHARS[((b0 << 4) | (b1 >> 4)) & 0x3f] as char);
        if chunk.len() > 1 {
            let _ = write!(s, "{}", CHARS[((b1 << 2) | (b2 >> 6)) & 0x3f] as char);
        } else {
            let _ = write!(s, "=");
        }
        if chunk.len() > 2 {
            let _ = write!(s, "{}", CHARS[b2 & 0x3f] as char);
        } else {
            let _ = write!(s, "=");
        }
    }
    s
}

fn json_to_setting_value(v: &serde_json::Value) -> Option<sbv1::SettingValue> {
    use sbv1::setting_value::Value;
    let value = match v {
        serde_json::Value::String(s) => Value::StringValue(s.clone()),
        serde_json::Value::Bool(b) => Value::BoolValue(*b),
        serde_json::Value::Number(n) => {
            if let Some(i) = n.as_i64() {
                Value::IntValue(i)
            } else {
                Value::StringValue(n.to_string())
            }
        }
        _ => return None,
    };
    Some(sbv1::SettingValue {
        value: Some(value),
    })
}

async fn get_sandbox_settings(
    State(state): State<Arc<AppState>>,
    Path(name): Path<String>,
) -> Result<Json<serde_json::Value>, AppError> {
    let resp = state
        .client
        .openshell
        .clone()
        .get_sandbox_config(sbv1::GetSandboxConfigRequest {
            sandbox_id: name,
        })
        .await?
        .into_inner();

    let mut settings = serde_json::Map::new();
    for (k, v) in &resp.settings {
        let effective_value = v.value.as_ref().map(setting_value_to_json);
        let scope = match v.scope {
            1 => "sandbox",
            2 => "global",
            _ => "unspecified",
        };
        settings.insert(
            k.clone(),
            serde_json::json!({
                "value": effective_value,
                "scope": scope,
            }),
        );
    }

    Ok(Json(serde_json::json!({
        "settings": settings,
        "config_revision": resp.config_revision,
        "policy_version": resp.version,
        "policy_hash": resp.policy_hash,
    })))
}

async fn set_sandbox_setting(
    State(state): State<Arc<AppState>>,
    Path(name): Path<String>,
    Json(body): Json<SettingBody>,
) -> Result<Json<serde_json::Value>, AppError> {
    let setting_value = json_to_setting_value(&body.value)
        .ok_or_else(|| AppError::BadRequest("invalid setting value type".into()))?;

    let resp = state
        .client
        .openshell
        .clone()
        .update_config(pb::UpdateConfigRequest {
            name,
            policy: None,
            setting_key: body.key,
            setting_value: Some(setting_value),
            delete_setting: false,
            global: false,
            merge_operations: vec![],
        })
        .await?
        .into_inner();

    Ok(Json(serde_json::json!({
        "settings_revision": resp.settings_revision,
    })))
}

async fn delete_sandbox_setting(
    State(state): State<Arc<AppState>>,
    Path(name): Path<String>,
    Json(body): Json<DeleteSettingBody>,
) -> Result<Json<serde_json::Value>, AppError> {
    let resp = state
        .client
        .openshell
        .clone()
        .update_config(pb::UpdateConfigRequest {
            name,
            policy: None,
            setting_key: body.key,
            setting_value: None,
            delete_setting: true,
            global: false,
            merge_operations: vec![],
        })
        .await?
        .into_inner();

    Ok(Json(serde_json::json!({
        "deleted": resp.deleted,
        "settings_revision": resp.settings_revision,
    })))
}

async fn get_global_settings(
    State(state): State<Arc<AppState>>,
) -> Result<Json<serde_json::Value>, AppError> {
    let resp = state
        .client
        .openshell
        .clone()
        .get_gateway_config(sbv1::GetGatewayConfigRequest {})
        .await?
        .into_inner();

    let mut settings = serde_json::Map::new();
    for (k, v) in &resp.settings {
        settings.insert(k.clone(), setting_value_to_json(v));
    }

    Ok(Json(serde_json::json!({
        "settings": settings,
        "settings_revision": resp.settings_revision,
    })))
}

async fn set_global_setting(
    State(state): State<Arc<AppState>>,
    Json(body): Json<SettingBody>,
) -> Result<Json<serde_json::Value>, AppError> {
    let setting_value = json_to_setting_value(&body.value)
        .ok_or_else(|| AppError::BadRequest("invalid setting value type".into()))?;

    let resp = state
        .client
        .openshell
        .clone()
        .update_config(pb::UpdateConfigRequest {
            name: String::new(),
            policy: None,
            setting_key: body.key,
            setting_value: Some(setting_value),
            delete_setting: false,
            global: true,
            merge_operations: vec![],
        })
        .await?
        .into_inner();

    Ok(Json(serde_json::json!({
        "settings_revision": resp.settings_revision,
    })))
}

async fn delete_global_setting(
    State(state): State<Arc<AppState>>,
    Json(body): Json<DeleteSettingBody>,
) -> Result<Json<serde_json::Value>, AppError> {
    let resp = state
        .client
        .openshell
        .clone()
        .update_config(pb::UpdateConfigRequest {
            name: String::new(),
            policy: None,
            setting_key: body.key,
            setting_value: None,
            delete_setting: true,
            global: true,
            merge_operations: vec![],
        })
        .await?
        .into_inner();

    Ok(Json(serde_json::json!({
        "deleted": resp.deleted,
        "settings_revision": resp.settings_revision,
    })))
}

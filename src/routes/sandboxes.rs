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
        .route("/", get(list_sandboxes).post(create_sandbox))
        .route("/{name}", get(get_sandbox).delete(delete_sandbox))
        .route("/{name}/exec", post(exec_sandbox))
        .route("/{name}/ssh", post(create_ssh_session))
        .with_state(state)
}

#[derive(Debug, Deserialize)]
pub struct ListQuery {
    pub limit: Option<u32>,
    pub offset: Option<u32>,
    pub label_selector: Option<String>,
}

fn phase_name(phase: i32) -> String {
    match phase {
        1 => "PROVISIONING".to_string(),
        2 => "READY".to_string(),
        3 => "ERROR".to_string(),
        4 => "DELETING".to_string(),
        5 => "UNKNOWN".to_string(),
        _ => "UNSPECIFIED".to_string(),
    }
}

fn sandbox_to_summary(s: &pb::Sandbox) -> SandboxSummary {
    let meta = s.metadata.as_ref();
    SandboxSummary {
        metadata: ObjectMetaDto {
            id: meta.map(|m| m.id.clone()).unwrap_or_default(),
            name: meta.map(|m| m.name.clone()).unwrap_or_default(),
            created_at_ms: meta.map(|m| m.created_at_ms).unwrap_or_default(),
            labels: meta.map(|m| m.labels.clone()).unwrap_or_default(),
        },
        phase: phase_name(s.phase),
        current_policy_version: s.current_policy_version,
        spec: s.spec.as_ref().map(spec_to_dto),
        status: s.status.as_ref().map(status_to_dto),
    }
}

fn spec_to_dto(spec: &pb::SandboxSpec) -> SandboxSpecDto {
    SandboxSpecDto {
        log_level: spec.log_level.clone(),
        environment: spec.environment.clone(),
        template: spec.template.as_ref().map(template_to_dto),
        policy: spec
            .policy
            .as_ref()
            .and_then(|p| serde_json::to_value(PolicyJsonHelper::from_proto(p)).ok()),
        providers: spec.providers.clone(),
        gpu: spec.gpu,
        gpu_device: spec.gpu_device.clone(),
    }
}

fn template_to_dto(t: &pb::SandboxTemplate) -> SandboxTemplateDto {
    SandboxTemplateDto {
        image: t.image.clone(),
        runtime_class_name: t.runtime_class_name.clone(),
        agent_socket: t.agent_socket.clone(),
        labels: t.labels.clone(),
        annotations: t.annotations.clone(),
        environment: t.environment.clone(),
        resources: t
            .resources
            .as_ref()
            .and_then(|s| serde_json::to_value(struct_to_json(s)).ok()),
        volume_claim_templates: t
            .volume_claim_templates
            .as_ref()
            .and_then(|s| serde_json::to_value(struct_to_json(s)).ok()),
    }
}

fn status_to_dto(s: &pb::SandboxStatus) -> SandboxStatusDto {
    SandboxStatusDto {
        sandbox_name: s.sandbox_name.clone(),
        agent_pod: s.agent_pod.clone(),
        agent_fd: s.agent_fd.clone(),
        sandbox_fd: s.sandbox_fd.clone(),
        conditions: s
            .conditions
            .iter()
            .map(|c| SandboxConditionDto {
                condition_type: c.r#type.clone(),
                status: c.status.clone(),
                reason: c.reason.clone(),
                message: c.message.clone(),
                last_transition_time: c.last_transition_time.clone(),
            })
            .collect(),
    }
}

fn sandbox_to_detail(s: &pb::Sandbox) -> SandboxDetail {
    let meta = s.metadata.as_ref();
    let default_spec = pb::SandboxSpec::default();
    let default_status = pb::SandboxStatus::default();
    let spec = s.spec.as_ref().unwrap_or(&default_spec);
    let status = s.status.as_ref().unwrap_or(&default_status);

    SandboxDetail {
        metadata: ObjectMetaDto {
            id: meta.map(|m| m.id.clone()).unwrap_or_default(),
            name: meta.map(|m| m.name.clone()).unwrap_or_default(),
            created_at_ms: meta.map(|m| m.created_at_ms).unwrap_or_default(),
            labels: meta.map(|m| m.labels.clone()).unwrap_or_default(),
        },
        spec: spec_to_dto(spec),
        status: status_to_dto(status),
        phase: phase_name(s.phase),
        current_policy_version: s.current_policy_version,
    }
}

/// Convert prost_types::Struct to serde_json::Value.
fn struct_to_json(s: &prost_types::Struct) -> serde_json::Value {
    let mut map = serde_json::Map::new();
    for (k, v) in &s.fields {
        map.insert(k.clone(), prost_value_to_json(v));
    }
    serde_json::Value::Object(map)
}

fn prost_value_to_json(v: &prost_types::Value) -> serde_json::Value {
    use prost_types::value::Kind;
    match &v.kind {
        Some(Kind::NullValue(_)) => serde_json::Value::Null,
        Some(Kind::NumberValue(n)) => serde_json::json!(n),
        Some(Kind::StringValue(s)) => serde_json::Value::String(s.clone()),
        Some(Kind::BoolValue(b)) => serde_json::Value::Bool(*b),
        Some(Kind::StructValue(s)) => struct_to_json(s),
        Some(Kind::ListValue(l)) => {
            serde_json::Value::Array(l.values.iter().map(prost_value_to_json).collect())
        }
        None => serde_json::Value::Null,
    }
}

/// Helper to serialize a SandboxPolicy proto to JSON-friendly value.
/// We use a minimal struct to avoid pulling in all proto serde machinery.
#[derive(serde::Serialize)]
struct PolicyJsonHelper {
    version: u32,
    #[serde(skip_serializing_if = "Option::is_none")]
    filesystem: Option<serde_json::Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    landlock: Option<serde_json::Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    process: Option<serde_json::Value>,
    network_policies: std::collections::HashMap<String, serde_json::Value>,
}

impl PolicyJsonHelper {
    fn from_proto(
        p: &crate::proto::openshell::sandbox::v1::SandboxPolicy,
    ) -> Self {
        use serde_json::json;

        let filesystem = p.filesystem.as_ref().map(|fs| {
            json!({
                "include_workdir": fs.include_workdir,
                "read_only": fs.read_only,
                "read_write": fs.read_write,
            })
        });

        let landlock = p
            .landlock
            .as_ref()
            .map(|l| json!({ "compatibility": l.compatibility }));

        let process = p.process.as_ref().map(|pr| {
            json!({
                "run_as_user": pr.run_as_user,
                "run_as_group": pr.run_as_group,
            })
        });

        let mut network_policies = std::collections::HashMap::new();
        for (key, rule) in &p.network_policies {
            network_policies
                .insert(key.clone(), serde_json::to_value(rule).unwrap_or(json!({})));
        }

        Self {
            version: p.version,
            filesystem,
            landlock,
            process,
            network_policies,
        }
    }
}

async fn list_sandboxes(
    State(state): State<Arc<AppState>>,
    Query(q): Query<ListQuery>,
) -> Result<Json<Vec<SandboxSummary>>, AppError> {
    let req = pb::ListSandboxesRequest {
        limit: q.limit.unwrap_or(100),
        offset: q.offset.unwrap_or(0),
        label_selector: q.label_selector.unwrap_or_default(),
    };

    let resp = state
        .client
        .openshell
        .clone()
        .list_sandboxes(req)
        .await?
        .into_inner();

    let sandboxes: Vec<SandboxSummary> = resp.sandboxes.iter().map(sandbox_to_summary).collect();
    Ok(Json(sandboxes))
}

async fn get_sandbox(
    State(state): State<Arc<AppState>>,
    Path(name): Path<String>,
) -> Result<Json<SandboxDetail>, AppError> {
    let resp = state
        .client
        .openshell
        .clone()
        .get_sandbox(pb::GetSandboxRequest { name })
        .await?
        .into_inner();

    let sandbox = resp
        .sandbox
        .ok_or_else(|| AppError::Internal("empty sandbox response".into()))?;

    Ok(Json(sandbox_to_detail(&sandbox)))
}

fn resolve_template_spec(template_id: &str) -> pb::SandboxSpec {
    let gpu = matches!(template_id, "openclaw-nvidia" | "ollama");
    pb::SandboxSpec {
        gpu,
        ..Default::default()
    }
}

async fn create_sandbox(
    State(state): State<Arc<AppState>>,
    Json(body): Json<CreateSandboxBody>,
) -> Result<Json<CreateSandboxResponse>, AppError> {
    let spec = body.spec.map(|s| {
        pb::SandboxSpec {
            log_level: s.log_level,
            environment: s.environment,
            template: s.template.map(|t| pb::SandboxTemplate {
                image: t.image,
                runtime_class_name: t.runtime_class_name,
                agent_socket: t.agent_socket,
                labels: t.labels,
                annotations: t.annotations,
                environment: t.environment,
                resources: t.resources.and_then(|v| json_to_struct(&v)),
                volume_claim_templates: t.volume_claim_templates.and_then(|v| json_to_struct(&v)),
            }),
            policy: s.policy.and_then(|v| json_to_sandbox_policy(&v)),
            providers: s.providers,
            gpu: s.gpu,
            gpu_device: s.gpu_device,
        }
    });

    let spec = spec.or_else(|| {
        body.from.as_ref().map(|template_id| resolve_template_spec(template_id))
    });

    let req = pb::CreateSandboxRequest {
        name: body.name,
        labels: body.labels,
        spec,
    };

    let resp = state
        .client
        .openshell
        .clone()
        .create_sandbox(req)
        .await?
        .into_inner();

    let sandbox = resp
        .sandbox
        .ok_or_else(|| AppError::Internal("empty sandbox response".into()))?;

    Ok(Json(CreateSandboxResponse {
        sandbox: sandbox_to_detail(&sandbox),
    }))
}

async fn delete_sandbox(
    State(state): State<Arc<AppState>>,
    Path(name): Path<String>,
) -> Result<Json<serde_json::Value>, AppError> {
    let resp = state
        .client
        .openshell
        .clone()
        .delete_sandbox(pb::DeleteSandboxRequest { name })
        .await?
        .into_inner();

    Ok(Json(serde_json::json!({ "deleted": resp.deleted })))
}

async fn exec_sandbox(
    State(state): State<Arc<AppState>>,
    Path(name): Path<String>,
    Json(body): Json<ExecRequest>,
) -> Result<Json<ExecResponse>, AppError> {
    let req = pb::ExecSandboxRequest {
        sandbox_id: name,
        command: body.command,
        workdir: body.workdir,
        environment: body.environment,
        timeout_seconds: body.timeout_seconds,
        stdin: Vec::new(),
        tty: body.tty,
    };

    let mut stream = state
        .client
        .openshell
        .clone()
        .exec_sandbox(req)
        .await?
        .into_inner();

    let mut stdout = Vec::new();
    let mut stderr = Vec::new();
    let mut exit_code: i32 = -1;

    while let Some(event) = tokio_stream::StreamExt::next(&mut stream).await {
        let event = event?;
        if let Some(payload) = event.payload {
            use pb::exec_sandbox_event::Payload;
            match payload {
                Payload::Stdout(out) => stdout.extend_from_slice(&out.data),
                Payload::Stderr(err) => stderr.extend_from_slice(&err.data),
                Payload::Exit(ex) => exit_code = ex.exit_code,
            }
        }
    }

    Ok(Json(ExecResponse {
        exit_code,
        stdout: String::from_utf8_lossy(&stdout).to_string(),
        stderr: String::from_utf8_lossy(&stderr).to_string(),
    }))
}

async fn create_ssh_session(
    State(state): State<Arc<AppState>>,
    Path(name): Path<String>,
) -> Result<Json<SshConfigResponse>, AppError> {
    let resp = state
        .client
        .openshell
        .clone()
        .create_ssh_session(pb::CreateSshSessionRequest { sandbox_id: name })
        .await?
        .into_inner();

    Ok(Json(SshConfigResponse {
        sandbox_id: resp.sandbox_id,
        token: resp.token,
        gateway_host: resp.gateway_host,
        gateway_port: resp.gateway_port,
        gateway_scheme: resp.gateway_scheme,
        connect_path: resp.connect_path,
        host_key_fingerprint: resp.host_key_fingerprint,
        expires_at_ms: resp.expires_at_ms,
    }))
}

/// Convert serde_json::Value (object) to prost_types::Struct.
fn json_to_struct(v: &serde_json::Value) -> Option<prost_types::Struct> {
    if let serde_json::Value::Object(map) = v {
        let fields = map
            .iter()
            .map(|(k, v)| (k.clone(), json_to_prost_value(v)))
            .collect();
        Some(prost_types::Struct { fields })
    } else {
        None
    }
}

fn json_to_prost_value(v: &serde_json::Value) -> prost_types::Value {
    use prost_types::value::Kind;
    let kind = match v {
        serde_json::Value::Null => Kind::NullValue(0),
        serde_json::Value::Bool(b) => Kind::BoolValue(*b),
        serde_json::Value::Number(n) => Kind::NumberValue(n.as_f64().unwrap_or(0.0)),
        serde_json::Value::String(s) => Kind::StringValue(s.clone()),
        serde_json::Value::Array(a) => Kind::ListValue(prost_types::ListValue {
            values: a.iter().map(json_to_prost_value).collect(),
        }),
        serde_json::Value::Object(_) => {
            Kind::StructValue(json_to_struct(v).unwrap_or_default())
        }
    };
    prost_types::Value { kind: Some(kind) }
}

/// Best-effort conversion from JSON to SandboxPolicy proto.
pub fn json_to_sandbox_policy(
    v: &serde_json::Value,
) -> Option<crate::proto::openshell::sandbox::v1::SandboxPolicy> {
    use crate::proto::openshell::sandbox::v1 as sbv1;

    let obj = v.as_object()?;

    let version = obj
        .get("version")
        .and_then(|v| v.as_u64())
        .unwrap_or(0) as u32;

    let filesystem = obj.get("filesystem").and_then(|fs| {
        let fso = fs.as_object()?;
        Some(sbv1::FilesystemPolicy {
            include_workdir: fso
                .get("include_workdir")
                .and_then(|v| v.as_bool())
                .unwrap_or(false),
            read_only: fso
                .get("read_only")
                .and_then(|v| v.as_array())
                .map(|a| a.iter().filter_map(|v| v.as_str().map(String::from)).collect())
                .unwrap_or_default(),
            read_write: fso
                .get("read_write")
                .and_then(|v| v.as_array())
                .map(|a| a.iter().filter_map(|v| v.as_str().map(String::from)).collect())
                .unwrap_or_default(),
        })
    });

    let landlock = obj.get("landlock").and_then(|l| {
        let lo = l.as_object()?;
        Some(sbv1::LandlockPolicy {
            compatibility: lo
                .get("compatibility")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_string(),
        })
    });

    let process = obj.get("process").and_then(|p| {
        let po = p.as_object()?;
        Some(sbv1::ProcessPolicy {
            run_as_user: po
                .get("run_as_user")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_string(),
            run_as_group: po
                .get("run_as_group")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_string(),
        })
    });

    // network_policies is complex; pass through as best-effort via serde round-trip.
    let network_policies: std::collections::HashMap<String, sbv1::NetworkPolicyRule> = obj
        .get("network_policies")
        .and_then(|np| np.as_object())
        .map(|np| {
            np.iter()
                .filter_map(|(k, v)| {
                    serde_json::from_value::<sbv1::NetworkPolicyRule>(v.clone())
                        .ok()
                        .map(|rule| (k.clone(), rule))
                })
                .collect()
        })
        .unwrap_or_default();

    Some(sbv1::SandboxPolicy {
        version,
        filesystem,
        landlock,
        process,
        network_policies,
    })
}

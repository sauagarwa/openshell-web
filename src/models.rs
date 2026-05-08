use serde::{Deserialize, Serialize};
use std::collections::HashMap;

// ---------------------------------------------------------------------------
// Generic WebSocket envelope
// ---------------------------------------------------------------------------

#[derive(Debug, Serialize, Deserialize)]
pub struct WsMessage {
    #[serde(rename = "type")]
    pub msg_type: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub payload: Option<serde_json::Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

// ---------------------------------------------------------------------------
// Sandbox DTOs
// ---------------------------------------------------------------------------

#[derive(Debug, Serialize, Deserialize)]
pub struct ObjectMetaDto {
    pub id: String,
    pub name: String,
    pub created_at_ms: i64,
    #[serde(default)]
    pub labels: HashMap<String, String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SandboxConditionDto {
    #[serde(rename = "type")]
    pub condition_type: String,
    pub status: String,
    pub reason: String,
    pub message: String,
    pub last_transition_time: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SandboxStatusDto {
    pub sandbox_name: String,
    pub agent_pod: String,
    pub agent_fd: String,
    pub sandbox_fd: String,
    #[serde(default)]
    pub conditions: Vec<SandboxConditionDto>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SandboxTemplateDto {
    #[serde(default)]
    pub image: String,
    #[serde(default)]
    pub runtime_class_name: String,
    #[serde(default)]
    pub agent_socket: String,
    #[serde(default)]
    pub labels: HashMap<String, String>,
    #[serde(default)]
    pub annotations: HashMap<String, String>,
    #[serde(default)]
    pub environment: HashMap<String, String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub resources: Option<serde_json::Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub volume_claim_templates: Option<serde_json::Value>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SandboxSpecDto {
    #[serde(default)]
    pub log_level: String,
    #[serde(default)]
    pub environment: HashMap<String, String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub template: Option<SandboxTemplateDto>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub policy: Option<serde_json::Value>,
    #[serde(default)]
    pub providers: Vec<String>,
    #[serde(default)]
    pub gpu: bool,
    #[serde(default)]
    pub gpu_device: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SandboxSummary {
    pub metadata: ObjectMetaDto,
    pub phase: String,
    pub current_policy_version: u32,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub spec: Option<SandboxSpecDto>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub status: Option<SandboxStatusDto>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SandboxDetail {
    pub metadata: ObjectMetaDto,
    pub spec: SandboxSpecDto,
    pub status: SandboxStatusDto,
    pub phase: String,
    pub current_policy_version: u32,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct CreateSandboxBody {
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub from: Option<String>,
    #[serde(default)]
    pub labels: HashMap<String, String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub spec: Option<SandboxSpecDto>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct CreateSandboxResponse {
    pub sandbox: SandboxDetail,
}

// ---------------------------------------------------------------------------
// Provider DTOs
// ---------------------------------------------------------------------------

#[derive(Debug, Serialize, Deserialize)]
pub struct ProviderSummary {
    pub metadata: ObjectMetaDto,
    #[serde(rename = "type")]
    pub provider_type: String,
    #[serde(default)]
    pub config: HashMap<String, String>,
    #[serde(default)]
    pub credentials: HashMap<String, String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct CreateProviderBody {
    pub name: String,
    #[serde(rename = "type")]
    pub provider_type: String,
    #[serde(default)]
    pub credentials: HashMap<String, String>,
    #[serde(default)]
    pub config: HashMap<String, String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct UpdateProviderBody {
    #[serde(rename = "type", skip_serializing_if = "Option::is_none")]
    pub provider_type: Option<String>,
    #[serde(default)]
    pub credentials: HashMap<String, String>,
    #[serde(default)]
    pub config: HashMap<String, String>,
}

// ---------------------------------------------------------------------------
// Policy DTOs
// ---------------------------------------------------------------------------

/// Full policy replacement (PUT body) — the frontend sends the policy as JSON.
#[derive(Debug, Serialize, Deserialize)]
pub struct PolicyBody {
    pub policy: serde_json::Value,
}

/// Incremental policy update (PATCH body) — merge operations.
#[derive(Debug, Serialize, Deserialize)]
pub struct PolicyUpdateBody {
    #[serde(default)]
    pub merge_operations: Vec<serde_json::Value>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct PolicyRevisionDto {
    pub version: u32,
    pub policy_hash: String,
    pub status: String,
    #[serde(default)]
    pub load_error: String,
    pub created_at_ms: i64,
    pub loaded_at_ms: i64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub policy: Option<serde_json::Value>,
}

// ---------------------------------------------------------------------------
// Draft policy DTOs
// ---------------------------------------------------------------------------

#[derive(Debug, Serialize, Deserialize)]
pub struct PolicyChunkDto {
    pub id: String,
    pub status: String,
    pub rule_name: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub proposed_rule: Option<serde_json::Value>,
    pub rationale: String,
    #[serde(default)]
    pub security_notes: String,
    pub confidence: f32,
    #[serde(default)]
    pub denial_summary_ids: Vec<String>,
    pub created_at_ms: i64,
    pub decided_at_ms: i64,
    #[serde(default)]
    pub stage: String,
    #[serde(default)]
    pub supersedes_chunk_id: String,
    pub hit_count: i32,
    pub first_seen_ms: i64,
    pub last_seen_ms: i64,
    #[serde(default)]
    pub binary: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct DraftPolicyResponse {
    pub chunks: Vec<PolicyChunkDto>,
    #[serde(default)]
    pub rolling_summary: String,
    pub draft_version: u64,
    pub last_analyzed_at_ms: i64,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ApproveDraftChunkBody {
    pub chunk_id: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct RejectDraftChunkBody {
    pub chunk_id: String,
    #[serde(default)]
    pub reason: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ApproveAllDraftsBody {
    #[serde(default)]
    pub include_security_flagged: bool,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct EditDraftChunkBody {
    pub chunk_id: String,
    pub proposed_rule: serde_json::Value,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct UndoDraftChunkBody {
    pub chunk_id: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct DraftHistoryEntryDto {
    pub timestamp_ms: i64,
    pub event_type: String,
    pub description: String,
    #[serde(default)]
    pub chunk_id: String,
}

// ---------------------------------------------------------------------------
// Settings DTOs
// ---------------------------------------------------------------------------

#[derive(Debug, Serialize, Deserialize)]
pub struct SettingBody {
    pub key: String,
    pub value: serde_json::Value,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct DeleteSettingBody {
    pub key: String,
}

// ---------------------------------------------------------------------------
// Inference DTOs
// ---------------------------------------------------------------------------

#[derive(Debug, Serialize, Deserialize)]
pub struct InferenceConfigBody {
    pub provider_name: String,
    pub model_id: String,
    #[serde(default)]
    pub route_name: String,
    #[serde(default)]
    pub verify: bool,
    #[serde(default)]
    pub no_verify: bool,
    #[serde(default)]
    pub timeout_secs: u64,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct InferenceConfigResponse {
    pub provider_name: String,
    pub model_id: String,
    pub version: u64,
    pub route_name: String,
    pub timeout_secs: u64,
}

// ---------------------------------------------------------------------------
// Logs DTOs
// ---------------------------------------------------------------------------

#[derive(Debug, Serialize, Deserialize)]
pub struct LogQuery {
    #[serde(default)]
    pub lines: Option<u32>,
    #[serde(default)]
    pub since_ms: Option<i64>,
    #[serde(default)]
    pub sources: Option<String>,
    #[serde(default)]
    pub min_level: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct LogLine {
    pub sandbox_id: String,
    pub timestamp_ms: i64,
    pub level: String,
    pub target: String,
    pub message: String,
    #[serde(default)]
    pub source: String,
    #[serde(default)]
    pub fields: HashMap<String, String>,
}

// ---------------------------------------------------------------------------
// Exec DTOs
// ---------------------------------------------------------------------------

#[derive(Debug, Serialize, Deserialize)]
pub struct ExecRequest {
    pub command: Vec<String>,
    #[serde(default)]
    pub workdir: String,
    #[serde(default)]
    pub environment: HashMap<String, String>,
    #[serde(default)]
    pub timeout_seconds: u32,
    #[serde(default)]
    pub tty: bool,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ExecResponse {
    pub exit_code: i32,
    pub stdout: String,
    pub stderr: String,
}

// ---------------------------------------------------------------------------
// Template DTOs
// ---------------------------------------------------------------------------

#[derive(Debug, Serialize, Deserialize)]
pub struct SandboxTemplateCard {
    pub id: String,
    pub name: String,
    pub description: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub image: Option<String>,
    #[serde(default)]
    pub providers: Vec<String>,
    #[serde(default)]
    pub gpu: bool,
}

// ---------------------------------------------------------------------------
// Gateway / Health DTOs
// ---------------------------------------------------------------------------

#[derive(Debug, Serialize, Deserialize)]
pub struct GatewayStatusResponse {
    pub status: String,
    pub version: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct GatewayInfoResponse {
    pub name: String,
    pub endpoint: String,
    #[serde(rename = "authMode")]
    pub auth_mode: String,
    pub active: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub status: Option<GatewayStatusResponse>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct DoctorCheckResponse {
    pub gateway_reachable: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub gateway_status: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub gateway_version: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

// ---------------------------------------------------------------------------
// Provider profile DTOs
// ---------------------------------------------------------------------------

#[derive(Debug, Serialize, Deserialize)]
pub struct ProviderProfileCredentialDto {
    pub name: String,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub env_vars: Vec<String>,
    #[serde(default)]
    pub required: bool,
    #[serde(default)]
    pub auth_style: String,
    #[serde(default)]
    pub header_name: String,
    #[serde(default)]
    pub query_param: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ProviderProfileDto {
    pub id: String,
    pub display_name: String,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub category: i32,
    #[serde(default)]
    pub credentials: Vec<ProviderProfileCredentialDto>,
    #[serde(default)]
    pub endpoints: Vec<serde_json::Value>,
    #[serde(default)]
    pub binaries: Vec<serde_json::Value>,
    #[serde(default)]
    pub inference_capable: bool,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ImportProviderProfilesBody {
    pub profiles: Vec<serde_json::Value>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct LintProviderProfilesBody {
    pub profiles: Vec<serde_json::Value>,
}

// ---------------------------------------------------------------------------
// SSH DTOs
// ---------------------------------------------------------------------------

#[derive(Debug, Serialize, Deserialize)]
pub struct SshConfigResponse {
    pub sandbox_id: String,
    pub token: String,
    pub gateway_host: String,
    pub gateway_port: u32,
    pub gateway_scheme: String,
    pub connect_path: String,
    #[serde(default)]
    pub host_key_fingerprint: String,
    pub expires_at_ms: i64,
}

// ---------------------------------------------------------------------------
// Forwards placeholder
// ---------------------------------------------------------------------------

#[derive(Debug, Serialize, Deserialize)]
pub struct ForwardEntry {
    pub id: String,
    pub sandbox_id: String,
    pub local_port: u16,
    pub remote_port: u16,
    pub status: String,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn gateway_status_response_serializes() {
        let resp = GatewayStatusResponse {
            status: "HEALTHY".to_string(),
            version: "1.2.3".to_string(),
        };
        let json = serde_json::to_value(&resp).unwrap();
        assert_eq!(json["status"], "HEALTHY");
        assert_eq!(json["version"], "1.2.3");
    }

    #[test]
    fn gateway_info_response_uses_camel_case_auth_mode() {
        let resp = GatewayInfoResponse {
            name: "default".to_string(),
            endpoint: "http://localhost:8080".to_string(),
            auth_mode: "mTLS".to_string(),
            active: true,
            status: None,
        };
        let json = serde_json::to_value(&resp).unwrap();
        assert_eq!(json["authMode"], "mTLS");
        assert!(json.get("auth_mode").is_none());
    }

    #[test]
    fn gateway_info_response_omits_null_status() {
        let resp = GatewayInfoResponse {
            name: "gw".to_string(),
            endpoint: "http://gw:8080".to_string(),
            auth_mode: "none".to_string(),
            active: false,
            status: None,
        };
        let json = serde_json::to_string(&resp).unwrap();
        assert!(!json.contains("\"status\""));
    }

    #[test]
    fn gateway_info_response_includes_status_when_present() {
        let resp = GatewayInfoResponse {
            name: "gw".to_string(),
            endpoint: "http://gw:8080".to_string(),
            auth_mode: "none".to_string(),
            active: true,
            status: Some(GatewayStatusResponse {
                status: "HEALTHY".to_string(),
                version: "1.0".to_string(),
            }),
        };
        let json = serde_json::to_value(&resp).unwrap();
        assert_eq!(json["status"]["status"], "HEALTHY");
    }

    #[test]
    fn sandbox_summary_serializes_with_metadata() {
        let summary = SandboxSummary {
            metadata: ObjectMetaDto {
                id: "abc".to_string(),
                name: "test-sb".to_string(),
                created_at_ms: 1700000000000,
                labels: HashMap::new(),
            },
            phase: "READY".to_string(),
            current_policy_version: 3,
            spec: None,
            status: None,
        };
        let json = serde_json::to_value(&summary).unwrap();
        assert_eq!(json["metadata"]["name"], "test-sb");
        assert_eq!(json["phase"], "READY");
        assert_eq!(json["current_policy_version"], 3);
        assert!(json.get("spec").is_none());
        assert!(json.get("status").is_none());
    }

    #[test]
    fn create_sandbox_body_deserializes_with_defaults() {
        let json = r#"{"name": "my-sb"}"#;
        let body: CreateSandboxBody = serde_json::from_str(json).unwrap();
        assert_eq!(body.name, "my-sb");
        assert!(body.labels.is_empty());
        assert!(body.spec.is_none());
        assert!(body.from.is_none());
    }

    #[test]
    fn create_sandbox_body_deserializes_from_field() {
        let json = r#"{"from": "base"}"#;
        let body: CreateSandboxBody = serde_json::from_str(json).unwrap();
        assert_eq!(body.from.as_deref(), Some("base"));
        assert!(body.name.is_empty());
        assert!(body.spec.is_none());
    }

    #[test]
    fn inference_config_response_round_trips() {
        let resp = InferenceConfigResponse {
            provider_name: "openai".to_string(),
            model_id: "gpt-4".to_string(),
            version: 5,
            route_name: "user".to_string(),
            timeout_secs: 120,
        };
        let json = serde_json::to_string(&resp).unwrap();
        let parsed: InferenceConfigResponse = serde_json::from_str(&json).unwrap();
        assert_eq!(parsed.provider_name, "openai");
        assert_eq!(parsed.model_id, "gpt-4");
        assert_eq!(parsed.version, 5);
        assert_eq!(parsed.timeout_secs, 120);
    }

    #[test]
    fn provider_summary_uses_type_rename() {
        let provider = ProviderSummary {
            metadata: ObjectMetaDto {
                id: "p1".to_string(),
                name: "claude".to_string(),
                created_at_ms: 1000,
                labels: HashMap::new(),
            },
            provider_type: "ai".to_string(),
            config: HashMap::new(),
            credentials: HashMap::new(),
        };
        let json = serde_json::to_value(&provider).unwrap();
        assert_eq!(json["type"], "ai");
        assert!(json.get("provider_type").is_none());
    }

    #[test]
    fn doctor_check_response_omits_none_fields() {
        let resp = DoctorCheckResponse {
            gateway_reachable: false,
            gateway_status: None,
            gateway_version: None,
            error: Some("connection refused".to_string()),
        };
        let json = serde_json::to_string(&resp).unwrap();
        assert!(!json.contains("\"gateway_status\""));
        assert!(!json.contains("\"gateway_version\""));
        assert!(json.contains("\"error\""));
    }

    #[test]
    fn template_card_serializes() {
        let card = SandboxTemplateCard {
            id: "base".to_string(),
            name: "Base".to_string(),
            description: "Minimal sandbox".to_string(),
            image: None,
            providers: vec![],
            gpu: false,
        };
        let json = serde_json::to_value(&card).unwrap();
        assert_eq!(json["id"], "base");
        assert_eq!(json["gpu"], false);
        assert!(json.get("image").is_none());
    }

    #[test]
    fn ws_message_serializes_type_as_type() {
        let msg = WsMessage {
            msg_type: "log".to_string(),
            payload: Some(serde_json::json!({"line": "hello"})),
            error: None,
        };
        let json = serde_json::to_value(&msg).unwrap();
        assert_eq!(json["type"], "log");
        assert!(json.get("msg_type").is_none());
        assert!(json.get("error").is_none());
    }
}

// ── Sandbox ──────────────────────────────────────────────────────────────────

export type SandboxPhase =
  | 'PROVISIONING'
  | 'READY'
  | 'ERROR'
  | 'DELETING'
  | 'UNKNOWN';

export interface SandboxCondition {
  condition_type: string;
  status: string;
  reason: string;
  message: string;
  last_transition_time: string;
}

export interface SandboxSpec {
  log_level?: string;
  environment?: Record<string, string>;
  template?: {
    image: string;
    runtime_class_name?: string;
    agent_socket?: string;
    labels?: Record<string, string>;
    annotations?: Record<string, string>;
    environment?: Record<string, string>;
  };
  providers?: string[];
  gpu?: boolean;
  gpu_device?: string;
  policy?: unknown;
}

export interface SandboxStatus {
  sandbox_name: string;
  agent_pod: string;
  agent_fd: string;
  sandbox_fd: string;
  conditions: SandboxCondition[];
}

export interface ObjectMeta {
  id: string;
  name: string;
  created_at_ms: number;
  labels?: Record<string, string>;
}

export interface Sandbox {
  metadata: ObjectMeta;
  phase: SandboxPhase;
  current_policy_version: number;
  spec?: SandboxSpec;
  status?: SandboxStatus;
}

export interface SandboxDetail {
  metadata: ObjectMeta;
  spec: SandboxSpec;
  status: SandboxStatus;
  phase: SandboxPhase;
  current_policy_version: number;
}

export interface SandboxTemplate {
  name: string;
  displayName: string;
  description: string;
  icon?: string;
}

export const SANDBOX_TEMPLATES: SandboxTemplate[] = [
  {
    name: 'base',
    displayName: 'Base',
    description: 'Minimal sandbox with core utilities',
  },
  {
    name: 'openclaw',
    displayName: 'OpenClaw',
    description: 'Claude-compatible sandbox with Anthropic SDK',
  },
  {
    name: 'openclaw-nvidia',
    displayName: 'OpenClaw NVIDIA',
    description: 'NeMo Claw with NVIDIA inference',
  },
  {
    name: 'droid',
    displayName: 'Droid',
    description: 'Specialized Android development sandbox',
  },
  {
    name: 'gemini',
    displayName: 'Gemini',
    description: 'Google Gemini SDK sandbox',
  },
  {
    name: 'ollama',
    displayName: 'Ollama',
    description: 'Local Ollama inference sandbox',
  },
];

// ── Provider ─────────────────────────────────────────────────────────────────

export type ProviderProfileCategory = 'ai' | 'cloud' | 'tool' | 'custom';

export interface ProviderProfileCredential {
  name: string;
  label: string;
  required: boolean;
  sensitive?: boolean;
  description?: string;
}

export interface ProviderProfile {
  name: string;
  displayName: string;
  category: ProviderProfileCategory;
  description?: string;
  credentials: ProviderProfileCredential[];
  configSchema?: Record<string, unknown>;
}

export interface Provider {
  metadata: ObjectMeta;
  type: string;
  credentials: Record<string, string>;
  config: Record<string, string>;
}

// ── Policy ───────────────────────────────────────────────────────────────────

export interface NetworkEndpoint {
  host: string;
  port: number;
  protocol?: 'rest' | 'graphql' | 'sql' | '';
  tls_mode?: 'passthrough' | 'terminate' | 'originate' | '';
  enforcement?: 'strict' | 'permissive' | 'audit';
  access?: 'allow' | 'deny';
  binary?: string[];
}

export interface NetworkPolicyRule {
  name: string;
  endpoints: NetworkEndpoint[];
  allow?: string[];
  deny?: string[];
}

export interface SandboxPolicy {
  version: string;
  hash?: string;
  yaml: string;
  rules?: NetworkPolicyRule[];
  createdAt?: string;
  loadedAt?: string;
}

export interface PolicyChunk {
  id: string;
  rule_name: string;
  host: string;
  port: number;
  rationale: string;
  security_notes?: string;
  confidence: number;
  hit_count: number;
  binary?: string;
  protocol?: string;
  tls_mode?: string;
  enforcement?: string;
  access_preset?: string;
  yaml?: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface DraftHistoryEntry {
  id: string;
  action: 'approve' | 'reject' | 'edit' | 'undo' | 'approve_all' | 'clear';
  chunkId?: string;
  rule_name?: string;
  timestamp: string;
  details?: string;
}

export type PolicyRevisionStatus =
  | 'Pending'
  | 'Loaded'
  | 'Failed'
  | 'Superseded';

export interface PolicyRevision {
  version: string;
  status: PolicyRevisionStatus;
  hash: string;
  yaml: string;
  createdAt: string;
  loadedAt?: string;
  failedAt?: string;
  error?: string;
}

// ── Settings ─────────────────────────────────────────────────────────────────

export interface SettingValue {
  value: string;
  source?: string;
}

export interface EffectiveSetting {
  key: string;
  value: string;
  scope: 'sandbox' | 'global' | 'default';
  source?: string;
}

// ── Inference ────────────────────────────────────────────────────────────────

export interface InferenceConfig {
  provider_name: string;
  model_id: string;
  version: number;
  route_name: string;
  timeout_secs: number;
}

// ── Logs ─────────────────────────────────────────────────────────────────────

export interface LogLine {
  timestamp: string;
  level: 'debug' | 'info' | 'warn' | 'error' | 'fatal';
  message: string;
  source?: string;
  sandbox?: string;
  fields?: Record<string, string>;
}

export interface LogQuery {
  sandbox?: string;
  source?: 'all' | 'gateway' | 'sandbox';
  level?: string;
  since?: string;
  lines?: number;
  tail?: boolean;
  follow?: boolean;
}

// ── Gateway ──────────────────────────────────────────────────────────────────

export interface GatewayStatus {
  status: string;
  version: string;
}

export interface GatewayInfo {
  name: string;
  endpoint: string;
  authMode: string;
  active: boolean;
  local?: boolean;
  oidc?: {
    issuer: string;
    clientId: string;
    audience?: string;
    scopes?: string[];
  };
  status?: GatewayStatus;
}

// ── Exec ─────────────────────────────────────────────────────────────────────

export interface ExecRequest {
  command: string;
  workdir?: string;
  timeout?: number;
  tty?: boolean;
}

// ── WebSocket ────────────────────────────────────────────────────────────────

export interface WsMessage<T = unknown> {
  type: string;
  payload: T;
  timestamp?: string;
  error?: string;
}

// ── API Error ────────────────────────────────────────────────────────────────

export interface ApiError {
  status: number;
  message: string;
  code?: string;
  details?: unknown;
}

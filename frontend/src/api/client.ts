import type {
  Sandbox,
  SandboxDetail,
  SandboxSpec,
  SandboxTemplate,
  Provider,
  ProviderProfile,
  SandboxPolicy,
  PolicyChunk,
  PolicyRevision,
  DraftHistoryEntry,
  EffectiveSetting,
  InferenceConfig,
  LogLine,
  LogQuery,
  GatewayInfo,
  GatewayStatus,
  ExecRequest,
  ApiError,
} from './types';

// ── Base fetch wrapper ───────────────────────────────────────────────────────

class ApiClientError extends Error {
  status: number;
  code?: string;
  details?: unknown;

  constructor(err: ApiError) {
    super(err.message);
    this.name = 'ApiClientError';
    this.status = err.status;
    this.code = err.code;
    this.details = err.details;
  }
}

async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = localStorage.getItem('openshell_auth_token');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(path, { ...options, headers });

  if (!res.ok) {
    let body: ApiError;
    try {
      body = await res.json();
    } catch {
      body = { status: res.status, message: res.statusText };
    }
    throw new ApiClientError(body);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return res.json();
}

function get<T>(path: string): Promise<T> {
  return apiFetch<T>(path, { method: 'GET' });
}

function post<T>(path: string, body?: unknown): Promise<T> {
  return apiFetch<T>(path, {
    method: 'POST',
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

function put<T>(path: string, body?: unknown): Promise<T> {
  return apiFetch<T>(path, {
    method: 'PUT',
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

function patch<T>(path: string, body?: unknown): Promise<T> {
  return apiFetch<T>(path, {
    method: 'PATCH',
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

function del<T>(path: string, body?: unknown): Promise<T> {
  return apiFetch<T>(path, {
    method: 'DELETE',
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

// ── Sandbox API ──────────────────────────────────────────────────────────────

export const sandboxApi = {
  list: () => get<Sandbox[]>('/api/sandboxes'),

  get: (name: string) => get<SandboxDetail>(`/api/sandboxes/${name}`),

  create: async (spec: Partial<SandboxSpec> & { from?: string; name?: string }) => {
    const resp = await post<{ sandbox: Sandbox }>('/api/sandboxes', spec);
    return resp.sandbox;
  },

  delete: (name: string) => del<void>(`/api/sandboxes/${name}`),

  exec: (name: string, req: ExecRequest) =>
    post<{ output: string; exitCode: number }>(
      `/api/sandboxes/${name}/exec`,
      req,
    ),

  sshConfig: (name: string) =>
    get<{ config: string }>(`/api/sandboxes/${name}/ssh-config`),
};

// ── Provider API ─────────────────────────────────────────────────────────────

export const providerApi = {
  list: () => get<Provider[]>('/api/providers'),

  get: (name: string) => get<Provider>(`/api/providers/${name}`),

  create: (provider: {
    name: string;
    type: string;
    credentials: Record<string, string>;
    config?: Record<string, unknown>;
  }) => post<Provider>('/api/providers', provider),

  update: (
    name: string,
    data: {
      credentials?: Record<string, string>;
      config?: Record<string, unknown>;
    },
  ) => patch<Provider>(`/api/providers/${name}`, data),

  delete: (name: string) => del<void>(`/api/providers/${name}`),
};

// ── Profile API ──────────────────────────────────────────────────────────────

export const profileApi = {
  list: () => get<ProviderProfile[]>('/api/profiles'),

  get: (name: string) => get<ProviderProfile>(`/api/profiles/${name}`),

  importProfiles: (data: { source: string; profiles: ProviderProfile[] }) =>
    post<void>('/api/profiles/import', data),

  lint: (yaml: string) =>
    post<{ valid: boolean; errors?: string[] }>('/api/profiles/lint', {
      yaml,
    }),

  deleteProfile: (name: string) => del<void>(`/api/profiles/${name}`),
};

// ── Policy API (sandbox-scoped) ──────────────────────────────────────────────

export const policyApi = {
  get: (sandboxName: string) =>
    get<SandboxPolicy>(`/api/policies/sandbox/${sandboxName}`),

  set: (sandboxName: string, yaml: string) =>
    put<SandboxPolicy>(`/api/policies/sandbox/${sandboxName}`, { yaml }),

  update: (sandboxName: string, ops: Record<string, unknown>) =>
    patch<SandboxPolicy>(`/api/policies/sandbox/${sandboxName}`, ops),

  history: (sandboxName: string) =>
    get<PolicyRevision[]>(`/api/policies/sandbox/${sandboxName}/history`),
};

// ── Global Policy API ────────────────────────────────────────────────────────

export const globalPolicyApi = {
  get: () => get<SandboxPolicy>('/api/policies/global'),

  set: (yaml: string) =>
    put<SandboxPolicy>('/api/policies/global', { yaml }),

  delete: () => del<void>('/api/policies/global'),

  history: () => get<PolicyRevision[]>('/api/policies/global/history'),
};

// ── Draft API ────────────────────────────────────────────────────────────────

export const draftApi = {
  get: (sandboxName: string) =>
    get<PolicyChunk[]>(`/api/policies/sandbox/${sandboxName}/drafts`),

  approve: (sandboxName: string, chunkId: string) =>
    post<void>(`/api/policies/sandbox/${sandboxName}/drafts/approve`, {
      chunk_id: chunkId,
    }),

  reject: (sandboxName: string, chunkId: string) =>
    post<void>(`/api/policies/sandbox/${sandboxName}/drafts/reject`, {
      chunk_id: chunkId,
    }),

  approveAll: (sandboxName: string) =>
    post<void>(
      `/api/policies/sandbox/${sandboxName}/drafts/approve-all`,
    ),

  clear: (sandboxName: string) =>
    post<void>(`/api/policies/sandbox/${sandboxName}/drafts/clear`),

  history: (sandboxName: string) =>
    get<DraftHistoryEntry[]>(
      `/api/policies/sandbox/${sandboxName}/drafts/history`,
    ),

  edit: (sandboxName: string, chunkId: string, yaml: string) =>
    post<PolicyChunk>(
      `/api/policies/sandbox/${sandboxName}/drafts/edit`,
      { chunk_id: chunkId, proposed_rule: yaml },
    ),

  undo: (sandboxName: string) =>
    post<void>(`/api/policies/sandbox/${sandboxName}/drafts/undo`),
};

// ── Settings API ─────────────────────────────────────────────────────────────

export const settingsApi = {
  getSandbox: (sandboxName: string) =>
    get<EffectiveSetting[]>(`/api/settings/sandbox/${sandboxName}`),

  setSandbox: (sandboxName: string, key: string, value: string) =>
    put<void>(`/api/settings/sandbox/${sandboxName}/key`, { key, value }),

  deleteSandbox: (sandboxName: string, key: string) =>
    del<void>(`/api/settings/sandbox/${sandboxName}/key`, { key }),

  getGlobal: () => get<EffectiveSetting[]>('/api/settings/global'),

  setGlobal: (key: string, value: string) =>
    put<void>('/api/settings/global/key', { key, value }),

  deleteGlobal: (key: string) =>
    del<void>('/api/settings/global/key', { key }),
};

// ── Inference API ────────────────────────────────────────────────────────────

export const inferenceApi = {
  get: () => get<InferenceConfig>('/api/inference'),

  set: (config: InferenceConfig) =>
    put<InferenceConfig>('/api/inference', config),

  update: (partial: Partial<InferenceConfig>) =>
    patch<InferenceConfig>('/api/inference', partial),
};

// ── Gateway API ──────────────────────────────────────────────────────────────

export const gatewayApi = {
  status: () => get<GatewayStatus>('/api/status'),

  doctor: () => get<GatewayStatus>('/api/gateways/doctor'),

  list: () => get<GatewayInfo[]>('/api/gateways'),

  add: (gateway: {
    endpoint: string;
    name: string;
    local?: boolean;
    oidc?: {
      issuer: string;
      clientId: string;
      audience?: string;
      scopes?: string[];
    };
  }) => post<GatewayInfo>('/api/gateways', gateway),

  info: (name: string) => get<GatewayInfo>(`/api/gateways/${name}`),

  select: (name: string) =>
    post<void>(`/api/gateways/${name}/select`),

  remove: (name: string) => del<void>(`/api/gateways/${name}`),
};

// ── Template API ─────────────────────────────────────────────────────────────

export const templateApi = {
  list: () => get<SandboxTemplate[]>('/api/templates'),
};

// ── Log API ──────────────────────────────────────────────────────────────────

export const logApi = {
  fetch: (query: LogQuery) => {
    const sandbox = query.sandbox || '_';
    const params = new URLSearchParams();
    if (query.source && query.source !== 'all')
      params.set('sources', query.source);
    if (query.level) params.set('min_level', query.level);
    if (query.since) params.set('since_ms', query.since);
    if (query.lines) params.set('lines', String(query.lines));
    const qs = params.toString();
    return get<LogLine[]>(
      `/api/logs/${encodeURIComponent(sandbox)}${qs ? `?${qs}` : ''}`,
    );
  },
};

export { ApiClientError };

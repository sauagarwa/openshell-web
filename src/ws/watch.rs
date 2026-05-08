use std::sync::Arc;

use axum::extract::ws::{Message, WebSocket};
use axum::extract::{Path, Query, State, WebSocketUpgrade};
use axum::response::Response;
use futures::StreamExt;
use serde::Deserialize;

use crate::models::WsMessage;
use crate::proto::openshell::v1::{self as pb, sandbox_stream_event::Payload};
use crate::routes::AppState;

#[derive(Debug, Deserialize)]
pub struct WatchQuery {
    pub follow_status: Option<bool>,
    pub follow_logs: Option<bool>,
    pub follow_events: Option<bool>,
    pub stop_on_terminal: Option<bool>,
    pub log_tail_lines: Option<u32>,
    pub event_tail: Option<u32>,
}

pub async fn ws_watch(
    State(state): State<Arc<AppState>>,
    Path(name): Path<String>,
    Query(q): Query<WatchQuery>,
    ws: WebSocketUpgrade,
) -> Response {
    ws.on_upgrade(move |socket| handle_watch(socket, state, name, q))
}

fn sandbox_to_json(s: &pb::Sandbox) -> serde_json::Value {
    let meta = s.metadata.as_ref();
    let phase = match s.phase {
        1 => "PROVISIONING",
        2 => "READY",
        3 => "ERROR",
        4 => "DELETING",
        5 => "UNKNOWN",
        _ => "UNSPECIFIED",
    };

    serde_json::json!({
        "metadata": {
            "id": meta.map(|m| m.id.as_str()).unwrap_or(""),
            "name": meta.map(|m| m.name.as_str()).unwrap_or(""),
            "created_at_ms": meta.map(|m| m.created_at_ms).unwrap_or(0),
            "labels": meta.map(|m| &m.labels).cloned().unwrap_or_default(),
        },
        "phase": phase,
        "current_policy_version": s.current_policy_version,
        "spec": s.spec.as_ref().and_then(|sp| serde_json::to_value(sp).ok()),
        "status": s.status.as_ref().map(|st| serde_json::json!({
            "sandbox_name": st.sandbox_name,
            "agent_pod": st.agent_pod,
            "agent_fd": st.agent_fd,
            "sandbox_fd": st.sandbox_fd,
            "conditions": st.conditions.iter().map(|c| serde_json::json!({
                "type": c.r#type,
                "status": c.status,
                "reason": c.reason,
                "message": c.message,
                "last_transition_time": c.last_transition_time,
            })).collect::<Vec<_>>(),
        })),
    })
}

async fn handle_watch(
    mut socket: WebSocket,
    state: Arc<AppState>,
    name: String,
    q: WatchQuery,
) {
    let req = pb::WatchSandboxRequest {
        id: name.clone(),
        follow_status: q.follow_status.unwrap_or(true),
        follow_logs: q.follow_logs.unwrap_or(false),
        follow_events: q.follow_events.unwrap_or(true),
        log_tail_lines: q.log_tail_lines.unwrap_or(0),
        event_tail: q.event_tail.unwrap_or(10),
        stop_on_terminal: q.stop_on_terminal.unwrap_or(false),
        log_since_ms: 0,
        log_sources: vec![],
        log_min_level: String::new(),
    };

    let stream = match state.client.openshell.clone().watch_sandbox(req).await {
        Ok(resp) => resp.into_inner(),
        Err(e) => {
            let msg = WsMessage {
                msg_type: "error".to_string(),
                payload: None,
                error: Some(e.message().to_string()),
            };
            let _ = socket
                .send(Message::Text(
                    serde_json::to_string(&msg).unwrap_or_default().into(),
                ))
                .await;
            return;
        }
    };

    let (mut sink, mut ws_stream) = socket.split();
    let mut grpc_stream = stream;

    let (cancel_tx, mut cancel_rx) = tokio::sync::oneshot::channel::<()>();

    tokio::spawn(async move {
        while let Some(msg) = ws_stream.next().await {
            match msg {
                Ok(Message::Close(_)) | Err(_) => break,
                _ => {}
            }
        }
        let _ = cancel_tx.send(());
    });

    use futures::SinkExt;

    loop {
        tokio::select! {
            event = grpc_stream.next() => {
                match event {
                    Some(Ok(ev)) => {
                        if let Some(payload) = ev.payload {
                            let msg = match payload {
                                Payload::Sandbox(s) => WsMessage {
                                    msg_type: "sandbox".to_string(),
                                    payload: Some(sandbox_to_json(&s)),
                                    error: None,
                                },
                                Payload::Log(log) => WsMessage {
                                    msg_type: "log".to_string(),
                                    payload: Some(serde_json::json!({
                                        "sandbox_id": log.sandbox_id,
                                        "timestamp_ms": log.timestamp_ms,
                                        "level": log.level,
                                        "target": log.target,
                                        "message": log.message,
                                        "source": log.source,
                                        "fields": log.fields,
                                    })),
                                    error: None,
                                },
                                Payload::Event(ev) => WsMessage {
                                    msg_type: "event".to_string(),
                                    payload: Some(serde_json::json!({
                                        "timestamp_ms": ev.timestamp_ms,
                                        "source": ev.source,
                                        "type": ev.r#type,
                                        "reason": ev.reason,
                                        "message": ev.message,
                                        "metadata": ev.metadata,
                                    })),
                                    error: None,
                                },
                                Payload::Warning(w) => WsMessage {
                                    msg_type: "warning".to_string(),
                                    payload: Some(serde_json::json!({ "message": w.message })),
                                    error: None,
                                },
                                Payload::DraftPolicyUpdate(d) => WsMessage {
                                    msg_type: "draft_policy_update".to_string(),
                                    payload: Some(serde_json::json!({
                                        "draft_version": d.draft_version,
                                        "new_chunks": d.new_chunks,
                                        "total_pending": d.total_pending,
                                        "summary": d.summary,
                                    })),
                                    error: None,
                                },
                            };
                            let text = serde_json::to_string(&msg).unwrap_or_default();
                            if sink.send(Message::Text(text.into())).await.is_err() {
                                return;
                            }
                        }
                    }
                    Some(Err(e)) => {
                        let msg = WsMessage {
                            msg_type: "error".to_string(),
                            payload: None,
                            error: Some(e.message().to_string()),
                        };
                        let text = serde_json::to_string(&msg).unwrap_or_default();
                        let _ = sink.send(Message::Text(text.into())).await;
                        return;
                    }
                    None => {
                        let msg = WsMessage {
                            msg_type: "end".to_string(),
                            payload: None,
                            error: None,
                        };
                        let text = serde_json::to_string(&msg).unwrap_or_default();
                        let _ = sink.send(Message::Text(text.into())).await;
                        return;
                    }
                }
            }
            _ = &mut cancel_rx => {
                return;
            }
        }
    }
}

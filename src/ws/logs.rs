use std::sync::Arc;

use axum::extract::ws::{Message, WebSocket};
use axum::extract::{Path, Query, State, WebSocketUpgrade};
use axum::response::Response;
use futures::{SinkExt, StreamExt};
use serde::Deserialize;

use crate::models::WsMessage;
use crate::proto::openshell::v1::{self as pb, sandbox_stream_event::Payload};
use crate::routes::AppState;

#[derive(Debug, Deserialize)]
pub struct LogsQuery {
    pub tail: Option<u32>,
    pub since_ms: Option<i64>,
    pub sources: Option<String>,
    pub min_level: Option<String>,
}

pub async fn ws_logs(
    State(state): State<Arc<AppState>>,
    Path(name): Path<String>,
    Query(q): Query<LogsQuery>,
    ws: WebSocketUpgrade,
) -> Response {
    ws.on_upgrade(move |socket| handle_logs(socket, state, name, q))
}

async fn handle_logs(socket: WebSocket, state: Arc<AppState>, name: String, q: LogsQuery) {
    let log_sources: Vec<String> = q
        .sources
        .as_deref()
        .unwrap_or("")
        .split(',')
        .filter(|s| !s.is_empty())
        .map(String::from)
        .collect();

    let req = pb::WatchSandboxRequest {
        id: name.clone(),
        follow_status: false,
        follow_logs: true,
        follow_events: false,
        log_tail_lines: q.tail.unwrap_or(100),
        event_tail: 0,
        stop_on_terminal: false,
        log_since_ms: q.since_ms.unwrap_or(0),
        log_sources,
        log_min_level: q.min_level.unwrap_or_default(),
    };

    let (mut ws_sink, mut ws_stream) = socket.split();

    let grpc_stream = match state.client.openshell.clone().watch_sandbox(req).await {
        Ok(resp) => resp.into_inner(),
        Err(e) => {
            let err_msg = WsMessage {
                msg_type: "error".to_string(),
                payload: None,
                error: Some(e.message().to_string()),
            };
            let _ = ws_sink
                .send(Message::Text(
                    serde_json::to_string(&err_msg).unwrap_or_default().into(),
                ))
                .await;
            return;
        }
    };

    let mut grpc_stream = grpc_stream;

    // Monitor client disconnect.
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

    loop {
        tokio::select! {
            event = grpc_stream.next() => {
                match event {
                    Some(Ok(ev)) => {
                        if let Some(payload) = ev.payload {
                            let msg = match payload {
                                Payload::Log(log) => Some(WsMessage {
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
                                }),
                                Payload::Warning(w) => Some(WsMessage {
                                    msg_type: "warning".to_string(),
                                    payload: Some(serde_json::json!({ "message": w.message })),
                                    error: None,
                                }),
                                _ => None,
                            };
                            if let Some(msg) = msg {
                                let text = serde_json::to_string(&msg).unwrap_or_default();
                                if ws_sink.send(Message::Text(text.into())).await.is_err() {
                                    return;
                                }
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
                        let _ = ws_sink.send(Message::Text(text.into())).await;
                        return;
                    }
                    None => {
                        let msg = WsMessage {
                            msg_type: "end".to_string(),
                            payload: None,
                            error: None,
                        };
                        let text = serde_json::to_string(&msg).unwrap_or_default();
                        let _ = ws_sink.send(Message::Text(text.into())).await;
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

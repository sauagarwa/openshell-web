use std::sync::Arc;

use axum::extract::ws::{Message, WebSocket};
use axum::extract::{Path, State, WebSocketUpgrade};
use axum::response::Response;
use futures::StreamExt;

use crate::models::{ExecRequest, WsMessage};
use crate::proto::openshell::v1::{self as pb, exec_sandbox_event::Payload};
use crate::routes::AppState;

pub async fn ws_exec(
    State(state): State<Arc<AppState>>,
    Path(name): Path<String>,
    ws: WebSocketUpgrade,
) -> Response {
    ws.on_upgrade(move |socket| handle_exec(socket, state, name))
}

async fn handle_exec(mut socket: WebSocket, state: Arc<AppState>, name: String) {
    // Wait for the first message from the client, which should contain the exec request.
    let exec_req: ExecRequest = match socket.recv().await {
        Some(Ok(Message::Text(text))) => match serde_json::from_str(&text) {
            Ok(r) => r,
            Err(e) => {
                let msg = WsMessage {
                    msg_type: "error".to_string(),
                    payload: None,
                    error: Some(format!("invalid exec request: {e}")),
                };
                let _ = socket
                    .send(Message::Text(
                        serde_json::to_string(&msg).unwrap_or_default().into(),
                    ))
                    .await;
                return;
            }
        },
        _ => {
            let msg = WsMessage {
                msg_type: "error".to_string(),
                payload: None,
                error: Some("expected text message with exec request".to_string()),
            };
            let _ = socket
                .send(Message::Text(
                    serde_json::to_string(&msg).unwrap_or_default().into(),
                ))
                .await;
            return;
        }
    };

    let req = pb::ExecSandboxRequest {
        sandbox_id: name,
        command: exec_req.command,
        workdir: exec_req.workdir,
        environment: exec_req.environment,
        timeout_seconds: exec_req.timeout_seconds,
        stdin: Vec::new(),
        tty: exec_req.tty,
    };

    let stream = match state.client.openshell.clone().exec_sandbox(req).await {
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

    use futures::SinkExt;

    loop {
        tokio::select! {
            event = grpc_stream.next() => {
                match event {
                    Some(Ok(ev)) => {
                        if let Some(payload) = ev.payload {
                            let msg = match payload {
                                Payload::Stdout(out) => WsMessage {
                                    msg_type: "stdout".to_string(),
                                    payload: Some(serde_json::json!({
                                        "data": String::from_utf8_lossy(&out.data).to_string(),
                                    })),
                                    error: None,
                                },
                                Payload::Stderr(err) => WsMessage {
                                    msg_type: "stderr".to_string(),
                                    payload: Some(serde_json::json!({
                                        "data": String::from_utf8_lossy(&err.data).to_string(),
                                    })),
                                    error: None,
                                },
                                Payload::Exit(ex) => WsMessage {
                                    msg_type: "exit".to_string(),
                                    payload: Some(serde_json::json!({
                                        "exit_code": ex.exit_code,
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
                        // Stream ended.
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

use std::sync::Arc;

use axum::Router;
use clap::Parser;
use tokio::net::TcpListener;
use tower_http::cors::{Any, CorsLayer};
use tower_http::services::ServeDir;
use tower_http::trace::TraceLayer;
use tracing_subscriber::EnvFilter;

mod config;
mod error;
mod grpc_client;
mod models;
mod proto;
mod routes;
mod ws;

use config::WebConfig;
use grpc_client::GatewayClient;
use routes::AppState;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let config = WebConfig::parse();

    // Initialize tracing.
    let filter = EnvFilter::try_new(&config.log_level)
        .unwrap_or_else(|_| EnvFilter::new("info"));

    tracing_subscriber::fmt()
        .with_env_filter(filter)
        .with_target(true)
        .init();

    tracing::info!(
        bind = %config.bind_address,
        port = config.port,
        health_port = config.health_port,
        gateway = %config.gateway_endpoint,
        "starting openshell-web"
    );

    // Connect to the gateway gRPC service.
    let client = GatewayClient::connect(&config).await?;
    tracing::info!("connected to gateway at {}", config.gateway_endpoint);

    let state = Arc::new(AppState {
        client,
        config: config.clone(),
    });

    // CORS layer — permissive for development; tighten in production.
    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods(Any)
        .allow_headers(Any);

    // Static file serving with SPA fallback.
    let static_dir = config.static_dir.clone();
    let serve_dir = ServeDir::new(&static_dir)
        .append_index_html_on_directories(true)
        .fallback(tower_http::services::ServeFile::new(
            static_dir.join("index.html"),
        ));

    // Main application router.
    let app = Router::new()
        .nest("/api", routes::api_router(state.clone()))
        .nest("/ws", ws::ws_router(state.clone()))
        .fallback_service(serve_dir)
        .layer(cors)
        .layer(TraceLayer::new_for_http());

    // Health server (separate port for k8s probes).
    let health_app = routes::health::health_only_router();

    let main_addr = format!("{}:{}", config.bind_address, config.port);
    let health_addr = format!("{}:{}", config.bind_address, config.health_port);

    let main_listener = TcpListener::bind(&main_addr).await?;
    let health_listener = TcpListener::bind(&health_addr).await?;

    tracing::info!("main server listening on {}", main_addr);
    tracing::info!("health server listening on {}", health_addr);

    // Spawn the health server.
    let health_handle = tokio::spawn(async move {
        if let Err(e) = axum::serve(health_listener, health_app).await {
            tracing::error!("health server error: {}", e);
        }
    });

    // Run the main server with graceful shutdown.
    let main_handle = tokio::spawn(async move {
        let shutdown = async {
            tokio::signal::ctrl_c()
                .await
                .expect("failed to install ctrl+c handler");
            tracing::info!("shutting down");
        };
        if let Err(e) = axum::serve(main_listener, app)
            .with_graceful_shutdown(shutdown)
            .await
        {
            tracing::error!("main server error: {}", e);
        }
    });

    // Wait for either server to finish.
    tokio::select! {
        _ = main_handle => {},
        _ = health_handle => {},
    }

    Ok(())
}

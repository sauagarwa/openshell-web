use clap::Parser;
use std::path::PathBuf;

#[derive(Parser, Debug, Clone)]
#[command(name = "openshell-web", about = "Web console for OpenShell")]
pub struct WebConfig {
    /// Address to bind the main HTTP server on.
    #[arg(long, env = "OPENSHELL_WEB_BIND_ADDRESS", default_value = "0.0.0.0")]
    pub bind_address: String,

    /// Port for the main HTTP server (API + static files).
    #[arg(long, env = "OPENSHELL_WEB_PORT", default_value_t = 3001)]
    pub port: u16,

    /// Port for the health/readiness HTTP server.
    #[arg(long, env = "OPENSHELL_WEB_HEALTH_PORT", default_value_t = 3002)]
    pub health_port: u16,

    /// gRPC endpoint of the OpenShell gateway (e.g. "http://localhost:50051").
    #[arg(long, env = "OPENSHELL_WEB_GATEWAY_ENDPOINT")]
    pub gateway_endpoint: String,

    /// Path to a PEM-encoded CA certificate for gateway TLS.
    #[arg(long, env = "OPENSHELL_WEB_GATEWAY_TLS_CA")]
    pub gateway_tls_ca: Option<PathBuf>,

    /// Path to a PEM-encoded client certificate for mutual TLS.
    #[arg(long, env = "OPENSHELL_WEB_GATEWAY_TLS_CERT")]
    pub gateway_tls_cert: Option<PathBuf>,

    /// Path to a PEM-encoded client private key for mutual TLS.
    #[arg(long, env = "OPENSHELL_WEB_GATEWAY_TLS_KEY")]
    pub gateway_tls_key: Option<PathBuf>,

    /// Skip TLS verification when connecting to gateway.
    #[arg(long, env = "OPENSHELL_WEB_GATEWAY_INSECURE", default_value_t = false)]
    pub gateway_insecure: bool,

    /// Directory containing the frontend static assets.
    #[arg(long, env = "OPENSHELL_WEB_STATIC_DIR", default_value = "./frontend/dist")]
    pub static_dir: PathBuf,

    /// Log level filter (e.g. "info", "debug", "warn").
    #[arg(long, env = "OPENSHELL_WEB_LOG_LEVEL", default_value = "info")]
    pub log_level: String,
}

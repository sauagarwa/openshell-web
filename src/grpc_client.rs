use crate::config::WebConfig;
use crate::proto::openshell::inference::v1::inference_client::InferenceClient;
use crate::proto::openshell::v1::open_shell_client::OpenShellClient;
use tonic::transport::{Certificate, Channel, ClientTlsConfig, Identity};

#[derive(Clone)]
pub struct GatewayClient {
    pub openshell: OpenShellClient<Channel>,
    pub inference: InferenceClient<Channel>,
}

impl GatewayClient {
    pub async fn connect(config: &WebConfig) -> Result<Self, Box<dyn std::error::Error>> {
        let endpoint = Channel::from_shared(config.gateway_endpoint.clone())?;

        let endpoint = if config.gateway_endpoint.starts_with("https") {
            let mut tls = ClientTlsConfig::new();

            if let Some(ca_path) = &config.gateway_tls_ca {
                let ca_cert = tokio::fs::read_to_string(ca_path).await?;
                tls = tls.ca_certificate(Certificate::from_pem(ca_cert));
            }

            if let (Some(cert_path), Some(key_path)) =
                (&config.gateway_tls_cert, &config.gateway_tls_key)
            {
                let cert = tokio::fs::read_to_string(cert_path).await?;
                let key = tokio::fs::read_to_string(key_path).await?;
                tls = tls.identity(Identity::from_pem(cert, key));
            }

            endpoint.tls_config(tls)?
        } else {
            endpoint
        };

        let channel = endpoint
            .connect_timeout(std::time::Duration::from_secs(10))
            .connect()
            .await?;

        Ok(Self {
            openshell: OpenShellClient::new(channel.clone()),
            inference: InferenceClient::new(channel),
        })
    }
}

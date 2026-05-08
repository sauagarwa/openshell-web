use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use serde_json::json;

#[derive(Debug, thiserror::Error)]
pub enum AppError {
    #[error("gRPC error: {0}")]
    Grpc(#[from] tonic::Status),

    #[error("serialization error: {0}")]
    Serialization(#[from] serde_json::Error),

    #[error("{0}")]
    BadRequest(String),

    #[error("{0}")]
    Internal(String),
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        let (status, message) = match &self {
            AppError::Grpc(s) => {
                let http_status = match s.code() {
                    tonic::Code::NotFound => StatusCode::NOT_FOUND,
                    tonic::Code::InvalidArgument => StatusCode::BAD_REQUEST,
                    tonic::Code::AlreadyExists => StatusCode::CONFLICT,
                    tonic::Code::PermissionDenied => StatusCode::FORBIDDEN,
                    tonic::Code::Unauthenticated => StatusCode::UNAUTHORIZED,
                    tonic::Code::Unavailable => StatusCode::SERVICE_UNAVAILABLE,
                    _ => StatusCode::INTERNAL_SERVER_ERROR,
                };
                (http_status, s.message().to_string())
            }
            AppError::Serialization(e) => (StatusCode::BAD_REQUEST, e.to_string()),
            AppError::BadRequest(msg) => (StatusCode::BAD_REQUEST, msg.clone()),
            AppError::Internal(msg) => (StatusCode::INTERNAL_SERVER_ERROR, msg.clone()),
        };

        let body = json!({ "error": message });
        (status, axum::Json(body)).into_response()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::response::IntoResponse;
    use http::StatusCode as HttpStatus;

    fn response_status(err: AppError) -> HttpStatus {
        err.into_response().status()
    }

    #[test]
    fn grpc_not_found_maps_to_404() {
        let err = AppError::Grpc(tonic::Status::not_found("gone"));
        assert_eq!(response_status(err), HttpStatus::NOT_FOUND);
    }

    #[test]
    fn grpc_invalid_argument_maps_to_400() {
        let err = AppError::Grpc(tonic::Status::invalid_argument("bad"));
        assert_eq!(response_status(err), HttpStatus::BAD_REQUEST);
    }

    #[test]
    fn grpc_already_exists_maps_to_409() {
        let err = AppError::Grpc(tonic::Status::already_exists("dup"));
        assert_eq!(response_status(err), HttpStatus::CONFLICT);
    }

    #[test]
    fn grpc_permission_denied_maps_to_403() {
        let err = AppError::Grpc(tonic::Status::permission_denied("nope"));
        assert_eq!(response_status(err), HttpStatus::FORBIDDEN);
    }

    #[test]
    fn grpc_unauthenticated_maps_to_401() {
        let err = AppError::Grpc(tonic::Status::unauthenticated("who"));
        assert_eq!(response_status(err), HttpStatus::UNAUTHORIZED);
    }

    #[test]
    fn grpc_unavailable_maps_to_503() {
        let err = AppError::Grpc(tonic::Status::unavailable("down"));
        assert_eq!(response_status(err), HttpStatus::SERVICE_UNAVAILABLE);
    }

    #[test]
    fn grpc_internal_maps_to_500() {
        let err = AppError::Grpc(tonic::Status::internal("oops"));
        assert_eq!(response_status(err), HttpStatus::INTERNAL_SERVER_ERROR);
    }

    #[test]
    fn bad_request_maps_to_400() {
        let err = AppError::BadRequest("invalid input".into());
        assert_eq!(response_status(err), HttpStatus::BAD_REQUEST);
    }

    #[test]
    fn internal_maps_to_500() {
        let err = AppError::Internal("crash".into());
        assert_eq!(response_status(err), HttpStatus::INTERNAL_SERVER_ERROR);
    }
}

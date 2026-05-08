# OpenShell Web Console

OpenShell Web Console is a browser-based dashboard for managing OpenShell sandboxes, providers, policies, and inference routing. It consists of a Rust (Axum) backend that proxies gRPC calls to the OpenShell gateway and a React (PatternFly + Vite) frontend that provides the UI. The backend also serves the compiled frontend assets and exposes WebSocket endpoints for live terminal sessions and log streaming.

## Prerequisites

- Rust 1.80+
- Node.js 22+
- Protocol Buffers compiler (`protobuf-compiler` / `protoc`)
- A running OpenShell gateway to connect to

## Quick Start

Start the frontend dev server and backend separately for live-reload during development.

**Frontend** (in `frontend/`):

```shell
npm install
npm run dev
```

The Vite dev server starts on `http://localhost:5173` and proxies API requests to the backend.

**Backend** (project root):

```shell
cargo run -- --gateway-endpoint http://localhost:8080 --gateway-insecure
```

The API server starts on `http://localhost:3001` and the health server on `http://localhost:3002`.

## Production Build

```shell
cd frontend && npm ci && npm run build && cd ..
cargo build --release
./target/release/openshell-web \
  --gateway-endpoint https://openshell.example.com:8080 \
  --static-dir ./frontend/dist
```

## Docker

```shell
docker build -f deploy/Dockerfile -t openshell-web:latest .
docker run -p 3001:3001 -p 3002:3002 \
  openshell-web:latest \
  --gateway-endpoint http://host.docker.internal:8080 \
  --gateway-insecure
```

## Helm Deployment

```shell
helm install openshell-web deploy/helm/openshell-web \
  --set gateway.endpoint=https://openshell.openshell.svc.cluster.local:8080
```

Override values for your environment:

```shell
helm install openshell-web deploy/helm/openshell-web \
  -f my-values.yaml
```

See `deploy/helm/openshell-web/values.yaml` for all configurable parameters.

## Project Structure

```
openshell-web/
  src/              Rust backend (Axum HTTP + WebSocket server, gRPC client)
  proto/            Protobuf service definitions (shared with gateway)
  frontend/         React + PatternFly + Vite frontend
  deploy/
    Dockerfile      Multi-stage Docker build
    helm/           Helm chart for Kubernetes deployment
```

## Related

- [OpenShell CLI documentation](https://github.com/nvidia/openshell)

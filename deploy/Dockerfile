# SPDX-FileCopyrightText: Copyright (c) 2025-2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
# SPDX-License-Identifier: Apache-2.0

# ---------------------------------------------------------------------------
# Stage 1: Build the frontend (React + Vite)
# ---------------------------------------------------------------------------
FROM node:22-alpine AS frontend-builder

WORKDIR /app/frontend

COPY frontend/package.json frontend/package-lock.json* ./
RUN npm ci

COPY frontend/ ./
RUN npm run build

# ---------------------------------------------------------------------------
# Stage 2: Build the Rust backend
# ---------------------------------------------------------------------------
FROM rust:1.86-bookworm AS rust-builder

RUN apt-get update && apt-get install -y --no-install-recommends \
    protobuf-compiler \
    libprotobuf-dev \
    cmake \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY Cargo.toml Cargo.lock build.rs ./
COPY proto/ proto/
COPY src/ src/

RUN cargo build --release

# ---------------------------------------------------------------------------
# Stage 3: Minimal runtime image
# ---------------------------------------------------------------------------
FROM ubuntu:noble AS runtime

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

COPY --from=rust-builder /app/target/release/openshell-web /usr/local/bin/openshell-web
COPY --from=frontend-builder /app/frontend/dist /app/frontend/dist

RUN groupadd --system --gid 1001 openshell \
    && useradd --system --uid 1001 --gid openshell --no-create-home openshell

USER openshell

EXPOSE 3001 3002

ENTRYPOINT ["openshell-web"]
CMD ["--bind-address", "0.0.0.0", "--port", "3001", "--health-port", "3002", "--static-dir", "/app/frontend/dist"]

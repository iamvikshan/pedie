# syntax=docker/dockerfile:1

# Inherit directly from your optimized ubuntu-bun image
ARG BASE_TAG="latest"
FROM ghcr.io/iamvikshan/devcontainers/ubuntu-bun:${BASE_TAG}

ARG USERNAME=root

# Elevate to root to install system-level tools
USER root

# 1. The Node Checkmate
# Silently intercept any script trying to run 'node' and route it to Bun
RUN ln -s /usr/local/bin/bun /usr/local/bin/node

# 2. Docker Engine & CodeRabbit CLI
RUN curl -fsSL https://get.docker.com | bash \
    && groupadd -f docker \
    && if [ "${USERNAME}" != "root" ]; then usermod -aG docker "${USERNAME}"; fi \
    && curl -fsSL https://cli.coderabbit.ai/install.sh | bash \
    && mv /root/.local/bin/coderabbit /usr/local/bin/coderabbit \
    && rm -rf /root/.local /root/.cache

# Drop privileges back to the standard user
USER ${USERNAME}

CMD ["sleep", "infinity"]
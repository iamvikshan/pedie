# syntax=docker/dockerfile:1
ARG VARIANT="26.04"
FROM ubuntu:${VARIANT}

ARG USERNAME=root
ENV DEBIAN_FRONTEND=noninteractive

# 1. Install system essentials (with BuildKit apt caching for faster rebuilds)
RUN --mount=type=cache,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,target=/var/lib/apt,sharing=locked \
    apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates curl zsh git sudo unzip xz-utils jq python3 btop tree tmux \
    && rm -rf /var/lib/apt/lists/*

# 2. Multi-stage Bun install: Instant copy
COPY --from=oven/bun:latest /usr/local/bin/bun /usr/local/bin/bun
RUN ln -s /usr/local/bin/bun /usr/local/bin/bunx \
    && ln -s /usr/local/bin/bun /usr/local/bin/node

# 3. Docker CLI/Engine installation
RUN curl -fsSL https://get.docker.com | bash \
    && groupadd -f docker \
    && if [ "${USERNAME}" != "root" ]; then usermod -aG docker "${USERNAME}"; fi

# 4. Consolidate custom CLIs into one layer and clean up temporary paths instantly
RUN curl -fsSL https://cli.coderabbit.ai/install.sh | bash \
    && mv /root/.local/bin/coderabbit /usr/local/bin/coderabbit \
    && curl -fsSL https://antigravity.google/cli/install.sh | bash \
    && mv /root/.local/bin/agy /usr/local/bin/agy \
    && rm -rf /root/.local /root/.cache

# 5. Consolidated ZSH & Tmux setup
RUN HOME_DIR=$(if [ "${USERNAME}" = "root" ]; then echo "/root"; else echo "/home/${USERNAME}"; fi) \
    && if [ "${USERNAME}" != "root" ]; then usermod -s /bin/zsh "${USERNAME}"; fi \
    && mkdir -p "${HOME_DIR}" \
    && git clone --depth=1 https://github.com/ohmyzsh/ohmyzsh.git "${HOME_DIR}/.oh-my-zsh" \
    && git clone --depth=1 https://github.com/zsh-users/zsh-autosuggestions "${HOME_DIR}/.oh-my-zsh/custom/plugins/zsh-autosuggestions" \
    && git clone --depth=1 https://github.com/zsh-users/zsh-syntax-highlighting "${HOME_DIR}/.oh-my-zsh/custom/plugins/zsh-syntax-highlighting" \
    && curl -fsSL https://raw.githubusercontent.com/iamvikshan/.github/refs/heads/main/scripts/universal.zshrc -o "${HOME_DIR}/.zshrc" \
    && echo 'set-option -g default-shell /bin/zsh' > "${HOME_DIR}/.tmux.conf" \
    && if [ "${USERNAME}" != "root" ]; then chown -R "${USERNAME}:${USERNAME}" "${HOME_DIR}"; fi

USER ${USERNAME}
CMD ["sleep", "infinity"]
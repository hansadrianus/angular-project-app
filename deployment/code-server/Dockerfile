FROM node:24-trixie-slim@sha256:fc3d17e5f2086c620cceb5410af6a7b1e44e6e3079865fbd991101784c896fe6 AS node
FROM codercom/code-server:4.151.0@sha256:b38b1610d4571f3d63ef45ee6382ec5737fc333224f3e2e5a10e53bcead028ea AS git-build
USER root
RUN apt-get update && apt-get install -y --no-install-recommends \
      build-essential libcurl4-openssl-dev libexpat1-dev gettext zlib1g-dev \
    && git clone --quiet --depth 1 --branch v2.56.1 https://github.com/git/git.git /tmp/git \
    && test "$(git -C /tmp/git rev-parse HEAD)" = "03b41523c576f26ad34085378717a0c1b287470f" \
    && make -C /tmp/git -j2 prefix=/opt/git NO_TCLTK=YesPlease NO_RUST=YesPlease all \
    && make -C /tmp/git prefix=/opt/git NO_TCLTK=YesPlease NO_RUST=YesPlease install

FROM codercom/code-server:4.151.0@sha256:b38b1610d4571f3d63ef45ee6382ec5737fc333224f3e2e5a10e53bcead028ea
USER root
RUN apt-get update && apt-get upgrade -y \
    && apt-get purge -y git git-man git-lfs \
    && rm -rf /var/lib/apt/lists/*
COPY --from=git-build /opt/git /opt/git
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/local/lib/node_modules/ /usr/local/lib/node_modules/
RUN ln -s ../lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
    && ln -s ../lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx \
    && mkdir -p /home/coder/project \
    && chown coder:coder /home/coder/project
ENV PATH="/opt/git/bin:${PATH}"
USER coder

ENTRYPOINT ["/usr/bin/dumb-init", "--", "/usr/bin/code-server"]
CMD ["--bind-addr", "0.0.0.0:8080", "--auth", "password", "/home/coder/project"]

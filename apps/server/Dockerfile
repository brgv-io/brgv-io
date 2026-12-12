# brgv.io's server, in its own container. Built from the repository's top (compose.yaml says so), taking only the
# workspace's package files and the source of the server and the packages it runs: Dockerfile.dockerignore lists them.
# Node runs the TypeScript source as it is, as everywhere in the repository: there is no build step, but for the lab's
# drawing page, which the server serves to the still renderer. It is built here, from the same source as the library
# the server checks records with, so the two never differ.

FROM node:22.23.1-bookworm-slim AS install
ENV CI=true
RUN corepack enable && corepack prepare pnpm@10.33.0 --activate
WORKDIR /repo
COPY . .
RUN pnpm install --frozen-lockfile --prod --filter server...

FROM node:22.23.1-bookworm-slim AS draw
ENV CI=true
RUN corepack enable && corepack prepare pnpm@10.33.0 --activate
WORKDIR /repo
COPY . .
RUN pnpm install --frozen-lockfile --filter lab... && pnpm --filter lab draw

FROM node:22.23.1-bookworm-slim
ENV NODE_ENV=production BRGV_LISTEN=0.0.0.0 BRGV_PORT=3300 BRGV_PICTURES=/var/lib/brgv/pictures
# The picture folder belongs to the user the server runs as; the named volume mounted there takes its owner.
RUN mkdir -p /var/lib/brgv/pictures && chown node:node /var/lib/brgv/pictures
COPY --from=install --chown=root:root /repo /repo
COPY --from=draw --chown=root:root /repo/apps/lab/draw/dist /repo/apps/lab/draw/dist
WORKDIR /repo/apps/server
USER node
EXPOSE 3300
CMD ["node", "src/main.ts"]

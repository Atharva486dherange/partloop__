FROM node:24-bookworm-slim AS web
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/package.json
RUN npm ci --no-audit --no-fund
COPY apps/web/ apps/web/
RUN npm run build && npm prune --omit=dev --no-audit --no-fund

FROM python:3.14-slim-bookworm
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 PORT=10000 PARTLOOP_DATABASE_URL=sqlite:////var/lib/partloop/partloop.sqlite3
RUN apt-get update && apt-get install -y --no-install-recommends libatomic1 libgomp1 \
    && rm -rf /var/lib/apt/lists/*
COPY apps/api/requirements.txt apps/api/requirements.txt
RUN pip install --no-cache-dir -r apps/api/requirements.txt
COPY --from=web /usr/local/bin/node /usr/local/bin/node
COPY --from=web /app /app
COPY apps/api/partloop/ apps/api/partloop/
COPY data/*.json data/
COPY scripts/start-hosted.sh scripts/start-hosted.sh
RUN useradd --create-home partloop && mkdir -p /var/lib/partloop /app/apps/web/.next/cache \
    && chown -R partloop:partloop /var/lib/partloop /app/apps/web/.next
USER partloop
EXPOSE 10000
CMD ["bash", "scripts/start-hosted.sh"]

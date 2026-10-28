# syntax=docker/dockerfile:1
FROM supabase/storage-api:v1.81.0@sha256:98ffec5d0678803783c30e404c27f4ec65e97efbe014088f2a86b4b8b54b9f54 AS storage-base
FROM storage-base AS storage
USER root
RUN mkdir -p /var/lib/storage && chown -R node:node /var/lib/storage
USER node
HEALTHCHECK --interval=10s --timeout=5s --start-period=30s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:5000/status').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

FROM supabase/edge-runtime:v1.77.4@sha256:ad45164b7548bf5820ed7be714789c17ac2865edce79a09cfb4c3756c3d365a8 AS functions-base
FROM functions-base AS functions
USER root
RUN mkdir -p /home/deno/.cache && chown -R 10001:10001 /home/deno
ENV HOME=/home/deno DENO_DIR=/home/deno/.cache/deno
USER 10001:10001
HEALTHCHECK --interval=10s --timeout=5s --start-period=30s --retries=5 \
  CMD timeout 1 bash -c '</dev/tcp/127.0.0.1/9000'

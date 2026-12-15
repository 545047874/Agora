ARG RUNTIME=node:24-bookworm
FROM ${RUNTIME}
WORKDIR /app
COPY dist/ dist/
COPY ai/server.mjs ai/
COPY reader/web-server.mjs reader/
COPY server.mjs .
ENV AGORA_HOST=0.0.0.0
USER 1000:1000
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s CMD ["node","-e","fetch('http://127.0.0.1:8080/healthz').then(r=>process.exit(r.ok?0:1))"]
ENTRYPOINT ["node","server.mjs"]

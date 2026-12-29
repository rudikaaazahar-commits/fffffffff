#!/bin/sh
set -eu

compose_file="/opt/minecraft/docker-compose.yml"

case "${SSH_ORIGINAL_COMMAND:-}" in
  create|start)
    exec docker compose -f "$compose_file" up -d --pull never
    ;;
  stop)
    exec docker compose -f "$compose_file" stop
    ;;
  status)
    exec docker compose -f "$compose_file" ps --status running --quiet
    ;;
  *)
    echo "Unsupported Minecraft server action" >&2
    exit 64
    ;;
esac

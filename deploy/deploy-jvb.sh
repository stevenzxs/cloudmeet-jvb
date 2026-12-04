#!/usr/bin/env bash
set -euo pipefail

fail() {
  printf 'Error: %s\n' "$1" >&2
  exit 2
}

required=(JVB_HOST JVB_SSH_USER JVB_INSTALL_DIR JVB_ARCHIVE)
for name in "${required[@]}"; do
  [[ -n "${!name:-}" ]] || fail "Required setting is missing: $name"
done

[[ -f "$JVB_ARCHIVE" ]] || fail "JVB archive file not found: $JVB_ARCHIVE"

for command in ssh scp; do
  command -v "$command" >/dev/null 2>&1 || fail "Required command not found: $command"
done

service_name=${JVB_SERVICE_NAME:-jitsi-videobridge}
[[ "$service_name" =~ ^[a-zA-Z0-9_.@-]+$ ]] || fail 'Invalid JVB_SERVICE_NAME'
[[ "$JVB_INSTALL_DIR" =~ ^/[a-zA-Z0-9_./-]+$ ]] || fail 'JVB_INSTALL_DIR must be an absolute safe path'
[[ "$JVB_SSH_USER" =~ ^[a-zA-Z0-9_.-]+$ ]] || fail 'Invalid JVB_SSH_USER'
[[ "$JVB_HOST" =~ ^[a-zA-Z0-9][a-zA-Z0-9.-]*$ ]] || fail 'Invalid JVB_HOST'

printf 'Target: %s@%s:%s (service %s)\n' "$JVB_SSH_USER" "$JVB_HOST" "$JVB_INSTALL_DIR" "$service_name"
read -r -p 'Proceed with JVB deployment? [y/N] ' confirmation
[[ "$confirmation" == 'y' || "$confirmation" == 'Y' ]] || fail 'Deployment cancelled by user'

target="$JVB_SSH_USER@$JVB_HOST"
remote_archive="/tmp/cloudmeet-jvb-deploy-$(date +%s)-$$.tar.gz"
scp -- "$JVB_ARCHIVE" "$target:$remote_archive"
ssh -- "$target" "set -eu; mkdir -p '$JVB_INSTALL_DIR'; tar -xzf '$remote_archive' -C '$JVB_INSTALL_DIR'; rm -f '$remote_archive'; sudo systemctl restart '$service_name'; sudo systemctl is-active --quiet '$service_name'"
printf 'JVB deployment completed on %s.\n' "$JVB_HOST"

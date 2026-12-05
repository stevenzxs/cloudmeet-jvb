# JVB Release Artifacts and Deployment

`release-jvb.yml` (manual dispatch, `main` only) allocates the next version from
`deploy/version-ledger.json`, commits the ledger to `main`, and publishes two
artifacts built from that exact ledger commit:

1. **Release tarball** `cloudmeet-jvb-<version>.tar.gz` — the Maven
   `jvb/target/jitsi-videobridge-2.3-SNAPSHOT-archive.zip` distribution,
   attached to GitHub Release `v<version>`.
2. **Container image** `ghcr.io/stevenzxs/cloudmeet-jvb:<version>` — a
   linux/amd64 + linux/arm64 image built from the released tarball and pushed
   to GHCR. The release notes and the workflow run summary list both the
   version tag and the immutable digest-pinned ref
   `ghcr.io/stevenzxs/cloudmeet-jvb@sha256:<digest>`.

## Image layout

`deploy/docker/jvb.Dockerfile` mirrors the central cloudmeet-deploy service
image for JVB (`skills/server-build-deploy/docker/java-service.Dockerfile`
with `SERVICE=jvb`):

- base image `ghcr.io/jitsi/base` pinned by digest
- OpenJDK 21 runtime with the same package set as the central image
- distribution unpacked at `/usr/share/jitsi-videobridge`
- s6-overlay lifecycle rootfs from `jitsi/docker-jitsi-meet` at the pinned
  commit `276801c7fd4233f7288ba95bd132c219852c7ac7` (same pin as the central
  build), entrypoint `/init`, running as user `s6`

The workflow assembles the build context from the released tarball plus that
pinned rootfs, so the image content is identical to the Release asset.

## Deployment paths

- **Compose (central):** set
  `IMAGE_JVB=ghcr.io/stevenzxs/cloudmeet-jvb@sha256:<digest>` in the
  deployment `.env` consumed by cloudmeet-deploy's `deploy/compose.yaml`
  (`image: ${IMAGE_JVB:?required}`). Installation and lifecycle are handled by
  the central cloudmeet-deploy tooling, never by this repository's workflow.
- **Standalone systemd tarball:** download `cloudmeet-jvb-<version>.tar.gz`
  from the GitHub Release and run `deploy/deploy-jvb.sh` with `JVB_HOST`,
  `JVB_SSH_USER`, `JVB_INSTALL_DIR`, and `JVB_ARCHIVE` (optional
  `JVB_SERVICE_NAME`, default `jitsi-videobridge`). The script validates its
  inputs and asks for confirmation before touching the target host.

---
name: cloudmeet-jvb-help
description: Use when the user asks to release or deploy JVB through GitHub Actions, check JVB deployment settings, or perform the post-release deployment handoff.
---

# JVB Release and Deployment Handoff

This skill triggers and monitors the CloudMeet JVB GitHub Actions release, which publishes `cloudmeet-jvb-<version>.tar.gz` plus the multi-arch container image `ghcr.io/stevenzxs/cloudmeet-jvb:<version>` (linux/amd64, linux/arm64), then hands the actual server deployment to the user. It must never connect to a server or run deployment commands.

## 1. Trigger and monitor release

Use GitHub Actions MCP tools only:

1. Verify `release-jvb.yml` is available with `tools["github-actions"].list_workflows({ owner: "stevenzxs", repo: "jvb" })` when workflow availability is not already known.
2. Trigger exactly once with `tools["github-actions"].trigger_workflow({ owner: "stevenzxs", repo: "jvb", workflow_id: "release-jvb.yml", ref: "main" })`.
3. Record the returned run ID and URL. Dispatch acceptance alone is not release success.
4. Monitor that exact run using `get_run` and/or `list_runs` until terminal. Do not automatically retry. If monitoring becomes unavailable, report the blocker and stop without claiming success.

## 2. Report and hand off

- **Success:** State that the CloudMeet JVB release completed; include run URL and release URL if available. Report the published container image as `ghcr.io/stevenzxs/cloudmeet-jvb:<version>` together with its immutable digest-pinned ref `ghcr.io/stevenzxs/cloudmeet-jvb@sha256:<digest>`; both are listed in the release notes and the run summary, and the digest-pinned ref is the value Compose deployments use for `IMAGE_JVB` (see `deploy/README.md`). Then explain that deployment is optional and has two user-run paths: Compose deployments pin `IMAGE_JVB` to the digest ref through the central cloudmeet-deploy tooling, while tarball/systemd deployments require `JVB_HOST`, `JVB_SSH_USER`, `JVB_INSTALL_DIR`, and `JVB_ARCHIVE` to be configured in the user's environment, with `JVB_ARCHIVE` pointing to the downloaded `cloudmeet-jvb-<version>.tar.gz`. Tell the user to run `deploy/deploy-jvb.sh` and follow its confirmation prompt if they want the tarball deployment. Stop. Do not require these settings before release, run the script, or use SSH.
- **Failure or cancellation:** Report the actual terminal conclusion and run URL. Do not state that a release is available or give the success handoff.
- **Monitoring blocked:** State that dispatch was accepted but the final result could not be verified; include run URL/ID and stop.

## Hard boundaries

- Deployment settings are not build/release prerequisites; never block a release because deployment settings are absent.
- Never dispatch duplicate runs automatically.
- Never call SSH tools, upload files to servers, execute deployment scripts, or otherwise deploy.
- Never report success based only on dispatch acceptance; wait for the workflow's completed conclusion.

# JVB Deploy Tooling Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add automated numeric version allocation, JVB archive release, optional user-run deployment, and the `cloudmeet-jvb-help` skill.

**Architecture:** Mirror the existing Jicofo tooling while adapting release paths and service configuration to JVB. Keep release allocation/build/publish in GitHub Actions; keep deployment an explicit local script invocation and confirmation by the user.

**Tech Stack:** Node.js built-ins and `node:test` for tooling tests, Bash for deployment, GitHub Actions, Maven archive build.

**Spec:** `docs/superpowers/specs/2026-12-04-jvb-deploy-tooling-design.md`

## Global Constraints

- Three-part numeric version ledger starts at `0.0.0` and increments patch first.
- JVB Maven archive: `jvb/target/jitsi-videobridge-2.3-SNAPSHOT-archive.zip`.
- Release asset name: `cloudmeet-jvb-<version>.tar.gz`.
- Deployment settings: `JVB_HOST`, `JVB_SSH_USER`, `JVB_INSTALL_DIR`, `JVB_ARCHIVE`; optional `JVB_SERVICE_NAME`, default `jitsi-videobridge`.
- Release must not depend on deployment settings; the skill must never use SSH or run deployment.

## Review Focus

- Invalid, exhausted, or malformed ledger data must fail before rewriting the ledger; test with `node --test deploy/version-ledger.test.cjs`.
- Concurrent workflow dispatches must not allocate the same version; serialize using a non-cancelling GitHub Actions concurrency group and assert it in workflow tests.
- Deployment must not proceed when configuration or archive is missing, target values are unsafe, or confirmation is declined; test script guards statically and run shell syntax validation.
- Release must stop on a non-main ref and must package the exact JVB archive under the allocated version; assert both in workflow tests.
- Skill must not claim success before terminal workflow success and must not deploy; assert these boundaries in workflow tests.

---

### Task 1: Add tested version ledger allocator

**Files:**
- Create: `deploy/version-ledger.cjs`
- Create: `deploy/version-ledger.json`
- Test: `deploy/version-ledger.test.cjs`

**Interfaces:**
- Produces: `parseVersion(version: string) -> [major, minor, patch]`, `nextVersion(version: string) -> string`, and `allocate({ ledgerPath, runId, now }) -> Promise<{ version, ledger }>`.
- CLI: `node deploy/version-ledger.cjs --ledger=PATH --run-id=ID --output=PATH` writes a JSON result containing `version` and `ledger`.

- [x] **Step 1: Add failing node tests** for strict numeric parsing, patch rollover, malformed/unsafe versions, ledger allocation and metadata, and invalid ledger rejection without altering its contents.
- [x] **Step 2: Run `node --test deploy/version-ledger.test.cjs`** and confirm the tests fail because implementation is absent.
- [x] **Step 3: Implement the allocator** using only Node built-ins, schemaVersion `1`, atomic temporary-file replacement, and initial ledger `lastVersion: "0.0.0"`.
- [x] **Step 4: Run `node --test deploy/version-ledger.test.cjs`** and confirm all tests pass.

### Task 2: Add user-confirmed JVB deployment script

**Files:**
- Create: `deploy/deploy-jvb.sh`
- Test: `deploy/deploy-jvb.test.cjs`

**Interfaces:**
- Consumes archive `cloudmeet-jvb-<version>.tar.gz` and the four required `JVB_*` environment variables.
- Optional `JVB_SERVICE_NAME` defaults to `jitsi-videobridge`.

- [x] **Step 1: Write static Node tests** asserting required variables, archive existence check, `ssh`/`scp` checks, safe validation for host/user/install path/service, visible target, confirmation before transfer, and systemd restart/health verification.
- [x] **Step 2: Run `node --test deploy/deploy-jvb.test.cjs`** and confirm it fails before script creation.
- [x] **Step 3: Implement `deploy/deploy-jvb.sh`** following Jicofo's safe checks and confirmation-first flow, with JVB names and default service `jitsi-videobridge`.
- [x] **Step 4: Run `node --test deploy/deploy-jvb.test.cjs` and `bash -n deploy/deploy-jvb.sh`**; confirm tests and syntax validation pass.

### Task 3: Add release workflow and workflow/skill contract tests

**Files:**
- Create: `.github/workflows/release-jvb.yml`
- Test: `deploy/workflow.test.cjs`
- Create: `skills/cloudmeet-jvb-help/SKILL.md`

**Interfaces:**
- Workflow: manual `workflow_dispatch`; only allocate when `github.ref == 'refs/heads/main'`; output allocated version and ledger commit SHA; package and publish the versioned JVB tarball.
- Skill: uses GitHub Actions MCP tools for one dispatch and polling that same run; hands deployment back to the user only after success.

- [x] **Step 1: Write failing contract tests** checking workflow dispatch/main gate, write permissions, non-cancelling concurrency, ledger allocation/commit before build, JVB archive path, tarball naming, release creation, job dependency order, and skill's one-run monitoring/no-SSH/no-auto-deploy boundaries.
- [x] **Step 2: Run `node --test deploy/workflow.test.cjs`** and confirm failure before adding workflow and skill.
- [x] **Step 3: Implement `.github/workflows/release-jvb.yml`** with allocation/commit, checkout of ledger commit, Java 17 setup, `mvn --batch-mode install`, package creation from `jvb/target/jitsi-videobridge-2.3-SNAPSHOT-archive.zip`, artifact upload, and GitHub Release publication.
- [x] **Step 4: Add `skills/cloudmeet-jvb-help/SKILL.md`** modeled on Jicofo's skill, using repository `stevenzxs/jvb`, workflow `release-jvb.yml`, JVB asset and environment names, and explicit no-deploy boundaries.
- [x] **Step 5: Run `node --test deploy/workflow.test.cjs`** and confirm all workflow/skill contract tests pass.

### Task 4: Full tooling verification

**Files:** all files introduced in Tasks 1–3.

- [x] **Step 1: Run `node --test deploy/*.test.cjs`** and confirm all tests pass (10/10).
- [x] **Step 2: Run `bash -n deploy/deploy-jvb.sh`** and confirm zero exit status.
- [x] **Step 3: Review `git diff --check` and `git status --short`**; confirm no unrelated files changed and no whitespace errors.

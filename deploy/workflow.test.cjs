const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');

const workflowPath = path.join(__dirname, '..', '.github', 'workflows', 'release-jvb.yml');

test('manual release allocates and commits version before Maven build and publishes JVB tarball', async () => {
  const workflow = await fs.readFile(workflowPath, 'utf8');
  const jobs = workflow.slice(workflow.indexOf('\njobs:'));
  assert.match(workflow, /workflow_dispatch:/);
  assert.match(workflow, /if: github\.ref == 'refs\/heads\/main'/);
  assert.match(workflow, /version-ledger\.cjs/);
  assert.match(workflow, /git push origin HEAD:main/);
  assert.match(workflow, /mvn --batch-mode install/);
  assert.match(workflow, /jvb\/target\/jitsi-videobridge-2\.3-SNAPSHOT-archive\.zip/);
  assert.match(workflow, /unzip -q jvb\/target\/jitsi-videobridge-2\.3-SNAPSHOT-archive\.zip/);
  assert.match(workflow, /tar -czf .*cloudmeet-jvb-\$VERSION\.tar\.gz/);
  assert.match(workflow, /gh release create/);
  assert.match(workflow, /permissions:\s*\n\s+contents: write/);
  assert.match(workflow, /concurrency:\n\s+group: jvb-release\n\s+cancel-in-progress: false/);
  assert.ok(jobs.indexOf('id: allocate-version') < jobs.indexOf('id: commit-ledger'));
  assert.ok(jobs.indexOf('\n  allocate:') < jobs.indexOf('\n  build-archive:'));
  assert.ok(jobs.indexOf('\n  build-archive:') < jobs.indexOf('\n  publish-image:'));
  assert.ok(jobs.indexOf('\n  publish-image:') < jobs.indexOf('\n  publish-release:'));
  assert.match(workflow, /build-archive:\n\s+needs: allocate/);
  assert.match(workflow, /publish-image:\n\s+needs: \[allocate, build-archive\]/);
  assert.match(workflow, /publish-release:\n\s+needs: \[allocate, build-archive, publish-image\]/);
});

test('release builds and pushes a multi-arch GHCR image from the released tarball', async () => {
  const workflow = await fs.readFile(workflowPath, 'utf8');
  assert.match(workflow, /permissions:\s*\n\s+contents: write\n\s+packages: write/);
  assert.match(workflow, /IMAGE_NAME: ghcr\.io\/stevenzxs\/cloudmeet-jvb/);
  assert.match(workflow, /repository: jitsi\/docker-jitsi-meet/);
  assert.match(workflow, /ref: 276801c7fd4233f7288ba95bd132c219852c7ac7/);
  assert.match(workflow, /tar -xzf "archive-download\/cloudmeet-jvb-\$VERSION\.tar\.gz"/);
  assert.match(workflow, /jitsi-videobridge\.jar/);
  assert.match(workflow, /cp -a lifecycle\/jvb\/rootfs image-context\/rootfs/);
  assert.match(workflow, /docker\/setup-qemu-action@v3/);
  assert.match(workflow, /docker\/setup-buildx-action@v3/);
  assert.match(workflow, /docker\/login-action@v3/);
  assert.match(workflow, /registry: ghcr\.io/);
  assert.match(workflow, /docker\/build-push-action@v6/);
  assert.match(workflow, /context: image-context/);
  assert.match(workflow, /file: deploy\/docker\/jvb\.Dockerfile/);
  assert.match(workflow, /platforms: linux\/amd64,linux\/arm64/);
  assert.match(workflow, /push: true/);
  assert.match(workflow, /tags: \$\{\{ env\.IMAGE_NAME \}\}:\$\{\{ needs\.allocate\.outputs\.version \}\}/);
});

test('workflow summary and release notes carry the exact image ref and immutable digest', async () => {
  const workflow = await fs.readFile(workflowPath, 'utf8');
  assert.match(workflow, /digest: \$\{\{ steps\.push\.outputs\.digest \}\}/);
  assert.match(workflow, /DIGEST: \$\{\{ steps\.push\.outputs\.digest \}\}/);
  assert.match(workflow, /GITHUB_STEP_SUMMARY/);
  assert.match(workflow, /DIGEST: \$\{\{ needs\.publish-image\.outputs\.digest \}\}/);
  assert.match(workflow, /notes=\$\(printf 'Container image \(linux\/amd64, linux\/arm64\):/);
  assert.match(workflow, /Pinned ref \(IMAGE_JVB\): `%s@%s`/);
  assert.match(workflow, /--notes "\$notes" --generate-notes/);
});

test('image Dockerfile mirrors the central cloudmeet-deploy JVB runtime layout', async () => {
  const dockerfile = await fs.readFile(path.join(__dirname, 'docker', 'jvb.Dockerfile'), 'utf8');
  assert.match(dockerfile, /FROM ghcr\.io\/jitsi\/base@sha256:03a73ca2e924e5770b9a0aa3f120c0907eb120142a48ef7f37be9764c6f94575/);
  assert.match(dockerfile, /openjdk-21-jre-headless/);
  assert.match(dockerfile, /COPY distribution\/ \/usr\/share\/jitsi-videobridge\//);
  assert.match(dockerfile, /COPY rootfs\/ \//);
  assert.match(dockerfile, /chmod 0755 \/etc\/s6-overlay\/scripts\/\*/);
  assert.match(dockerfile, /chmod 0755 \/usr\/share\/jitsi-videobridge\/\*\.sh/);
  assert.match(dockerfile, /USER s6/);
  assert.match(dockerfile, /ENTRYPOINT \["\/init"\]/);
});

test('release skill monitors exactly one JVB run and hands off deployment without running it', async () => {
  const skill = await fs.readFile(path.join(__dirname, '..', 'skills', 'cloudmeet-jvb-help', 'SKILL.md'), 'utf8');
  assert.match(skill, /release-jvb\.yml/);
  assert.match(skill, /owner: "stevenzxs", repo: "jvb"/);
  assert.match(skill, /Never dispatch duplicate runs automatically/);
  assert.match(skill, /wait for the workflow's completed conclusion/);
  assert.match(skill, /JVB_HOST/);
  assert.match(skill, /deploy\/deploy-jvb\.sh/);
  assert.match(skill, /Never call SSH tools.*execute deployment scripts/s);
  assert.match(skill, /ghcr\.io\/stevenzxs\/cloudmeet-jvb/);
  assert.match(skill, /IMAGE_JVB/);
});

test('release workflow never performs deployment', async () => {
  const workflow = await fs.readFile(workflowPath, 'utf8');
  assert.doesNotMatch(workflow, /\b(?:ssh|scp|deploy-jvb\.sh)\b/i);
});

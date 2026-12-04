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
  assert.ok(jobs.indexOf('\n  build-archive:') < jobs.indexOf('\n  publish-release:'));
  assert.match(workflow, /build-archive:\n\s+needs: allocate/);
  assert.match(workflow, /publish-release:\n\s+needs: \[allocate, build-archive\]/);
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
});

test('release workflow never performs deployment', async () => {
  const workflow = await fs.readFile(workflowPath, 'utf8');
  assert.doesNotMatch(workflow, /\b(?:ssh|scp|deploy-jvb\.sh)\b/i);
});

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');

const { allocate, nextVersion, parseVersion } = require('./version-ledger.cjs');

test('parseVersion accepts only three-part safe numeric versions', () => {
  assert.deepEqual(parseVersion('1.20.300'), [1, 20, 300]);
  for (const version of ['01.2.3', '1.2', '1.2.3-SNAPSHOT', '-1.0.0', '1.2.9007199254740992']) {
    assert.throws(() => parseVersion(version), RangeError);
  }
});

test('nextVersion increments patch and rolls over exhausted components', () => {
  assert.equal(nextVersion('0.0.0'), '0.0.1');
  assert.equal(nextVersion(`0.0.${Number.MAX_SAFE_INTEGER}`), '0.1.0');
  assert.equal(nextVersion(`0.${Number.MAX_SAFE_INTEGER}.${Number.MAX_SAFE_INTEGER}`), '1.0.0');
  assert.throws(() => nextVersion(`${Number.MAX_SAFE_INTEGER}.${Number.MAX_SAFE_INTEGER}.${Number.MAX_SAFE_INTEGER}`), RangeError);
});

test('allocate increments and records run metadata in a valid ledger', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'jvb-version-'));
  const ledgerPath = path.join(dir, 'ledger.json');
  await fs.writeFile(ledgerPath, `${JSON.stringify({ schemaVersion: 1, lastVersion: '0.0.0', lastAllocation: null })}\n`);

  const result = await allocate({ ledgerPath, runId: 'run-123', now: '2026-12-04T00:00:00.000Z' });

  assert.equal(result.version, '0.0.1');
  assert.equal(result.ledger.lastVersion, '0.0.1');
  assert.deepEqual(result.ledger.lastAllocation, { runId: 'run-123', allocatedAt: '2026-12-04T00:00:00.000Z' });
  assert.deepEqual(JSON.parse(await fs.readFile(ledgerPath, 'utf8')), result.ledger);
  await fs.rm(dir, { recursive: true, force: true });
});

test('allocate rejects invalid ledger without changing its contents', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'jvb-version-'));
  const ledgerPath = path.join(dir, 'ledger.json');
  const original = '{"schemaVersion":1,"lastVersion":"01.0.0","lastAllocation":null}\n';
  await fs.writeFile(ledgerPath, original);

  await assert.rejects(allocate({ ledgerPath, runId: 'run-123', now: '2026-12-04T00:00:00.000Z' }));

  assert.equal(await fs.readFile(ledgerPath, 'utf8'), original);
  await fs.rm(dir, { recursive: true, force: true });
});

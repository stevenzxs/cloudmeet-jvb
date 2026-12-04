const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

function parseVersion(version) {
  if (typeof version !== 'string' || !/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version)) {
    throw new RangeError(`Invalid numeric version: ${version}`);
  }
  const parts = version.split('.').map(Number);
  if (parts.some(part => !Number.isSafeInteger(part))) {
    throw new RangeError('Version components must be safe non-negative integers');
  }
  return parts;
}

function nextVersion(version) {
  const [major, minor, patch] = parseVersion(version);
  if (patch < Number.MAX_SAFE_INTEGER) return `${major}.${minor}.${patch + 1}`;
  if (minor < Number.MAX_SAFE_INTEGER) return `${major}.${minor + 1}.0`;
  if (major < Number.MAX_SAFE_INTEGER) return `${major + 1}.0.0`;
  throw new RangeError('Version has reached the maximum supported value');
}

function validateLedger(ledger) {
  if (!ledger || ledger.schemaVersion !== 1) throw new Error('Unsupported or missing version ledger schemaVersion');
  parseVersion(ledger.lastVersion);
  if (ledger.lastAllocation != null && (typeof ledger.lastAllocation !== 'object'
    || typeof ledger.lastAllocation.runId !== 'string'
    || typeof ledger.lastAllocation.allocatedAt !== 'string')) {
    throw new Error('Invalid lastAllocation metadata in version ledger');
  }
}

async function allocate({ ledgerPath, runId, now }) {
  if (!ledgerPath || typeof runId !== 'string' || !runId || typeof now !== 'string' || !Number.isFinite(Date.parse(now))) {
    throw new TypeError('ledgerPath, runId, and a valid ISO timestamp are required');
  }
  const source = await fs.readFile(ledgerPath, 'utf8');
  const ledger = JSON.parse(source);
  validateLedger(ledger);
  const version = nextVersion(ledger.lastVersion);
  const updated = { ...ledger, lastVersion: version, lastAllocation: { runId, allocatedAt: now } };
  const temporary = `${ledgerPath}.${process.pid}.${randomUUID()}.tmp`;
  try {
    await fs.writeFile(temporary, `${JSON.stringify(updated, null, 2)}\n`, { flag: 'wx' });
    await fs.rename(temporary, ledgerPath);
  } catch (error) {
    await fs.rm(temporary, { force: true }).catch(() => {});
    throw error;
  }
  return { version, ledger: updated };
}

async function main(args) {
  const options = Object.fromEntries(args.map(arg => {
    const match = arg.match(/^--([^=]+)=(.*)$/);
    if (!match) throw new Error(`Expected --name=value argument: ${arg}`);
    return [match[1], match[2]];
  }));
  if (!options.ledger || !options['run-id'] || !options.output) {
    throw new Error('Usage: node deploy/version-ledger.cjs --ledger=PATH --run-id=ID --output=PATH');
  }
  const result = await allocate({ ledgerPath: options.ledger, runId: options['run-id'], now: new Date().toISOString() });
  await fs.mkdir(path.dirname(path.resolve(options.output)), { recursive: true });
  await fs.writeFile(options.output, `${JSON.stringify(result, null, 2)}\n`);
  console.log(JSON.stringify(result));
}

if (require.main === module) main(process.argv.slice(2)).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});

module.exports = { allocate, nextVersion, parseVersion };

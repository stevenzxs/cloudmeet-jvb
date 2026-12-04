const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');

const scriptPath = path.join(__dirname, 'deploy-jvb.sh');

test('deployment script validates required settings and archive before deployment', async () => {
  const script = await fs.readFile(scriptPath, 'utf8');
  for (const name of ['JVB_HOST', 'JVB_SSH_USER', 'JVB_INSTALL_DIR', 'JVB_ARCHIVE']) {
    assert.match(script, new RegExp(name));
  }
  assert.match(script, /\[\[ -f "\$JVB_ARCHIVE" \]\]/);
  assert.match(script, /for command in ssh scp/);
});

test('deployment script validates safe target values and requires confirmation before transfer', async () => {
  const script = await fs.readFile(scriptPath, 'utf8');
  assert.match(script, /Invalid JVB_SERVICE_NAME/);
  assert.match(script, /JVB_INSTALL_DIR must be an absolute safe path/);
  assert.match(script, /Invalid JVB_SSH_USER/);
  assert.match(script, /Invalid JVB_HOST/);
  assert.match(script, /Proceed with JVB deployment\?/);
  assert.ok(script.indexOf('Proceed with JVB deployment?') < script.indexOf('scp --'));
  assert.match(script, /service_name=\$\{JVB_SERVICE_NAME:-jitsi-videobridge\}/);
});

test('deployment script restarts and verifies the configured systemd service', async () => {
  const script = await fs.readFile(scriptPath, 'utf8');
  assert.match(script, /systemctl restart/);
  assert.match(script, /systemctl is-active --quiet/);
});

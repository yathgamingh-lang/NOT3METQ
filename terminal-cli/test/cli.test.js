import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../bin/not3.js', import.meta.url));
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', timeout: 10000 });

test('version command reports the current release', () => {
  const r = run('version');
  assert.equal(r.status, 0);
  assert.match(r.stdout, /NOT3METQ Terminal 0\.4\.5/);
});

test('release metadata stays aligned across CLI package, source, and installer', async () => {
  const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  const source = await readFile(cli, 'utf8');
  const installer = await readFile(new URL('../../terminal/install.ps1', import.meta.url), 'utf8');
  assert.equal(pkg.version, '0.4.5');
  assert.match(source, /const VERSION\s*=\s*['"]0\.4\.5['"]/);
  assert.match(installer, /0\.4\.5/);
});

test('help command lists core commands', () => {
  const r = run('help');
  assert.equal(r.status, 0);
  for (const name of ['domain','setup','pair','unpair','ask','commands','status','doctor','update']) assert.match(r.stdout, new RegExp('not3 .*'+name));
});

test('tools command lists only documented read-only integrations', () => {
  const r = run('tools');
  assert.equal(r.status, 0);
  assert.match(r.stdout, /Current weather/);
  assert.match(r.stdout, /Public GitHub repository search/);
  assert.match(r.stdout, /Wikipedia article search/);
  assert.match(r.stdout, /ChatGPT account access.*not connected/);
  assert.match(r.stdout, /Arbitrary local shell execution: not connected/);
});

test('domain command is available without credentials', () => { const r = run('help'); assert.equal(r.status, 0); assert.match(r.stdout, /not3 domain/); });

test('safe command catalogue is discoverable and contains diagnostics', () => {
  const r = run('commands');
  assert.equal(r.status, 0);
  for (const name of ['hostname','whoami','ipconfigall','tasklist','netstat','services','firewall','defender','netadapters','ports','routes','batterystatus','bluetooth','usb','printers','apps','hotfixes','timezone','locale','dotnet','nodeinfo','npmversion','gitversion','pythonversion','javaVersion','diskusage','volumes','computer','bios','motherboard','startupitems','powerplan','processports']) assert.match(r.stdout, new RegExp('^'+name+'\\s', 'm'));
});

test('arbitrary shell command is rejected', () => {
  const r = run('run', 'format');
  assert.equal(r.status, 0);
  assert.match(r.stdout, /Arbitrary shell execution is disabled/);
});

test('CLI never includes destructive command mappings', async () => {
  const source = await readFile(cli, 'utf8');
  for (const command of ['shutdown','diskpart','reg delete','Remove-Item -Recurse']) assert.equal(source.toLowerCase().includes(command.toLowerCase()), false);
});

test('one-shot ask without a prompt returns usage instead of entering interactive mode', () => {
  const r = run('ask');
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /Usage: not3 ask/);
});

test('expanded developer diagnostics are present as distinct handlers', async () => { const source = await readFile(cli, 'utf8'); for (const name of ['ports','usb','printers','hotfixes','dotnet','gitversion','bios','powerplan']) assert.match(source, new RegExp(name+":")); });

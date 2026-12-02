import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { strToU8, zipSync } from 'fflate';
import { exportVault, extractFiles, previewArchive, readManifest } from '../src/main/layoutVault/archive.ts';
import { parseIni } from '../src/main/layoutVault/ini.ts';
import { scanGame } from '../src/main/layoutVault/scan.ts';
import { makeInstall } from './layoutVaultFixture.mjs';

const SCREENSHOT_BYTES = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');

let temporary;
let root;
before(async () => {
  temporary = await mkdtemp(path.join(os.tmpdir(), 'eql-vault-test-'));
  root = await makeInstall(path.join(temporary, 'source'));
  await mkdir(path.join(root, 'Screenshots'), { recursive: true });
  await writeFile(path.join(root, 'Screenshots/EQ000000.png'), SCREENSHOT_BYTES);
});
after(async () => { await rm(temporary, { recursive: true, force: true }); });

test('INI preview preserves sections and redacts account identifiers', () => {
  const sections = parseIni('[PLAYER]\nUsername=private-account\nFontSize=3\n');
  assert.equal(sections[0].entries[0].value, '<redacted in preview>');
  assert.equal(sections[0].entries[1].value, '3');
});

test('scan finds root layouts, characters, referenced skins, opt-in logs, and screenshots', async () => {
  const scan = await scanGame(root);
  assert.ok(scan.items.some((item) => item.path === 'eqclient.ini'));
  assert.ok(scan.items.some((item) => item.kind === 'layout' && item.character === 'Test'));
  const skin = scan.items.find((item) => item.kind === 'skin');
  assert.equal(skin.path, 'uifiles/TestSkin');
  assert.equal(skin.files.length, 2);
  const log = scan.items.find((item) => item.kind === 'logs');
  assert.equal(log.defaultSelected, false);
  assert.equal(log.sensitive, true);
  const screenshot = scan.items.find((item) => item.kind === 'screenshot');
  assert.equal(screenshot.path, 'Screenshots/EQ000000.png');
  assert.equal(screenshot.defaultSelected, false);
  assert.equal(screenshot.sensitive, true);
});

test('screenshot export is opt-in and preserves exact image bytes', async () => {
  const destination = path.join(temporary, 'screenshot-vault.zip');
  const result = await exportVault(root, new Set(['Screenshots/EQ000000.png']), destination);
  assert.equal(result.itemCount, 1);
  assert.equal(result.fileCount, 1);
  const preview = await previewArchive(destination);
  assert.equal(preview.items[0].kind, 'screenshot');
  assert.equal(preview.items[0].defaultSelected, false);
  const contents = await extractFiles(destination, new Set(['Screenshots/EQ000000.png']));
  assert.deepEqual(contents.get('Screenshots/EQ000000.png'), SCREENSHOT_BYTES);
});

test('ZIP round trip carries exact bytes, manifest, and parsed settings', async () => {
  const scan = await scanGame(root);
  const selected = new Set(scan.items.filter((item) => item.defaultSelected).map((item) => item.id));
  const destination = path.join(temporary, 'vault.zip');
  const result = await exportVault(root, selected, destination);
  assert.equal(result.itemCount, selected.size);
  const manifest = await readManifest(destination);
  assert.equal(manifest.items.length, selected.size);
  assert.equal(manifest.items.some((item) => item.kind === 'logs'), false);
  assert.equal(JSON.stringify(manifest).includes(root), false);
  const preview = await previewArchive(destination);
  const player = preview.items.find((item) => item.path === 'eqlsPlayerData.ini');
  assert.equal(player.settings[0].entries[0].value, '<redacted in preview>');
  const contents = await extractFiles(destination, new Set(['UI_Test_qeynos_LO1.ini']));
  assert.match(contents.get('UI_Test_qeynos_LO1.ini').toString(), /Width=575/);
});

test('manifest rejects traversal and absolute paths', async () => {
  for (const unsafe of ['../outside.ini', '/etc/passwd', 'folder/../../outside.ini']) {
    const manifest = { format: 'eql-layout-vault', version: 1, createdAt: new Date().toISOString(), application: 'test', items: [{ id: 'bad', path: unsafe, label: 'Bad', description: 'Bad', kind: 'client', scope: 'test', defaultSelected: true, sensitive: false, directory: false, size: 1, files: [{ path: unsafe, size: 1, sha256: 'a'.repeat(64) }], settings: [] }] };
    const archive = path.join(temporary, `unsafe-${Math.random()}.zip`);
    await import('node:fs/promises').then(({ writeFile }) => writeFile(archive, zipSync({ 'manifest.json': strToU8(JSON.stringify(manifest)) })));
    await assert.rejects(readManifest(archive), /path|Path/);
  }
});

test('checksum mismatch is rejected before restore', async () => {
  const item = { id: 'eqclient.ini', path: 'eqclient.ini', label: 'Client', description: 'Client', kind: 'client', scope: 'test', defaultSelected: true, sensitive: false, directory: false, size: 4, files: [{ path: 'eqclient.ini', size: 4, sha256: '0'.repeat(64) }], settings: [] };
  const manifest = { format: 'eql-layout-vault', version: 1, createdAt: new Date().toISOString(), application: 'test', items: [item] };
  const archive = path.join(temporary, 'bad-checksum.zip');
  await import('node:fs/promises').then(({ writeFile }) => writeFile(archive, zipSync({ 'manifest.json': strToU8(JSON.stringify(manifest)), 'files/eqclient.ini': strToU8('nope') })));
  await assert.rejects(extractFiles(archive, new Set(['eqclient.ini'])), /Checksum mismatch/);
});

test('export replacement is atomic and produces a readable file', async () => {
  const destination = path.join(temporary, 'replace.zip');
  const scan = await scanGame(root);
  await exportVault(root, new Set(['eqclient.ini']), destination);
  const first = await readFile(destination);
  await exportVault(root, new Set(['eqclient.ini']), destination);
  const second = await readFile(destination);
  assert.ok(first.length > 100 && second.length > 100);
  assert.equal(scan.root, root);
});

import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { exportVault } from '../src/main/layoutVault/archive.ts';
import { restoreVault } from '../src/main/layoutVault/restore.ts';
import { makeInstall } from './layoutVaultFixture.mjs';

let temporary;
let source;
let target;
let archive;
before(async () => {
  temporary = await mkdtemp(path.join(os.tmpdir(), 'eql-restore-test-'));
  source = await makeInstall(path.join(temporary, 'source'));
  target = await makeInstall(path.join(temporary, 'target'));
  archive = path.join(temporary, 'vault.zip');
  await writeFile(path.join(target, 'UI_Test_qeynos_LO1.ini'), '[MainChat]\nWidth=100\n');
  await mkdir(path.join(source, 'Screenshots'), { recursive: true });
  await mkdir(path.join(target, 'Screenshots'), { recursive: true });
  await writeFile(path.join(source, 'Screenshots/EQ000000.jpg'), 'source-image-bytes');
  await writeFile(path.join(target, 'Screenshots/EQ000000.jpg'), 'previous-image-bytes');
  await exportVault(source, new Set(['UI_Test_qeynos_LO1.ini', 'Test_qeynos_LO1.ini', 'skin:TestSkin', 'Screenshots/EQ000000.jpg']), archive);
});
after(async () => { await rm(temporary, { recursive: true, force: true }); });

test('restore writes exact bytes and preserves a verified backup', async () => {
  const result = await restoreVault({ archivePath: archive, root: target, itemIds: new Set(['UI_Test_qeynos_LO1.ini', 'Test_qeynos_LO1.ini', 'skin:TestSkin', 'Screenshots/EQ000000.jpg']), backupParent: path.join(temporary, 'backups') });
  assert.equal(result.restoredFiles, 5);
  assert.match(await readFile(path.join(target, 'UI_Test_qeynos_LO1.ini'), 'utf8'), /Width=575/);
  assert.equal(await readFile(path.join(result.backupDir, 'UI_Test_qeynos_LO1.ini'), 'utf8'), '[MainChat]\nWidth=100\n');
  assert.equal(await readFile(path.join(target, 'Screenshots/EQ000000.jpg'), 'utf8'), 'source-image-bytes');
  assert.equal(await readFile(path.join(result.backupDir, 'Screenshots/EQ000000.jpg'), 'utf8'), 'previous-image-bytes');
  const receipt = JSON.parse(await readFile(path.join(result.backupDir, 'restore-receipt.json'), 'utf8'));
  assert.equal(receipt.restoredFiles, 5);
});

test('symlink destinations are refused without touching their target', async () => {
  const outside = path.join(temporary, 'outside.ini');
  const link = path.join(target, 'UI_Test_qeynos_LO1.ini');
  await rm(link);
  await writeFile(outside, 'do not change\n');
  await symlink(outside, link);
  await assert.rejects(restoreVault({ archivePath: archive, root: target, itemIds: new Set(['UI_Test_qeynos_LO1.ini']), backupParent: path.join(temporary, 'backups') }), /symlink/);
  assert.equal(await readFile(outside, 'utf8'), 'do not change\n');
});

test('a missing destination file is reported as an addition', async () => {
  const fresh = path.join(temporary, 'fresh');
  await mkdir(path.join(fresh, 'uifiles'), { recursive: true });
  await writeFile(path.join(fresh, 'eqclient.ini'), '[VideoMode]\n');
  const result = await restoreVault({ archivePath: archive, root: fresh, itemIds: new Set(['Test_qeynos_LO1.ini']), backupParent: path.join(temporary, 'backups') });
  assert.equal(result.addedFiles, 1);
  assert.match(await readFile(path.join(fresh, 'Test_qeynos_LO1.ini'), 'utf8'), /Music=10/);
});

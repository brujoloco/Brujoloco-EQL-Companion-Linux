import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { classifyFile, skinItem, type CatalogEntry } from './catalog';
import { hasSensitiveValues, parseIni } from './ini';
import { isGameRoot, listFiles, resolveInside } from './paths';
import type { ScanResult, VaultFile, VaultItem } from '../../shared/layoutVault';

const KIND_ORDER = ['layout', 'character', 'client', 'skin', 'audio', 'social', 'screenshot', 'logs'];
const BUILT_IN_SKINS = new Set(['default', 'default_light', 'default_modern']);

async function fileReceipt(root: string, relative: string): Promise<VaultFile> {
  const bytes = await readFile(resolveInside(root, relative));
  return { path: relative, size: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') };
}

async function makeItem(root: string, catalog: CatalogEntry, children: string[] = []): Promise<VaultItem> {
  const relatives = catalog.directory ? children : [catalog.path];
  const files = await Promise.all(relatives.map((relative) => fileReceipt(root, relative)));
  let settings: VaultItem['settings'] = [];
  if (!catalog.directory && /\.(ini|txt)$/i.test(catalog.path)) {
    const info = await stat(resolveInside(root, catalog.path));
    if (info.size <= 2 * 1024 * 1024) {
      settings = parseIni(await readFile(resolveInside(root, catalog.path), 'utf8'));
    }
  }
  return {
    ...catalog,
    sensitive: catalog.sensitive || hasSensitiveValues(settings),
    size: files.reduce((sum, file) => sum + file.size, 0),
    files,
    settings,
  };
}

async function referencedSkins(root: string, layouts: CatalogEntry[]): Promise<string[]> {
  const names = new Set<string>();
  for (const layout of layouts) {
    const text = await readFile(resolveInside(root, layout.path), 'utf8');
    for (const match of text.matchAll(/^UISkin=(.+)$/gim)) {
      const name = match[1].trim();
      if (!BUILT_IN_SKINS.has(name) && /^[^/\\\0]+$/.test(name)) names.add(name);
    }
  }
  return [...names].sort();
}

export async function scanGame(rootInput: string): Promise<ScanResult> {
  const root = path.resolve(rootInput);
  if (!await isGameRoot(root)) throw new Error('Choose an EverQuest Legends folder containing eqclient.ini and uifiles.');
  const candidates = new Map<string, CatalogEntry>();
  for (const folder of ['', 'Logs', 'userdata', 'AudioTriggers', 'Screenshots']) {
    let files: string[] = [];
    try { files = await listFiles(root, folder); } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
    for (const relative of files) {
      const catalog = classifyFile(relative);
      if (catalog) candidates.set(relative, catalog);
    }
  }

  const items: VaultItem[] = [];
  for (const catalog of candidates.values()) items.push(await makeItem(root, catalog));
  const layouts = [...candidates.values()].filter((item) => item.kind === 'layout');
  const skins = await referencedSkins(root, layouts);
  for (const skin of skins) {
    let files: string[] = [];
    try { files = await listFiles(root, `uifiles/${skin}`); } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
    files = files.filter((file) => !file.endsWith(':crc'));
    if (files.length > 0) items.push(await makeItem(root, skinItem(skin, files.length), files));
  }

  items.sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || a.label.localeCompare(b.label));
  const characters = [...new Set(items.filter((item) => item.character).map((item) => `${item.character}@${item.server}`))].sort();
  return { root, scannedAt: new Date().toISOString(), items, characters, skins: items.filter((item) => item.kind === 'skin').map((item) => item.label) };
}

export async function discoverGameRoots(): Promise<string[]> {
  const home = os.homedir();
  const candidates = [
    process.env.EQL_GAME_ROOT,
    path.join(home, 'GAMES/everquest-legends/drive_c/users/Public/Daybreak Game Company/Installed Games/EverQuest Legends'),
    path.join(home, 'Games/everquest-legends/drive_c/users/Public/Daybreak Game Company/Installed Games/EverQuest Legends'),
  ].filter((value): value is string => Boolean(value));
  const valid: string[] = [];
  for (const candidate of [...new Set(candidates)]) if (await isGameRoot(candidate)) valid.push(candidate);
  return valid;
}

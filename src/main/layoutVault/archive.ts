import { createHash, randomUUID } from 'node:crypto';
import { readFile, rename, stat, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { strToU8, unzipSync, zip } from 'fflate';
import { parseIni } from './ini';
import { assertSafeRelative, resolveInside } from './paths';
import { scanGame } from './scan';
import type { ArchivePreview, ExportResult, VaultFile, VaultItem, VaultManifest } from '../../shared/layoutVault';

const MAX_ARCHIVE_BYTES = 1024 * 1024 * 1024;
const MAX_FILE_BYTES = 512 * 1024 * 1024;
const MAX_TOTAL_BYTES = 2 * 1024 * 1024 * 1024;
const MAX_FILES = 5000;

function validateFile(item: VaultItem, file: VaultFile, paths: Set<string>): void {
  assertSafeRelative(file.path);
  const belongs = item.directory ? file.path.startsWith(`${item.path}/`) : file.path === item.path;
  if (!belongs || paths.has(file.path) || !/^[a-f0-9]{64}$/.test(file.sha256)) throw new Error(`Invalid file record for ${item.label}.`);
  if (!Number.isSafeInteger(file.size) || file.size < 0 || file.size > MAX_FILE_BYTES) throw new Error(`File is too large: ${file.path}`);
  paths.add(file.path);
}

function validateItem(item: VaultItem, ids: Set<string>, paths: Set<string>): number {
  if (!item.id || ids.has(item.id) || !item.label || !item.description) throw new Error('Invalid or duplicate vault item.');
  ids.add(item.id);
  assertSafeRelative(item.path);
  if (!Array.isArray(item.files) || item.files.length === 0) throw new Error(`No files recorded for ${item.label}.`);
  let bytes = 0;
  for (const file of item.files) {
    validateFile(item, file, paths);
    bytes += file.size;
  }
  return bytes;
}

function validateManifest(value: unknown): VaultManifest {
  const manifest = value as VaultManifest;
  if (manifest?.format !== 'eql-layout-vault' || manifest.version !== 1 || !Array.isArray(manifest.items)) {
    throw new Error('This is not an EQL Layout Vault version 1 archive.');
  }
  const ids = new Set<string>();
  const paths = new Set<string>();
  let total = 0;
  for (const item of manifest.items) total += validateItem(item, ids, paths);
  if (paths.size > MAX_FILES || total > MAX_TOTAL_BYTES) throw new Error('The archive exceeds safe import limits.');
  return manifest;
}

async function archiveBytes(archivePath: string): Promise<Buffer> {
  const info = await stat(archivePath);
  if (!info.isFile() || info.size > MAX_ARCHIVE_BYTES) throw new Error('The ZIP file is missing or exceeds the 1 GiB import limit.');
  return readFile(archivePath);
}

export async function readManifest(archivePath: string): Promise<VaultManifest> {
  const bytes = await archiveBytes(archivePath);
  const unzipped = unzipSync(bytes, { filter: (file) => file.name === 'manifest.json' && file.originalSize <= 4 * 1024 * 1024 });
  if (!unzipped['manifest.json']) throw new Error('The archive has no readable manifest.json.');
  return validateManifest(JSON.parse(Buffer.from(unzipped['manifest.json']).toString('utf8')));
}

export async function extractFiles(archivePath: string, itemIds: Set<string>, textOnly = false): Promise<Map<string, Buffer>> {
  const manifest = await readManifest(archivePath);
  const selected = manifest.items.filter((item) => itemIds.has(item.id));
  if (selected.length !== itemIds.size) throw new Error('A selected item is missing from the archive.');
  const receipts = new Map(selected.flatMap((item) => item.files.map((file) => [file.path, file] as const)));
  const bytes = await archiveBytes(archivePath);
  const unzipped = unzipSync(bytes, {
    filter: (file) => {
      if (!file.name.startsWith('files/')) return false;
      const receipt = receipts.get(file.name.slice(6));
      if (!receipt || file.originalSize > MAX_FILE_BYTES) return false;
      return !textOnly || (receipt.size <= 2 * 1024 * 1024 && /\.(ini|txt)$/i.test(file.name));
    },
  });
  const output = new Map<string, Buffer>();
  for (const [relative, receipt] of receipts) {
    const data = unzipped[`files/${relative}`];
    if (!data) {
      if (textOnly) continue;
      throw new Error(`Archive member is missing: ${relative}`);
    }
    const content = Buffer.from(data);
    if (content.length !== receipt.size || createHash('sha256').update(content).digest('hex') !== receipt.sha256) {
      throw new Error(`Checksum mismatch: ${relative}`);
    }
    output.set(relative, content);
  }
  return output;
}

export async function previewArchive(archivePath: string): Promise<Omit<ArchivePreview, 'archiveId' | 'archiveName'>> {
  const manifest = await readManifest(archivePath);
  const contents = await extractFiles(archivePath, new Set(manifest.items.map((item) => item.id)), true);
  const items = manifest.items.map((item) => {
    if (item.directory || item.files.length !== 1) return { ...item, settings: [] };
    const bytes = contents.get(item.path);
    return { ...item, settings: bytes ? parseIni(bytes.toString('utf8')) : [] };
  });
  return { createdAt: manifest.createdAt, items };
}

export async function exportVault(root: string, itemIds: Set<string>, destination: string): Promise<ExportResult> {
  const scan = await scanGame(root);
  const items = scan.items.filter((item) => itemIds.has(item.id));
  if (items.length === 0 || items.length !== itemIds.size) throw new Error('Select at least one item that still exists in the game folder.');
  const totalBytes = items.reduce((total, item) => total + item.size, 0);
  const totalFiles = items.reduce((total, item) => total + item.files.length, 0);
  if (totalBytes > MAX_TOTAL_BYTES || totalFiles > MAX_FILES || items.some((item) => item.files.some((file) => file.size > MAX_FILE_BYTES))) {
    throw new Error('The selected files exceed safe archive limits. Export large logs separately.');
  }
  const manifest: VaultManifest = {
    format: 'eql-layout-vault', version: 1, createdAt: new Date().toISOString(),
    application: 'EQL Layout Vault 0.1.0', items,
  };
  const data: Record<string, Uint8Array> = { 'manifest.json': strToU8(JSON.stringify(manifest, null, 2)) };
  let fileCount = 0;
  for (const item of items) {
    for (const file of item.files) {
      const content = await readFile(resolveInside(root, file.path));
      if (createHash('sha256').update(content).digest('hex') !== file.sha256) throw new Error(`File changed during export: ${file.path}. Scan again.`);
      data[`files/${file.path}`] = content;
      fileCount += 1;
    }
  }
  const zipped = await new Promise<Uint8Array>((resolve, reject) => {
    zip(data, { level: 6 }, (error, bytes) => error ? reject(error) : resolve(bytes));
  });
  const temporary = `${destination}.${process.pid}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporary, zipped, { mode: 0o600 });
    await rename(temporary, destination);
  } catch (error) {
    await unlink(temporary).catch(() => undefined);
    throw error;
  }
  return { path: destination, itemCount: items.length, fileCount, bytes: zipped.length };
}

export function archiveDestination(filePath: string): string {
  return path.resolve(filePath);
}

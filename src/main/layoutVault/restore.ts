import { randomUUID } from 'node:crypto'
import { copyFile, mkdir, readFile, rename, rm, stat, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { extractFiles, readManifest } from './archive'
import { assertNoSymlinkParents, isGameRoot, resolveInside } from './paths'
import type { RestoreResult, VaultFile } from '../../shared/layoutVault'

interface RestoreOptions {
  archivePath: string
  root: string
  itemIds: Set<string>
  backupParent: string
}

async function exists(filePath: string): Promise<boolean> {
  try { return (await stat(filePath)).isFile() } catch { return false }
}

async function atomicWrite(destination: string, bytes: Buffer): Promise<void> {
  await mkdir(path.dirname(destination), { recursive: true })
  const temporary = path.join(path.dirname(destination), `.eql-vault-${process.pid}-${randomUUID()}.tmp`)
  try {
    await writeFile(temporary, bytes, { mode: 0o664 })
    await rename(temporary, destination)
  } catch (error) {
    await unlink(temporary).catch(() => undefined)
    throw error
  }
}

async function backupExisting(root: string, backupDir: string, receipts: VaultFile[]): Promise<Map<string, boolean>> {
  const prior = new Map<string, boolean>()
  for (const receipt of receipts) {
    await assertNoSymlinkParents(root, receipt.path)
    const destination = resolveInside(root, receipt.path)
    const hadFile = await exists(destination)
    prior.set(receipt.path, hadFile)
    if (!hadFile) continue
    const backup = resolveInside(backupDir, receipt.path)
    await mkdir(path.dirname(backup), { recursive: true })
    await copyFile(destination, backup)
    const [original, copied] = await Promise.all([readFile(destination), readFile(backup)])
    if (!original.equals(copied)) throw new Error(`Backup verification failed: ${receipt.path}`)
  }
  return prior
}

async function writeRestored(root: string, receipts: VaultFile[], contents: Map<string, Buffer>): Promise<void> {
  for (const receipt of receipts) {
    const content = contents.get(receipt.path)
    if (!content) throw new Error(`Archive member is missing: ${receipt.path}`)
    await atomicWrite(resolveInside(root, receipt.path), content)
  }
}

async function recoverOriginals(root: string, backupDir: string, receipts: VaultFile[], prior: Map<string, boolean>): Promise<string[]> {
  const errors: string[] = []
  for (const receipt of [...receipts].reverse()) {
    if (!prior.has(receipt.path)) continue
    const destination = resolveInside(root, receipt.path)
    try {
      if (prior.get(receipt.path)) await atomicWrite(destination, await readFile(resolveInside(backupDir, receipt.path)))
      else await rm(destination, { force: true })
    } catch (error) {
      errors.push(`${receipt.path}: ${(error as Error).message}`)
    }
  }
  return errors
}

export async function restoreVault(options: RestoreOptions): Promise<RestoreResult> {
  const root = path.resolve(options.root)
  if (!await isGameRoot(root)) throw new Error('Choose a valid destination EverQuest Legends folder.')
  const manifest = await readManifest(options.archivePath)
  const items = manifest.items.filter((item) => options.itemIds.has(item.id))
  if (items.length === 0 || items.length !== options.itemIds.size) throw new Error('Select at least one archived item to restore.')
  const contents = await extractFiles(options.archivePath, options.itemIds)
  const receipts = items.flatMap((item) => item.files)
  const stamp = `${new Date().toISOString().replace(/[:.]/g, '-')}-${randomUUID().slice(0, 8)}`
  const backupDir = path.join(options.backupParent, stamp)
  await mkdir(backupDir, { recursive: true, mode: 0o700 })
  let prior = new Map<string, boolean>()
  try {
    prior = await backupExisting(root, backupDir, receipts)
    await writeRestored(root, receipts, contents)
  } catch (error) {
    const recoveryErrors = await recoverOriginals(root, backupDir, receipts, prior)
    const recovery = recoveryErrors.length ? `Recovery also failed for ${recoveryErrors.join(', ')}` : 'Original files were recovered.'
    throw new Error(`Restore failed: ${(error as Error).message}. ${recovery} Backup: ${backupDir}`)
  }
  const result: RestoreResult = {
    restoredItems: items.length,
    restoredFiles: receipts.length,
    backupDir,
    addedFiles: receipts.filter((receipt) => !prior.get(receipt.path)).length
  }
  await writeFile(path.join(backupDir, 'restore-receipt.json'), JSON.stringify({
    completedAt: new Date().toISOString(), archive: path.basename(options.archivePath), ...result,
    files: receipts.map((receipt) => ({ path: receipt.path, sha256: receipt.sha256 }))
  }, null, 2), { mode: 0o600 })
  return result
}

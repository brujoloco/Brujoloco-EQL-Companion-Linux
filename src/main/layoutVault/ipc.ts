import { createHash, randomUUID } from 'node:crypto'
import path from 'node:path'
import { app, dialog, ipcMain, shell, type IpcMainInvokeEvent } from 'electron'
import { IPC } from '../../shared/ipc'
import { logError, logInfo } from '../errorLog'
import { getMainWindow } from '../windows'
import { exportVault, previewArchive } from './archive'
import { restoreVault } from './restore'
import { discoverGameRoots, scanGame } from './scan'
import { screenshotPreview } from './screenshots'

const archives = new Map<string, string>()

function trusted(event: IpcMainInvokeEvent): boolean {
  const window = getMainWindow()
  return Boolean(window && !window.isDestroyed() && event.sender === window.webContents)
}

function strings(value: unknown): string[] {
  if (!Array.isArray(value) || value.length > 5000) throw new Error('Invalid file selection.')
  const output: string[] = []
  for (const item of value) {
    if (typeof item !== 'string' || item.length === 0 || item.length > 500) throw new Error('Invalid file selection.')
    output.push(item)
  }
  return output
}

function register(channel: string, action: (...args: unknown[]) => Promise<unknown>): void {
  ipcMain.handle(channel, async (event, ...args: unknown[]) => {
    if (!trusted(event)) throw new Error('Untrusted application request.')
    try {
      return await action(...args)
    } catch (error) {
      logError(`VAULT_ACTION_FAILED action=${channel} error=${(error as Error).name}`, error)
      throw error
    }
  })
}

function backupRoot(): string {
  return path.join(app.getPath('documents'), 'EQL Layout Vault Backups')
}

export function registerLayoutVaultIpc(): void {
  register(IPC.vaultDiscover, async () => ({ roots: await discoverGameRoots() }))
  register(IPC.vaultChooseRoot, async () => {
    const window = getMainWindow()
    if (!window) return null
    const result = await dialog.showOpenDialog(window, {
      title: 'Choose the EverQuest Legends folder',
      properties: ['openDirectory']
    })
    return result.canceled ? null : result.filePaths[0]
  })
  register(IPC.vaultScan, async (root: unknown) => {
    if (typeof root !== 'string') throw new Error('Invalid game folder.')
    const scan = await scanGame(root)
    const fingerprint = createHash('sha256').update(scan.root).digest('hex').slice(0, 12)
    logInfo(`VAULT_SCAN_COMPLETE root=${fingerprint} items=${scan.items.length} files=${scan.items.reduce((sum, item) => sum + item.files.length, 0)}`)
    return scan
  })
  register(IPC.vaultExport, async (root: unknown, selection: unknown) => {
    const window = getMainWindow()
    if (typeof root !== 'string' || !window) throw new Error('Invalid export request.')
    const ids = strings(selection)
    const date = new Date().toISOString().slice(0, 10)
    const result = await dialog.showSaveDialog(window, {
      title: 'Export layout vault',
      defaultPath: path.join(app.getPath('documents'), `EQL-layout-vault-${date}.zip`),
      filters: [{ name: 'EQL Layout Vault', extensions: ['zip'] }]
    })
    if (result.canceled || !result.filePath) return null
    const exported = await exportVault(root, new Set(ids), result.filePath)
    logInfo(`VAULT_EXPORT_COMPLETE items=${exported.itemCount} files=${exported.fileCount} bytes=${exported.bytes}`)
    return exported
  })
  register(IPC.vaultOpenArchive, async () => {
    const window = getMainWindow()
    if (!window) return null
    const result = await dialog.showOpenDialog(window, {
      title: 'Open an EQL Layout Vault',
      properties: ['openFile'],
      filters: [{ name: 'EQL Layout Vault', extensions: ['zip'] }]
    })
    const archivePath = result.filePaths[0]
    if (result.canceled || !archivePath) return null
    const preview = await previewArchive(archivePath)
    const archiveId = randomUUID()
    const oldest = archives.keys().next().value
    if (archives.size >= 16 && typeof oldest === 'string') archives.delete(oldest)
    archives.set(archiveId, archivePath)
    return { ...preview, archiveId, archiveName: path.basename(archivePath) }
  })
  register(IPC.vaultRestore, async (archiveId: unknown, root: unknown, selection: unknown) => {
    const window = getMainWindow()
    if (typeof archiveId !== 'string' || typeof root !== 'string' || !window) throw new Error('Invalid restore request.')
    const archivePath = archives.get(archiveId)
    if (!archivePath) throw new Error('Open the archive again before restoring.')
    const ids = strings(selection)
    const confirmation = await dialog.showMessageBox(window, {
      type: 'warning',
      title: 'Restore layout vault',
      message: `Restore ${ids.length} selected item(s) into this EverQuest Legends folder?`,
      detail: 'Every replaced file will be backed up first. Close EverQuest Legends before continuing so it cannot overwrite the restored settings on exit.',
      buttons: ['Cancel', 'Back up and restore'],
      defaultId: 0,
      cancelId: 0
    })
    if (confirmation.response !== 1) return null
    const result = await restoreVault({ archivePath, root, itemIds: new Set(ids), backupParent: backupRoot() })
    logInfo(`VAULT_RESTORE_COMPLETE items=${result.restoredItems} files=${result.restoredFiles} added=${result.addedFiles}`)
    return result
  })
  register(IPC.vaultScreenshot, async (root: unknown, relative: unknown) => {
    if (typeof root !== 'string' || typeof relative !== 'string') throw new Error('Invalid screenshot request.')
    return screenshotPreview(root, relative)
  })
  register(IPC.vaultShowBackup, async (folder: unknown) => {
    if (typeof folder !== 'string') throw new Error('Invalid backup folder.')
    const base = path.resolve(backupRoot())
    const destination = path.resolve(folder)
    if (destination === base || !destination.startsWith(`${base}${path.sep}`)) throw new Error('Invalid backup folder.')
    return shell.openPath(destination)
  })
}

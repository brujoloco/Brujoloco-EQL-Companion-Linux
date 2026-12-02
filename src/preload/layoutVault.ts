import { ipcRenderer } from 'electron'
import { IPC } from '../shared/ipc'
import type { ArchivePreview, ExportResult, RestoreResult, ScanResult } from '../shared/layoutVault'

export const layoutVaultBridge = {
  vaultDiscover: (): Promise<{ roots: string[] }> => ipcRenderer.invoke(IPC.vaultDiscover),
  vaultChooseRoot: (): Promise<string | null> => ipcRenderer.invoke(IPC.vaultChooseRoot),
  vaultScan: (root: string): Promise<ScanResult> => ipcRenderer.invoke(IPC.vaultScan, root),
  vaultExport: (root: string, itemIds: string[]): Promise<ExportResult | null> =>
    ipcRenderer.invoke(IPC.vaultExport, root, itemIds),
  vaultOpenArchive: (): Promise<ArchivePreview | null> => ipcRenderer.invoke(IPC.vaultOpenArchive),
  vaultRestore: (archiveId: string, root: string, itemIds: string[]): Promise<RestoreResult | null> =>
    ipcRenderer.invoke(IPC.vaultRestore, archiveId, root, itemIds),
  vaultShowBackup: (folder: string): Promise<string> => ipcRenderer.invoke(IPC.vaultShowBackup, folder)
}

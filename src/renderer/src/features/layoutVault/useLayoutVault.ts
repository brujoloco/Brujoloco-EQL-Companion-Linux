import { type Dispatch, type MutableRefObject, type SetStateAction, useCallback, useEffect, useRef, useState } from 'react'
import type { ArchivePreview, ExportResult, RestoreResult, ScanResult } from '@shared/layoutVault'

const ROOT_KEY = 'eq.layoutVault.root'
const SELECTION_KEY = 'eq.layoutVault.selected'
type Alive = MutableRefObject<boolean>
type TextSetter = Dispatch<SetStateAction<string>>
interface VaultActions {
  alive: Alive
  setBusy: Dispatch<SetStateAction<boolean>>
  setError: TextSetter
  setNotice: TextSetter
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function savedSelection(): string[] | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(SELECTION_KEY) ?? 'null')
    return Array.isArray(value) && value.every((entry) => typeof entry === 'string') ? value : null
  } catch {
    return null
  }
}

function useVaultScan(alive: Alive) {
  const [scan, setScan] = useState<ScanResult | null>(null)
  const [root, setRoot] = useState(() => localStorage.getItem(ROOT_KEY) ?? '')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async (folder: string) => {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await window.eq.vaultScan(folder)
      if (!alive.current) return
      setRoot(result.root)
      localStorage.setItem(ROOT_KEY, result.root)
      setScan(result)
      const valid = new Set(result.items.map((item) => item.id))
      const stored = savedSelection()
      setSelected(new Set((stored ?? result.items.filter((item) => item.defaultSelected && !item.sensitive).map((item) => item.id)).filter((id) => valid.has(id))))
    } catch (cause) {
      if (alive.current) setError(messageOf(cause))
    } finally {
      if (alive.current) setBusy(false)
    }
  }, [alive])

  useEffect(() => {
    async function discover(): Promise<void> {
      try {
        const { roots } = await window.eq.vaultDiscover()
        const remembered = localStorage.getItem(ROOT_KEY)
        const initial = remembered && roots.includes(remembered) ? remembered : roots[0]
        if (initial) await load(initial)
        else if (alive.current) setScan({ root: '', scannedAt: '', items: [], characters: [], skins: [] })
      } catch (cause) {
        if (alive.current) setError(messageOf(cause))
      }
    }
    void discover()
  }, [alive, load])

  useEffect(() => {
    if (scan) localStorage.setItem(SELECTION_KEY, JSON.stringify([...selected]))
  }, [scan, selected])

  async function chooseFolder(): Promise<void> {
    try {
      const folder = await window.eq.vaultChooseRoot()
      if (folder) await load(folder)
    } catch (cause) {
      setError(messageOf(cause))
    }
  }

  return { scan, root, selected, busy, error, notice, setSelected, setBusy, setError, setNotice, load, chooseFolder }
}

function useVaultExport(root: string, selected: Set<string>, actions: VaultActions) {
  const [lastExport, setLastExport] = useState<ExportResult | null>(null)

  async function exportSelected(): Promise<void> {
    if (!root || selected.size === 0) return
    actions.setBusy(true)
    actions.setError('')
    try {
      const result = await window.eq.vaultExport(root, [...selected])
      if (result) {
        setLastExport(result)
        actions.setNotice(`Exported ${result.itemCount} items and ${result.fileCount} files to ${result.path}`)
      }
    } catch (cause) {
      actions.setError(messageOf(cause))
    } finally {
      if (actions.alive.current) actions.setBusy(false)
    }
  }

  return { exportSelected, lastExport }
}

function useVaultArchive(root: string, actions: VaultActions, load: (root: string) => Promise<void>) {
  const [archive, setArchive] = useState<ArchivePreview | null>(null)
  const [importSelected, setImportSelected] = useState<Set<string>>(new Set())
  const [restored, setRestored] = useState<RestoreResult | null>(null)

  async function openArchive(): Promise<void> {
    if (!root) return
    actions.setBusy(true)
    actions.setError('')
    try {
      const result = await window.eq.vaultOpenArchive()
      if (!result) return
      setArchive(result)
      setImportSelected(new Set(result.items.filter((item) => item.defaultSelected && !item.sensitive).map((item) => item.id)))
      setRestored(null)
      actions.setNotice(`Verified ${result.archiveName}: ${result.items.length} items. Nothing has been restored.`)
    } catch (cause) {
      actions.setError(messageOf(cause))
    } finally {
      if (actions.alive.current) actions.setBusy(false)
    }
  }

  async function restoreSelected(): Promise<void> {
    if (!archive || !root || importSelected.size === 0) return
    actions.setBusy(true)
    actions.setError('')
    try {
      const result = await window.eq.vaultRestore(archive.archiveId, root, [...importSelected])
      if (!result) return
      setRestored(result)
      setArchive(null)
      await load(root)
      if (actions.alive.current) actions.setNotice(`Restored ${result.restoredItems} items and ${result.restoredFiles} files.`)
    } catch (cause) {
      actions.setError(messageOf(cause))
    } finally {
      if (actions.alive.current) actions.setBusy(false)
    }
  }

  async function showBackup(folder: string): Promise<void> {
    try {
      const problem = await window.eq.vaultShowBackup(folder)
      if (problem) actions.setError(problem)
    } catch (cause) {
      actions.setError(messageOf(cause))
    }
  }

  return { archive, importSelected, restored, setArchive, setImportSelected, openArchive, restoreSelected, showBackup }
}

export function useLayoutVault() {
  const alive = useRef(true)
  useEffect(() => () => { alive.current = false }, [])
  const scan = useVaultScan(alive)
  const actions = { alive, setBusy: scan.setBusy, setError: scan.setError, setNotice: scan.setNotice }
  const exported = useVaultExport(scan.root, scan.selected, actions)
  const archive = useVaultArchive(scan.root, actions, scan.load)
  return { ...scan, ...archive, exportSelected: exported.exportSelected, lastExport: exported.lastExport }
}

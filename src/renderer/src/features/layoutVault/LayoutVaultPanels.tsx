import { type Dispatch, type JSX, type ReactNode, type SetStateAction, useState } from 'react'
import { FileDownload, FileUpload } from '@mui/icons-material'
import {
  Alert, Box, Button, Checkbox, Chip, CircularProgress, Divider, FormControlLabel,
  List, ListItem, ListItemText, Paper, Stack, Tab, Tabs, TextField, Typography
} from '@mui/material'
import type { ArchivePreview, ExportResult, RestoreResult, VaultItem } from '@shared/layoutVault'

type VaultTab = 'export' | 'import'

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`
}

function fileCount(items: VaultItem[]): number {
  return items.reduce((sum, item) => sum + item.files.length, 0)
}

function fileName(path: string): string {
  return path.split(/[\\/]/).pop() ?? path
}

function selectedItems(items: VaultItem[], selected: Set<string>): VaultItem[] {
  return items.filter((item) => selected.has(item.id))
}

function toggleSelection(id: string, onSelected: Dispatch<SetStateAction<Set<string>>>): void {
  onSelected((current) => {
    const next = new Set(current)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    return next
  })
}

function ItemRow({ item, checked, onToggle, prefix }: { item: VaultItem; checked: boolean; onToggle: () => void; prefix: string }): JSX.Element {
  return (
    <ListItem disablePadding data-testid={`${prefix}-item`} data-item-id={item.id}>
      <FormControlLabel
        sx={{ width: '100%', mx: 0, px: 1, py: 0.5, alignItems: 'flex-start' }}
        control={<Checkbox checked={checked} onChange={onToggle} size="small" sx={{ mt: 0.25 }} />}
        label={<ListItemText
          primary={<Stack direction="row" spacing={1} alignItems="center"><span>{item.label}</span>{!item.defaultSelected && <Chip size="small" variant="outlined" label="optional" />}</Stack>}
          secondary={`${item.scope} | ${item.files.length} files | ${formatBytes(item.size)}`}
        />}
      />
    </ListItem>
  )
}

export function VaultHeader({ root, busy, onChoose, onRescan }: {
  root: string; busy: boolean; onChoose: () => void; onRescan: () => void
}): JSX.Element {
  return (
    <>
      <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
        <Stack direction="row" spacing={1} alignItems="center"><Typography variant="h5">Layout Vault</Typography><Chip size="small" color="primary" variant="outlined" label="beta" /></Stack>
        <Stack direction="row" spacing={1} flexWrap="wrap">
          <Button onClick={onChoose}>Choose folder</Button>
          <Button data-testid="vault-rescan" disabled={!root || busy} onClick={onRescan}>Rescan</Button>
        </Stack>
      </Stack>
      <Typography data-testid="vault-root" variant="body2" color="text.secondary" noWrap title={root} sx={{ minHeight: 24, lineHeight: '24px' }}>{root || 'Choose your EverQuest Legends folder to begin.'}</Typography>
      <Divider />
    </>
  )
}

export function VaultWorkspaceActions({ activeTab, busy, importDisabled, exportDisabled, onTab, onImport, onExport }: {
  activeTab: VaultTab
  busy: boolean
  importDisabled: boolean
  exportDisabled: boolean
  onTab: (tab: VaultTab) => void
  onImport: () => void
  onExport: () => void
}): JSX.Element {
  return (
    <Box sx={{
      display: 'grid',
      gap: 1,
      gridTemplateAreas: { xs: '"tabs tabs" "import export"', sm: '"import tabs export"' },
      gridTemplateColumns: { xs: '1fr 1fr', sm: 'auto minmax(0, 1fr) auto' },
      alignItems: 'center'
    }}>
      <Button
        data-testid="vault-import"
        sx={{ gridArea: 'import' }}
        variant="outlined"
        startIcon={<FileUpload />}
        disabled={importDisabled || busy}
        onClick={onImport}
      >Import ZIP</Button>
      <Tabs
        data-testid="vault-workspaces"
        sx={{ gridArea: 'tabs', minHeight: 42 }}
        value={activeTab}
        onChange={(_event, value: VaultTab) => onTab(value)}
        aria-label="Layout vault workspaces"
        variant="scrollable"
      >
        <Tab value="export" label="Export layout" id="vault-tab-export" aria-controls="vault-panel-export" data-testid="vault-tab-export" />
        <Tab value="import" label="Import layout" id="vault-tab-import" aria-controls="vault-panel-import" data-testid="vault-tab-import" />
      </Tabs>
      <Button
        data-testid="vault-export"
        sx={{ gridArea: 'export' }}
        variant="contained"
        startIcon={<FileDownload />}
        disabled={exportDisabled || busy}
        onClick={onExport}
      >Export selected</Button>
    </Box>
  )
}

export function VaultPanel({ tab, children }: { tab: VaultTab; children: ReactNode }): JSX.Element {
  return (
    <Box
      role="tabpanel"
      id={`vault-panel-${tab}`}
      aria-labelledby={`vault-tab-${tab}`}
      data-testid={`vault-${tab}-panel`}
      sx={{ flexGrow: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 1.5 }}
    >{children}</Box>
  )
}

export function VaultFeedback({ error, notice, restored, onErrorClose, onNoticeClose, onShowBackup }: {
  error: string; notice: string; restored: RestoreResult | null; onErrorClose: () => void; onNoticeClose: () => void; onShowBackup: (folder: string) => void
}): JSX.Element {
  return (
    <>
      {error && <Alert severity="error" onClose={onErrorClose}>{error}</Alert>}
      {notice && <Alert severity="success" onClose={onNoticeClose}>{notice}</Alert>}
      {restored && <Alert severity="info" action={<Button onClick={() => onShowBackup(restored.backupDir)}>Open backup</Button>}>Backup created at {restored.backupDir}</Alert>}
    </>
  )
}

export function ExportSummary({ items, selected, lastExport }: {
  items: VaultItem[]; selected: Set<string>; lastExport: ExportResult | null
}): JSX.Element {
  const chosen = selectedItems(items, selected)
  const suggestedName = `EQL-layout-vault-${new Date().toISOString().slice(0, 10)}.zip`
  return (
    <Box sx={{ borderBottom: 1, borderColor: 'divider', pb: 1.5 }}>
      <Typography variant="h6">Export your layout</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>Pack the selected layouts, settings and optional files into one checksummed ZIP.</Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1.4fr) minmax(0, 1fr)' }, gap: 2 }}>
        <Box>
          <Typography variant="caption" color="text.secondary">{lastExport ? 'LAST EXPORTED ARCHIVE' : 'SUGGESTED ARCHIVE FILE'}</Typography>
          <Typography data-testid="vault-export-file" variant="subtitle2" sx={{ overflowWrap: 'anywhere' }}>{lastExport ? fileName(lastExport.path) : suggestedName}</Typography>
          <Typography data-testid="vault-export-destination" variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
            {lastExport ? lastExport.path : 'You will confirm the filename and destination in the save dialog.'}
          </Typography>
        </Box>
        <Box>
          <Typography variant="caption" color="text.secondary">ARCHIVE CONTENTS</Typography>
          <Typography data-testid="vault-export-contents" variant="subtitle2">{chosen.length} items | {fileCount(chosen)} files | {formatBytes(chosen.reduce((sum, item) => sum + item.size, 0))}</Typography>
          <Typography variant="body2" color="text.secondary">Source: current EverQuest Legends installation</Typography>
        </Box>
      </Box>
    </Box>
  )
}

function ImportEmpty({ disabled, onImport }: { disabled: boolean; onImport: () => void }): JSX.Element {
  return (
    <Paper data-testid="vault-import-empty" variant="outlined" sx={{ p: 3, display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'auto minmax(0, 1fr) auto' }, gap: 2, alignItems: 'center' }}>
      <FileUpload color="action" fontSize="large" />
      <Box>
        <Typography variant="h6">Import a layout vault</Typography>
        <Typography variant="body2" color="text.secondary">No archive selected. Choose an EQL Layout Vault ZIP to verify its checksums and inspect exactly what would be imported.</Typography>
      </Box>
      <Button variant="outlined" startIcon={<FileUpload />} disabled={disabled} onClick={onImport}>Choose ZIP vault</Button>
    </Paper>
  )
}

export function ImportPanel({ archive, selected, root, busy, onSelected, onImport, onCancel, onRestore }: {
  archive: ArchivePreview | null
  selected: Set<string>
  root: string
  busy: boolean
  onSelected: Dispatch<SetStateAction<Set<string>>>
  onImport: () => void
  onCancel: () => void
  onRestore: () => void
}): JSX.Element {
  if (!archive) return <ImportEmpty disabled={busy || !root} onImport={onImport} />
  const chosen = selectedItems(archive.items, selected)
  const sensitive = chosen.filter((item) => item.sensitive).length
  return (
    <Paper variant="outlined" sx={{ flexGrow: 1, minHeight: 0, p: 2, display: 'flex', flexDirection: 'column', gap: 1.5, overflow: 'hidden' }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', sm: 'flex-start' }} gap={1}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="caption" color="text.secondary">IMPORTING ARCHIVE</Typography>
          <Stack direction="row" spacing={1} alignItems="center">
            <Typography data-testid="vault-import-file" variant="h6" noWrap title={archive.archiveName}>{archive.archiveName}</Typography>
            <Chip size="small" color="success" variant="outlined" label="Verified ZIP" />
          </Stack>
          <Typography variant="body2" color="text.secondary">Created {new Date(archive.createdAt).toLocaleString()} | {archive.items.length} items | {fileCount(archive.items)} files</Typography>
        </Box>
        <Stack direction="row" spacing={1} flexWrap="wrap">
          <Button onClick={onImport} disabled={busy}>Open another</Button>
          <Button onClick={onCancel} disabled={busy}>Clear archive</Button>
        </Stack>
      </Stack>
      <Divider />
      <Box>
        <Typography variant="caption" color="text.secondary">RESTORE DESTINATION</Typography>
        <Typography data-testid="vault-import-destination" variant="body2" sx={{ overflowWrap: 'anywhere' }}>{root || 'Choose an EverQuest Legends folder before restoring.'}</Typography>
        <Typography data-testid="vault-import-selection-summary" variant="body2" color="text.secondary">{chosen.length} items selected | {fileCount(chosen)} files | {formatBytes(chosen.reduce((sum, item) => sum + item.size, 0))}</Typography>
      </Box>
      {sensitive > 0 && <Alert data-testid="vault-import-sensitive-warning" severity="warning">{sensitive} item(s) containing personal data or logs are selected for restore.</Alert>}
      <Alert severity="info">Close EverQuest Legends before restoring. Every replaced file is backed up first; nothing changes until you confirm.</Alert>
      <List dense disablePadding sx={{ flexGrow: 1, minHeight: 80, overflow: 'auto', borderTop: 1, borderBottom: 1, borderColor: 'divider' }}>
        {archive.items.map((item) => <ItemRow key={item.id} item={item} checked={selected.has(item.id)} onToggle={() => toggleSelection(item.id, onSelected)} prefix="vault-import" />)}
      </List>
      <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
        <Typography variant="body2" color="text.secondary">Archive verified. Restore remains a separate, confirmed action.</Typography>
        <Button data-testid="vault-restore" variant="contained" color="warning" disabled={selected.size === 0 || busy || !root} onClick={onRestore}>Review and restore</Button>
      </Stack>
    </Paper>
  )
}

export function VaultBrowser({ items, selected, busy, onSelected }: {
  items: VaultItem[]; selected: Set<string>; busy: boolean; onSelected: Dispatch<SetStateAction<Set<string>>>
}): JSX.Element {
  const [search, setSearch] = useState('')
  const visible = items.filter((item) => `${item.label} ${item.path} ${item.scope}`.toLowerCase().includes(search.toLowerCase()))
  const allSelected = items.length > 0 && selected.size === items.length
  const chosen = selectedItems(items, selected)
  const selectedBytes = chosen.reduce((sum, item) => sum + item.size, 0)
  const sensitive = chosen.filter((item) => item.sensitive).length

  return (
    <>
      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
        <Button data-testid="vault-select-all" variant="outlined" disabled={items.length === 0 || busy} onClick={() => onSelected(allSelected ? new Set() : new Set(items.map((item) => item.id)))}>{allSelected ? 'Clear all' : 'Select all'}</Button>
        <TextField size="small" label="Find an item" value={search} onChange={(event) => setSearch(event.target.value)} sx={{ ml: 'auto', minWidth: 220 }} />
      </Stack>
      <Typography data-testid="vault-selection-summary" variant="body2" color="text.secondary">{selected.size} of {items.length} items selected | {formatBytes(selectedBytes)}</Typography>
      {sensitive > 0 && <Alert data-testid="vault-sensitive-warning" severity="warning">{sensitive} optional item(s), including personal data or logs, are selected for export.</Alert>}
      <Paper variant="outlined" sx={{ flexGrow: 1, minHeight: 0, overflow: 'auto' }}>
        {busy && <Stack alignItems="center" p={3}><CircularProgress size={28} /></Stack>}
        {!busy && items.length === 0 && <Typography color="text.secondary" p={2}>No layout files found.</Typography>}
        {!busy && <List dense disablePadding>{visible.map((item) => <ItemRow key={item.id} item={item} checked={selected.has(item.id)} onToggle={() => toggleSelection(item.id, onSelected)} prefix="vault" />)}</List>}
      </Paper>
    </>
  )
}

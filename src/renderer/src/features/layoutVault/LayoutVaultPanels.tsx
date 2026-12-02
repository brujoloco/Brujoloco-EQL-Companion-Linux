import { type Dispatch, type JSX, type SetStateAction, useState } from 'react'
import {
  Alert, Button, Checkbox, Chip, CircularProgress, Divider, FormControlLabel,
  List, ListItem, ListItemText, Paper, Stack, TextField, Typography
} from '@mui/material'
import type { ArchivePreview, RestoreResult, VaultItem } from '@shared/layoutVault'

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`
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

export function VaultHeader({ root, busy, onChoose, onRescan, onImport }: {
  root: string; busy: boolean; onChoose: () => void; onRescan: () => void; onImport: () => void
}): JSX.Element {
  return (
    <>
      <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
        <Stack direction="row" spacing={1} alignItems="center"><Typography variant="h5">Layout Vault</Typography><Chip size="small" color="primary" variant="outlined" label="beta" /></Stack>
        <Stack direction="row" spacing={1} flexWrap="wrap">
          <Button onClick={onChoose}>Choose folder</Button>
          <Button data-testid="vault-rescan" disabled={!root || busy} onClick={onRescan}>Rescan</Button>
          <Button data-testid="vault-import" disabled={!root || busy} onClick={onImport}>Import ZIP</Button>
        </Stack>
      </Stack>
      <Typography data-testid="vault-root" variant="body2" color="text.secondary" noWrap title={root} sx={{ minHeight: 24, lineHeight: '24px' }}>{root || 'Choose your EverQuest Legends folder to begin.'}</Typography>
      <Divider />
    </>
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

export function ImportPanel({ archive, selected, busy, onSelected, onCancel, onRestore }: {
  archive: ArchivePreview; selected: Set<string>; busy: boolean; onSelected: Dispatch<SetStateAction<Set<string>>>; onCancel: () => void; onRestore: () => void
}): JSX.Element {
  function toggle(id: string): void {
    onSelected((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }
  return (
    <Paper variant="outlined" sx={{ p: 1.5 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
        <Typography variant="subtitle1">Import {archive.archiveName}</Typography>
        <Stack direction="row" spacing={1}><Button onClick={onCancel}>Cancel</Button><Button data-testid="vault-restore" variant="contained" disabled={selected.size === 0 || busy} onClick={onRestore}>Restore selected</Button></Stack>
      </Stack>
      <Typography variant="body2" color="text.secondary">Close EverQuest Legends before restoring. Replaced files are backed up first.</Typography>
      <List dense sx={{ maxHeight: 170, overflow: 'auto' }}>{archive.items.map((item) => <ItemRow key={item.id} item={item} checked={selected.has(item.id)} onToggle={() => toggle(item.id)} prefix="vault-import" />)}</List>
    </Paper>
  )
}

export function VaultBrowser({ items, selected, busy, onSelected, onExport }: {
  items: VaultItem[]; selected: Set<string>; busy: boolean; onSelected: Dispatch<SetStateAction<Set<string>>>; onExport: () => void
}): JSX.Element {
  const [search, setSearch] = useState('')
  const visible = items.filter((item) => `${item.label} ${item.path} ${item.scope}`.toLowerCase().includes(search.toLowerCase()))
  const allSelected = items.length > 0 && selected.size === items.length
  const selectedBytes = items.filter((item) => selected.has(item.id)).reduce((sum, item) => sum + item.size, 0)
  const sensitive = items.filter((item) => selected.has(item.id) && item.sensitive).length

  function toggle(id: string): void {
    onSelected((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <>
      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
        <Button data-testid="vault-select-all" variant="outlined" disabled={items.length === 0 || busy} onClick={() => onSelected(allSelected ? new Set() : new Set(items.map((item) => item.id)))}>{allSelected ? 'Clear all' : 'Select all'}</Button>
        <Button data-testid="vault-export" variant="contained" disabled={selected.size === 0 || busy} onClick={onExport}>Export selected</Button>
        <TextField size="small" label="Find an item" value={search} onChange={(event) => setSearch(event.target.value)} sx={{ ml: 'auto', minWidth: 220 }} />
      </Stack>
      <Typography data-testid="vault-selection-summary" variant="body2" color="text.secondary">{selected.size} of {items.length} items selected | {formatBytes(selectedBytes)}</Typography>
      {sensitive > 0 && <Alert data-testid="vault-sensitive-warning" severity="warning">{sensitive} optional item(s), including personal data or logs, are selected for export.</Alert>}
      <Paper variant="outlined" sx={{ flexGrow: 1, minHeight: 0, overflow: 'auto' }}>
        {busy && <Stack alignItems="center" p={3}><CircularProgress size={28} /></Stack>}
        {!busy && items.length === 0 && <Typography color="text.secondary" p={2}>No layout files found.</Typography>}
        {!busy && <List dense disablePadding>{visible.map((item) => <ItemRow key={item.id} item={item} checked={selected.has(item.id)} onToggle={() => toggle(item.id)} prefix="vault" />)}</List>}
      </Paper>
    </>
  )
}

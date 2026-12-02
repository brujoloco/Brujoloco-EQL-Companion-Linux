import { type Dispatch, type JSX, type SetStateAction, useState } from 'react'
import {
  Box, Button, Checkbox, Chip, FormControlLabel, List, ListItem, ListItemText,
  Paper, Stack, Tab, Tabs, Typography
} from '@mui/material'
import type { VaultItem } from '@shared/layoutVault'
import { formatVaultBytes } from './vaultFormat'
import { VaultScreenshotGrid } from './VaultScreenshotGrid'

type VaultGroup = 'basic' | 'optional' | 'screenshots'

function isOptional(item: VaultItem): boolean {
  return !item.defaultSelected || item.sensitive
}

function groupItems(group: VaultGroup, basic: VaultItem[], optional: VaultItem[], screenshots: VaultItem[]): VaultItem[] {
  if (group === 'basic') return basic
  if (group === 'optional') return optional
  return screenshots
}

function groupName(group: VaultGroup): string {
  return group === 'screenshots' ? 'screenshots' : group
}

function emptyMessage(group: VaultGroup, query: string): string {
  if (query) return 'No files match this search in the selected group.'
  if (group === 'screenshots') return 'No screenshots found.'
  return `No ${group} files found.`
}

function toggleSelection(id: string, onSelected: Dispatch<SetStateAction<Set<string>>>): void {
  onSelected((current) => {
    const next = new Set(current)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    return next
  })
}

function ItemRow({ item, checked, onToggle, prefix }: {
  item: VaultItem; checked: boolean; onToggle: () => void; prefix: string
}): JSX.Element {
  return (
    <ListItem disablePadding data-testid={`${prefix}-item`} data-item-id={item.id}>
      <FormControlLabel
        sx={{ width: '100%', mx: 0, px: 1, py: 0.75, alignItems: 'flex-start', '& .MuiFormControlLabel-label': { flex: 1, minWidth: 0 } }}
        control={<Checkbox checked={checked} onChange={onToggle} size="small" sx={{ mt: 0.25 }} />}
        label={<Box sx={{
          width: '100%', minWidth: 0, display: 'grid', gap: 1.5, alignItems: 'center',
          gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 3fr) minmax(0, 2fr)' }
        }}>
          <ListItemText
            sx={{ minWidth: 0 }}
            primary={<Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap"><span>{item.label}</span>{isOptional(item) && <Chip size="small" variant="outlined" label="optional" />}</Stack>}
            secondary={`${item.scope} | ${item.files.length} files | ${formatVaultBytes(item.size)}`}
          />
          <Typography
            data-testid={`${prefix}-description`}
            data-item-id={item.id}
            variant="body2"
            color="text.secondary"
            sx={{ minWidth: 0, width: '100%', p: 1, bgcolor: 'action.hover', borderRadius: 1, fontSize: '0.8rem', lineHeight: 1.4 }}
          >{item.description}</Typography>
        </Box>}
      />
    </ListItem>
  )
}

export function VaultItemGroups({ items, selected, busy, onSelected, prefix, search = '', screenshotRoot = '' }: {
  items: VaultItem[]
  selected: Set<string>
  busy: boolean
  onSelected: Dispatch<SetStateAction<Set<string>>>
  prefix: string
  search?: string
  screenshotRoot?: string
}): JSX.Element {
  const [group, setGroup] = useState<VaultGroup>('basic')
  const screenshots = items.filter((item) => item.kind === 'screenshot')
  const basic = items.filter((item) => item.kind !== 'screenshot' && !isOptional(item))
  const optional = items.filter((item) => item.kind !== 'screenshot' && isOptional(item))
  const visibleItems = groupItems(group, basic, optional, screenshots)
  const query = search.trim().toLowerCase()
  const visible = visibleItems.filter((item) => `${item.label} ${item.path} ${item.scope} ${item.description}`.toLowerCase().includes(query))
  const selectedInGroup = visibleItems.filter((item) => selected.has(item.id)).length
  const allSelected = visibleItems.length > 0 && selectedInGroup === visibleItems.length

  function toggleGroup(): void {
    onSelected((current) => {
      const next = new Set(current)
      for (const item of visibleItems) {
        if (allSelected) next.delete(item.id)
        else next.add(item.id)
      }
      return next
    })
  }

  return (
    <Box sx={{ flexGrow: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Tabs
        data-testid={`${prefix}-groups`}
        value={group}
        onChange={(_event, value: VaultGroup) => setGroup(value)}
        aria-label={`${prefix} file groups`}
        variant="scrollable"
        sx={{ minHeight: 40, borderBottom: 1, borderColor: 'divider' }}
      >
        <Tab value="basic" label={`Basic files (${basic.length})`} id={`${prefix}-group-basic`} aria-controls={`${prefix}-panel-basic`} data-testid={`${prefix}-group-basic`} />
        <Tab value="optional" label={`Optional files (${optional.length})`} id={`${prefix}-group-optional`} aria-controls={`${prefix}-panel-optional`} data-testid={`${prefix}-group-optional`} />
        <Tab value="screenshots" label={`Screenshots (${screenshots.length})`} id={`${prefix}-group-screenshots`} aria-controls={`${prefix}-panel-screenshots`} data-testid={`${prefix}-group-screenshots`} />
      </Tabs>
      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
        <Button data-testid={`${prefix}-select-group`} size="small" variant="outlined" disabled={visibleItems.length === 0 || busy} onClick={toggleGroup}>
          {allSelected ? `Clear ${groupName(group)}` : `Select all ${groupName(group)}`}
        </Button>
        <Typography data-testid={`${prefix}-group-summary`} variant="body2" color="text.secondary">
          {visible.length} of {visibleItems.length} shown | {selectedInGroup} selected
        </Typography>
      </Stack>
      <Box role="tabpanel" id={`${prefix}-panel-${group}`} aria-labelledby={`${prefix}-group-${group}`} sx={{ flexGrow: 1, minHeight: 0, display: 'flex' }}>
        <Paper variant="outlined" sx={{ flexGrow: 1, minHeight: 0, overflow: 'auto', width: '100%' }}>
          {visible.length === 0 && <Typography color="text.secondary" p={2}>{emptyMessage(group, query)}</Typography>}
          {group === 'screenshots' && screenshotRoot ? <VaultScreenshotGrid
            items={visible}
            root={screenshotRoot}
            selected={selected}
            busy={busy}
            onToggle={(id) => toggleSelection(id, onSelected)}
            prefix={prefix}
          /> : <List dense disablePadding>{visible.map((item) => <ItemRow key={item.id} item={item} checked={selected.has(item.id)} onToggle={() => toggleSelection(item.id, onSelected)} prefix={prefix} />)}</List>}
        </Paper>
      </Box>
    </Box>
  )
}

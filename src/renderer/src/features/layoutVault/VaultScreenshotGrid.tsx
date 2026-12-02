import { type JSX, useEffect, useState } from 'react'
import {
  Box, Checkbox, CircularProgress, FormControlLabel, Paper, Stack, Typography
} from '@mui/material'
import type { ScreenshotPreview, VaultItem } from '@shared/layoutVault'
import { formatVaultBytes } from './vaultFormat'

function ScreenshotCard({ item, root, checked, busy, onToggle, prefix }: {
  item: VaultItem
  root: string
  checked: boolean
  busy: boolean
  onToggle: () => void
  prefix: string
}): JSX.Element {
  const [preview, setPreview] = useState<ScreenshotPreview | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    setPreview(null)
    setError('')
    void window.eq.vaultScreenshot(root, item.path).then((result) => {
      if (alive) setPreview(result)
    }).catch((cause: unknown) => {
      if (alive) setError(cause instanceof Error ? cause.message : String(cause))
    })
    return () => { alive = false }
  }, [item.path, root])

  return (
    <Paper data-testid={`${prefix}-screenshot`} data-item-id={item.id} variant="outlined" sx={{ overflow: 'hidden' }}>
      <Box sx={{
        height: 170, display: 'grid', placeItems: 'center', bgcolor: 'action.hover',
        borderBottom: 1, borderColor: 'divider', overflow: 'hidden'
      }}>
        {preview && <Box
          component="img"
          data-testid={`${prefix}-screenshot-preview`}
          src={preview.dataUrl}
          alt={`Screenshot preview: ${item.label}`}
          sx={{ width: '100%', height: '100%', objectFit: 'contain' }}
        />}
        {!preview && !error && <CircularProgress size={26} aria-label={`Loading ${item.label}`} />}
        {error && <Typography variant="body2" color="text.secondary" title={error} sx={{ p: 2 }}>Preview unavailable</Typography>}
      </Box>
      <Stack spacing={0.25} sx={{ p: 1 }}>
        <FormControlLabel
          sx={{ mx: 0, '& .MuiFormControlLabel-label': { minWidth: 0 } }}
          control={<Checkbox data-testid={`${prefix}-screenshot-checkbox`} data-item-id={item.id} checked={checked} disabled={busy} onChange={onToggle} size="small" />}
          label={<Typography variant="body2" noWrap title={item.label}>{item.label}</Typography>}
        />
        <Typography variant="caption" color="text.secondary" sx={{ pl: 4 }}>
          {preview ? `${preview.width} × ${preview.height} | ` : ''}{formatVaultBytes(item.size)}
        </Typography>
      </Stack>
    </Paper>
  )
}

export function VaultScreenshotGrid({ items, root, selected, busy, onToggle, prefix }: {
  items: VaultItem[]
  root: string
  selected: Set<string>
  busy: boolean
  onToggle: (id: string) => void
  prefix: string
}): JSX.Element {
  return (
    <Box sx={{
      display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', xl: 'repeat(3, minmax(0, 1fr))' },
      gap: 1.5, p: 1.5, alignContent: 'start'
    }}>
      {items.map((item) => <ScreenshotCard
        key={item.id}
        item={item}
        root={root}
        checked={selected.has(item.id)}
        busy={busy}
        onToggle={() => onToggle(item.id)}
        prefix={prefix}
      />)}
    </Box>
  )
}

import type { JSX } from 'react'
import { Box, Button, DialogTitle, IconButton, Stack, Typography } from '@mui/material'
import CloseIcon from '@mui/icons-material/Close'
import RefreshIcon from '@mui/icons-material/Refresh'

export function SoundPacksDialogTitle({
  count,
  loading,
  showDisclosure,
  onRefresh,
  onClose
}: {
  count: number
  loading: boolean
  showDisclosure: boolean
  onRefresh: () => void
  onClose: () => void
}): JSX.Element {
  return (
    <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      <Box sx={{ flexGrow: 1 }}>Sound packs</Box>
      {!showDisclosure && (
        <>
          <Typography variant="caption" color="text.secondary">
            {count} packs
          </Typography>
          <IconButton size="small" onClick={onRefresh} disabled={loading} title="Refresh">
            <RefreshIcon fontSize="small" />
          </IconButton>
        </>
      )}
      <IconButton size="small" onClick={onClose} title="Close">
        <CloseIcon fontSize="small" />
      </IconButton>
    </DialogTitle>
  )
}

export function OnlinePackDisclosure({ onBrowse }: { onBrowse: () => void }): JSX.Element {
  return (
    <Stack spacing={1.5} sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 1 }} data-testid="pack-online-disclosure">
      <Typography variant="body2">
        Online packs are not loaded yet, and nothing has connected anywhere.
      </Typography>
      <Typography variant="body2" color="text.secondary">
        Browsing loads a list of several hundred fan-made sound packs from
        peonping.github.io - the openpeon.com community registry, a third-party
        site this app does not own or control. Installing one downloads its
        files from GitHub. Nothing about you is sent; the connection is a
        plain download. The packs are game-audio clips made by community
        members, typically CC-BY-NC - personal use.
      </Typography>
      <Button
        variant="contained"
        size="small"
        sx={{ alignSelf: 'flex-start' }}
        data-testid="pack-browse-online"
        onClick={onBrowse}
      >
        Browse online packs
      </Button>
    </Stack>
  )
}

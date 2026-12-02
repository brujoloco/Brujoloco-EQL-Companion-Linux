import { type JSX } from 'react'
import { Box } from '@mui/material'
import { ImportPanel, VaultBrowser, VaultFeedback, VaultHeader } from './LayoutVaultPanels'
import { useLayoutVault } from './useLayoutVault'

export default function LayoutVaultView(): JSX.Element {
  const vault = useLayoutVault()
  return (
    <Box data-testid="layout-vault" sx={{ height: '100%', display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <VaultHeader
        root={vault.root}
        busy={vault.busy}
        onChoose={() => void vault.chooseFolder()}
        onRescan={() => void vault.load(vault.root)}
        onImport={() => void vault.openArchive()}
      />
      <VaultFeedback
        error={vault.error}
        notice={vault.notice}
        restored={vault.restored}
        onErrorClose={() => vault.setError('')}
        onNoticeClose={() => vault.setNotice('')}
        onShowBackup={(folder) => void vault.showBackup(folder)}
      />
      {vault.archive && (
        <ImportPanel
          archive={vault.archive}
          selected={vault.importSelected}
          busy={vault.busy}
          onSelected={vault.setImportSelected}
          onCancel={() => vault.setArchive(null)}
          onRestore={() => void vault.restoreSelected()}
        />
      )}
      <VaultBrowser
        items={vault.scan?.items ?? []}
        selected={vault.selected}
        busy={vault.busy}
        onSelected={vault.setSelected}
        onExport={() => void vault.exportSelected()}
      />
    </Box>
  )
}

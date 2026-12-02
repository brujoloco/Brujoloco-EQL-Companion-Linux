import { type JSX, useState } from 'react'
import { Box } from '@mui/material'
import {
  ExportSummary, ImportPanel, VaultBrowser, VaultFeedback, VaultHeader, VaultPanel, VaultWorkspaceActions
} from './LayoutVaultPanels'
import { useLayoutVault } from './useLayoutVault'

type VaultTab = 'export' | 'import'

export default function LayoutVaultView(): JSX.Element {
  const vault = useLayoutVault()
  const [activeTab, setActiveTab] = useState<VaultTab>('export')

  async function openImport(): Promise<void> {
    setActiveTab('import')
    await vault.openArchive()
  }

  return (
    <Box data-testid="layout-vault" sx={{ height: '100%', display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <VaultHeader
        root={vault.root}
        busy={vault.busy}
        onChoose={() => void vault.chooseFolder()}
        onRescan={() => void vault.load(vault.root)}
      />
      <VaultWorkspaceActions
        activeTab={activeTab}
        busy={vault.busy}
        importDisabled={!vault.root}
        exportDisabled={!vault.root || vault.selected.size === 0}
        onTab={setActiveTab}
        onImport={() => void openImport()}
        onExport={() => void vault.exportSelected()}
      />
      <VaultFeedback
        error={vault.error}
        notice={vault.notice}
        restored={vault.restored}
        onErrorClose={() => vault.setError('')}
        onNoticeClose={() => vault.setNotice('')}
        onShowBackup={(folder) => void vault.showBackup(folder)}
      />
      {activeTab === 'export' ? (
        <VaultPanel tab="export">
          <ExportSummary
            items={vault.scan?.items ?? []}
            selected={vault.selected}
            lastExport={vault.lastExport}
          />
          <VaultBrowser
            items={vault.scan?.items ?? []}
            selected={vault.selected}
            busy={vault.busy}
            onSelected={vault.setSelected}
            root={vault.root}
          />
        </VaultPanel>
      ) : (
        <VaultPanel tab="import">
          <ImportPanel
            archive={vault.archive}
            selected={vault.importSelected}
            root={vault.root}
            busy={vault.busy}
            onSelected={vault.setImportSelected}
            onImport={() => void openImport()}
            onCancel={() => vault.setArchive(null)}
            onRestore={() => void vault.restoreSelected()}
          />
        </VaultPanel>
      )}
    </Box>
  )
}

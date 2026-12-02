import { mkdirSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { exportVault, previewArchive } from '../../src/main/layoutVault/archive'
import { scanGame } from '../../src/main/layoutVault/scan'
import { check, countOf, dumpArtifacts, failures, reportRun } from './appHarness.mjs'
import { launchOnFixture, stageFixture } from './logFixture.mjs'
import { mainWindow } from './appWindow.mjs'

async function summary(page: import('playwright-core').Page): Promise<string> {
  return page.locator('[data-testid="vault-selection-summary"]').innerText()
}

async function main(): Promise<void> {
  const log = stageFixture('e2e-maps.log')
  mkdirSync(join(log.installDir, 'uifiles', 'default'), { recursive: true })
  writeFileSync(join(log.installDir, 'eqclient.ini'), '[VideoMode]\nWidth=1280\n')
  writeFileSync(join(log.installDir, 'AutoChannels.txt'), 'private-channel\n')
  mkdirSync(join(log.installDir, 'Screenshots'), { recursive: true })
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64')
  writeFileSync(join(log.installDir, 'Screenshots', 'EQ000000.png'), png)
  writeFileSync(join(log.installDir, 'Screenshots', 'EQ000001.png'), png)
  const stagedScan = await scanGame(log.installDir)
  const archiveName = 'rivervale-layout-vault.zip'
  const archivePath = join(log.installDir, archiveName)
  await exportVault(log.installDir, new Set(stagedScan.items.map((item) => item.id)), archivePath)
  const launch = await launchOnFixture(log, {
    env: { EQL_GAME_ROOT: log.installDir },
    waitForEngine: false
  })
  let errorPage: import('playwright-core').Page | null = null
  try {
    const page = await mainWindow(launch.app)
    errorPage = page
    await page.click('[data-testid="nav-layoutVault"]')
    await page.waitForSelector('[data-testid="vault-item"]', { timeout: 30_000 })
    const items = stagedScan.items.length
    const basicItems = stagedScan.items.filter((item) => item.defaultSelected && !item.sensitive).length
    const optionalItems = stagedScan.items.filter((item) => item.kind !== 'screenshot' && (!item.defaultSelected || item.sensitive)).length
    const screenshotItems = stagedScan.items.filter((item) => item.kind === 'screenshot').length
    check('Layout Vault opens inside Companion and scans the staged install', items >= 3, `${items} items`)
    check('Basic files is the initial file group', await page.locator('[data-testid="vault-group-basic"]').getAttribute('aria-selected') === 'true')
    check('the basic group only lists safe default items', await countOf(page, '[data-testid="vault-item"]') === basicItems)
    check('every basic item has a description', await countOf(page, '[data-testid="vault-description"]') === basicItems)
    check('descriptions explain the file in plain language', (await page.locator('[data-testid="vault-description"][data-item-id="eqclient.ini"]').innerText()).includes('Graphics, sound, chat colours'))
    check('Export is the initial nested workspace', await page.locator('[data-testid="vault-tab-export"]').getAttribute('aria-selected') === 'true')
    check('the export workspace explains its suggested archive filename', (await page.locator('[data-testid="vault-export-file"]').innerText()).endsWith('.zip'))
    const importBox = await page.locator('[data-testid="vault-import"]').boundingBox()
    const exportBox = await page.locator('[data-testid="vault-export"]').boundingBox()
    check('Import stays on the left and Export on the right', importBox !== null && exportBox !== null && importBox.x < exportBox.x)
    check('optional logs stay unselected after the initial scan', !(await summary(page)).startsWith(`${items} of ${items}`), await summary(page))
    check('the initial selection shows no sensitive-data warning', await countOf(page, '[data-testid="vault-sensitive-warning"]') === 0)
    await page.click('[data-testid="vault-group-optional"]')
    check('the optional group contains every optional and sensitive item', await countOf(page, '[data-testid="vault-item"]') === optionalItems)
    check('every optional item has a description', await countOf(page, '[data-testid="vault-description"]') === optionalItems)
    const firstDescription = await page.locator('[data-testid="vault-description"]').first().boundingBox()
    const secondDescription = await page.locator('[data-testid="vault-description"]').nth(1).boundingBox()
    check('description panels share a consistent right-hand column', firstDescription !== null && secondDescription !== null && Math.round(firstDescription.x) === Math.round(secondDescription.x) && Math.round(firstDescription.width) === Math.round(secondDescription.width))
    check('sensitive channel data is opt-in even when the catalog marks it exportable', !(await page.locator('[data-item-id="AutoChannels.txt"] input').isChecked()))
    check('optional descriptions explain privacy implications', (await page.locator('[data-testid="vault-description"][data-item-id="AutoChannels.txt"]').innerText()).includes('Channel names may be private'))
    await page.click('[data-testid="vault-select-group"]')
    check('Select all optional preserves the basic selection without selecting screenshots', (await summary(page)).startsWith(`${items - screenshotItems} of ${items}`), await summary(page))
    check('selecting the optional group displays the privacy warning', await countOf(page, '[data-testid="vault-sensitive-warning"]') === 1)
    await page.click('[data-testid="vault-select-group"]')
    check('Clear optional leaves every basic item selected', (await summary(page)).startsWith(`${basicItems} of ${items}`), await summary(page))
    const rootBox = await page.locator('[data-testid="vault-root"]').boundingBox()
    check('the game folder path has a full readable row', rootBox !== null && rootBox.height >= 20, `${String(rootBox?.height)} px`)

    await page.click('[data-testid="vault-group-screenshots"]')
    await page.waitForSelector('[data-testid="vault-screenshot-preview"]')
    await page.waitForFunction(() => {
      const images = [...document.querySelectorAll('[data-testid="vault-screenshot-preview"]')]
      return images.length === 2 && images.every((image) => image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0)
    })
    check('Screenshots sits beside Optional files and lists every current image', await countOf(page, '[data-testid="vault-screenshot"]') === screenshotItems)
    check('current screenshots render as decoded thumbnails', await countOf(page, '[data-testid="vault-screenshot-preview"]') === screenshotItems)
    check('screenshots are unselected by default', !(await page.locator('[data-testid="vault-screenshot"][data-item-id="Screenshots/EQ000000.png"] input').isChecked()))
    check('non-screenshot paths cannot be read through the preview IPC', await page.evaluate(async (root) => {
      try {
        await window.eq.vaultScreenshot(root, 'eqclient.ini')
        return false
      } catch {
        return true
      }
    }, log.installDir))
    await page.click('[data-testid="vault-select-group"]')
    check('Select all screenshots preserves basic files without selecting optional files', (await summary(page)).startsWith(`${items - optionalItems} of ${items}`), await summary(page))
    check('selecting screenshots displays the privacy warning', await countOf(page, '[data-testid="vault-sensitive-warning"]') === 1)
    await page.click('[data-testid="vault-select-group"]')
    check('Clear screenshots preserves the basic selection', (await summary(page)).startsWith(`${basicItems} of ${items}`), await summary(page))

    await page.click('[data-testid="vault-tab-import"]')
    await page.waitForSelector('[data-testid="vault-import-empty"]')
    check('Import has a distinct empty workspace before a file is chosen', (await page.locator('[data-testid="vault-import-empty"]').innerText()).includes('No archive selected'))
    await launch.app.evaluate(({ dialog }, filePath) => {
      Object.defineProperty(dialog, 'showOpenDialog', {
        configurable: true,
        value: structuredClone.bind(null, { canceled: false, filePaths: [filePath] })
      })
    }, archivePath)
    await page.click('[data-testid="vault-import"]')
    await page.waitForSelector('[data-testid="vault-import-file"]')
    check('the import workspace names the loaded archive', await page.locator('[data-testid="vault-import-file"]').innerText() === archiveName)
    check('the import workspace shows the selected restore destination', (await page.locator('[data-testid="vault-import-destination"]').innerText()).includes(log.installDir))
    check('the import workspace lists archived basic items in their group', await countOf(page, '[data-testid="vault-import-item"]') === basicItems)
    check('import rows include descriptions', await countOf(page, '[data-testid="vault-import-description"]') === basicItems)
    await page.click('[data-testid="vault-import-group-optional"]')
    check('the import workspace lists archived optional items in their group', await countOf(page, '[data-testid="vault-import-item"]') === optionalItems)
    check('sensitive archive data stays unselected by default', !(await page.locator('[data-testid="vault-import-item"][data-item-id="AutoChannels.txt"] input').isChecked()))
    check('the import selection summary explains what would be restored', (await page.locator('[data-testid="vault-import-selection-summary"]').innerText()).startsWith(`${basicItems} items selected`))
    await page.click('[data-testid="vault-import-select-group"]')
    check('the optional import group can be selected without losing basic items or selecting screenshots', (await page.locator('[data-testid="vault-import-selection-summary"]').innerText()).startsWith(`${items - screenshotItems} items selected`))
    await page.click('[data-testid="vault-import-select-group"]')
    check('clearing optional imports preserves basic selections', (await page.locator('[data-testid="vault-import-selection-summary"]').innerText()).startsWith(`${basicItems} items selected`))
    await page.click('[data-testid="vault-import-group-screenshots"]')
    check('the import workspace lists archived screenshots separately', await countOf(page, '[data-testid="vault-import-item"]') === screenshotItems)
    check('archived screenshots stay unselected by default', !(await page.locator('[data-testid="vault-import-item"][data-item-id="Screenshots/EQ000000.png"] input').isChecked()))

    await page.click('[data-testid="vault-tab-export"]')
    await page.click('[data-testid="vault-select-all"]')
    check('Select all selects every scanned item', (await summary(page)).startsWith(`${items} of ${items}`), await summary(page))
    check('Select all becomes Clear all', (await page.locator('[data-testid="vault-select-all"]').innerText()).toLowerCase() === 'clear all')
    await page.click('[data-testid="vault-group-optional"]')
    const logChecked = await page.locator('[data-testid="vault-item"][data-item-id^="Logs/"] input').first().isChecked()
    check('the explicit global selection includes the optional game log', logChecked)
    check('an explicit sensitive selection displays its warning', await countOf(page, '[data-testid="vault-sensitive-warning"]') === 1)

    await page.click('[data-testid="vault-select-all"]')
    check('Clear all produces an empty selection', (await summary(page)).startsWith(`0 of ${items}`), await summary(page))
    check('Export selected is disabled with an empty selection', await page.locator('[data-testid="vault-export"]').isDisabled())

    await page.click('[data-testid="vault-select-all"]')
    await page.click('[data-testid="vault-tab-import"]')
    check('the loaded archive survives an export workspace visit', await page.locator('[data-testid="vault-import-file"]').innerText() === archiveName)
    const exportPath = join(log.installDir, 'Rivervale-custom.zip')
    await launch.app.evaluate(({ dialog }, filePath) => {
      Object.defineProperty(dialog, 'showSaveDialog', {
        configurable: true,
        value: structuredClone.bind(null, { canceled: false, filePath })
      })
    }, exportPath)
    await page.click('[data-testid="vault-export"]')
    await page.click('[data-testid="vault-tab-export"]')
    await page.waitForFunction(() => document.querySelector('[data-testid="vault-export-file"]')?.textContent === 'Rivervale-custom.zip')
    check('the export workspace names the last exported archive', await page.locator('[data-testid="vault-export-file"]').innerText() === 'Rivervale-custom.zip')
    check('the export workspace shows the confirmed destination', await page.locator('[data-testid="vault-export-destination"]').innerText() === exportPath)
    const exportedPreview = await previewArchive(exportPath)
    check('the global action creates a real checksummed ZIP in the staged install', exportedPreview.items.length === items && statSync(exportPath).size > 0)

    await page.click('[data-testid="nav-maps"]')
    await page.waitForSelector('[data-testid="layout-vault"]', { state: 'detached' })
    await page.click('[data-testid="nav-layoutVault"]')
    await page.waitForSelector('[data-testid="vault-item"]')
    check('selection survives leaving and reopening the tab', (await summary(page)).startsWith(`${items} of ${items}`), await summary(page))
    check('the scan survives a tab switch without showing an empty state', await countOf(page, '[data-testid="vault-item"]') === basicItems)

    if (failures.length > 0) await dumpArtifacts(page, 'layout-vault')
  } catch (error) {
    if (errorPage) await dumpArtifacts(errorPage, 'layout-vault-error')
    throw error
  } finally {
    await launch.close()
    await log.dispose()
  }
  reportRun()
}

main().catch((error: unknown) => {
  console.error('e2e: layout-vault harness error', error)
  process.exitCode = 1
})

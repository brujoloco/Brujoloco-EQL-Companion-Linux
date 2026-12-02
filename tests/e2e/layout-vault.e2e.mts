import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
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
  const launch = await launchOnFixture(log, {
    env: { EQL_GAME_ROOT: log.installDir },
    waitForEngine: false
  })
  try {
    const page = await mainWindow(launch.app)
    await page.click('[data-testid="nav-layoutVault"]')
    await page.waitForSelector('[data-testid="vault-item"]', { timeout: 30_000 })
    const items = await countOf(page, '[data-testid="vault-item"]')
    check('Layout Vault opens inside Companion and scans the staged install', items >= 3, `${items} items`)
    check('optional logs stay unselected after the initial scan', !(await summary(page)).startsWith(`${items} of ${items}`), await summary(page))
    check('sensitive channel data is opt-in even when the catalog marks it exportable', !(await page.locator('[data-item-id="AutoChannels.txt"] input').isChecked()))
    check('the initial selection shows no sensitive-data warning', await countOf(page, '[data-testid="vault-sensitive-warning"]') === 0)
    const rootBox = await page.locator('[data-testid="vault-root"]').boundingBox()
    check('the game folder path has a full readable row', rootBox !== null && rootBox.height >= 20, `${String(rootBox?.height)} px`)

    await page.click('[data-testid="vault-select-all"]')
    check('Select all selects every scanned item', (await summary(page)).startsWith(`${items} of ${items}`), await summary(page))
    check('Select all becomes Clear all', (await page.locator('[data-testid="vault-select-all"]').innerText()).toLowerCase() === 'clear all')
    const logChecked = await page.locator('[data-testid="vault-item"][data-item-id^="Logs/"] input').first().isChecked()
    check('the explicit global selection includes the optional game log', logChecked)
    check('an explicit sensitive selection displays its warning', await countOf(page, '[data-testid="vault-sensitive-warning"]') === 1)

    await page.click('[data-testid="vault-select-all"]')
    check('Clear all produces an empty selection', (await summary(page)).startsWith(`0 of ${items}`), await summary(page))
    check('Export selected is disabled with an empty selection', await page.locator('[data-testid="vault-export"]').isDisabled())

    await page.click('[data-testid="vault-select-all"]')
    await page.click('[data-testid="nav-maps"]')
    await page.waitForSelector('[data-testid="layout-vault"]', { state: 'detached' })
    await page.click('[data-testid="nav-layoutVault"]')
    await page.waitForSelector('[data-testid="vault-item"]')
    check('selection survives leaving and reopening the tab', (await summary(page)).startsWith(`${items} of ${items}`), await summary(page))
    check('the scan survives a tab switch without showing an empty state', await countOf(page, '[data-testid="vault-item"]') === items)

    if (failures.length > 0) await dumpArtifacts(page, 'layout-vault')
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

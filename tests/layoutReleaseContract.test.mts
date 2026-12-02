import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { RELEASE_NOTES } from '../src/shared/releaseNotes.ts'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path: string): string => readFileSync(join(ROOT, path), 'utf8')

test('the release uses the stable package, desktop identity, and update feed', () => {
  const pkg = JSON.parse(read('package.json')) as { name: string; version: string }
  assert.equal(pkg.name, 'eql-companion-brujoloco')
  assert.equal(pkg.version, '0.2.38')
  assert.equal(RELEASE_NOTES[0].version, pkg.version)
  const builder = read('electron-builder.yml')
  assert.match(builder, /appId: com\.brujoloco\.eql$/m)
  assert.match(builder, /productName: Brujoloco EQL Companion$/m)
  assert.match(builder, /publish:\s*\n\s*provider: github\s*\n\s*owner: brujoloco\s*\n\s*repo: Brujoloco-EQL-Companion-Linux/)
})

test('packaged and development profiles use stable Companion state', () => {
  const channel = read('src/main/channel.ts')
  assert.match(channel, /PROD_DIR_NAME = 'everquest-companion'/)
  assert.match(channel, /DEV_DIR_NAME = 'everquest-companion-dev'/)
  assert.doesNotMatch(channel, /everquest-companion-layout-beta/)
})

test('the visible title and Layout Vault have graduated from beta', () => {
  assert.match(read('src/renderer/src/components/TitleBar.tsx'), /Brujoloco EQL Companion/)
  assert.match(read('src/renderer/index.html'), /<title>Brujoloco EQL Companion<\/title>/)
  assert.doesNotMatch(read('src/renderer/src/features/layoutVault/LayoutVaultPanels.tsx'), /label="beta"/)
  assert.match(read('src/renderer/src/components/NavDrawer.tsx'), /\{ view: 'layoutVault', icon: <LayoutVaultMark \/> \}/)
})

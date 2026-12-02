import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path: string): string => readFileSync(join(ROOT, path), 'utf8')

test('the beta has a separate package and desktop identity', () => {
  const pkg = JSON.parse(read('package.json')) as { name: string; version: string }
  assert.equal(pkg.name, 'eql-companion-layout-beta')
  assert.equal(pkg.version, '0.2.37-beta.1')
  const builder = read('electron-builder.yml')
  assert.match(builder, /appId: com\.brujoloco\.eql\.layoutbeta/)
  assert.match(builder, /productName: Brujoloco EQL Companion Layout Beta/)
  assert.match(builder, /publish: null/)
})

test('packaged and development profiles never share stable Companion state', () => {
  const channel = read('src/main/channel.ts')
  assert.match(channel, /PROD_DIR_NAME = 'everquest-companion-layout-beta'/)
  assert.match(channel, /DEV_DIR_NAME = 'everquest-companion-layout-beta-dev'/)
  assert.doesNotMatch(channel, /PROD_DIR_NAME = 'everquest-companion'/)
  assert.doesNotMatch(channel, /DEV_DIR_NAME = 'everquest-companion-dev'/)
})

test('the visible title identifies the beta', () => {
  assert.match(read('src/renderer/src/components/TitleBar.tsx'), /Brujoloco EQL Companion Layout Beta/)
  assert.match(read('src/renderer/index.html'), /<title>Brujoloco EQL Companion Layout Beta<\/title>/)
})

// WHY: The isolated layout beta has no update feed and cannot replace the stable app.
// The remaining tests pin the pure updater toast payloads shared with Companion.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { TOAST_KINDS, TOAST_MAX_DURATION_MS, TOAST_UPDATE_ACTIONS, isToastUpdateAction } from '../src/shared/toast'
import {
  UPDATE_TOAST_FAILED_ID,
  UPDATE_TOAST_MS,
  updateActionLabel,
  updateAvailableToast,
  updateDownloadedToast,
  updateDownloadingToast,
  updateFailedToast,
  updateToastId
} from '../src/shared/updateToast'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (p: string): string => readFileSync(join(ROOT, p), 'utf8')

// ---- 1. the two switches ---------------------------------------------------------------

test('self-update is OFF in the isolated layout beta', () => {
  const src = read('src/main/updater.ts')
  assert.match(
    src,
    /function autoUpdateDisabled\(\): boolean \{\s*(?:\/\/[^\n]*\n\s*)*return true\s*\}/,
    'the beta must never replace itself with the stable Companion feed'
  )
})

test('the Windows signing machinery is gone with the upstream ops stack', () => {
  const yml = read('electron-builder.yml')
  // The Azure Trusted Signing hook and the publisher pin left with the upstream ops files
  // (2026-10-27). No publisherName may dangle anywhere in the config: electron-updater would
  // compare a downloaded installer's signer against it, and a stale name from a deleted
  // certificate profile would brick every hypothetical future update with a mismatch.
  const active = yml.split(/\r?\n/).filter((l) => /^\s*publisherName:/.test(l))
  assert.deepEqual(active, [], 'no publisherName may remain in electron-builder.yml')
  assert.equal(/sign: scripts\/azure-sign\.cjs/.test(yml), false, 'the sign hook must stay deleted')
})

test('the beta packages without an update feed', () => {
  const yml = read('electron-builder.yml')
  assert.match(yml, /publish:\s*null/)
  assert.equal(/provider:\s*github/.test(yml), false, 'the beta must not compile a GitHub update feed')
})

test('the download is never automatic: autoDownload stays off, and the install stays silent', () => {
  const src = read('src/main/updater.ts')
  // The CLICK downloads (owner's direction). autoDownload would start the pull inside
  // checkForUpdates(), before anybody had been asked.
  assert.match(src, /autoUpdater\.autoDownload = false/)
  // Research §1: a bare quitAndInstall() shows a full NSIS installer window. Ours never does.
  assert.match(src, /autoUpdater\.quitAndInstall\(true, true\)/)
})

// ---- 2. the four cards -----------------------------------------------------------------

test('the available card offers the DOWNLOAD, in the words the button prints', () => {
  const card = updateAvailableToast('1.4.0')
  assert.equal(card.kind, 'update')
  assert.equal(card.id, 'update:1.4.0')
  assert.equal(card.title, 'Brujoloco EQL 1.4.0 is ready')
  assert.equal(card.subtitle, 'Click to download and install')
  assert.equal(card.action, 'updateDownload')
  assert.equal(updateActionLabel('updateDownload'), 'Download and install')
})

test('the downloaded card offers the INSTALL, and never the download again', () => {
  const card = updateDownloadedToast('1.4.0')
  assert.equal(card.title, 'Brujoloco EQL 1.4.0 downloaded')
  assert.equal(card.subtitle, 'Click to restart and install')
  assert.equal(card.action, 'updateInstall')
  assert.equal(updateActionLabel('updateInstall'), 'Restart to install')
})

test('the progress card carries NO action — the click has already been made', () => {
  const card = updateDownloadingToast('1.4.0', 41.6)
  assert.equal(card.subtitle, 'Downloading… 42%')
  assert.equal(card.action, undefined)
})

test('a percentage is clamped and rounded, whatever the library reports', () => {
  assert.equal(updateDownloadingToast('1.4.0', -5).subtitle, 'Downloading… 0%')
  assert.equal(updateDownloadingToast('1.4.0', 1000).subtitle, 'Downloading… 100%')
  assert.equal(updateDownloadingToast('1.4.0', Number.NaN).subtitle, 'Downloading… 0%')
})

test('ONE ID FOR ONE UPDATE: the three states refresh the same card instead of stacking', () => {
  // The queue refreshes a card in place on a repeated id (overlay/cardQueue.ts). Without this the
  // strip would grow twenty cards over a single download, which is the "installer in your face over
  // and over" the whole updater is shaped to avoid.
  const id = updateToastId('1.4.0')
  assert.equal(updateAvailableToast('1.4.0').id, id)
  assert.equal(updateDownloadingToast('1.4.0', 10).id, id)
  assert.equal(updateDownloadedToast('1.4.0').id, id)
})

test('a version the feed did not name still gets an honest card, never a blank one', () => {
  const card = updateAvailableToast(undefined)
  assert.equal(card.id, 'update:pending')
  assert.equal(card.title, 'The Brujoloco EQL update is ready')
  assert.equal(updateAvailableToast('   ').title, 'The Brujoloco EQL update is ready')
})

test('the failure card says what failed, offers nothing, and is its OWN card', () => {
  const card = updateFailedToast('GitHub is unreachable right now.')
  assert.equal(card.id, UPDATE_TOAST_FAILED_ID)
  assert.notEqual(card.id, updateToastId(undefined), 'a failure is not a later state of the offer')
  assert.equal(card.title, 'Update failed')
  assert.equal(card.subtitle, 'GitHub is unreachable right now.')
  assert.equal(card.action, undefined, 'a button that re-runs a failing download fails twice')
  // A failure with no sentence still says something rather than drawing an empty line.
  assert.match(updateFailedToast(undefined).subtitle ?? '', /could not be downloaded/)
})

test('every card holds for the MAXIMUM a card may ever hold, and no longer', () => {
  assert.equal(UPDATE_TOAST_MS, TOAST_MAX_DURATION_MS)
  for (const card of [
    updateAvailableToast('1.4.0'),
    updateDownloadingToast('1.4.0', 50),
    updateDownloadedToast('1.4.0'),
    updateFailedToast('nope')
  ]) {
    assert.equal(card.durationMs, TOAST_MAX_DURATION_MS)
  }
})

// ---- 3. the action union is closed, and the kind never crosses the wire ------------------

test('the action union has exactly two members, and nothing else is honoured', () => {
  assert.deepEqual(TOAST_UPDATE_ACTIONS, ['updateDownload', 'updateInstall'])
  assert.equal(isToastUpdateAction('updateDownload'), true)
  assert.equal(isToastUpdateAction('updateInstall'), true)
  for (const bogus of ['quitAndInstall', 'update', '', null, 42, {}, ['updateInstall']]) {
    assert.equal(isToastUpdateAction(bogus), false, `${JSON.stringify(bogus)} must not be honoured`)
  }
})

test('`update` is a kind the CHANNEL does not accept — main builds these cards, renderers do not', () => {
  assert.equal(TOAST_KINDS.includes('update'), false)
})

test('the update card is pushed by MAIN, straight at the window, with no request behind it', () => {
  const src = read('src/main/updater.ts')
  // The four call sites, one per event. Read from the source because the module cannot be imported
  // without Electron — and because "the wiring exists" is exactly what a pure card test cannot say.
  assert.match(src, /sendToToastOverlay\(updateAvailableToast\(/)
  assert.match(src, /sendToToastOverlay\(updateDownloadingToast\(/)
  assert.match(src, /sendToToastOverlay\(updateDownloadedToast\(/)
  assert.match(src, /sendToToastOverlay\(updateFailedToast\(/)
  // …and the handler that turns a press back into one of the two calls.
  assert.match(src, /setToastUpdateActionHandler\(/)
})

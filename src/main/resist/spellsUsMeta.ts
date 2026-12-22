// spellsUsMeta.ts — the one worker runner for the client's `spells_us.txt`.
//
// WHY A SHARED RUNNER. The resist table was the only question anybody asked that file, so the
// spawn lived inside `spellTable.ts` and resolved a table. It is no longer the only question: the
// client-spell supplement (disciplines and the Kunark rows the wiki lacks) asks the same file on
// the same thread entry with a different job. Two spawns would be two ways to run one worker, so
// there is one runner and it resolves the whole reply; the caller reads the field its job fills.
//
// UPSTREAM SHAPE (EQ Zera `ce01069`, 2026-11-25). Upstream's copy of this file also keeps a
// sidecar of the file's layout measurements for the game-file health check. This fork has no
// health check yet (its IPC, store and notice are a separate feature), so it carries the runner
// only, at upstream's path and name so that later patches still land.

import { join } from 'node:path'
import { Worker } from 'node:worker_threads'
import { logError } from '../errorLog'
import type { ResistTableWorkerInit, ResistTableWorkerReply } from '../resistTableWorker'

/** Run one job on `resistTableWorker.js`; null when the worker failed to start or died. */
export function runResistWorker(init: ResistTableWorkerInit): Promise<ResistTableWorkerReply | null> {
  return new Promise((resolve) => {
    let worker: Worker
    try {
      worker = new Worker(join(__dirname, 'resistTableWorker.js'), { workerData: init })
    } catch (err) {
      logError('main:resistTable', { message: 'resist table worker failed to start', err })
      resolve(null)
      return
    }
    let settled = false
    const finish = (reply: ResistTableWorkerReply | null): void => {
      if (settled) return
      settled = true
      resolve(reply)
      void worker.terminate()
    }
    worker.on('message', (reply: ResistTableWorkerReply) => {
      if (!reply.ok) logError('main:resistTable', { message: reply.error ?? 'worker job failed' })
      finish(reply)
    })
    worker.on('error', (err) => {
      logError('main:resistTable', { message: 'resist table worker error', err })
      finish(null)
    })
    worker.on('exit', () => {
      finish(null)
    })
  })
}

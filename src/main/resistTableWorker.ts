// resistTableWorker.ts — read and parse the client's `spells_us.txt` OFF the main thread
// (JOS-382). Keep it this small.
//
// WHY A WHOLE THREAD. The file is 38 MB and 73,963 rows; reading and splitting it is a few
// hundred milliseconds of pure CPU with no await inside it, and the thread that would otherwise
// spend them is the one tailing the log (JOS-371: no synchronous multi-MB reads on main). It runs
// ONCE per app launch, and only when the cache says the file changed — see `resist/spellTable.ts`
// for the size+mtime key, which is JOS-208's rule applied to somebody else's file: only redo work
// when the source moved.
//
// It speaks exactly once and exits. `latin1` rather than `utf8` because the file is a fixed-width
// legacy dump with high bytes in a handful of names; latin1 never throws and never replaces a
// byte, and every field this parser reads is ASCII.
//
// TWO JOBS, ONE THREAD ENTRY (EQ Zera bba1e14). `table` is the resist table; `supplement` is the
// catalog rows the wiki lacks, read from the same file (the Kunark disciplines). A second worker
// entry would be a build-config change; a job field is not.

import { readFileSync } from 'node:fs'
import { parentPort, workerData } from 'node:worker_threads'
import { parseSpellsUs } from './resist/spellsUsParse'
import { spellsUsSemantics } from './resist/spellsUsSemantics'
import { clientSupplementFor } from './resist/clientSpellEntries'
import { clientRowsFor, type ClientRowsResult } from './resist/spellsUsRows'
import { caretLayout } from '../shared/gameFileDetect'
import type { RowLayout, SpellsUsSemantics } from '../shared/gameFileDetect'
import type { ClientSupplement } from './data/clientSpellMerge'
import type { SpellResistTable } from '../shared/resistTypes'

export interface ResistTableWorkerInit {
  path: string
  /** Absent means `table`, the original and only job before the supplement. */
  job?: 'table' | 'rows' | 'supplement'
  /** The `rows` job: lower-cased spell names whose whole rows to return (resist/spellsUsRows.ts). */
  names?: string[]
}

export interface ResistTableWorkerReply {
  ok: boolean
  table?: SpellResistTable
  /** The `rows` job's answer: the item-effect card's client-file fallback. */
  rows?: ClientRowsResult
  /** The `supplement` job's answer: catalog rows the wiki lacks (resist/clientSpellEntries.ts). */
  supplement?: ClientSupplement
  /** The file's row widths, measured on the same text, for the game-file health check. */
  layout?: RowLayout
  /** Whether the fields the parser reads look like themselves (resist/spellsUsSemantics.ts). */
  semantics?: SpellsUsSemantics
  error?: string
}

const init = workerData as ResistTableWorkerInit
const port = parentPort

function run(): ResistTableWorkerReply {
  const text = readFileSync(init.path, 'latin1')
  if (init.job === 'rows') return { ok: true, rows: clientRowsFor(text, new Set(init.names ?? [])) }
  if (init.job === 'supplement') return { ok: true, supplement: clientSupplementFor(text) }
  // The health check rides this pass rather than reading and splitting the 38 MB file a second time.
  return { ok: true, table: parseSpellsUs(text), layout: caretLayout(text), semantics: spellsUsSemantics(text) }
}

let reply: ResistTableWorkerReply
try {
  reply = run()
} catch (err) {
  reply = { ok: false, error: err instanceof Error ? err.message : String(err) }
}
port?.postMessage(reply)

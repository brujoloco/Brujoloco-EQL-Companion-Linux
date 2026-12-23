// gameFileDetect.ts — one detector per game-file reader: measurements in, a GameFileReport out.
// PURE (no fs, no Electron); tests/gameFileHealth.test.mts drives each with synthetic input.
//
// FOUR READERS, NOT SEVEN. Upstream also detects `dbstr_us.txt`, the UI skin XML and
// GlobalLoad.txt; this fork reads none of those files, so those detectors are not here.
//
// A DETECTOR JUDGES THE LAYOUT, NOT THE CONTENT. It asks "could the reader this app ships make
// sense of these bytes", which is what a patch changes, and leaves "is that spell's number right" to
// the reader's own tests. Where the reader is a pure function in src/main, the probe runs it and
// hands the counts in (maps, the model archives' headers); where the format is a row table, the
// detector measures the rows itself.
//
// THE THRESHOLD IS "MOST ROWS". A layout change moves every row at once, so a file where most rows
// are an unmeasured width is a new layout, while a handful of odd rows in a file that otherwise
// reads is the file's own noise (and the parser already skips those one at a time).

import {
  dominantFieldCount,
  topOfHistogram,
  type GameFileId,
  type GameFileReport
} from './gameFileHealth'
import CHECKS_JSON from './spellsUsChecks.json'

/** Rows and their field-count histogram, the measurement both row-table detectors start from. */
export interface RowLayout {
  rows: number
  /** field count -> rows with that many fields */
  histogram: Record<string, number>
  /** The last line has no newline: the client's files always end in one, so a writer is mid-file. */
  unterminated?: boolean
}

/**
 * Count the rows of a caret-delimited table and how many fields each has. Counts carets rather than
 * splitting, so a 38 MB file costs one pass and no garbage. A trailing `\r` never adds a field
 * (carets are what is counted), and an empty line is not a row.
 */
export function caretLayout(text: string): RowLayout {
  const histogram: Record<string, number> = {}
  let rows = 0
  let carets = 0
  let nonEmpty = false
  const flush = (): void => {
    if (nonEmpty) {
      rows++
      const k = String(carets + 1)
      histogram[k] = (histogram[k] ?? 0) + 1
    }
    carets = 0
    nonEmpty = false
  }
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    if (c === 10) flush()
    else if (c === 94) {
      carets++
      nonEmpty = true
    } else if (c !== 13) nonEmpty = true
  }
  flush()
  return text.length > 0 && !text.endsWith('\n') ? { rows, histogram, unterminated: true } : { rows, histogram }
}

function report(id: GameFileId, status: GameFileReport['status'], signature: string, rest: Partial<GameFileReport> & { version: string }): GameFileReport {
  return { id, status, signature, facts: {}, ...rest }
}

/** The common verdict for a file whose shape is "rows of N fields, and these N are known". */
function rowTableVerdict(id: GameFileId, layout: RowLayout, known: ReadonlySet<number>, version: string): GameFileReport {
  const rowsRead = Object.entries(layout.histogram).reduce((n, [k, v]) => (known.has(Number(k)) ? n + v : n), 0)
  const rowsSkipped = layout.rows - rowsRead
  const fields = dominantFieldCount(layout.histogram)
  const facts = { rows: layout.rows, rowsRead, rowsSkipped, fields }
  const histogram = topOfHistogram(layout.histogram)
  // No rows at all is a file being written (a patcher mid-copy), not a layout: re-checked later.
  if (layout.rows === 0) return report(id, 'pending', 'empty', { version, facts })
  // The DOMINANT width must be a measured one, not merely most rows: a file of mixed widths whose
  // commonest is unmeasured is a layout this build has not seen.
  const status = rowsSkipped * 2 > layout.rows || !known.has(fields) ? 'unrecognised' : 'ok'
  return report(id, status, `fields-${String(fields)}`, { version, facts, histogram })
}

/** Per-check passing rows over the realigned rows, and how many each needs (main/resist/spellsUsSemantics.ts). */
export interface SpellsUsSemantics {
  rows: number
  pass: Record<string, number>
  /** Passing rows each check needs; a check without an entry needs `SEMANTIC_FLOOR` of the rows. */
  need?: Record<string, number>
}

/** The default share of realigned rows a field check must pass (the per-check floors live with the checks). */
export const SEMANTIC_FLOOR = 0.95

/**
 * The field checks are shares over rows, so they judge only a file with at least this many
 * realigned rows (src/shared/spellsUsChecks.json `minRows`; the engine reads the same number). A
 * hand-authored table of a few rows is judged on its width alone.
 */
export const FIELD_CHECK_MIN_ROWS: number = (CHECKS_JSON as { minRows: number }).minRows

/** How many failed checks a `-moved` report names; `failed` carries the full count. */
const MAX_FAILED_SHOWN = 8

/** The checks a file failed, by name. Empty when every field looks like itself. */
function failedChecks(s: SpellsUsSemantics): string[] {
  if (s.rows === 0) return []
  return Object.entries(s.pass)
    .filter(([k, n]) => n < (s.need?.[k] ?? Math.ceil(s.rows * SEMANTIC_FLOOR)))
    .map(([k]) => k)
}

export interface SpellsUsMeasure {
  layout: RowLayout
  semantics?: SpellsUsSemantics
  /** Spells the parse produced, when a table pass measured it. Zero at a known width is no table. */
  entries?: number
  version: string
}

/**
 * `spells_us.txt`. `known` is the parser's own list of measured row widths
 * (`resist/spellsUsParse.ts KNOWN_ROW_LENGTHS`). A measured width is necessary and not sufficient:
 * when the field checks fail (`semantics`), the columns moved under an unchanged width, and the
 * signature says so (`fields-190-moved`). The facts lead with how many checks failed, then name the
 * first `MAX_FAILED_SHOWN` of them in column order as a percentage each; passing checks are left
 * out (a report's message is capped at 200 characters after redaction). A known width that
 * parsed to no spells at all (`entries` 0: blank names, non-numeric ids) is `no-spells`.
 */
export function spellsUsHealth(m: SpellsUsMeasure, known: ReadonlySet<number>, minRows = FIELD_CHECK_MIN_ROWS): GameFileReport {
  const verdict = rowTableVerdict('spellsUs', m.layout, known, m.version)
  if (verdict.status !== 'ok') return verdict
  if (m.entries === 0) return { ...verdict, status: 'unrecognised', signature: 'no-spells' }
  // A FILE STILL BEING WRITTEN IS PENDING, NEVER JUDGED AND NEVER SERVED: a last line with no newline,
  // or fewer rows than the field checks need (a real file has ~74,000). Tests that judge synthetic
  // fragments pass minRows 0, which turns off both of these production gates.
  if (minRows > 0 && m.layout.unterminated) return { ...verdict, status: 'pending', signature: 'partial' }
  if (m.semantics && m.semantics.rows < minRows) return { ...verdict, status: 'pending', signature: 'short' }
  if (!m.semantics) return verdict
  const s = m.semantics
  const failed = failedChecks(s)
  const checks = Object.keys(s.pass).length
  if (failed.length === 0) return { ...verdict, facts: { ...verdict.facts, checks } }
  // In column order, the first few only: where the move starts is what the developer needs, and a
  // move across fifty columns would otherwise run the message past the redactor's cap.
  const col = (k: string): number => (/^c\d+/.test(k) ? Number(/\d+/.exec(k)?.[0]) : 999)
  const shown = [...failed].sort((a, b) => col(a) - col(b)).slice(0, MAX_FAILED_SHOWN)
  const pct = Object.fromEntries(shown.map((k) => [`${k}Pct`, s.rows ? Math.round(((s.pass[k] ?? 0) / s.rows) * 100) : 0]))
  const { rows, fields } = verdict.facts
  return { ...verdict, status: 'unrecognised', signature: `${verdict.signature}-moved`, facts: { failed: failed.length, rows, fields, ...pct } }
}
/** What the maps probe measured over its sample of `<eqRoot>/maps`. */
export interface MapSample {
  files: number
  /** line + point records the parser kept */
  records: number
  /** lines the parser dropped */
  skipped: number
}

/** The map files: unrecognised when the sample is mostly lines the parser drops. */
export function mapsHealth(sample: MapSample | null, version: string): GameFileReport {
  if (sample === null || sample.files === 0) return report('maps', 'missing', 'none', { version })
  const facts = { files: sample.files, records: sample.records, skipped: sample.skipped }
  const total = sample.records + sample.skipped
  if (total === 0) return report('maps', 'unrecognised', 'empty', { version, facts })
  if (sample.skipped * 2 > total) return report('maps', 'unrecognised', 'records', { version, facts })
  return report('maps', 'ok', 'LP', { version, facts })
}

/** One `.s3d` archive's header as the probe read it: the first 8 bytes and the file's size. */
export interface PfsHeader {
  head: Uint8Array
  size: number
}

/**
 * Does an `.s3d` start the way `eqassets/pfs.ts` needs: a directory offset inside the file and the
 * `PFS ` magic at byte 4? `archives` maps an archive name to its header, or null when absent; every
 * archive missing is `missing`, any present archive with the wrong magic is `unrecognised`.
 *
 * A FILE SHORTER THAN ITS HEADER IS PENDING (`truncated`): a patcher copying in place. A full
 * header whose directory offset is outside the file is pending (`directory`) the first time only,
 * because the directory is written last; `settlePending` (shared/gameFileHealth.ts) turns it into
 * `unrecognised` when a re-check finds the same file version still saying so.
 */
export function modelsHealth(archives: Readonly<Record<string, PfsHeader | null>>, version: string): GameFileReport {
  const present = Object.values(archives).filter((h): h is PfsHeader => h !== null)
  if (present.length === 0) return report('models', 'missing', 'none', { version })
  let bad = 0
  let short = 0
  let badDir = 0
  for (const h of present) {
    if (h.head.length < 8 || h.size < 8) short++
    else if (String.fromCharCode(...h.head.subarray(4, 8)) !== 'PFS ') bad++
    else if (new DataView(h.head.buffer, h.head.byteOffset, 4).getUint32(0, true) >= h.size) badDir++
  }
  const facts = { archives: present.length, badMagic: bad, truncated: short, badDirectory: badDir }
  if (bad > 0) return report('models', 'unrecognised', 'magic', { version, facts })
  if (short > 0) return report('models', 'pending', 'truncated', { version, facts })
  if (badDir > 0) return report('models', 'pending', 'directory', { version, facts })
  return report('models', 'ok', 'pfs', { version, facts })
}

/**
 * eqclient.ini. A fresh install writes it WITHOUT the display-mode keys until the player opens the
 * video options, so missing keys are `missing`, never a layout change. Only a non-empty file with
 * no `[section]` header at all is not an INI this reader understands.
 */
export function eqclientIniHealth(text: string | null, modeKnown: boolean, version: string): GameFileReport {
  if (text === null) return report('eqclientIni', 'missing', 'none', { version })
  if (text.trim() === '') return report('eqclientIni', 'pending', 'empty', { version })
  if (!modeKnown && !/^\s*\[[^\]\r\n]+\]/m.test(text)) return report('eqclientIni', 'unrecognised', 'no-sections', { version })
  if (!modeKnown) return report('eqclientIni', 'missing', 'no-mode-keys', { version })
  return report('eqclientIni', 'ok', 'mode', { version })
}

/** A read that threw something other than "not there". */
export function readError(id: GameFileId, code: string | undefined, version = ''): GameFileReport {
  return report(id, 'error', code && /^[A-Za-z0-9_-]{1,32}$/.test(code) ? code : 'read', { version })
}

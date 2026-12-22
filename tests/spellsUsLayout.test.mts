// THE ROW WIDTHS `spells_us.txt` HAS BEEN WRITTEN AT, and the one rule that maps each back onto the
// field map `spellsUsParse.ts` was measured on.
//
// WHY THIS TEST EXISTS. Before the Rulers of Kunark port this build filtered rows with
// `f.length < 172` and then read the map's offsets straight. The 2026-12-01 client writes every row
// 191 fields wide, so each row sailed past that filter and the parser read raw field 172 — a `0` on
// the post-patch layout — as the whole effect-slot list. Every spell in the game parsed with no
// effects, silently: no throw, no empty table, no health notice. Measured on the owner's own
// install (2026-12-22): 74,028 rows, every one of them 191 fields, Summon Corpse's slots
// `1|91|60|0|100|0` in the LAST field and `0` at raw 172.
//
// So the widths are a closed, measured list, and an unmeasured width is SKIPPED rather than read at
// offsets that may have moved. A row width nobody has measured is the one case where reading
// confidently is worse than reading nothing.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseSpellsUs, realign, KNOWN_ROW_LENGTHS } from '../src/main/resist/spellsUsParse'

const F_SLOTS = 172
const INSERTED_BEFORE = 77
const SLOTS = '1|0|-200|0|100|200'

/**
 * One row on the 173-field map, widened the way a client patch widened it: `extra` columns at index
 * 77 (the November insert) and `tail` more immediately before the effect slots, which stay last.
 * Hand-authored — the client's own file is Daybreak's and never enters this repo.
 */
function rowAt(extra: number, tail: number): string {
  const f = new Array<string>(F_SLOTS + 1).fill('0')
  for (let i = 36; i < 52; i++) f[i] = '255'
  f[0] = '202'
  f[1] = 'Bolt of Karana'
  f[8] = '4500'
  f[29] = '1'
  f[30] = '5'
  f[41] = '29'
  f[78] = '-150'
  f[143] = '0'
  f[F_SLOTS] = SLOTS
  for (let i = 0; i < extra; i++) f.splice(INSERTED_BEFORE, 0, '0')
  for (let i = 0; i < tail; i++) f.splice(f.length - 1, 0, '0')
  return f.join('^')
}

const WIDTHS: readonly [string, number, number, number][] = [
  ['2026-08', 0, 0, 173],
  ['2026-11', 1, 0, 174],
  ['2026-11B', 1, 16, 190],
  ['2026-12 (Rulers of Kunark)', 1, 17, 191],
]

test('EVERY MEASURED LAYOUT READS EVERY FIELD WHERE THE MAP SAYS — including the Kunark 191', () => {
  for (const [label, extra, tail, width] of WIDTHS) {
    const text = rowAt(extra, tail)
    assert.equal(text.split('^').length, width, label)
    const table = parseSpellsUs(text)
    const info = Object.values(table)[0]
    assert.ok(info, `${label}: the row is read`)
    assert.equal(info.resistAdj, -150, `${label}: resist adjust`)
    assert.equal(info.castMs, 4500, `${label}: cast time`)
    assert.equal(info.targetType, 5, `${label}: target type`)
    // THE REGRESSION ITSELF: the slots are found, so the spell has its damage.
    assert.deepEqual(info.hpSlot, { base: -200, max: 200, calc: 100 }, `${label}: the effect slots`)
  }
})

test('AN UNMEASURED WIDTH IS SKIPPED RATHER THAN READ AT MOVED OFFSETS', () => {
  for (const [label, extra, tail] of [
    ['175', 1, 1],
    ['192', 1, 18],
    ['200', 1, 26],
  ] as const) {
    assert.deepEqual(parseSpellsUs(rowAt(extra, tail)), {}, `${label} fields`)
  }
  // 172 is what a patch that DROPS a column writes, and it used to pass the old filter.
  const dropped = rowAt(0, 0).split('^').slice(1).join('^')
  assert.equal(dropped.split('^').length, 172)
  assert.deepEqual(parseSpellsUs(dropped), {}, '172 fields')
})

test('realign HANDS BACK THE ORIGINAL MAP, SLOTS LAST', () => {
  for (const [label, extra, tail] of WIDTHS.map((w) => [w[0], w[1], w[2]] as const)) {
    const f = realign(rowAt(extra, tail).split('^'))
    assert.ok(f, label)
    assert.equal(f.length, F_SLOTS + 1, `${label}: realigned to the 173-field map`)
    assert.equal(f[F_SLOTS], SLOTS, `${label}: slots`)
    assert.equal(f[78], '-150', `${label}: resist adjust`)
  }
  assert.equal(realign(new Array<string>(192).fill('0')), null)
})

test('THE ENGINE ACCEPTS EXACTLY THE SAME WIDTHS (parity, engine/crates/fold/src/spells_us/layout.rs)', () => {
  // The app's health answer and the engine's have to agree on the same bytes: a width one reader
  // skips while the other reads is a silent wrong answer, not a slow one.
  const rust = readFileSync(new URL('../engine/crates/fold/src/spells_us/layout.rs', import.meta.url), 'utf8')
  const pinned = rust.match(/KNOWN_ROW_LENGTHS,\s*\[([0-9,\s]+)\]/)?.[1]
  assert.ok(pinned, 'the Rust test pins its own width list')
  const widths = pinned.split(',').map((n) => Number(n.trim())).filter((n) => Number.isFinite(n))
  assert.deepEqual(widths.sort((a, b) => a - b), [...KNOWN_ROW_LENGTHS].sort((a, b) => a - b))
  assert.deepEqual([...KNOWN_ROW_LENGTHS].sort((a, b) => a - b), [173, 174, 190, 191])
})

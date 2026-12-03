/**
 * /draws「值分組」：隔期格依目前的值分組（2026-12-03 使用者）。
 */
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'

import type { HistoryFile } from '../../../shared/lotto/history-file'
import { hydrateFromDraws, type AnalysisPeriod } from '../analysis'
import { groupByValue } from '../value-groups'

const slot = (period: number, record: string, prizes: number[]): AnalysisPeriod =>
  ({ period, issue: '', date: '', dateDay: null, prizes, record, hasEverMatched: false })

describe('groupByValue', () => {
  it('值一樣的格子放同一組，值由小到大；組內照隔期排；空格照樣算', () => {
    const groups = groupByValue([
      slot(0, '2,0', [12, 13]),
      slot(1, '0,3', [15]),
      slot(2, '0,1', []),
      slot(3, '2,', [8, 21, 39])
    ])
    assert.deepEqual(groups.map(g => g.value), [0, 2])
    assert.deepEqual(groups[0]!.slots.map(s => s.period), [1, 2])
    assert.equal(groups[0]!.count, 1)
    assert.deepEqual(groups[1]!.slots.map(s => s.period), [0, 3])
    assert.equal(groups[1]!.count, 5)
  })

  it('還沒有記錄的格子不列', () => {
    assert.deepEqual(groupByValue([slot(0, '', [1])]), [])
  })

  it('539 實際盤面：每顆號碼剛好落在一組裡，合計 39 顆', () => {
    const file = JSON.parse(readFileSync('public/data/lotto539-history.json', 'utf8')) as HistoryFile
    const draws = file.rows.slice(-300).map(([drawTerm, drawDate, prizes]) => ({ drawTerm, drawDate, prizes }))
    const state = hydrateFromDraws('lotto539', 60, draws)
    const groups = groupByValue(state.periods)
    const nums = groups.flatMap(g => g.slots.flatMap(s => s.prizes))
    assert.equal(nums.length, 39)
    assert.equal(new Set(nums).size, 39)
    assert.equal(groups.reduce((a, g) => a + g.count, 0), 39)
  })
})

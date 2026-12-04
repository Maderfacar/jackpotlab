/**
 * /draws「值分組」：隔期格依目前的值分組（2026-12-03 使用者）。
 */
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'

import type { HistoryFile } from '../../../shared/lotto/history-file'
import { hydrateFromDraws, type AnalysisPeriod } from '../analysis'
import { groupByValue, pastBoards } from '../value-groups'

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

describe('pastBoards', () => {
  const file = JSON.parse(readFileSync('public/data/lotto539-history.json', 'utf8')) as HistoryFile
  const draws = file.rows.slice(-300).map(([drawTerm, drawDate, prizes]) => ({ drawTerm, drawDate, prizes }))
  const full = hydrateFromDraws('lotto539', 60, draws)
  const boards = pastBoards('lotto539', 60, draws, 10)

  it('最新一期在前，共 10 期', () => {
    assert.equal(boards.length, 10)
    assert.equal(boards[0]!.issue, String(draws.at(-1)!.drawTerm))
    assert.equal(boards[9]!.issue, String(draws.at(-10)!.drawTerm))
  })

  it('每顆開出號碼的值與獎號關聯的「數值」欄一致', () => {
    for (const [i, b] of boards.entries()) {
      const h = full.history.at(-1 - i)!
      assert.equal(b.drawn.map(d => d.n).join(','), h.prizes)
      assert.equal(b.drawn.map(d => d.value ?? '').join(','), h.values)
    }
  })

  it('開出的號碼在開獎前的盤面裡，就在它那個值的組中', () => {
    for (const b of boards) {
      for (const d of b.drawn) {
        const g = b.groups.find(x => x.slots.some(s => s.prizes.includes(d.n)))
        assert.equal(g?.value, d.value)
      }
    }
  })

  it('最早那期之前的盤面＝少算 10 期的盤面', () => {
    const before = hydrateFromDraws('lotto539', 60, draws.slice(0, -10))
    assert.deepEqual(boards[9]!.groups, groupByValue(before.periods))
  })

  it('期數不夠時只回有的', () => {
    assert.equal(pastBoards('lotto539', 60, draws.slice(0, 3), 10).length, 3)
  })
})

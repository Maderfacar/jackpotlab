/**
 * /draws 表格排序（2026-12-03 使用者選「點欄位標題換排法」）。
 */
import { strict as assert } from 'node:assert'
import { describe, it } from 'node:test'

import { currentValue, nextSort, sortRows, sumCsv } from '../draws-sort'

describe('currentValue', () => {
  it('記錄最左邊的數字＝目前的值', () => {
    assert.equal(currentValue('3,0,12'), 3)
    assert.equal(currentValue('0,'), 0)
  })
  it('還沒有記錄時是 null', () => {
    assert.equal(currentValue(''), null)
  })
})

describe('sumCsv', () => {
  it('加總逗號分隔的數字，空格略過', () => {
    assert.equal(sumCsv('1,2,,10'), 13)
    assert.equal(sumCsv(undefined), null)
    assert.equal(sumCsv(''), null)
  })
})

describe('nextSort', () => {
  const defaults = { period: 'asc', value: 'asc', count: 'desc' } as const
  it('點同一欄：方向反過來', () => {
    assert.deepEqual(nextSort({ key: 'value', dir: 'asc' }, 'value', defaults), { key: 'value', dir: 'desc' })
  })
  it('點別欄：用那一欄的預設方向', () => {
    assert.deepEqual(nextSort({ key: 'period', dir: 'asc' }, 'count', defaults), { key: 'count', dir: 'desc' })
  })
})

describe('sortRows', () => {
  const rows = [
    { slot: 0, v: 2 },
    { slot: 1, v: 0 },
    { slot: 2, v: null },
    { slot: 3, v: 0 },
    { slot: 4, v: 5 }
  ]
  const by = (r: typeof rows[number]) => r.v
  const tie = (r: typeof rows[number]) => r.slot

  it('由小到大；一樣大照第二順序；沒有值的排最後', () => {
    assert.deepEqual(sortRows(rows, by, 'asc', tie).map(r => r.slot), [1, 3, 0, 4, 2])
  })
  it('由大到小時，沒有值的一樣排最後、一樣大仍照第二順序由小到大', () => {
    assert.deepEqual(sortRows(rows, by, 'desc', tie).map(r => r.slot), [4, 0, 1, 3, 2])
  })
  it('不改到原本的陣列', () => {
    const before = rows.map(r => r.slot)
    sortRows(rows, by, 'desc', tie)
    assert.deepEqual(rows.map(r => r.slot), before)
  })
})
